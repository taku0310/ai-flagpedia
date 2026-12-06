import type { ContinentId } from '../continents';
import data from '../../data/map/countries.json';

export type MapCountry = {
  /** ISO 3166-1 alpha-2（大文字）。Natural Earth で -99 のものは null。 */
  code: string | null;
  nameJa: string;
  continent: ContinentId | null;
  /** 国連加盟国か */
  member: boolean;
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
};

const countries = (data as { source: string; countries: MapCountry[] }).countries;

export function loadMapCountries(): MapCountry[] {
  return countries;
}

export function mapCountryByCode(code: string): MapCountry | undefined {
  return countries.find((c) => c.code === code);
}
