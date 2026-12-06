# ai-flagpedia 第1段階（北欧5か国）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 北欧5か国の国旗のページを、検査つきの静的サイトとして GitHub Pages に公開し、あわせて個人開発ベースの初期設定と `/run-cycle` を一度通す。

**Architecture:** リポジトリの直下を Astro のプロジェクトにする。国ごとの Markdown（`src/content/countries/<code>.md`）を Content Collections で読み、frontmatter は zod のスキーマで、本文の見出し・画像の有無は Vitest の検査で確かめる。`main` への push で GitHub Actions がビルドして Pages に置く。

**Tech Stack:** Astro 5、TypeScript、zod（Astro 同梱）、gray-matter、Vitest、ESLint、Node.js 26（LTS）、GitHub Actions / Pages

**Spec:** `docs/superpowers/specs/2026-11-30-flagpedia-design.md`

## Global Constraints

- 文章はすべて日本語。本文は出典を読んだうえで自分の言葉で書く。出典の文章を書き写さない、ほぼ翻訳の要約にしない
- 各国の必須項目: frontmatter の `name` `code` `continent` `adopted` `flag` `sources`（1件以上、各 `title` と `url`）、本文の見出し `## 経緯` `## デザインの意味` `## 政治・歴史の背景`
- 大陸の id と表示名: `asia` アジア、`europe` ヨーロッパ、`africa` アフリカ、`north-america` 北アメリカ、`south-america` 南アメリカ、`oceania` オセアニア
- 第1段階の国: デンマーク `dk`、スウェーデン `se`、ノルウェー `no`、フィンランド `fi`、アイスランド `is`（すべて `europe`）
- 公開先: `https://taku0310.github.io/ai-flagpedia/`（Astro の `site` と `base: '/ai-flagpedia'`）
- `scripts/check.py --quick` は 60 秒以内に終わること（Stop hook の制限）
- 出典は実際に開いたページだけ。国旗の SVG は Wikimedia Commons から取り込み、ダウンロードの前にユーザーに許可を取る（ファイル名・取得元・サイズを示す）
- この計画の実装は、**作業ディレクトリを ai-flagpedia にした Claude Code のセッションで行う**。複製先の hook が実際に効くかを確かめるため（R1）。hook に止められたら、そのコマンドと理由を記録する

## Review Focus

1. **見出しの表記ゆれ**（`##経緯`、`## 経緯 `、`### 経緯`）。前後の空白は許し、`##` の階層違いと見出しの欠けは落とす。→ Task 2 `checkBody` のテスト
2. **`base` の付け忘れ**で、Pages 上でリンクや国旗の画像が 404 になる。→ Task 3 のビルド後テスト（すべての `href` と `src` が `/ai-flagpedia/` で始まる）
3. **国が1つもない大陸**（アジアなど）で、ビルドが落ちたり空白のページになったりする。→ Task 3 のビルド後テスト（`/ai-flagpedia/asia/` に「準備中」）
4. **出典の不備**（空の配列、`url` が http(s) でない、`title` が空）。→ Task 2 のスキーマのテスト
5. **ファイル名と `code` の食い違い、存在しない画像、大陸の綴り違い**。→ Task 2 `checkCountryFile` のテスト

---

### Task 1: 初期設定と、空のサイトでチェックを通す

**Files:**
- Delete: `scripts/ci/check_no_project_names.py`、`tests/hooks/test_project_names.py`、`.ai-base`、`docs/superpowers/specs/2026-11-28-*.md`、`docs/superpowers/specs/2026-11-29-*.md`、`docs/superpowers/plans/2026-11-2*.md`
- Modify: `.github/workflows/ci.yml`、`scripts/check.py`（`QUICK` / `FULL`）、`.gitignore`、`CLAUDE.md`、`README.md`
- Create: `.nvmrc`、`package.json`、`astro.config.mjs`、`tsconfig.json`、`eslint.config.js`、`vitest.config.ts`、`src/pages/index.astro`（仮）

