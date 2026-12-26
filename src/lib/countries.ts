import { getCollection, type CollectionEntry } from 'astro:content';
import type { ContinentId } from './continents';
import { compareCountries } from './sort';

/** 大陸の国を五十音順（漢字の国名は kana の読み）で返す。 */
export async function countriesOf(continent: ContinentId): Promise<CollectionEntry<'countries'>[]> {
  const all = await getCollection('countries', (c) => c.data.continent === continent);
  return all.sort((a, b) => compareCountries(a.data, b.data));
}

/** 本文がある国（全大陸）のコード → name。地図で押せる国を決めるのに使う。 */
export async function writtenMap(): Promise<Map<string, string>> {
  const all = await getCollection('countries');
  return new Map(all.map((c) => [c.data.code, c.data.name]));
}
