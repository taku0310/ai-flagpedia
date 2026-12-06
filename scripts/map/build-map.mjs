// Natural Earth 1:50m の GeoJSON を簡略化し、src/data/map/countries.json に書き出す。
// 使い方: npm run map:build（.cache/natural-earth/ に元ファイルを置いておく。手順は src/data/map/SOURCES.md）
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { geoArea } from 'd3-geo';
import mapshaper from 'mapshaper';
import { continentOf } from '../../src/lib/map/continent.ts';
import { UN_MEMBERS } from '../../src/lib/un-members.ts';

const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const input = root('.cache/natural-earth/ne_50m_admin_0_countries.geojson');
const output = root('src/data/map/countries.json');

const commands = [
  '-i in.geojson',
  '-simplify 15% keep-shapes',
  '-o out.geojson precision=0.01 format=geojson',
].join(' ');
const result = await mapshaper.applyCommands(commands, { 'in.geojson': readFileSync(input) });
const collection = JSON.parse(result['out.geojson'].toString());

// mapshaper は外環の向きを RFC 7946（反時計回り）にそろえるが、d3-geo は時計回りを前提にする。
// d3 で面積が半球より大きくなる（内と外が逆転する）ポリゴンは、環の向きを逆にする。
function rewind(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const fixed = polygons.map((rings) =>
    geoArea({ type: 'Polygon', coordinates: rings }) > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings,
  );
  return geometry.type === 'Polygon'
    ? { type: 'Polygon', coordinates: fixed[0] }
    : { type: 'MultiPolygon', coordinates: fixed };
}

const countries = collection.features
  .filter((f) => f.geometry)
  .map((f) => {
    const p = f.properties;
    const code = p.ISO_A2_EH === '-99' ? null : p.ISO_A2_EH;
    return {
      code,
      nameJa: p.NAME_JA,
      continent: continentOf(p.REGION_UN, p.SUBREGION),
      member: code !== null && UN_MEMBERS.includes(code),
      geometry: rewind(f.geometry),
    };
  });

mkdirSync(root('src/data/map'), { recursive: true });
writeFileSync(
  output,
  JSON.stringify({ source: 'Natural Earth 1:50m Admin 0 Countries v5.1.2', countries }) + '\n',
);
console.log(`${countries.length} 件を ${output} に書きました`);
