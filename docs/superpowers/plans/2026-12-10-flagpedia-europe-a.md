# ai-flagpedia 第2段階 A（ヨーロッパ西部・南西部の20か国）実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ヨーロッパの20か国の国旗のページを加え、地図からも押せるようにして公開する。

**Architecture:** コードは変えない。国ごとの Markdown（`src/content/countries/<code>.md`）と国旗の SVG（`public/flags/<code>.svg`）を足せば、大陸ページのタイル・地図のリンク・国のページは今の仕組みのまま増える。北欧・オセアニアと同じく、下書き → 別の AI の照合 → 食い違いだけユーザーが判断、の順に進める。

**Tech Stack:** Astro 7、Vitest、Playwright（既存の検査をそのまま使う）

**Spec:** `docs/superpowers/specs/2026-11-30-flagpedia-design.md`（「対象の国」「文章の作り方」「進め方の区切り」）

## Global Constraints

- 対象は国連加盟国だけ。ヨーロッパの残り38か国を UN M49 の地域で2回に分け、この計画は A の20か国（ユーザー決定 2026-12-10: ヨーロッパの残りを、1回20か国以上で進める）
  - 西ヨーロッパ（9）: ドイツ `de`、フランス `fr`、オランダ `nl`、ベルギー `be`、ルクセンブルク `lu`、スイス `ch`、オーストリア `at`、リヒテンシュタイン `li`、モナコ `mc`
  - 北ヨーロッパの残り（5）: イギリス `gb`、アイルランド `ie`、エストニア `ee`、ラトビア `lv`、リトアニア `lt`
  - 南ヨーロッパの西側（6）: スペイン `es`、ポルトガル `pt`、イタリア `it`、サンマリノ `sm`、マルタ `mt`、アンドラ `ad`
- B（あとの計画）: ギリシャ・バルカン8か国と東ヨーロッパ10か国。バチカンは国連加盟国でないので対象外
- 文章はすべて日本語。本文は出典を読んだうえで自分の言葉で書く。書き写さない、ほぼ翻訳の要約にしない。北欧5か国の本文を書き方の手本にする
- 必須: frontmatter の `name` `code`（大文字）`continent: europe` `adopted` `flag: /flags/<code>.svg` `sources`（1件以上、`title` と `url`）、本文の見出し `## 経緯` `## デザインの意味` `## 政治・歴史の背景`
- 出典は実際に開いたページだけ。まず日本語版 Wikipedia「<国名>の国旗」。足りなければ英語版の同じ記事を加える
- 国旗の SVG は Wikimedia Commons から取り込み、**ダウンロードの前にユーザーの許可を取る**（ファイル名・取得元・利用条件・サイズを示す）。取得元は `public/flags/SOURCES.md` に書く
- 照合は下書きとは別のエージェントが行う。食い違い・「出典に書いていない」が出た国だけユーザーが判断する
- `python3 scripts/check.py --quick` は 60 秒以内

## Review Focus

1. **小さな国**（モナコ、サンマリノ、リヒテンシュタイン、アンドラ、マルタ、ルクセンブルク）の位置の地図で、国が見えない・光らない。→ 既存の e2e「国のページ」の検査（光る色と輪）が20か国にも回る。Task 4 で国のページのスクリーンショットを撮って目でも見る
2. **フランス**の形に海外県が入っているため、位置の地図が南アメリカまで広がったり、印がずれたりする。→ Task 4 のスクリーンショットで見る
3. **国旗の縦横比が 3:2 でない国**（スイス・バチカンのような正方形、ベルギーの 13:15、イギリスの 1:2 など）で、タイルや国のページの国旗がつぶれる。→ 既存の `object-fit: contain`。Task 4 のスクリーンショットで見る
4. **出典どうしの食い違い**（制定日の複数の説など）を一方だけ書いてしまう。→ Task 2 の照合で「出典の中の食い違い」も挙げてもらい、本文は両方を書く
5. **ヨーロッパの「準備中」の国がなくなる**と、e2e の「pending の国はリンクの中にない」が `pending > 0` で落ちる。A のあとでも B の18か国が残るので、この計画では起きない。B の計画で直す

