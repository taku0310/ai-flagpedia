import { geoContains } from 'd3-geo';
import { expect, test } from 'vitest';
import { continentOf } from '../../src/lib/map/continent';
import { loadMapCountries, mapCountryByCode } from '../../src/lib/map/data';
import { UN_MEMBERS } from '../../src/lib/un-members';
import { checkCountryAgainstMap } from '../../src/lib/validate';

test('continentOf: UN M49 の6大陸に振り分ける', () => {
  expect(continentOf('Europe', 'Eastern Europe')).toBe('europe');
  expect(continentOf('Asia', 'Western Asia')).toBe('asia');
  expect(continentOf('Africa', 'Northern Africa')).toBe('africa');
  expect(continentOf('Americas', 'South America')).toBe('south-america');
  expect(continentOf('Americas', 'Central America')).toBe('north-america');
  expect(continentOf('Americas', 'Caribbean')).toBe('north-america');
  expect(continentOf('Americas', 'Northern America')).toBe('north-america');
  expect(continentOf('Oceania', 'Polynesia')).toBe('oceania');
  expect(continentOf('Antarctica', 'Antarctica')).toBeNull();
});
test('UN_MEMBERS は重複のない193件で、台湾・コソボ・パレスチナ・バチカンを含まない', () => {
  expect(new Set(UN_MEMBERS).size).toBe(193);
  for (const c of ['TW', 'XK', 'PS', 'VA']) expect(UN_MEMBERS).not.toContain(c);
  for (const c of ['JP', 'DK', 'SS', 'TV', 'MC']) expect(UN_MEMBERS).toContain(c);
});
test('加盟国193か国がすべて地図データにあり、member が true', () => {
  const missing = UN_MEMBERS.filter((c) => mapCountryByCode(c)?.member !== true);
  expect(missing).toEqual([]);
});
test('加盟国でない形は member が false', () => {
  expect(loadMapCountries().filter((c) => c.member && !UN_MEMBERS.includes(c.code!))).toEqual([]);
});
test('地図データの大陸が UN M49 のとおり', () => {
  expect(mapCountryByCode('RU')?.continent).toBe('europe');
  expect(mapCountryByCode('TR')?.continent).toBe('asia');
  expect(mapCountryByCode('EG')?.continent).toBe('africa');
  expect(mapCountryByCode('FR')?.continent).toBe('europe');
  expect(mapCountryByCode('NO')?.continent).toBe('europe');
});
test('係争地は標準版: 北方領土を含む形はロシア', () => {
  // 択捉島（東経148.25度、北緯45.25度。元データでも簡略化後でもロシアの形の中にある）
  expect(geoContains(mapCountryByCode('RU')!.geometry, [148.25, 45.25])).toBe(true);
  expect(geoContains(mapCountryByCode('JP')!.geometry, [148.25, 45.25])).toBe(false);
});
test('checkCountryAgainstMap: 地図にないコードと大陸の食い違いを落とす', () => {
  expect(checkCountryAgainstMap('DK', 'europe')).toEqual([]);
  expect(checkCountryAgainstMap('DK', 'asia')).toEqual(['continent: asia が地図データの大陸 europe と合わない']);
  expect(checkCountryAgainstMap('ZZ', 'europe')).toEqual(['code: ZZ が地図データにない']);
});
