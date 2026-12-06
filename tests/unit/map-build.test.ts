import { expect, test } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';
import { buildMap, compactPath, LOCATOR_RING_MAX_AREA, LOCATOR_RING_MIN_R, projectedCentroid, type MapModel, type MapView } from '../../src/lib/map/build';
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
test('位置の地図の輪: 小さな国を highlight すると、その国を囲む輪が付く', () => {
  const view: MapView = { kind: 'continent', continent: 'oceania' };
  for (const code of ['FJ', 'TO']) {
    const m = buildMap(view, { written, highlight: code });
    const [cx, cy] = centroidIn(view, m, code);
    expect(m.ring, code).toBeDefined();
    expect(Math.hypot(m.ring!.x - cx, m.ring!.y - cy), code).toBeLessThan(1);
    expect(m.ring!.r, code).toBeGreaterThanOrEqual(LOCATOR_RING_MIN_R);
  }
});
test('位置の地図の輪: 大きな国や highlight なしでは付かない', () => {
  const view: MapView = { kind: 'continent', continent: 'oceania' };
  expect(buildMap(view, { written, highlight: 'AU' }).ring).toBeUndefined();
  expect(buildMap(view, { written }).ring).toBeUndefined();
  expect(LOCATOR_RING_MAX_AREA).toBeGreaterThan(0);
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
test('世界地図は幅 1000、パスの座標はすべて整数', () => {
  const m = buildMap({ kind: 'world' }, { written });
  expect(m.width).toBe(1000);
  expect(m.shapes.every((s) => !/\./.test(s.d))).toBe(true);
  expect(m.graticule).not.toBe('');
});
test('大陸地図のパスの座標は小数1桁まで', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written });
  expect(m.shapes.length).toBeGreaterThan(0);
  expect(m.shapes.every((s) => !/\d\.\d{2}/.test(s.d))).toBe(true);
});
test('世界: 目印は付けない（トップは大陸単位で反応する）', () => {
  expect(buildMap({ kind: 'world' }, { written }).markers).toHaveLength(0);
});
test('世界: d と経緯線の長さの合計が 90,000 文字以下', () => {
  const m = buildMap({ kind: 'world' }, { written });
  const total = m.shapes.reduce((sum, s) => sum + s.d.length, 0) + m.graticule.length;
  expect(total).toBeLessThanOrEqual(90_000);
});
test('世界: 小さな部分を省いても、加盟国はすべて形が1つ以上残る', () => {
  const m = buildMap({ kind: 'world' }, { written });
  const drawn = new Set(m.shapes.filter((s) => s.d !== '').map((s) => s.code));
  const missing = loadMapCountries()
    .filter((c) => c.member && !drawn.has(c.code))
    .map((c) => c.code);
  expect(missing).toEqual([]);
});
test('compactPath: 整数座標のパスを、同じ点の重なりを除いた相対座標に書き換える', () => {
  expect(compactPath('M1,2L3,4L3,4L2,6ZM10,10L11,10Z')).toBe('M1,2l2,2-1,2zM10,10l1,0z');
  expect(compactPath('')).toBe('');
});