**Interfaces:**
- Produces: npm スクリプト `lint`（`eslint .`）、`check`（`astro check`）、`test`（`vitest run tests/unit`）、`build`（`astro build`）、`test:build`（`vitest run tests/build`）
- Produces: `QUICK = [["npm","run","lint"], ["npm","run","check"], ["npm","test"]]`、`FULL = [["npm","run","build"], ["npm","run","test:build"]]`

- [x] **Step 1:** 手元の Node を直す。`node --version` が `libsimdjson.33.dylib` が見つからずに落ちる（Homebrew の simdjson が更新され、node が古いまま）。`brew upgrade node` を実行する。Expected: `node --version` が `v26.` で始まる。
- [x] **Step 2:** README の「複製後にやること」のうち、プロジェクトに依存しないものを行う: ベース専用のファイルを消す（上の Delete）、`ci.yml` の「ベース専用」ステップを消す、ベースの設計書と計画を消す（この計画と `2026-11-30-flagpedia-design.md` は残す）。
- [x] **Step 3:** Astro を手で組む（`npm create astro` の対話は使わない）。`.nvmrc` は `26`。`astro.config.mjs` に `site: 'https://taku0310.github.io'`、`base: '/ai-flagpedia'`、`trailingSlash: 'always'`。`.gitignore` に `node_modules/`、`dist/`、`.astro/` を足す。仮の `index.astro` は「ai-flagpedia」と出すだけ。
- [x] **Step 4:** `vitest.config.ts` と `tests/unit/smoke.test.ts`（`expect(1).toBe(1)` ではなく、`astro.config.mjs` の `base` が `'/ai-flagpedia'` であることを読む）を書き、`tests/build/` は Task 3 まで空でも `vitest run tests/build --passWithNoTests` で通るようにする。
- [x] **Step 5:** `scripts/check.py` の `QUICK` / `FULL` に上の Interfaces のコマンドを登録する。`ci.yml` の `quick` と `check` の両ジョブで、`check.py` の前に `actions/setup-node@v4`（`node-version-file: .nvmrc`、`cache: npm`）と `npm ci` を足す。
- [x] **Step 6:** `CLAUDE.md` のプロジェクト概要・言語・ビルド・テスト・固有の制約を、設計書の「目的」「道具」「チェック」と Global Constraints から埋める。`README.md` を ai-flagpedia の説明（何か、開き方、`npm run dev`、チェックの実行）に書き換える。
- [x] **Step 7:** Run: `python3 scripts/check.py`。Expected: 終了コード 0（BASE、QUICK、FULL がすべて通る）。`--quick` が 60 秒以内であることも確かめる。
- [x] **Step 8:** コミットする。

### Task 2: 国のデータのスキーマと検査

**Files:**
- Create: `src/lib/continents.ts`、`src/lib/schema.ts`、`src/lib/validate.ts`、`src/content.config.ts`
- Test: `tests/unit/validate.test.ts`、`tests/unit/content.test.ts`、`tests/unit/fixtures/`

**Interfaces:**
- Produces: `CONTINENTS: readonly { id: ContinentId; name: string }[]`（Global Constraints の順）、`type ContinentId`
- Produces: `countrySchema`（zod。`content.config.ts` と `validate.ts` の両方が使う）
- Produces: `REQUIRED_HEADINGS = ['経緯', 'デザインの意味', '政治・歴史の背景'] as const`
- Produces: `checkBody(body: string): string[]` — 欠けている見出しごとに1件のエラー文
- Produces: `checkCountryFile(filePath: string, publicDir: string): string[]` — frontmatter（gray-matter で読む）をスキーマで検査し、`code.toLowerCase()` とファイル名の一致、`publicDir + flag` の存在、`checkBody` を合わせたエラーの一覧。問題なしは `[]`

- [x] **Step 1: 失敗するテストを書く**（`tests/unit/validate.test.ts`）

