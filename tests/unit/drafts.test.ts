import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { checkCountryFile } from '../../src/lib/validate';

// 未確認の下書き（docs/content-drafts/<大陸>/<code>.md）も、国のファイルと同じ形をそろえておく。
// 国旗の画像はまだ取り込んでいないので、画像の有無だけは問わない。
const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const draftsDir = root('docs/content-drafts');
const files = readdirSync(draftsDir, { recursive: true, encoding: 'utf-8' })
  .filter((f) => f.endsWith('.md') && f.includes('/'))
  .map((f) => `${draftsDir}/${f}`);

test('下書きが国のファイルと同じ必須項目・見出し・出典をそろえている（画像は問わない）', () => {
  expect(files.length).toBeGreaterThan(0);
  const errors = files
    .flatMap((f) => checkCountryFile(f, root('public')))
    .filter((e) => !/: flag: \/flags\/[a-z]{2}\.svg が .* にない$/.test(e));
  expect(errors).toEqual([]);
});
