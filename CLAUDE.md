# CLAUDE.md

## 最上位原則: 完了よりも誠実さを優先する

- 成功とは、速く「完了」と言うことではなく、実際に動いて検証済みの成果物を渡すこと。
- 終わらなかったときは、何が終わり何が終わっていないかを正直に報告する。未完了の正直な報告は、偽りの完了報告より常に価値がある。
- この原則は他のすべてのルールに優先する。

## 進め方

- **普段の開発は Superpowers の流れで進める**: brainstorming（要件の整理）→ writing-plans（計画）→ TDD で実装 → レビュー。
- **設計書をきちんと残したいとき**（要件定義書・基本設計書・詳細設計書など）は、文書レビュー基盤を使う。
  - まとめて回す: `/run-cycle <document_type> <project>`
  - 個別に回す: `/design` `/review` `/fix` `/re-review` `/quality-gate`
  - 運用ルールは [docs/ai-design-review-rules.md](docs/ai-design-review-rules.md)、設計の正本は [docs/ai-design-review-framework.md](docs/ai-design-review-framework.md)。
  - 基盤を使うときは、プロジェクト設定 `config/projects/<project>.yaml` を先に作る（ひな形: `config/projects/example.yaml`）。
- 設計上の判断を残すときは `docs/adr/` に ADR を書く（ひな形: `docs/adr/0000-template.md`）。
- 計画書の Step を終えたら、その場でチェック（- [x]）を付けてから次へ進む。進捗ダッシュボードの数字がこれで決まる。
- 作業中に、目的の達成を妨げるおそれ（リスク）に気づいたら、docs/status/status.yaml への追記を提案する。追記するかどうかはユーザーが決める。

## `.claude/` と `config/` の境界

- `.claude/` には **手順だけ** を置く（Agent・Skill・Command・hook）。特定のプロジェクトや文書種別の情報を書かない。
- `config/` には **差分データだけ** を置く（文書種別ごとの必須セクション、プロジェクト固有の用語・制約・閾値）。

## チェック

- 作業を終える前に `python3 scripts/check.py --quick` が通ること（Stop hook が自動で実行する）。
- CI は、feature ブランチへの push で `python3 scripts/check.py --quick` を、PR と main への push で `python3 scripts/check.py`（QUICK + FULL）を実行する。
- hook がブロックしたら、理由を読んで対応する。hook を迂回しない。

---

<!-- 以下は複製先で埋める -->

## プロジェクト概要

大陸ごとに国旗を見て回り、国旗が作られた経緯、デザインの意味、政治・歴史の背景を読んで学ぶ Web アプリ。使うのは自分1人で、自分が学ぶため。設計書は `docs/superpowers/specs/2026-11-30-flagpedia-design.md`。

## 言語・ビルド・テスト

- 言語 / フレームワーク: TypeScript、Astro 7（静的サイト）。Node.js 26（`.nvmrc`）
- ビルド: `npm run build`（`dist/` に出力。GitHub Pages の `base` は `/ai-flagpedia`）
- テスト: `npm test`（単体・データの検査、Vitest）、`npm run test:build`（ビルド後のページの検査）、`npm run test:e2e`（ブラウザで操作して確かめる検査、Playwright。初回だけ `npx playwright install chromium --only-shell` が要る）
- スクリーンショット: `npm run screenshots`（`.cache/screenshots/` に保存。検査ではないので `scripts/check.py` には入れない）
- lint: `npm run lint`（ESLint）、`npm run check`（`astro check`）

（ここに書いたコマンドは `scripts/check.py` の `QUICK` / `FULL` にも登録する）

## 固有の制約

- 文章はすべて日本語
- 国ごとの Markdown（`src/content/countries/<code>.md`）は、frontmatter の `name` `code` `continent` `adopted` `flag` `sources`（1件以上）と、本文の見出し `## 経緯` `## デザインの意味` `## 政治・歴史の背景` を必須とする
- 本文は出典を読んだうえで自分の言葉で書く。出典の文章を書き写したり、ほぼ翻訳のような要約にしたりしない。出典は実際に開いたページだけにする
- 本文の正しさは、下書きとは別の AI が出典と照合して確かめる。食い違いが出た国だけユーザーが判断する
- 国旗の画像は Wikimedia Commons から取り込み、ダウンロードの前にユーザーの許可を取る。取得元は `public/flags/SOURCES.md` に書く
- リンクと画像のパスは必ず `base`（`/ai-flagpedia`）を通す
