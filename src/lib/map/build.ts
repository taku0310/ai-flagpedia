import {
  geoCentroid,
  geoGraticule,
  geoGraticule10,
  geoMercator,
  geoNaturalEarth1,
  geoPath,
  type GeoProjection,
} from 'd3-geo';
import type { ContinentId } from '../continents';
import { loadMapCountries, mapCountryByCode, type MapCountry } from './data';
import { CONTINENT_RANGES, MAP_WIDTH, type MapView } from './views';

export type { MapView } from './views';

/**
 * continent: トップで大陸の色（大陸単位で反応）
 * written: 本文あり（大陸の色・押せる）
 * pending: 本文なしの加盟国（くすんだ色）
 * inert: 加盟国でない・大陸外（押せない・色なし）
 */
export type ShapeState = 'continent' | 'written' | 'pending' | 'inert';

export type MapShape = {
  code: string | null;
  name: string;
  continent: ContinentId | null;
  d: string;
  state: ShapeState;
  highlighted: boolean;
};

export type MapMarker = {
  code: string;
  name: string;
  x: number;
  y: number;
  state: ShapeState;
  highlighted: boolean;
};

export type MapModel = {
  width: number;
  height: number;
  graticule: string;
  shapes: MapShape[];
  markers: MapMarker[];
  /** 国のページの位置の地図で、小さな国を囲む輪（highlight の国が小さいときだけ） */
  ring?: { x: number; y: number; r: number };
};

/** 投影後の面積（px²）がこれ未満の加盟国に目印を付ける（大陸の地図だけ） */
export const MARKER_MAX_AREA = 30;

/**
 * 位置の地図の輪: highlight の国の投影後の面積（px²）がこれ未満なら、輪で囲む。
 * 位置の地図は幅 1000 を 30rem 以下で表示するので、この大きさの国は画面では十数 px 以下の点になる
 */
export const LOCATOR_RING_MAX_AREA = 3000;
/** 輪の半径の下限（地図の座標で。画面ではおよそ 10px 以上になる） */
export const LOCATOR_RING_MIN_R = 40;

/** 世界地図で省く、投影後の面積（px²）がこれ未満の多角形の部分 */
export const WORLD_MIN_PART_AREA = 2;

type Frame = { projection: GeoProjection; width: number; height: number };

function feature(geometry: MapCountry['geometry']): GeoJSON.Feature {
  return { type: 'Feature', properties: {}, geometry };
}

/** 範囲の四隅と辺の途中の点。メルカトルでは長方形になるので、これに合わせれば範囲全体が収まる */
function rangeOutline(lon: [number, number], lat: [number, number]): GeoJSON.Feature {
  const coordinates: [number, number][] = [];
  for (let i = 0; i <= 4; i++) {
    const x = lon[0] + ((lon[1] - lon[0]) * i) / 4;
    coordinates.push([x, lat[0]], [x, lat[1]]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates } };
}

const frames = new Map<string, Frame>();

function frameOf(view: MapView): Frame {
  const key = view.kind === 'world' ? 'world' : view.continent;
  const cached = frames.get(key);
  if (cached) return cached;

  let projection: GeoProjection;
  let target: GeoJSON.Feature | GeoJSON.FeatureCollection;
  if (view.kind === 'world') {
    // 南極を除いた陸地に合わせる
    target = {
      type: 'FeatureCollection',
      features: loadMapCountries()
        .filter((c) => c.code !== 'AQ')
        .map((c) => feature(c.geometry)),
    };
    projection = geoNaturalEarth1().fitWidth(MAP_WIDTH, target);
  } else {
    const range = CONTINENT_RANGES[view.continent];
    projection = geoMercator();
    if (range.rotate) projection.rotate(range.rotate);
    target = rangeOutline(range.lon, range.lat);
    projection.fitWidth(MAP_WIDTH, target);
  }
  const [[, y0], [, y1]] = geoPath(projection).bounds(target);
  const height = Math.ceil(y1 - y0);
  // fitWidth は上端を 0 に合わせるので、そのまま枠で切ればよい
  projection.clipExtent([
    [0, 0],
    [MAP_WIDTH, height],
  ]);
  const frame = { projection, width: MAP_WIDTH, height };
  frames.set(key, frame);
  return frame;
}

/** その国（そのコードの最初の形）の、投影後の重心。枠の外の部分は除いて計算する */
export function projectedCentroid(view: MapView, code: string): [number, number] {
  const country = mapCountryByCode(code);
  if (!country) throw new Error(`地図データにない国コード: ${code}`);
  const { projection } = frameOf(view);
  const [x, y] = geoPath(projection).centroid(feature(country.geometry));
  if (Number.isFinite(x) && Number.isFinite(y)) return [x, y];
  // 枠の外にしかないときは、球面上の重心を投影する（枠の外の座標になる）
  return projection(geoCentroid(feature(country.geometry))) ?? [NaN, NaN];
}

