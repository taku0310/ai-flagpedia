import { expect, test } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';
import { buildMap, projectedCentroid, type MapModel, type MapView } from '../../src/lib/map/build';
import { loadMapCountries } from '../../src/lib/map/data';

const written = new Map([['DK', 'デンマーク']]);

/** その国の目印があれば目印の位置、なければ投影後の重心 */
function centroidIn(view: MapView, m: MapModel, code: string): [number, number] {
  const marker = m.markers.find((k) => k.code === code);
  if (marker) return [marker.x, marker.y];
  return projectedCentroid(view, code);
}

test('世界: 加盟国はすべて state が continent、加盟国でない形は inert', () => {
  const m = buildMap({ kind: 'world' }, { written });
  expect(m.shapes.find((s) => s.code === 'JP')?.state).toBe('continent');
  expect(m.shapes.find((s) => s.code === 'GL')?.state).toBe('inert'); // グリーンランド
});
test('大陸: 本文がある国は written、ない加盟国は pending、ほかの大陸の国は inert', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written });
  expect(m.shapes.find((s) => s.code === 'DK')?.state).toBe('written');
  expect(m.shapes.find((s) => s.code === 'SE')?.state).toBe('pending');
  expect(m.shapes.find((s) => s.code === 'MA')?.state ?? 'inert').toBe('inert'); // モロッコ（アフリカ）
});
test('名前: 本文がある国は Markdown の name、ない国は地図データの日本語名', () => {
  const m = buildMap(
    { kind: 'continent', continent: 'europe' },
    { written: new Map([['DK', 'デンマーク王国のテスト名']]) },
  );
  expect(m.shapes.find((s) => s.code === 'DK')?.name).toBe('デンマーク王国のテスト名');
  expect(m.shapes.find((s) => s.code === 'SE')?.name).not.toBe('');
});
test('highlight の国だけ highlighted', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written, highlight: 'DK' });
  expect(m.shapes.filter((s) => s.highlighted).map((s) => s.code)).toEqual(['DK']);
});
test('小さな加盟国には目印が付く', () => {
  const eu = buildMap({ kind: 'continent', continent: 'europe' }, { written });
  for (const c of ['MC', 'SM', 'LI', 'AD', 'MT']) expect(eu.markers.map((k) => k.code)).toContain(c);
  const oc = buildMap({ kind: 'continent', continent: 'oceania' }, { written });
  for (const c of ['TV', 'NR']) expect(oc.markers.map((k) => k.code)).toContain(c);
});
test.each(CONTINENTS.map((c) => c.id))('%s: その大陸の加盟国の重心が viewBox の中にある', (id) => {
  const view: MapView = { kind: 'continent', continent: id };
  const m = buildMap(view, { written });
  const outside = loadMapCountries()
    .filter((c) => c.member && c.continent === id && !(id === 'europe' && c.code === 'RU'))
    .filter((c) => {
      const [x, y] = centroidIn(view, m, c.code!);
      return !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > m.width || y > m.height;
    });
  expect(outside.map((c) => c.code)).toEqual([]);
});
test('同じコードの形はすべてその国のもの: 大陸・名前・状態・highlight をそろえ、目印は1つまで', () => {
  for (const view of [
    { kind: 'world' },
    { kind: 'continent', continent: 'oceania' },
    { kind: 'continent', continent: 'europe' },
  ] as MapView[]) {
    const m = buildMap(view, { written: new Map([['AU', 'オーストラリア']]), highlight: 'AU' });
    const members = new Set(loadMapCountries().filter((c) => c.member).map((c) => c.code));
    expect(m.shapes.filter((s) => members.has(s.code) && s.continent === null)).toEqual([]);
    const au = m.shapes.filter((s) => s.code === 'AU');
    if (view.kind !== 'continent' || view.continent === 'oceania') expect(au.length).toBeGreaterThan(0);
    expect(new Set(au.map((s) => `${s.state}|${s.name}|${s.continent}|${s.highlighted}`)).size).toBeLessThanOrEqual(1);
    const codes = m.markers.map((k) => k.code);
    expect(codes.length).toBe(new Set(codes).size);
  }
});
test('世界地図は幅 1000、パスの座標は小数1桁まで', () => {
  const m = buildMap({ kind: 'world' }, { written });
  expect(m.width).toBe(1000);
  expect(m.shapes.every((s) => !/\d\.\d{2}/.test(s.d))).toBe(true);
  expect(m.graticule).not.toBe('');
});
