#!/usr/bin/env node
// ビルド済みのサイト（dist/）のスクリーンショットを、幅 1280 と 375 で撮って .cache/screenshots/ に保存する。
// 使い方: npm run screenshots                       （トップ・各大陸・国のページ1つ）
//         npm run screenshots -- /oceania/ /countries/fj/   （ページを指定。base の後ろのパス）
// 先に `npx playwright install chromium --only-shell` でブラウザを入れておくこと。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = '/ai-flagpedia';
const PORT = 4329;
const OUT = '.cache/screenshots';
const VIEWPORTS = [
  { name: '1280', width: 1280, height: 800 },
  { name: '375', width: 375, height: 812 },
];

/** 指定がなければ、dist/ にあるトップ・大陸のページと、国のページを1つ */
function defaultPages() {
  if (!existsSync('dist/index.html')) throw new Error('dist/ がありません。先に npm run build を実行してください');
  const sections = readdirSync('dist', { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'countries' && existsSync(join('dist', d.name, 'index.html')))
    .map((d) => `/${d.name}/`);
  const countries = existsSync('dist/countries') ? readdirSync('dist/countries').sort() : [];
  return ['/', ...sections.sort(), ...(countries.length ? [`/countries/${countries[0]}/`] : [])];
}

/** ファイル名: "/countries/fj/" → "countries-fj"、"/" → "top" */
const fileName = (page) => page.replace(/^\/|\/$/g, '').replaceAll('/', '-') || 'top';

async function waitForServer(url, timeoutMs = 30_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // まだ立ち上がっていない
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${url} が ${timeoutMs / 1000} 秒以内に応答しませんでした`);
}

const pages = process.argv.length > 2 ? process.argv.slice(2) : defaultPages();
// astro 7 のプレビューは裏で動き続けるサーバーとして起動する（起動したプロセスを止めても残る）。
// --background で起動し、終わったら `astro preview stop` で止める
const astro = (...args) =>
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', ...args], { stdio: 'ignore' });
astro('--background', '--port', String(PORT));
let browser;
try {
  await waitForServer(`http://localhost:${PORT}${BASE}/`);
  mkdirSync(OUT, { recursive: true });
  browser = await chromium.launch();
  for (const vp of VIEWPORTS) {
    // 人が見る画像なので 2 倍の解像度で撮る
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    for (const p of pages) {
      const url = `http://localhost:${PORT}${BASE}${p.startsWith('/') ? p : `/${p}`}`;
      const res = await page.goto(url, { waitUntil: 'networkidle' });
      if (!res?.ok()) throw new Error(`${url} を開けませんでした（${res?.status()}）`);
      await page.evaluate(() => document.fonts.ready);
      const file = join(OUT, `${fileName(p)}-${vp.name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(file);
    }
    await context.close();
  }
} finally {
  await browser?.close();
  astro('stop');
}
