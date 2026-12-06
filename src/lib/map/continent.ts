import type { ContinentId } from '../continents';

/**
 * Natural Earth の REGION_UN / SUBREGION（UN M49）を、このアプリの6大陸に振り分ける。
 * 南極と公海の島々は大陸に入れず null を返す。
 */
export function continentOf(regionUn: string, subregion: string): ContinentId | null {
  if (subregion.startsWith('Seven seas')) return null;
  switch (regionUn) {
    case 'Europe':
      return 'europe';
    case 'Asia':
      return 'asia';
    case 'Africa':
      return 'africa';
    case 'Oceania':
      return 'oceania';
    case 'Americas':
      return subregion === 'South America' ? 'south-america' : 'north-america';
    default:
      return null;
  }
}
