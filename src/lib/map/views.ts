import type { ContinentId } from '../continents';

export type MapView = { kind: 'world' } | { kind: 'continent'; continent: ContinentId };

/** 地図の横幅（px）。高さは投影の縦横比で決まる */
export const MAP_WIDTH = 1000;

/** 大陸の拡大地図で切り出す範囲（経度・緯度）と、投影の回転 */
export type ContinentRange = {
  /** 西端・東端の経度。東端は 180 を超えてよい（日付変更線をまたぐとき） */
  lon: [number, number];
  /** 南端・北端の緯度 */
  lat: [number, number];
  /** geoMercator().rotate() に渡す値。日付変更線をまたぐ大陸だけ使う */
  rotate?: [number, number];
};

export const CONTINENT_RANGES: Record<ContinentId, ContinentRange> = {
  // トルコ・キプロスから日本・インドネシア東端まで
  asia: { lon: [25, 150], lat: [-12, 56] },
  // アイスランドからウラル山脈の手前まで（ロシアの大部分は枠の外）
  europe: { lon: [-25, 45], lat: [34, 71] },
  // カーボベルデからモーリシャス・セーシェルまで
  africa: { lon: [-26, 64], lat: [-36, 38] },
  // アラスカの西端は切り、カナダ北部の島々も北緯72度で切る
  'north-america': { lon: [-170, -52], lat: [3, 72] },
  // 縦長になりすぎないよう、東西は大西洋とガラパゴス諸島の側に少し広げる
  'south-america': { lon: [-92, -28], lat: [-56, 13] },
  // パラオからキリバスのライン諸島まで。東経160度を中心に回して日付変更線をまたぐ
  oceania: { lon: [110, 210], lat: [-48, 16], rotate: [-160, 0] },
};