```ts
test('見出しがそろっていれば問題なし', () => {
  expect(checkBody('## 経緯\nx\n## デザインの意味\nx\n## 政治・歴史の背景\nx')).toEqual([]);
});
test('前後の空白は許す', () => {
  expect(checkBody('##  経緯 \nx\n## デザインの意味\nx\n## 政治・歴史の背景\nx')).toEqual([]);
});
test('欠けた見出しと階層違いは落とす', () => {
  expect(checkBody('### 経緯\n## デザインの意味\n')).toHaveLength(2);
});
test('出典が空・http でない・title が空なら落とす', () => { /* fixtures/bad-sources-*.md それぞれで checkCountryFile が1件以上 */ });
test('ファイル名と code の食い違いを落とす', () => { /* fixtures/xx.md に code: DK */ });
test('画像がなければ落とす', () => { /* flag: /flags/none.svg */ });
test('大陸の綴り違いを落とす', () => { /* continent: Europe */ });
test('正しいファイルは問題なし', () => { /* fixtures/dk.md と fixtures/public/flags/dk.svg */ });
```

- [x] **Step 2:** Run: `npm test`。Expected: `validate.test.ts` が FAIL（関数が未定義）。
- [x] **Step 3:** `continents.ts`、`schema.ts`、`validate.ts` を実装する。`url` は `z.string().url()` に加えて `https?://` で始まること。`adopted` は空でない文字列。
- [x] **Step 4:** `content.config.ts` で `countries` コレクションを `glob({ pattern: '*.md', base: './src/content/countries' })` と `countrySchema` で定義する。
- [x] **Step 5:** `tests/unit/content.test.ts` を書く: `src/content/countries/*.md` のすべてで `checkCountryFile(...)` が `[]`。国が0件でも通る（第1段階の本文は Task 5 で入る）。
- [x] **Step 6:** Run: `npm test` と `python3 scripts/check.py --quick`。Expected: PASS。
- [x] **Step 7:** コミットする。

### Task 3: 画面（トップ・大陸・国）

**Files:**
- Create: `src/lib/url.ts`、`src/layouts/Base.astro`、`src/pages/index.astro`（置き換え）、`src/pages/[continent]/index.astro`、`src/pages/countries/[code].astro`
- Test: `tests/build/pages.test.ts`

**Interfaces:**
- Consumes: `CONTINENTS`、`countries` コレクション（Task 2）
- Produces: `withBase(path: string): string` — `import.meta.env.BASE_URL` と `path` をつなぎ、スラッシュが重ならない
- Produces: URL `/ai-flagpedia/`、`/ai-flagpedia/<continent>/`、`/ai-flagpedia/countries/<code 小文字>/`

- [x] **Step 1:** `tests/build/` は実データ（`dist/`）だけで検査する。テスト用の架空の国は置かない。Task 5 の前は国が0件なので、国ページの検査は国が0件ならスキップする。
- [x] **Step 2: 失敗するテストを書く**（`tests/build/pages.test.ts`、`dist/` を読む）

```ts
test('トップに6大陸すべてへのリンクがある', ...);           // dist/index.html に /ai-flagpedia/<id>/ が6つ
test('国のない大陸は「準備中」と出る', ...);                 // dist/asia/index.html に「準備中」
test('すべての href と src が /ai-flagpedia/ で始まる', ...); // 外部の出典リンク（http）は除く
test('国ページに3つの見出しと出典がある', ...);             // 国が0件ならスキップ
test('大陸ページの国が五十音順', ...);                       // Intl.Collator('ja') で並べた順と一致。国が0件ならスキップ
```

- [x] **Step 3:** Run: `npm run build && npm run test:build`。Expected: FAIL。
- [x] **Step 4:** 画面を実装する。設計書の「画面」の図どおり。大陸ページは国旗のサムネイルと国名のタイル、国ページは大きな国旗・国名・採用年・本文・出典・「← <大陸名>に戻る」。スマートフォン幅（375px）で横にはみ出さない。
- [x] **Step 5:** Run: `python3 scripts/check.py`。Expected: 終了コード 0。
- [x] **Step 6:** コミットする。

### Task 4: 公開とブランチ保護

**Files:**
- Create: `.github/workflows/deploy.yml`