/**
 * 世界地図用: 投影後の面積が小さすぎる部分（MultiPolygon の1つ1つの多角形）を省く。
 * 全部が小さいときは、いちばん大きい部分だけ残す（国ごと消えないように）。
 */
function dropTinyParts(
  geometry: MapCountry['geometry'],
  path: ReturnType<typeof geoPath>,
): MapCountry['geometry'] {
  if (geometry.type === 'Polygon') return geometry;
  const parts = geometry.coordinates.map((coordinates) => ({
    coordinates,
    area: path.area({ type: 'Polygon', coordinates }),
  }));
  let kept = parts.filter((p) => p.area >= WORLD_MIN_PART_AREA);
  if (kept.length === 0) kept = [parts.reduce((a, b) => (b.area > a.area ? b : a))];
  return { type: 'MultiPolygon', coordinates: kept.map((p) => p.coordinates) };
}

/**
 * 世界地図用: geoPath().digits(0) が出す「M x,y L x,y … Z」を、見た目を変えずに短くする。
 * 丸めで重なった同じ点を除き、2点目以降を相対座標（l）で書く。
 */
export function compactPath(d: string): string {
  let out = '';
  for (const sub of d.split('M')) {
    if (sub === '') continue;
    const closed = sub.endsWith('Z');
    const points = (closed ? sub.slice(0, -1) : sub).split('L').map((p) => p.split(',').map(Number));
    const kept: number[][] = [];
    for (const p of points) {
      const last = kept[kept.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) kept.push(p);
    }
    out += `M${kept[0][0]},${kept[0][1]}`;
    for (let i = 1; i < kept.length; i++) {
      const step = `${kept[i][0] - kept[i - 1][0]},${kept[i][1] - kept[i - 1][1]}`;
      // 続く座標の区切りは空白。負の数なら符号が区切りになる
      out += (i === 1 ? 'l' : step.startsWith('-') ? '' : ' ') + step;
    }
    if (closed) out += 'z';
  }
  return out;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function buildMap(
  view: MapView,
  opts: { written: Map<string, string>; highlight?: string },
): MapModel {
  const { projection, width, height } = frameOf(view);
  const world = view.kind === 'world';
  // 世界地図はページが重くならないよう、座標を整数に丸め、小さな部分を省く
  const path = geoPath(projection).digits(world ? 0 : 1);
  const areaPath = geoPath(projection);

  const shapes: MapShape[] = [];
  const markers: MapMarker[] = [];
  const marked = new Set<string>();

  for (const c of loadMapCountries()) {
    if (c.code === 'AQ') continue;
    // 同じコードの形はすべて、その国の最初の形（本土）にそろえる
    const primary = c.member && c.code ? (mapCountryByCode(c.code) ?? c) : c;
    const continent = primary.continent;
    const name = (c.member && c.code && opts.written.get(c.code)) || primary.nameJa;

    let state: ShapeState;
    if (!c.member || !c.code || continent === null) state = 'inert';
    else if (view.kind === 'world') state = 'continent';
    else if (continent !== view.continent) state = 'inert';
    else state = opts.written.has(c.code) ? 'written' : 'pending';

    const highlighted = state !== 'inert' && c.code !== null && c.code === opts.highlight;

    const geometry = world ? dropTinyParts(c.geometry, areaPath) : c.geometry;
    const raw = path(feature(geometry)) ?? '';
    const d = world ? compactPath(raw) : raw;
    if (d !== '') shapes.push({ code: c.code, name, continent, d, state, highlighted });

    // 目印は大陸の地図だけ（世界地図は大陸単位で反応する）
    if (!world && state !== 'inert' && c.code && !marked.has(c.code)) {
      marked.add(c.code);
      const area = areaPath.area(feature(primary.geometry));
      if (area < MARKER_MAX_AREA) {
        const [x, y] = projectedCentroid(view, c.code);
        if (x >= 0 && y >= 0 && x <= width && y <= height) {
          markers.push({ code: c.code, name, x: round1(x), y: round1(y), state, highlighted });
        }
      }
    }
  }

  let ring: MapModel['ring'];
  const target = !world && opts.highlight ? mapCountryByCode(opts.highlight) : undefined;
  if (target && target.continent === (view.kind === 'continent' ? view.continent : null)) {
    const f = feature(target.geometry);
    if (areaPath.area(f) < LOCATOR_RING_MAX_AREA) {
      const marker = markers.find((m) => m.code === opts.highlight);
      const [x, y] = marker ? [marker.x, marker.y] : projectedCentroid(view, target.code!);
      const [[x0, y0], [x1, y1]] = areaPath.bounds(f);
      const r = Math.max(LOCATOR_RING_MIN_R, Math.hypot(x1 - x0, y1 - y0) / 2 + 12);
      ring = { x: round1(x), y: round1(y), r: round1(r) };
    }
  }

  return {
    width,
    height,
    ring,
    graticule: path(world ? geoGraticule().step([30, 30])() : geoGraticule10()) ?? '',
    shapes,
    markers,
  };
}
