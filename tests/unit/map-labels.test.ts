import { expect, test } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';
import { buildMap } from '../../src/lib/map/build';
import { worldLabelPoints } from '../../src/lib/map/labels';

test('世界地図の大陸名の位置: 6大陸すべてが地図の枠の中にある', () => {
  const m = buildMap({ kind: 'world' }, { written: new Map() });
  const points = worldLabelPoints();
  for (const c of CONTINENTS) {
    const [x, y] = points[c.id];
    expect(x, c.id).toBeGreaterThan(0);
    expect(y, c.id).toBeGreaterThan(0);
    expect(x, c.id).toBeLessThan(m.width);
    expect(y, c.id).toBeLessThan(m.height);
  }
});
test('ヨーロッパの名前はロシアの東（シベリア）に寄らない', () => {
  const p = worldLabelPoints();
  expect(p.europe[0]).toBeLessThan(p.asia[0]);
});
