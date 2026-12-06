import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import matter from 'gray-matter';
import type { ContinentId } from '../../src/lib/continents';
import { checkCountryAgainstMap, checkCountryFile } from '../../src/lib/validate';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const countriesDir = root('src/content/countries');
const files = readdirSync(countriesDir).filter((f) => f.endsWith('.md'));

// 国が0件でも通る（本文は計画の Task 5 で入る）
test('すべての国のファイルが必須項目・見出し・出典・画像をそろえている', () => {
  const errors = files.flatMap((f) => checkCountryFile(`${countriesDir}/${f}`, root('public')));
  expect(errors).toEqual([]);
});

test('すべての国の code と continent が地図データと合っている', () => {
  const errors = files.flatMap((f) => {
    const { data } = matter(readFileSync(`${countriesDir}/${f}`, 'utf-8'));
    if (typeof data.code !== 'string' || typeof data.continent !== 'string') {
      return [`${f}: code と continent が文字列でない`];
    }
    return checkCountryAgainstMap(data.code, data.continent as ContinentId).map((e) => `${f}: ${e}`);
  });
  expect(errors).toEqual([]);
});
