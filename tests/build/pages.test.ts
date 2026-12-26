import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';
import { UN_MEMBERS } from '../../src/lib/un-members';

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

test('すべての HTML が 150KB 以下', () => {
  const heavy = htmlFiles().filter((f) => statSync(f).size > 150 * 1024);
  expect(heavy).toEqual([]);
});

test.each(CONTINENTS.map((c) => [c.id]))('%s: 国のページへのリンクがないときだけ「準備中」と出る', (id) => {
  // 国が増えると「国のない大陸」はなくなるので、大陸を決め打ちしない
  const page = html(`${id}/index.html`);
  expect(page.includes('準備中')).toBe(!page.includes('href="/ai-flagpedia/countries/'));
});

test.each(CONTINENTS.map((c) => [c.id, c.name]))('%s の大陸ページに拡大地図がある', (id, name) => {
  expect(html(`${id}/index.html`)).toMatch(new RegExp(`<svg[^>]*role="group"[^>]*aria-label="${name}の地図"`));
});

test('国連加盟国193か国すべてに国のページがある', () => {
  expect(UN_MEMBERS).toHaveLength(193);
  const missing = UN_MEMBERS.filter((code) => !existsSync(dist(`countries/${code.toLowerCase()}/index.html`)));
  expect(missing).toEqual([]);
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

  test('国のページに、その国を光らせた位置の地図がある', () => {
    for (const code of countryCodes) {
      const page = html(`countries/${code}/index.html`);
      expect(page, code).toMatch(/<svg[^>]*role="img"[^>]*aria-label="[^"]+の場所"/);
      expect(page, code).toMatch(new RegExp(`data-code="${code.toUpperCase()}"[^>]*data-highlighted`));
    }
  });

  test('小さな島国（フィジー）の位置の地図には、その国を囲む輪がある', () => {
    if (!countryCodes.includes('fj')) return;
    expect(html('countries/fj/index.html')).toMatch(/<circle[^>]*class="[^"]*locator-ring/);
  });

  test('大陸ページの地図で押せるのは本文がある国だけで、すべての国にタイルもある', () => {
    for (const c of CONTINENTS) {
      const page = html(`${c.id}/index.html`);
      const mapLinks = [...page.matchAll(/<a[^>]*href="\/ai-flagpedia\/countries\/([a-z]{2})\/"[^>]*data-in-map/g)].map((m) => m[1]);
      const tiles = [...page.matchAll(/<li[^>]*data-code="([A-Z]{2})"/g)].map((m) => m[1].toLowerCase());
      expect(new Set(mapLinks)).toEqual(new Set(tiles));
      for (const code of tiles) expect(countryCodes).toContain(code);
    }
  });

  test('大陸ページの地図で、押せない灰色の形（inert）はリンクの中になく、国ごとのリンクは1つだけ', () => {
    for (const c of CONTINENTS) {
      const page = html(`${c.id}/index.html`);
      const svg = page.match(/<svg[^>]*class="[^"]*map-svg[\s\S]*?<\/svg>/)?.[0] ?? '';
      expect(svg).not.toBe('');
      // <a>…</a> の中に data-state="inert" の要素がない
      for (const a of svg.matchAll(/<a\b[\s\S]*?<\/a>/g)) expect(a[0]).not.toContain('data-state="inert"');
      const hrefs = [...svg.matchAll(/<a[^>]*href="\/ai-flagpedia\/countries\/([a-z]{2})\/"/g)].map((m) => m[1]);
      expect(hrefs.length).toBe(new Set(hrefs).size);
    }
  });

  test('大陸ページの国が五十音順', () => {
    // 国のある大陸ページをすべて調べる（どの大陸から国が入るかは決めない）
    const lists = CONTINENTS.map((c) =>
      [...html(`${c.id}/index.html`).matchAll(/data-country-name="([^"]+)"/g)].map((m) => m[1]),
    ).filter((names) => names.length > 0);
    expect(lists.length).toBeGreaterThan(0);
    // カタカナだけの国名どうしは、照合器の順と同じになる
    const katakana = /^[ァ-ヶー・]+$/;
    for (const names of lists) {
      const kana = names.filter((n) => katakana.test(n));
      expect(kana).toEqual([...kana].sort(new Intl.Collator('ja').compare));
    }
  });

  test.each([
    ['asia', 'トルコ', '日本', 'ネパール'],
    ['asia', 'タイ王国', '大韓民国', 'タジキスタン'],
    ['africa', 'マリ共和国', '南アフリカ共和国', 'モーリシャス'],
    ['africa', 'セーシェル', '赤道ギニア', 'セネガル'],
    ['europe', 'オランダ', '北マケドニア', 'ギリシャ'],
  ])('%s: 漢字の国名も読みで並ぶ（%s < %s < %s）', (id, before, name, after) => {
    const names = [...html(`${id}/index.html`).matchAll(/data-country-name="([^"]+)"/g)].map((m) => m[1]);
    const i = names.indexOf(name);
    expect(i, name).toBeGreaterThan(-1);
    expect(names.indexOf(before), before).toBeGreaterThan(-1);
    expect(names.indexOf(before)).toBeLessThan(i);
    expect(names.indexOf(after), after).toBeGreaterThan(i);
  });
});
