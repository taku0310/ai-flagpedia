# ai-flagpedia 見た目の作り直し（世界地図）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** トップ・大陸・国の3つのページに、「教室の掛け地図」の配色の世界地図を入れ、国を選ぶときに地図上の場所がわかるようにする。

**Architecture:** Natural Earth の国境データを、一度だけ変換スクリプトで簡略化し、国ごとの形（経度・緯度）と属性を `src/data/map/countries.json` としてリポジトリに入れる。ビルド時に d3-geo でページごとに投影して、インラインの SVG を出力する（ブラウザに地図ライブラリは送らない）。地図とタイルを光らせる連動だけ、小さなスクリプトで行う。

**Tech Stack:** Astro 7、TypeScript、d3-geo（ビルド時の投影）、mapshaper（変換時の簡略化。devDependencies）、Vitest、Zen Maru Gothic（Google Fonts）

**Spec:** `docs/superpowers/specs/2026-12-06-flagpedia-map-design.md`（元の設計書 `docs/superpowers/specs/2026-11-30-flagpedia-design.md` も前提）

## Global Constraints

- 文章はすべて日本語。本文の書き方は変えない
- リンクと画像のパスは必ず `withBase()`（`src/lib/url.ts`）を通す。`base` は `/ai-flagpedia`
- 地図データ: Natural Earth「Admin 0 – Countries」1:50m の**標準版**（実際に治めている状態の国境）。国ごとの立場の版は使わない
- 国のコードは `ISO_A2_EH`（`ISO_A2` は使わない）。`-99` の形は加盟国でない地域として扱う
- 大陸の振り分け: `REGION_UN` が Africa→`africa`、Europe→`europe`、Asia→`asia`、Oceania→`oceania`、Americas は `SUBREGION` が South America なら `south-america`、それ以外は `north-america`。Antarctica などそれ以外は大陸なし
- 地図で押せる・色を付ける対象は国連加盟国 193 か国だけ。それ以外の形は描くが押せない・色なし
- 色: 海 `#1F5F75`、海の濃い面 `#174A5C`、経緯線 白 13%、光らせる色 `#FFE66D`、本文の面 `#F5F7F8`、本文の文字 `#1C2B33`、アジア `#F2C14E`、ヨーロッパ `#F49FB6`、アフリカ `#9BD3AE`、北アメリカ `#B9A6E3`、南アメリカ `#F7A072`、オセアニア `#8ECDE6`
- 文字: Zen Maru Gothic（見出し 900、本文 500）を Google Fonts から読む。OS のダークモードには追従しない
- トップの地図は本文の有無にかかわらず6大陸をパステルで塗り、反応は大陸単位。大陸ページ・国のページの地図は、本文がある国を大陸の色、まだの国をくすんだ色で塗る
- 1ページの HTML は 150KB 以下
- `prefers-reduced-motion: reduce` では動きを止める
- 地図データのダウンロードは、ファイル名・取得元・サイズを示してユーザーの許可を取ってから行う
- `scripts/check.py --quick` は 60 秒以内（Stop hook の制限）
- 計画の Step を終えたら、その場で `- [x]` を付ける（CLAUDE.md）

## Review Focus

1. **加盟国なのに地図データにない／コードが `-99`**（小さな島国、フランス・ノルウェーなど）と、その国は地図で光らない。→ Task 1 のテスト「加盟国 193 か国がすべて地図データにある」。足りない国があれば、ごまかさずにユーザーに報告する
2. **小さな国が見えない・押せない**（モナコ、ツバル、セントクリストファー・ネービスなど）。→ Task 2 のテスト「面積がしきい値より小さい加盟国には目印が付く」
3. **大陸の拡大地図から、その大陸の国がはみ出す**（日付変更線をまたぐトンガ・サモア・キリバス、極端に広いロシア）。→ Task 2 のテスト「各大陸の加盟国の目印の位置が viewBox の中にある（ロシアをヨーロッパで見るときを除く）」
4. **地図にしかない操作**（タップやキーボードで国を選べない）。→ Task 4 のビルド後テスト「大陸ページのすべての国にタイルのリンクがある」と、Task 6 のキーボードでの確認
5. **ページが重くなる**。→ Task 6 のビルド後テスト「すべての HTML が 150KB 以下」

