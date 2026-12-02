import { getCollection, type CollectionEntry } from 'astro:content';
import type { ContinentId } from './continents';

const collator = new Intl.Collator('ja');

/** 大陸の国を五十音順で返す。 */
export async function countriesOf(continent: ContinentId): Promise<CollectionEntry<'countries'>[]> {
  const all = await getCollection('countries', (c) => c.data.continent === continent);
  return all.sort((a, b) => collator.compare(a.data.name, b.data.name));
}
