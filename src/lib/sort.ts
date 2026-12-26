/** 国を五十音順に並べるための道具。漢字で始まる国名は frontmatter の kana（カタカナの読み）で並べる。 */
const collator = new Intl.Collator('ja');

export interface Sortable {
  name: string;
  kana?: string;
}

export const sortKey = (c: Sortable): string => c.kana ?? c.name;

export const compareCountries = (a: Sortable, b: Sortable): number => collator.compare(sortKey(a), sortKey(b));