- [x] **Step 1:** `deploy.yml` を書く: `on: push: branches: [main]` と `workflow_dispatch`。`actions/setup-node`（`.nvmrc`）、`npm ci`、`npm run build`、`actions/upload-pages-artifact@v3`（`path: dist`）、`actions/deploy-pages@v4`。`permissions: pages: write, id-token: write, contents: read`。
- [x] **Step 2:** ユーザーに、GitHub の Settings → Pages → Source を「GitHub Actions」にしてもらう（リポジトリの設定の変更なので、ユーザーが行う）。
- [x] **Step 3:** ここまでを push して PR を作り（draft）、CI の `check` が合格することを確かめる。ユーザーにマージを頼む。
- [x] **Step 4:** マージ後、`deploy` が成功し、`https://taku0310.github.io/ai-flagpedia/` でトップと「準備中」の大陸ページが開くことを確かめる。
- [x] **Step 5:** ユーザーの了解を得て `bash scripts/setup/protect_main.sh taku0310/ai-flagpedia` を実行し、`gh api repos/taku0310/ai-flagpedia/branches/main/protection` で `check` が必須になったことを確かめる。

### Task 5: 北欧5か国の本文と国旗

**Files:**
- Create: `src/content/countries/{dk,se,no,fi,is}.md`、`public/flags/{dk,se,no,fi,is}.svg`、`public/flags/SOURCES.md`、`docs/content-review/2026-12-nordic.md`

- [x] **Step 1:** 5か国それぞれの Wikimedia Commons の国旗 SVG のページを開き、利用条件（パブリックドメインか）とファイルのサイズを確かめる。ファイル名・取得元・サイズをユーザーに示して、ダウンロードの許可を取る。許可のあとで `public/flags/` に置き、`SOURCES.md` に各ファイルの取得元 URL と利用条件を書く。
- [x] **Step 2:** 1か国ずつ下書きする。出典のページを実際に開いてから書き、`sources` には開いたページだけを入れる。デンマークの国旗（ダンネブロ）は北欧十字の起源なので、ほかの4か国の本文はデンマークとのつながりに文章で触れてよい（つながりのページは作らない）。
- [x] **Step 3:** 下書きとは別のサブエージェントに照合させる。渡すもの: 国の Markdown と、出典の URL。頼むこと: 出典のページを開き、本文の主張ごとに「出典で確かめられる／出典と食い違う／出典に書いていない」を判定し、`docs/content-review/2026-12-nordic.md` に国ごとに書く。書き写しに近い箇所があれば、それも挙げる。
- [x] **Step 4:** 食い違いと「出典に書いていない」主張がない国は、そのまま入れる。ある国だけ、該当箇所をユーザーに示して判断を仰ぎ、決まったとおりに直す。
- [x] **Step 5:** Run: `python3 scripts/check.py`。Expected: 終了コード 0（国ページの検査がスキップされずに通る）。
- [x] **Step 6:** push して PR を作り、CI 合格後にユーザーにマージを頼む。マージ後、Pages で5か国のページが開くことを確かめる。

### Task 6: 台帳と、文書レビュー基盤の確認（R1）

**Files:**
- Modify: `docs/status/status.yaml`
- Create: `docs/system-concept.md`、`config/projects/flagpedia.yaml`

- [x] **Step 1:** `status.yaml` をこのプロジェクトの目的とリスクの下書きに書き換え、ユーザーに確認してもらう（書き込む内容はユーザーが決める）。下書きの目的: G1「北欧5か国のページで、国旗の背景を読んで学べる」。リスク: 本文の誤り（影響 高）、出典のリンク切れ（影響 中）。
- [x] **Step 2:** `docs/system-concept.md` に設計書の要約（目的・利用者・主な機能・ゴールにしないこと）を半ページで書く。`config/projects/flagpedia.yaml` を `config/projects/example.yaml` から作る（`inputs.phase1: [docs/system-concept.md]`、`documents:` に `requirements-spec.md: requirements_spec`）。
- [x] **Step 3:** `/run-cycle requirements_spec flagpedia` を回し、BLOCKED か COMPLETED まで進める。記録すること: 止まった状態、hook に止められたコマンドと理由、スクリプトのエラー、手順書と実際の動きの食い違い。
- [x] **Step 4:** 記録を ai-team の「ai-team 個人開発ベース：実績と課題」に追記し、R1（ai-team の `docs/status/status.yaml`）の状態の更新をユーザーに提案する。ベースの不具合の修正はこの計画に含めない。
- [x] **Step 5:** push して PR を作り、CI 合格後にユーザーにマージを頼む。
