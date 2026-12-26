import { describe, expect, test } from 'vitest';
import { compareCountries, sortKey } from '../../src/lib/sort';
import { countrySchema } from '../../src/lib/schema';

const base = { code: 'JP', continent: 'asia', adopted: '1999年', flag: '/flags/jp.svg', sources: [{ title: 't', url: 'https://example.com' }] };

describe('sortKey', () => {
  test('kana があればそれを使い、なければ name を使う', () => {
    expect(sortKey({ name: '日本', kana: 'ニホン' })).toBe('ニホン');
    expect(sortKey({ name: 'トルコ' })).toBe('トルコ');
  });
});

describe('compareCountries', () => {
  test('漢字の国名も読みで五十音順に並ぶ（日本 は トルコ と ネパール の間）', () => {
    const list = [{ name: 'ネパール' }, { name: '日本', kana: 'ニホン' }, { name: 'トルコ' }, { name: 'アフガニスタン' }];
    expect(list.sort(compareCountries).map((c) => c.name)).toEqual(['アフガニスタン', 'トルコ', '日本', 'ネパール']);
  });
  test('南アフリカ共和国 は マリ共和国 と モーリシャス の間', () => {
    const list = [{ name: 'モーリシャス' }, { name: '南アフリカ共和国', kana: 'ミナミアフリカキョウワコク' }, { name: 'マリ共和国' }];
    expect(list.sort(compareCountries).map((c) => c.name)).toEqual(['マリ共和国', '南アフリカ共和国', 'モーリシャス']);
  });
});

describe('countrySchema の kana', () => {
  test('カタカナで始まる国名は kana がなくてよい', () => {
    expect(countrySchema.safeParse({ ...base, name: 'トルコ' }).success).toBe(true);
  });
  test('途中に漢字がある国名も kana が要る（タイ王国 は 大韓民国 より前に並ぶべきなので）', () => {
    expect(countrySchema.safeParse({ ...base, name: 'タイ王国' }).success).toBe(false);
    expect(countrySchema.safeParse({ ...base, name: 'タイ王国', kana: 'タイオウコク' }).success).toBe(true);
  });
  test('漢字で始まる国名は kana が要る', () => {
    expect(countrySchema.safeParse({ ...base, name: '日本' }).success).toBe(false);
    expect(countrySchema.safeParse({ ...base, name: '日本', kana: 'ニホン' }).success).toBe(true);
  });
  test('kana はカタカナだけ', () => {
    expect(countrySchema.safeParse({ ...base, name: '日本', kana: 'にほん' }).success).toBe(false);
  });
});
