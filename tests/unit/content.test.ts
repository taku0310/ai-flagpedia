import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { checkCountryFile } from '../../src/lib/validate';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const countriesDir = root('src/content/countries');
const files = readdirSync(countriesDir).filter((f) => f.endsWith('.md'));

// 国が0件でも通る（本文は計画の Task 5 で入る）
test('すべての国のファイルが必須項目・見出し・出典・画像をそろえている', () => {
  const errors = files.flatMap((f) => checkCountryFile(`${countriesDir}/${f}`, root('public')));
  expect(errors).toEqual([]);
});
