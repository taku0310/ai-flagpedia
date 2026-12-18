/**
 * ブラウザでの検査（Playwright）。ビルド済みの dist/ を astro preview で開き、実際に操作して確かめる。
 * 先に npm run build と `npx playwright install chromium --only-shell` が要る。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { CONTINENTS } from '../../src/lib/continents';
import { buildMap } from '../../src/lib/map/build';
import { mapCountryByCode } from '../../src/lib/map/data';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

const PORT = 4330;
const ORIGIN = `http://localhost:${PORT}`;
const BASE = '/ai-flagpedia';
const HI = 'rgb(255, 230, 109)'; // --hi #FFE66D
/** 目印の色は 0.15 秒かけて変わるので、読む前に待つ */
const AFTER_TRANSITION = 300;

const dist = (p = '') => fileURLToPath(new URL(`../../dist/${p}`, import.meta.url));
const continents = existsSync(dist())
  ? readdirSync(dist(), { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'countries' && existsSync(dist(`${d.name}/index.html`)))
      .map((d) => d.name)
  : [];
const countries = existsSync(dist('countries')) ? readdirSync(dist('countries')).sort() : [];
const allPages = ['/', ...continents.map((c) => `/${c}/`), ...countries.map((c) => `/countries/${c}/`)];
const has = (code: string) => countries.includes(code);

// astro 7 のプレビューは裏で動き続けるので、--background で起動して stop で止める
const astroPreview = (...args: string[]) =>
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', ...args], { stdio: 'ignore' });

let browser: Browser;

beforeAll(async () => {
  expect(existsSync(dist('index.html')), 'dist/ がない。先に npm run build を実行する').toBe(true);
  astroPreview('--background', '--port', String(PORT));
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${ORIGIN}${BASE}/`)).ok) break;
    } catch {
      // まだ立ち上がっていない
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  astroPreview('stop');
});

const url = (p: string) => `${ORIGIN}${BASE}${p}`;
// Google Fonts（外部）は止めて空の CSS を返す。日本語のフォントは文字ごとに細かく分かれて配信されるため、
// ページの文字が増えると外部へのリクエストが何十件も続き、networkidle まで外部の回線の速さ次第で長く待たされる。
// この検査で確かめたいのは自分のサイトのエラー・リンク・画像なので、フォントの見た目は問わない
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
async function newContext(options: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext(options);
  await context.route(FONTS, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  return context;
}
async function newPage(options: Parameters<Browser['newContext']>[0] = {}) {
  return (await newContext(options)).newPage();
}
const hotCodes = (page: Page) =>
  page.evaluate(() => [...new Set([...document.querySelectorAll<HTMLElement>('.is-hot')].map((e) => e.dataset.code))]);

// 全ページを回る検査は、国が増えるほど長くなる。1ページ2秒を目安にし、最低でもほかの検査と同じ 120 秒
const ALL_PAGES_TIMEOUT = Math.max(120_000, allPages.length * 2_000);

describe.each([
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
])('全ページ（幅 $width）', (viewport) => {
  test('JS のエラー・4xx/5xx・読めない画像・横のはみ出しがない。内部リンクはすべて base 付きで開ける', async () => {
    const context = await newContext({ viewport });
    const page = await context.newPage();
    const problems: string[] = [];
    const links = new Set<string>();
    let current = '';
    page.on('pageerror', (e) => problems.push(`${current}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`${current}: ${m.text()}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${current}: ${r.status()} ${r.url()}`));
    for (const p of allPages) {
      current = p;
      await page.goto(url(p), { waitUntil: 'networkidle' });
      const info = await page.evaluate(async () => {
        // loading="lazy" の画像も読ませる
        for (const img of document.images) img.loading = 'eager';
        await Promise.all(
          [...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))),
        );
        return {
          broken: [...document.images].filter((i) => i.naturalWidth === 0).map((i) => i.src),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? ''),
        };
      });
      for (const src of info.broken) problems.push(`${p}: 読めない画像 ${src}`);
      if (info.overflow > 0) problems.push(`${p}: 横に ${info.overflow}px はみ出す`);
      for (const h of info.links) if (h.startsWith('/')) links.add(h);
    }
    for (const h of links) {
      if (!h.startsWith(`${BASE}/`)) problems.push(`base のないリンク ${h}`);
      else if (!(await fetch(ORIGIN + h)).ok) problems.push(`開けないリンク ${h}`);
    }
    await context.close();
    expect(problems).toEqual([]);
  }, ALL_PAGES_TIMEOUT);
});

