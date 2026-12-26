# ai-flagpedia 第2段階 B（ギリシャ・バルカンと東ヨーロッパの18か国）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ヨーロッパの国連加盟国の残り18か国の国旗のページを加え、ヨーロッパをそろえる。

**Architecture:** 第2段階 A（`2026-12-10-flagpedia-europe-a.md`）と同じ。国ごとの Markdown と国旗の SVG を足すだけで、タイル・地図のリンク・国のページは今の仕組みのまま増える。下書き → 別のエージェントの照合（2回）→ 指摘の直し → ユーザーの確認、の順。ヨーロッパに「準備中」の国がなくなるので、それを前提にしていた e2e の検査を1つ直す。

**Tech Stack:** Astro 7、Vitest、Playwright（既存の検査）

**Spec:** `docs/superpowers/specs/2026-11-30-flagpedia-design.md`（「対象の国」「文章の作り方」「進め方の区切り」）

## Global Constraints

- 対象（ユーザー決定 2026-12-10: ヨーロッパの残りを、1回20か国以上で進める。A の20か国のあとの残り）
  - 南ヨーロッパの東側（8）: ギリシャ `gr`、アルバニア `al`、ボスニア・ヘルツェゴビナ `ba`、クロアチア `hr`、モンテネグロ `me`、北マケドニア `mk`、セルビア `rs`、スロベニア `si`
  - 東ヨーロッパ（10）: ベラルーシ `by`、ブルガリア `bg`、チェコ `cz`、ハンガリー `hu`、モルドバ `md`、ポーランド `pl`、ルーマニア `ro`、ロシア `ru`、スロバキア `sk`、ウクライナ `ua`
- バチカンは国連加盟国でないので対象外（地図では押せない灰色のまま）
- 文章・必須項目・出典・国旗の取り込みの決まりは A の Global Constraints と同じ（日本語、自分の言葉で、出典は実際に開いたページだけ、日本語版と英語版の Wikipedia、ダウンロードの前にユーザーの許可）
- 照合は2回回す（A でユーザーが2回目を頼んだため、最初から2回にする）。2回目のあとの直しは照合し直さず、そのことを照合の文書に書く
- `python3 scripts/check.py --quick` は 60 秒以内

## Review Focus

1. **ヨーロッパの「準備中」の国がなくなる**と、e2e「本文がない国は地図で押せない」が `/europe/` の `pending > 0` で落ちる。→ Task 4 で、まだ準備中の国がある大陸のページで確かめるように直す
2. **ロシア**は国土が東に長く、ヨーロッパの地図の右端で切れる。位置の地図で光る範囲がわかりにくい。→ Task 5 のスクリーンショットで見る
3. **小さな国**（モンテネグロ、北マケドニア、スロベニア、モルドバなど）の位置の地図での見え方。→ 既存の e2e と Task 5 のスクリーンショット
4. **紋章の入った国旗**（セルビア、クロアチア、モルドバ、スロバキアなど）は SVG が大きい。→ Task 1 でサイズを示す。ページの重さは既存のビルド後の検査（HTML 150KB 以下）
5. **国名や国旗の変更が多い国**（北マケドニア、旧ユーゴスラビアの国々、旧ソ連の国々）で、出典どうしの食い違いを片方だけ書く。→ Task 2 の照合で挙げてもらい、両方を書く

---

### Task 1: 国旗の SVG を取り込む

**Files:**
- Create: `public/flags/{gr,al,ba,hr,me,mk,rs,si,by,bg,cz,hu,md,pl,ro,ru,sk,ua}.svg`
- Modify: `public/flags/SOURCES.md`

- [x] **Step 1:** 18か国の Commons のファイル（`File:Flag of <国>.svg`）を API で調べ、`LicenseShortName`、サイズ、縦横比、転送先を一覧にする。転送先が公式と違う比率の版なら、公式の比率の版に替える（A のイギリスと同じ）。
- [x] **Step 2:** 一覧（ファイル名・取得元・利用条件・サイズ・合計）をユーザーに示して、ダウンロードの許可を取る。**許可が出るまで次に進まない。**
- [x] **Step 3:** 許可のあとで取り込み、サイズが API と一致すること、`<script>` などが入っていないことを確かめて `public/flags/` に置く。`SOURCES.md` に18行を足す。
- [x] **Step 4:** Run: `npm test`。Expected: 通る。

### Task 2: 下書きと照合（2回）

**Files:**
- Create: `docs/content-drafts/europe/<code>.md`（18件）、`docs/content-review/2026-12-europe-b.md`

- [x] **Step 1:** 出典（日本語版「<国名>の国旗」と英語版の同じ記事）を読んでから下書きする。4つのエージェントに4〜5か国ずつ。決まりは A のときの下書きの依頼と同じ（出典にない一言を足さない、自分の言葉で、出典どうしの食い違いは両方を書く）。
- [x] **Step 2:** Run: `npx vitest run tests/unit/drafts.test.ts`。Expected: PASS。
- [x] **Step 3:** 1回目の照合。下書きとは別の4つのエージェントが、違う組み合わせで照合する。指摘は下書きの係が直す。
- [x] **Step 4:** 2回目の照合。1回目とも下書きとも違う組み合わせの4つのエージェントが、1回目の結果を見ずに照合する。指摘は下書きの係が直す。
- [x] **Step 5:** 結果を `docs/content-review/2026-12-europe-b.md` にまとめ、ユーザーが判断すべき点（制定日が出典で分かれる国など）を示す。**ユーザーが判断するまで次に進まない。**

### Task 3: サイトに載せる

- [x] **Step 1:** ユーザーが確認した国を `src/content/countries/` に移し（`git mv`）、照合の文書の状態を「確認済み（日付）」にする。
- [x] **Step 2:** Run: `npm test`。Expected: PASS（57か国）。

### Task 4: 「準備中」の国がないヨーロッパに合わせて e2e を直す

**Files:**
- Modify: `tests/e2e/site.test.ts`（「本文がない国は地図で押せない」）

- [x] **Step 1:** Run: `npm run build && npx vitest run tests/e2e -t "本文がない国"`。Expected: FAIL（`/europe/` に pending がなく `pending > 0` で落ちる）。
- [x] **Step 2:** 検査を、`buildMap({ kind: 'continent', continent })` の形に `pending` があるいちばん最初の大陸のページで確かめるように直す。そういう大陸がなければ（全部そろったら）スキップする。
- [x] **Step 3:** Run: 同じコマンド。Expected: PASS。

### Task 5: 全体の検査と見た目の確認

- [x] **Step 1:** Run: `python3 scripts/check.py`。Expected: 終了コード 0。
- [x] **Step 2:** Run: `npm run screenshots -- /europe/ /countries/ru/ /countries/me/ /countries/rs/`。Review Focus の 2〜4 を目で見る。
- [x] **Step 3:** スクリーンショットをユーザーに送り、見た目を確認してもらう。
- [x] **Step 4:** push して PR（draft）を作り、CI が通ったらユーザーにマージを頼む（PR #11、マージ済み）。
