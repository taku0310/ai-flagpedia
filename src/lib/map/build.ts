import {
  geoCentroid,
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
};

/** 投影後の面積（px²）がこれ未満の加盟国に目印を付ける */
export const MARKER_MAX_AREA = 30;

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

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function buildMap(
  view: MapView,
  opts: { written: Map<string, string>; highlight?: string },
): MapModel {
  const { projection, width, height } = frameOf(view);
  const path = geoPath(projection).digits(1);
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

    const d = path(feature(c.geometry)) ?? '';
    if (d !== '') shapes.push({ code: c.code, name, continent, d, state, highlighted });

    if (state !== 'inert' && c.code && !marked.has(c.code)) {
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

  return {
    width,
    height,
    graticule: path(geoGraticule10()) ?? '',
    shapes,
    markers,
  };
}
