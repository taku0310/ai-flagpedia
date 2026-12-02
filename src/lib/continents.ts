export const CONTINENTS = [
  { id: 'asia', name: 'アジア' },
  { id: 'europe', name: 'ヨーロッパ' },
  { id: 'africa', name: 'アフリカ' },
  { id: 'north-america', name: '北アメリカ' },
  { id: 'south-america', name: '南アメリカ' },
  { id: 'oceania', name: 'オセアニア' },
] as const;

export type ContinentId = (typeof CONTINENTS)[number]['id'];

export const CONTINENT_IDS = CONTINENTS.map((c) => c.id) as [ContinentId, ...ContinentId[]];