describe('トップ', () => {
  test('地図の大陸に乗せると大陸名が出て、押すと大陸ページへ移る', async () => {
    const page = await newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url('/'));
    const europe = page.locator('svg a[aria-label="ヨーロッパ"]');
    // ドイツの真ん中を使う（フランスは仏領ギアナまで含み、枠の真ん中が海になる）
    const box = (await europe.locator('path[data-code="DE"]').boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(center.x, center.y);
    await page.waitForTimeout(AFTER_TRANSITION);
    expect(await europe.locator('.continent-name').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    await Promise.all([page.waitForURL(`**${BASE}/europe/`), page.mouse.click(center.x, center.y)]);
    await page.close();
  });

  test('キーボードだけで トップ → 大陸 → 国 に移れる', async () => {
    const code = countries.find((c) => mapCountryByCode(c.toUpperCase())?.continent);
    if (!code) return;
    const continent = mapCountryByCode(code.toUpperCase())!.continent!;
    const page = await newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url('/'));
    const tabTo = async (suffix: string) => {
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate((s) => document.activeElement?.getAttribute('href')?.endsWith(s), suffix)) return;
      }
      throw new Error(`Tab で ${suffix} に届かない`);
    };
    await tabTo(`/${continent}/`);
    await Promise.all([page.waitForURL(`**${BASE}/${continent}/`), page.keyboard.press('Enter')]);
    await tabTo(`/countries/${code}/`);
    await Promise.all([page.waitForURL(`**${BASE}/countries/${code}/`), page.keyboard.press('Enter')]);
    await page.close();
  });
});

describe('大陸ページ', () => {
  test.skipIf(!has('to') || !has('au'))('オセアニア: タイル ↔ 地図の連動、灰色の形、目印、戻る', async () => {
    const page = await newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url('/oceania/'));

    // タイルに乗せると、地図のその国だけが黄色になる
    const tiles = await page.locator('li[data-code]').evaluateAll((ls) => ls.map((l) => (l as HTMLElement).dataset.code!));
    expect(tiles.length).toBeGreaterThan(0);
    const wrong: string[] = [];
    for (const code of tiles) {
      await page.locator(`li[data-code="${code}"] img`).hover();
      await page.waitForTimeout(AFTER_TRANSITION);
      const hot = await hotCodes(page);
      const fills = await page.evaluate(
        (c) => [...document.querySelectorAll(`svg [data-code="${c}"]`)].map((e) => getComputedStyle(e).fill),
        code,
      );
      if (hot.join() !== code || fills.length === 0 || fills.some((f) => f !== HI)) wrong.push(`${code}: ${hot} ${fills}`);
    }
    expect(wrong).toEqual([]);

    // 離れると消える
    await page.mouse.move(5, 5);
    expect(await hotCodes(page)).toEqual([]);

    // 地図の国に乗せるとタイルも光る
    await page.locator('svg a.country path[data-code="AU"]').first().hover({ force: true });
    expect(await page.locator('li[data-code="AU"]').evaluate((e) => e.classList.contains('is-hot'))).toBe(true);

    // 灰色の形（インドネシア＝アジア）に乗せても光らない
    await page.mouse.move(5, 5);
    await page.locator('svg path[data-code="ID"]').first().hover({ force: true });
    expect(await hotCodes(page)).toEqual([]);

    // キーボードでタイルにフォーカスすると地図が光り、輪郭が見える
    await page.mouse.move(5, 5);
    const tile = page.locator('li[data-code="TO"] a');
    await tile.focus();
    expect(await hotCodes(page)).toEqual(['TO']);
    expect(await tile.evaluate((a) => getComputedStyle(a).outlineStyle)).not.toBe('none');

    // 目印のある国は目印だけがリンク。押すと国のページへ、戻ると光が残っていない
    await page.locator('body').focus();
    const marker = page.locator('svg a.country circle[data-code="TO"]');
    expect(await marker.count()).toBe(1);
    expect(await page.locator('svg a.country path[data-code="TO"]').count()).toBe(0);
    await Promise.all([page.waitForURL(`**${BASE}/countries/to/`), marker.click({ force: true })]);
    await page.goBack();
    await page.waitForTimeout(200);
    expect(await hotCodes(page)).toEqual([]);
    await page.close();
  });

  // 本文がない国が残っている大陸のページで確かめる（大陸ごとに国がそろうと、その大陸には pending がなくなる）
  const pendingContinent = CONTINENTS.map((c) => c.id).find((continent) =>
    buildMap({ kind: 'continent', continent }, { written: new Map(countries.map((c) => [c.toUpperCase(), c])) }).shapes.some(
      (s) => s.state === 'pending',
    ),
  );
  test.skipIf(!pendingContinent)('本文がない国は地図で押せない', async () => {
    const page = await newPage();
    await page.goto(url(`/${pendingContinent}/`));
    const pending = await page.locator('svg [data-state="pending"]').count();
    const pendingInLink = await page.locator('svg a [data-state="pending"]').count();
    expect(pending).toBeGreaterThan(0);
    expect(pendingInLink).toBe(0);
    await page.close();
  });

  test('動きを減らす設定では、地図とタイルのアニメーションが止まる', async () => {
    const context = await newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(url('/oceania/'));
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll('svg a > *, svg .marker, li[data-code] a, li[data-code] img')]
        .map((e) => getComputedStyle(e).transitionDuration)
        .filter((d) => d.split(',').some((x) => parseFloat(x) > 0)),
    );
    expect(moving).toEqual([]);
    await context.close();
  });
});

