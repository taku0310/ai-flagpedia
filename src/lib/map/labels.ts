import type { ContinentId } from '../continents';
import { projectedCentroid } from './build';

/**
 * 世界地図で大陸名を置く国。大陸の形をまとめた重心は、ヨーロッパならロシアに引っぱられて
 * シベリアに寄るので、大陸のまん中あたりにある国の重心を使う。
 */
const LABEL_COUNTRY: Record<ContinentId, string> = {
  asia: 'MN', // モンゴル
  europe: 'PL', // ポーランド
  africa: 'CF', // 中央アフリカ
  'north-america': 'US',
  'south-america': 'BR',
  oceania: 'AU',
};

/** 世界地図（投影後）で、大陸名を置く位置 */
export function worldLabelPoints(): Record<ContinentId, [number, number]> {
  const out = {} as Record<ContinentId, [number, number]>;
  for (const [id, code] of Object.entries(LABEL_COUNTRY) as [ContinentId, string][]) {
    const [x, y] = projectedCentroid({ kind: 'world' }, code);
    out[id] = [Math.round(x), Math.round(y)];
  }
  return out;
}
