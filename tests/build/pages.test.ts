import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';

const dist = (p = '') => fileURLToPath(new URL(`../../dist/${p}`, import.meta.url));
const html = (p: string) => readFileSync(dist(p), 'utf-8');

function htmlFiles(dir = dist()): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? htmlFiles(`${dir}/${e.name}`) : e.name.endsWith('.html') ? [`${dir}/${e.name}`] : [],
  );
}

const countryDir = dist('countries');
const countryCodes = existsSync(countryDir) ? readdirSync(countryDir) : [];

test('dist/ がある（先に npm run build を実行する）', () => {
  expect(existsSync(dist('index.html'))).toBe(true);
});

test('トップに6大陸すべてへのリンクがある', () => {
  const top = html('index.html');
  for (const c of CONTINENTS) expect(top).toContain(`href="/ai-flagpedia/${c.id}/"`);
});

test('トップに世界地図があり、地図から6大陸へ移れる', () => {
  const top = html('index.html');
  expect(top).toMatch(/<svg[^>]*role="group"[^>]*aria-label="世界地図"/);
  for (const c of CONTINENTS) expect(top).toMatch(new RegExp(`<a[^>]*href="/ai-flagpedia/${c.id}/"[^>]*aria-label="${c.name}"`));
});
test('トップに大陸のボタンも6つある（地図を使わなくても選べる）', () => {
  const top = html('index.html');
  for (const c of CONTINENTS) expect(top).toMatch(new RegExp(`<a[^>]*href="/ai-flagpedia/${c.id}/"[^>]*>\\s*${c.name}\\s*</a>`));
});
test('Zen Maru Gothic を読み込む', () => {
  expect(html('index.html')).toContain('family=Zen+Maru+Gothic');
});

test('国のない大陸は「準備中」と出る', () => {
  // 第1段階はヨーロッパだけ。アジアには国がない
  expect(html('asia/index.html')).toContain('準備中');
});

test('すべての href と src が /ai-flagpedia/ で始まる（外部リンクとページ内リンクを除く）', () => {
  const bad: string[] = [];
  for (const f of htmlFiles()) {
    for (const m of readFileSync(f, 'utf-8').matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      const v = m[1];
      if (/^https?:\/\//.test(v) || v.startsWith('#') || v.startsWith('/ai-flagpedia/')) continue;
      bad.push(`${f}: ${v}`);
    }
  }
  expect(bad).toEqual([]);
});

describe.skipIf(countryCodes.length === 0)('国のページ', () => {
  test('3つの見出しと出典がある', () => {
    for (const code of countryCodes) {
      const page = html(`countries/${code}/index.html`);
      for (const h of ['経緯', 'デザインの意味', '政治・歴史の背景']) expect(page, code).toMatch(new RegExp(`<h2[^>]*>${h}</h2>`));
      expect(page, code).toContain('出典');
    }
  });

  test('大陸ページの国が五十音順', () => {
    // 国のある大陸ページをすべて調べる（どの大陸から国が入るかは決めない）
    const lists = CONTINENTS.map((c) =>
      [...html(`${c.id}/index.html`).matchAll(/data-country-name="([^"]+)"/g)].map((m) => m[1]),
    ).filter((names) => names.length > 0);
    expect(lists.length).toBeGreaterThan(0);
    for (const names of lists) expect(names).toEqual([...names].sort(new Intl.Collator('ja').compare));
  });
});