---

### Task 1: 国旗の SVG を取り込む

**Files:**
- Create: `public/flags/{de,fr,nl,be,lu,ch,at,li,mc,gb,ie,ee,lv,lt,es,pt,it,sm,mt,ad}.svg`
- Modify: `public/flags/SOURCES.md`

- [x] **Step 1:** 20か国それぞれの Commons のファイルページ（`File:Flag of <国>.svg`）を Commons の API で調べ、`LicenseShortName` とファイルのサイズを一覧にする。（イギリスは `Flag of the United Kingdom.svg` が 3:5 の版に転送されるので、公式の比率 1:2 の `Flag of the United Kingdom (1-2).svg` を使う）
- [x] **Step 2:** 一覧（ファイル名・取得元・利用条件・サイズ・合計）をユーザーに示して、ダウンロードの許可を取る。**許可が出るまで次に進まない。**
- [x] **Step 3:** 許可のあとで `public/flags/` に置き、`SOURCES.md` の表に20行を足す（取り込んだ日 2026-12-10）。
- [x] **Step 4:** Run: `npm test`。Expected: 通る（国のファイルがまだないので画像の検査は増えない。SVG が壊れていないことは Task 4 の e2e で見る）。

### Task 2: 本文を下書きし、別のエージェントが照合する

**Files:**
- Create: `docs/content-drafts/europe/<code>.md`（20件）、`docs/content-review/2026-12-europe-a.md`

- [ ] **Step 1:** 1か国ずつ、出典のページを開いて読んでから下書きする。置き場所は `docs/content-drafts/europe/`（オセアニアと同じ。`tests/unit/drafts.test.ts` が形を検査する）。
- [ ] **Step 2:** Run: `npx vitest run tests/unit/drafts.test.ts`。Expected: PASS（20件とも必須項目・見出し・出典がそろう）。
- [ ] **Step 3:** 下書きとは別のサブエージェント4つ（5か国ずつ）に照合させる。渡すもの: 下書きのパスと出典の URL。頼むこと: 出典のページを開き、`adopted` と本文の主張ごとに「出典で確かめられる／出典と食い違う／出典に書いていない」を判定し、出典どうし・出典の中の食い違いと、書き写しに近い箇所も挙げる。結果を `docs/content-review/2026-12-europe-a.md` に国ごとに書く。
- [ ] **Step 4:** 指摘を直す。「食い違う」「書いていない」は出典どおりに直すか消す。書き写しに近い箇所は書き直す。直したことを照合の表の右の列に書く。
- [ ] **Step 5:** 出典どうしの食い違い・出典の弱さなど、ユーザーが判断すべき点を照合の文書の「ユーザーに見てほしい点」にまとめ、ユーザーに示す。**ユーザーが判断するまで次に進まない。**決まったとおりに直す。

### Task 3: サイトに載せる

**Files:**
- Move: `docs/content-drafts/europe/<code>.md` → `src/content/countries/<code>.md`（20件）
- Modify: `docs/content-review/2026-12-europe-a.md`（確認の状態）

- [ ] **Step 1:** ユーザーが確認した国を `src/content/countries/` に移す（`git mv`）。照合の文書の状態を「確認済み（日付）」にする。
- [ ] **Step 2:** Run: `npm test`。Expected: PASS（`content.test.ts` が20か国の必須項目・画像・地図データとの `code` と `continent` の一致を確かめる）。

### Task 4: 全体の検査と見た目の確認

- [ ] **Step 1:** Run: `python3 scripts/check.py`。Expected: 終了コード 0（ビルド後の検査が大陸ページの五十音順・地図のリンクを、e2e が20か国の国のページを確かめる）。
- [ ] **Step 2:** Run: `npm run screenshots -- /europe/ /countries/mc/ /countries/fr/ /countries/ch/ /countries/gb/`。Review Focus の 1〜3 を目で見る。見た目に問題があれば、この計画の外の直しとしてユーザーに示す。
- [ ] **Step 3:** スクリーンショットをユーザーに送り、見た目を確認してもらう。
- [ ] **Step 4:** push して PR（draft）を作り、CI が通ったらユーザーにマージを頼む。
