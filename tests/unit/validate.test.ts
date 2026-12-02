import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { checkBody, checkCountryFile } from '../../src/lib/validate';

const fixture = (p: string) => fileURLToPath(new URL(`./fixtures/${p}`, import.meta.url));
const publicDir = fixture('public');
const ALL = '## 経緯\nx\n## デザインの意味\nx\n## 政治・歴史の背景\nx';

describe('checkBody', () => {
  test('見出しがそろっていれば問題なし', () => {
    expect(checkBody(ALL)).toEqual([]);
  });
  test('前後の空白は許す', () => {
    expect(checkBody('##  経緯 \nx\n## デザインの意味\nx\n## 政治・歴史の背景\nx')).toEqual([]);
  });
  test('欠けた見出しと階層違いは落とす', () => {
    expect(checkBody('### 経緯\n## デザインの意味\n')).toHaveLength(2);
  });
  test('見出しでない行の中の語は見出しと数えない', () => {
    expect(checkBody('経緯\nデザインの意味\n政治・歴史の背景')).toHaveLength(3);
  });
});

describe('checkCountryFile', () => {
  test('正しいファイルは問題なし', () => {
    expect(checkCountryFile(fixture('ok/dk.md'), publicDir)).toEqual([]);
  });
  test.each([
    ['empty-sources/dk.md', 'sources'],
    ['bad-url/dk.md', 'sources'],
    ['empty-title/dk.md', 'sources'],
    ['code-mismatch/xx.md', 'code'],
    ['no-image/dk.md', 'flag'],
    ['bad-continent/dk.md', 'continent'],
  ])('%s は %s の問題として落とす', (file, field) => {
    const errors = checkCountryFile(fixture(file), publicDir);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('\n')).toContain(field);
  });
  test('形は正しいが存在しない画像を落とす', () => {
    expect(checkCountryFile(fixture('no-image/dk.md'), publicDir).join('\n')).toContain('/flags/zz.svg が');
  });
});