---

### Task 1: 地図データの取り込みと、国のデータとの照合

**Files:**
- Create: `scripts/map/build-map.mjs`（変換スクリプト）、`src/data/map/countries.json`（変換結果。コミットする）、`src/data/map/SOURCES.md`、`src/lib/map/continent.ts`、`src/lib/map/data.ts`、`src/lib/un-members.ts`、`tests/unit/map-data.test.ts`
- Modify: `.gitignore`（`.cache/` を足す）、`package.json`（`mapshaper` を devDependencies、`d3-geo` を dependencies、`@types/d3-geo` を devDependencies、`"map:build": "node scripts/map/build-map.mjs"`）、`src/lib/validate.ts`、`tests/unit/content.test.ts`

**Interfaces:**
- Produces:
  - `continentOf(regionUn: string, subregion: string): ContinentId | null`（`src/lib/map/continent.ts`）
  - `UN_MEMBERS: readonly string[]`（大文字 alpha-2、193件。`src/lib/un-members.ts`）
  - `countries.json` の形: `{ source: string; countries: MapCountry[] }`
  - `type MapCountry = { code: string | null; nameJa: string; continent: ContinentId | null; member: boolean; geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon }`（`code` は `-99` のとき `null`）
  - `loadMapCountries(): MapCountry[]`、`mapCountryByCode(code: string): MapCountry | undefined`（`src/lib/map/data.ts`。JSON を import して返す）
  - `checkCountryAgainstMap(code: string, continent: ContinentId): string[]`（`src/lib/validate.ts`。問題がなければ `[]`）

- [x] **Step 1: 失敗するテストを書く（`tests/unit/map-data.test.ts`）**

```ts
test('continentOf: UN M49 の6大陸に振り分ける', () => {
  expect(continentOf('Europe', 'Eastern Europe')).toBe('europe');
  expect(continentOf('Asia', 'Western Asia')).toBe('asia');
  expect(continentOf('Africa', 'Northern Africa')).toBe('africa');
  expect(continentOf('Americas', 'South America')).toBe('south-america');
  expect(continentOf('Americas', 'Central America')).toBe('north-america');
  expect(continentOf('Americas', 'Caribbean')).toBe('north-america');
  expect(continentOf('Americas', 'Northern America')).toBe('north-america');
  expect(continentOf('Oceania', 'Polynesia')).toBe('oceania');
  expect(continentOf('Antarctica', 'Antarctica')).toBeNull();
});
test('UN_MEMBERS は重複のない193件で、台湾・コソボ・パレスチナ・バチカンを含まない', () => {
  expect(new Set(UN_MEMBERS).size).toBe(193);
  for (const c of ['TW', 'XK', 'PS', 'VA']) expect(UN_MEMBERS).not.toContain(c);
  for (const c of ['JP', 'DK', 'SS', 'TV', 'MC']) expect(UN_MEMBERS).toContain(c);
});
test('加盟国193か国がすべて地図データにあり、member が true', () => {
  const missing = UN_MEMBERS.filter((c) => mapCountryByCode(c)?.member !== true);
  expect(missing).toEqual([]);
});
test('加盟国でない形は member が false', () => {
  expect(loadMapCountries().filter((c) => c.member && !UN_MEMBERS.includes(c.code!))).toEqual([]);
});
test('地図データの大陸が UN M49 のとおり', () => {
  expect(mapCountryByCode('RU')?.continent).toBe('europe');
  expect(mapCountryByCode('TR')?.continent).toBe('asia');
  expect(mapCountryByCode('EG')?.continent).toBe('africa');
  expect(mapCountryByCode('FR')?.continent).toBe('europe');
  expect(mapCountryByCode('NO')?.continent).toBe('europe');
});
test('係争地は標準版: 北方領土を含む形はロシア', () => {
  // 択捉島（東経148度、北緯45度付近）がロシアの形の中にある
  expect(geoContains(mapCountryByCode('RU')!.geometry, [148.0, 45.0])).toBe(true); // d3-geo の geoContains
  expect(geoContains(mapCountryByCode('JP')!.geometry, [148.0, 45.0])).toBe(false);
});
test('checkCountryAgainstMap: 地図にないコードと大陸の食い違いを落とす', () => {
  expect(checkCountryAgainstMap('DK', 'europe')).toEqual([]);
  expect(checkCountryAgainstMap('DK', 'asia')).toEqual(['continent: asia が地図データの大陸 europe と合わない']);
  expect(checkCountryAgainstMap('ZZ', 'europe')).toEqual(['code: ZZ が地図データにない']);
});
```