describe.each([1280, 375])('国のページ（幅 %i）', (width) => {
  test('国名が先頭・国旗が見える大きさ・位置の地図でその国が黄色・小さな国だけ輪で囲む', async () => {
    const page = await newPage({ viewport: { width, height: 800 } });
    const problems: string[] = [];
    for (const c of countries) {
      const country = mapCountryByCode(c.toUpperCase());
      if (!country?.continent) {
        problems.push(`${c}: 地図データにない`);
        continue;
      }
      const ringExpected =
        buildMap({ kind: 'continent', continent: country.continent }, { written: new Map(), highlight: c.toUpperCase() })
          .ring !== undefined;
      await page.goto(url(`/countries/${c}/`));
      const r = await page.evaluate((code) => {
        const flag = document.querySelector('main img, img');
        const fb = flag?.getBoundingClientRect();
        const ring = document.querySelector('.locator .locator-ring');
        return {
          flag: fb ? [Math.round(fb.width), Math.round(fb.height)] : null,
          fills: [...document.querySelectorAll(`.locator [data-code="${code}"][data-highlighted]`)].map(
            (e) => getComputedStyle(e).fill,
          ),
          ring: ring ? getComputedStyle(ring).stroke : null,
          locatorWidth: Math.round(document.querySelector('.locator')?.getBoundingClientRect().width ?? 0),
          nameFirst: !!(
            flag && document.querySelector('h1')!.compareDocumentPosition(flag) & Node.DOCUMENT_POSITION_FOLLOWING
          ),
        };
      }, c.toUpperCase());
      if (!r.flag || r.flag[0] < 150 || r.flag[1] < 80) problems.push(`${c}: 国旗が小さい ${r.flag}`);
      if (r.fills.length === 0 || r.fills.some((f) => f !== HI)) problems.push(`${c}: 位置の地図の色 ${r.fills}`);
      if ((r.ring !== null) !== ringExpected) problems.push(`${c}: 輪 ${r.ring !== null}（期待 ${ringExpected}）`);
      if (r.ring !== null && r.ring !== HI) problems.push(`${c}: 輪の色 ${r.ring}`);
      if (r.locatorWidth < 200) problems.push(`${c}: 位置の地図が狭い ${r.locatorWidth}px`);
      if (!r.nameFirst) problems.push(`${c}: 国名が国旗より後`);
    }
    await page.close();
    expect(problems).toEqual([]);
  });
});