`tests/unit/content.test.ts` の既存テストの中で、各国のファイルに `checkCountryAgainstMap` もかける（frontmatter を gray-matter で読み、`code` と `continent` を渡す）。

- [x] **Step 2: テストを実行して失敗を確かめる**

Run: `npx vitest run tests/unit/map-data.test.ts`
Expected: FAIL（`continentOf` などが見つからない）

- [x] **Step 3: 地図データのダウンロードの許可を取る**

取得元の候補: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson`。HEAD リクエストでサイズを確かめ、ファイル名・取得元・サイズ・ライセンス（パブリックドメイン）をユーザーに示して許可を取る。許可のあとで `.cache/natural-earth/` に置く（`.gitignore` 済み、コミットしない）。属性 `ISO_A2_EH` `NAME_JA` `REGION_UN` `SUBREGION` があることを確かめる。

- [x] **Step 4: `continentOf`、`UN_MEMBERS`、変換スクリプト、`loadMapCountries` / `mapCountryByCode`、`checkCountryAgainstMap` を実装する**

変換スクリプト `scripts/map/build-map.mjs`: mapshaper の API（`mapshaper.applyCommands`）で簡略化し（`-simplify` は小さな島国が消えない設定にする: `keep-shapes`）、座標を小数2桁に丸め、属性を `MapCountry` の形にして `src/data/map/countries.json` に書く。`member` は `UN_MEMBERS` に含まれるかで決める。`countries.json` の大きさは 1MB 以下を目安にする。`src/data/map/SOURCES.md` に取得元 URL、版（v5.1.2）、ライセンス、標準版を使っている旨、作り直す手順（`npm run map:build`）を書く。

- [x] **Step 5: テストを実行して通ることを確かめる**

Run: `npx vitest run tests/unit`
Expected: PASS。「加盟国193か国がすべて地図データにある」が落ちた場合、足りない国を一覧にしてユーザーに報告し、指示を待つ（テストを緩めない）

- [x] **Step 6: コミット**

```bash
git add .gitignore package.json package-lock.json scripts/map src/data/map src/lib/map src/lib/un-members.ts src/lib/validate.ts tests/unit
git commit -m "地図データ: Natural Earth 1:50m を取り込み、国のデータと照合する"
```

---

### Task 2: 地図の投影と、描く形の組み立て（ページに依存しない部分）

**Files:**
- Create: `src/lib/map/views.ts`、`src/lib/map/build.ts`、`tests/unit/map-build.test.ts`

**Interfaces:**
- Consumes: `loadMapCountries()`、`MapCountry`、`ContinentId`、`CONTINENTS`
- Produces:
  - `type MapView = { kind: 'world' } | { kind: 'continent'; continent: ContinentId }`
  - `type ShapeState = 'continent' | 'written' | 'pending' | 'inert'`
    - `continent`: トップで大陸の色（大陸単位で反応）、`written`: 本文あり（大陸の色・押せる）、`pending`: 本文なしの加盟国（くすんだ色）、`inert`: 加盟国でない・大陸外（押せない・色なし）
  - `type MapShape = { code: string | null; name: string; continent: ContinentId | null; d: string; state: ShapeState; highlighted: boolean }`
  - `type MapMarker = { code: string; name: string; x: number; y: number; state: ShapeState; highlighted: boolean }`
  - `type MapModel = { width: number; height: number; graticule: string; shapes: MapShape[]; markers: MapMarker[] }`
  - `buildMap(view: MapView, opts: { written: Map<string, string>; highlight?: string }): MapModel`
    - `written` は本文がある国のコード（大文字）→ 表示名（Markdown の `name`）。本文がない加盟国の名前は `nameJa`
  - `MARKER_MAX_AREA: number`（px²。投影後の面積がこれ未満の加盟国に目印を付ける）

- [x] **Step 1: 失敗するテストを書く（`tests/unit/map-build.test.ts`）**

```ts
const written = new Map([['DK', 'デンマーク']]);
test('世界: 加盟国はすべて state が continent、加盟国でない形は inert', () => {
  const m = buildMap({ kind: 'world' }, { written });
  expect(m.shapes.find((s) => s.code === 'JP')?.state).toBe('continent');
  expect(m.shapes.find((s) => s.code === 'GL')?.state).toBe('inert'); // グリーンランド
});
test('大陸: 本文がある国は written、ない加盟国は pending、ほかの大陸の国は inert', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written });
  expect(m.shapes.find((s) => s.code === 'DK')?.state).toBe('written');
  expect(m.shapes.find((s) => s.code === 'SE')?.state).toBe('pending');
  expect(m.shapes.find((s) => s.code === 'MA')?.state ?? 'inert').toBe('inert'); // モロッコ（アフリカ）
});
test('名前: 本文がある国は Markdown の name、ない国は地図データの日本語名', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written: new Map([['DK', 'デンマーク王国のテスト名']]) });
  expect(m.shapes.find((s) => s.code === 'DK')?.name).toBe('デンマーク王国のテスト名');
  expect(m.shapes.find((s) => s.code === 'SE')?.name).not.toBe('');
});
test('highlight の国だけ highlighted', () => {
  const m = buildMap({ kind: 'continent', continent: 'europe' }, { written, highlight: 'DK' });
  expect(m.shapes.filter((s) => s.highlighted).map((s) => s.code)).toEqual(['DK']);
});
test('小さな加盟国には目印が付く', () => {
  const eu = buildMap({ kind: 'continent', continent: 'europe' }, { written });
  for (const c of ['MC', 'SM', 'LI', 'AD', 'MT']) expect(eu.markers.map((k) => k.code)).toContain(c);
  const oc = buildMap({ kind: 'continent', continent: 'oceania' }, { written });
  for (const c of ['TV', 'NR']) expect(oc.markers.map((k) => k.code)).toContain(c);
});
test.each(CONTINENTS.map((c) => c.id))('%s: その大陸の加盟国の重心が viewBox の中にある', (id) => {
  const m = buildMap({ kind: 'continent', continent: id }, { written });
  const outside = loadMapCountries()
    .filter((c) => c.member && c.continent === id && !(id === 'europe' && c.code === 'RU'))
    .filter((c) => { const [x, y] = centroidIn(m, c.code!); return x < 0 || y < 0 || x > m.width || y > m.height; });
  expect(outside.map((c) => c.code)).toEqual([]);
});
```

`centroidIn(m, code)` はテスト内のヘルパー: その国の目印があれば目印の位置、なければ `MapShape.d` を含む要素の重心（`build.ts` から `projectedCentroid(view, code): [number, number]` を export して使ってよい。その場合は Produces に足す）。

- [x] **Step 2: テストを実行して失敗を確かめる**

Run: `npx vitest run tests/unit/map-build.test.ts`
Expected: FAIL

- [x] **Step 3: `views.ts` と `build.ts` を実装する**

- 世界: `geoNaturalEarth1()` を幅 1000 に `fitWidth`、南極を除いて fit する
- 大陸: `geoMercator()` を、大陸ごとの経緯度の範囲（`views.ts` の定数）に `fitExtent` し、`clipExtent` で枠の外を切る。オセアニアは `rotate([-160, 0])` で日付変更線をまたいでも1つながりにする。範囲はテスト「重心が viewBox の中にある」が通るように決める
- 経緯線: `geoGraticule10()` を同じ投影で
- パスの座標は小数1桁に丸める（`geoPath().digits(1)`）
- 本文がある国だけでなく、大陸外の形も描く（周りの陸地が見えるように）。ただし viewBox に入らない形は省く

- [x] **Step 4: テストを実行して通ることを確かめる**

Run: `npx vitest run tests/unit`
Expected: PASS

- [x] **Step 5: コミット**

```bash
git add src/lib/map tests/unit/map-build.test.ts
git commit -m "地図: ページごとの投影と、描く形・目印の組み立て"
```

---

### Task 3: 配色・文字の土台と、トップの世界地図

**Files:**
- Create: `src/components/MapSvg.astro`、`src/styles/tokens.css`
- Modify: `src/layouts/Base.astro`、`src/pages/index.astro`、`tests/build/pages.test.ts`

**Interfaces:**
- Consumes: `buildMap`、`MapModel`、`withBase`、`countriesOf`（`src/lib/countries.ts`）
- Produces:
  - `MapSvg.astro` の Props: `{ model: MapModel; label: string; linkTo: 'continent' | 'country' | 'none'; class?: string }`
    - `linkTo: 'continent'`: 同じ大陸の形を `<a href={withBase(`/${continent}/`)} aria-label={大陸名}>` の中の `<g>` にまとめる（トップ用）
    - `linkTo: 'country'`: `state === 'written'` の形と目印だけを `<a href={withBase(`/countries/${code小文字}/`)} aria-label={name}>` で包む
    - すべての形と目印に `data-code`（大文字）と `data-state` を付け、`<title>` に名前を入れる
    - `<svg role={linkTo === 'none' ? 'img' : 'group'} aria-label={label} viewBox=...>`（リンクを含む地図は `group`。`img` だと中のリンクの名前が読み上げられないことがある）
  - `writtenMap(): Promise<Map<string, string>>`（`src/lib/countries.ts` に足す。全大陸の本文がある国のコード → name）
  - CSS 変数（`tokens.css`）: `--ocean --ocean-deep --grid --hi --paper --ink --c-asia --c-europe --c-africa --c-north-america --c-south-america --c-oceania`

- [x] **Step 1: 失敗するビルド後テストを足す（`tests/build/pages.test.ts`）**

```ts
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
```

- [x] **Step 2: 実行して失敗を確かめる**

Run: `npm run build && npm run test:build`
Expected: FAIL（地図がない）

- [x] **Step 3: `tokens.css`、`Base.astro`、`MapSvg.astro`、トップを実装する**

- `Base.astro`: Google Fonts の `<link>`（`preconnect` 付き、`display=swap`、ウェイト 500;900）、`tokens.css` の読み込み、背景は `--ocean`、文字は白。ヘッダーは「ai-flagpedia」を丸ゴシック 900 で。`color-scheme: light dark` は外す
- トップ: 見出し「どの大陸の旗を見にいく？」、説明「地図の大陸を押すと、その大陸の国旗が並びます」、`buildMap({kind:'world'}, {written: await writtenMap()})` を `linkTo="continent"` で、その下に大陸のボタン6つ（大陸の色の面に濃い文字）
- 大陸の名前: 各大陸の `<a>` の中に、大陸の重心の位置に `<text>`（大陸名）を置き、ふだんは隠して `:hover` と `:focus-visible` のときだけ出す
- 地図の見た目: 国境は `--ocean` の線、経緯線は `--grid`。大陸の `<a>` に `:hover` と `:focus-visible` で明るく（`filter: brightness(1.12)`）、フォーカスは `--hi` の輪郭。`inert` の形は海に近い灰青
- `prefers-reduced-motion: reduce` では `transition: none`

- [x] **Step 4: 実行して通ることを確かめる**

Run: `npm run build && npm run test:build`
Expected: PASS（既存の「すべての href と src が /ai-flagpedia/ で始まる」も含めて）

- [x] **Step 5: 見た目を確かめる**

`npm run dev` を Browser ペインで開き、幅 1280 と 375 でスクリーンショットを撮る。大陸に乗せると明るくなり、名前が出ること、Tab キーで大陸を順に選べてフォーカスが見えることを確かめる。設計書の見本（教室の掛け地図）と比べて違和感があれば直す。

- [x] **Step 6: コミット**

```bash
git add src tests/build
git commit -m "画面: 教室の掛け地図の配色と、トップの世界地図"
```

---

### Task 4: 大陸ページ（拡大地図と国旗タイルの連動）

**Files:**
- Create: `src/scripts/map-link.ts`
- Modify: `src/pages/[continent]/index.astro`、`tests/build/pages.test.ts`

**Interfaces:**
- Consumes: `MapSvg`（`linkTo="country"`）、`buildMap({kind:'continent', continent})`、`writtenMap()`、`countriesOf()`
- Produces: `map-link.ts` の決まり（国のページでも使う）
  - ページ内の `[data-code]` の要素（地図の形・目印・タイルの `<li>`）に `pointerenter` / `focusin` したら、同じ `data-code` を持つ要素すべてに `.is-hot` を付け、`pointerleave` / `focusout` で外す
  - タイルの `<li>` には `data-code` を付ける（既存の `data-country-name` は残す）

- [x] **Step 1: 失敗するビルド後テストを足す**

```ts
test.each(CONTINENTS.map((c) => [c.id, c.name]))('%s の大陸ページに拡大地図がある', (id, name) => {
  expect(html(`${id}/index.html`)).toMatch(new RegExp(`<svg[^>]*role="group"[^>]*aria-label="${name}の地図"`));
});
test('国のない大陸の地図には、国のページへのリンクがない', () => {
  expect(html('asia/index.html')).not.toContain('href="/ai-flagpedia/countries/');
});
```

`describe.skipIf(countryCodes.length === 0)('国のページ', ...)` の中に足す:

```ts
test('大陸ページの地図で押せるのは本文がある国だけで、すべての国にタイルもある', () => {
  for (const c of CONTINENTS) {
    const page = html(`${c.id}/index.html`);
    const mapLinks = [...page.matchAll(/<a[^>]*href="\/ai-flagpedia\/countries\/([a-z]{2})\/"[^>]*data-in-map/g)].map((m) => m[1]);
    const tiles = [...page.matchAll(/<li[^>]*data-code="([A-Z]{2})"/g)].map((m) => m[1].toLowerCase());
    expect(new Set(mapLinks)).toEqual(new Set(tiles));
    for (const code of tiles) expect(countryCodes).toContain(code);
  }
});
```

（地図の中のリンクには `data-in-map` 属性を付け、タイルのリンクと区別する。`MapSvg.astro` で付ける）

- [x] **Step 2: 実行して失敗を確かめる**

Run: `npm run build && npm run test:build`
Expected: FAIL

- [x] **Step 3: 大陸ページと `map-link.ts` を実装する**

- 見出しは大陸名、その下に拡大地図（`aria-label="<大陸名>の地図"`）、その下に `--ocean-deep` の帯に国旗タイル（角を少し丸め、白い細いふち。`.is-hot` で `--hi` のふちと `--hi` の国名）
- 地図の `written` は大陸の色、`pending` は大陸の色を `--ocean` に 55% 混ぜた色（`color-mix(in srgb, var(--c-europe) 45%, var(--ocean))`）、`.is-hot` の形は `--hi`、目印は丸（`.is-hot` で大きく `--hi`）
- 国が0件なら、地図（全部 `pending`）と「準備中です。この大陸の国旗はまだありません。」を出す（既存の文言とテストを守る）
- 「← 世界地図に戻る」（`withBase('/')`）
- `map-link.ts` は `<script>` で読み込む（Astro が束ねる）

- [x] **Step 4: 実行して通ることを確かめる**

Run: `npm run build && npm run test:build`
Expected: PASS

- [x] **Step 5: テスト用の国で連動を確かめる**

国がまだ0件なので、作業中だけ `tests/unit/fixtures/ok/dk.md` を `src/content/countries/dk.md` に、`tests/unit/fixtures/public/flags/dk.svg` を `public/flags/dk.svg` に写してビルドし、Browser ペインで `/ai-flagpedia/europe/` を開く。タイルに乗せる・Tab でフォーカスするとデンマークが光る、地図のデンマークに乗せるとタイルが光る、地図のデンマークを押すと国のページへ移る、を確かめ、幅 375 のスクリーンショットも撮る。**確かめたら2つのファイルを消し、`git status` に残っていないことを確かめる**（本文は Task 5 の北欧の計画で、出典を読んで書くため）。

- [x] **Step 6: コミット**

```bash
git add src tests/build
git commit -m "画面: 大陸ページの拡大地図と、国旗タイルとの連動"
```

---

### Task 5: 国のページ（位置の地図と本文の面）

**Files:**
- Modify: `src/pages/countries/[code].astro`、`tests/build/pages.test.ts`

**Interfaces:**
- Consumes: `MapSvg`（`linkTo="none"`）、`buildMap({kind:'continent', continent}, {written, highlight: code})`

- [x] **Step 1: 失敗するビルド後テストを足す**（`describe.skipIf(countryCodes.length === 0)` の中）

```ts
test('国のページに、その国を光らせた位置の地図がある', () => {
  for (const code of countryCodes) {
    const page = html(`countries/${code}/index.html`);
    expect(page, code).toMatch(/<svg[^>]*role="img"[^>]*aria-label="[^"]+の場所"/);
    expect(page, code).toMatch(new RegExp(`data-code="${code.toUpperCase()}"[^>]*data-highlighted`));
  }
});
```

（`MapSvg.astro` で `highlighted` の形と目印に `data-highlighted` を付ける）

- [x] **Step 2: 実行して失敗を確かめる**

国が0件だとこのテストはスキップされる。Task 4 Step 5 と同じ手順でテスト用のデンマークを一時的に置いて `npm run build && npm run test:build` を実行する。
Expected: FAIL

- [x] **Step 3: 国のページを実装する**

- 上段: 大きな国旗（白い細いふち）、位置の地図（`aria-label="<国名>の場所"`、その国を `--hi`、大陸の地図をそのまま小さく）、国名（丸ゴシック 900）と「採用: …」
- 下段: 本文は `--paper` の面に `--ink` の文字、行の長さは 40 字前後（`max-width: 40em`）、本文 500 / 見出し 900。出典もこの面の中
- 「← <大陸名>に戻る」
- 幅 375 では上段を縦に積む

- [x] **Step 4: 実行して通ることを確かめ、見た目を確かめる**

Run: `npm run build && npm run test:build`
Expected: PASS。Browser ペインで幅 1280 と 375 のスクリーンショットを撮る。**確かめたらテスト用のファイルを消し、`git status` に残っていないことを確かめる。**

- [x] **Step 5: コミット**

```bash
git add src tests/build
git commit -m "画面: 国のページの位置の地図と本文の面"
```

---

### Task 6: 仕上げの確認

**Files:**
- Modify: `tests/build/pages.test.ts`

- [x] **Step 1: ページの重さのテストを足す**

```ts
test('すべての HTML が 150KB 以下', () => {
  const heavy = htmlFiles().filter((f) => statSync(f).size > 150 * 1024);
  expect(heavy).toEqual([]);
});
```

- [x] **Step 2: 全体のチェックを通す**

Run: `python3 scripts/check.py`
Expected: 終了コード 0（lint・型検査・単体テスト・ビルド・ビルド後テスト）。`python3 scripts/check.py --quick` が 60 秒以内に終わることも確かめる

- [x] **Step 3: キーボードと動きの確認**

Browser ペインで、トップ→大陸→国を Tab と Enter だけで移れること、フォーカスがどこでも見えることを確かめる。`prefers-reduced-motion` を有効にして動きが止まることを確かめる。

- [x] **Step 4: スクリーンショットをユーザーに見せる**

トップ・ヨーロッパ（準備中の状態）・アジアの、幅 1280 と 375 のスクリーンショットを送り、感想を聞く。直したい点が出たら直してから次へ。

- [x] **Step 5: コミットと PR**

```bash
git add tests/build docs/superpowers/plans/2026-12-06-flagpedia-map.md
git commit -m "検査: ページの重さ。地図の作り直しの計画を完了"
```

push して draft の PR を作り、CI の合格を確かめる。
