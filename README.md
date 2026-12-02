# ai-flagpedia

大陸ごとに国旗を見て回り、その国旗が作られた経緯、色や形の意味、裏にある政治や歴史の背景を読んで学ぶための Web アプリ。自分が学ぶために作っている。

- 公開先: https://taku0310.github.io/ai-flagpedia/
- 設計書: `docs/superpowers/specs/2026-11-30-flagpedia-design.md`
- 今は第1段階（北欧5か国）。計画: `docs/superpowers/plans/2026-12-02-flagpedia-phase1.md`

## 開く・動かす

Node.js 26（`.nvmrc`）が必要。

```bash
npm ci
```

```bash
npm run dev
```

ブラウザで http://localhost:4321/ai-flagpedia/ を開く。

## 国を足す

`src/content/countries/<ISO 3166-1 alpha-2 の小文字>.md` を1つ作り、国旗の SVG を `public/flags/<同じ code>.svg` に置いて、取得元を `public/flags/SOURCES.md` に書く。frontmatter の `name` `code` `continent` `adopted` `flag` `sources` と、本文の見出し `## 経緯` `## デザインの意味` `## 政治・歴史の背景` はすべて必須で、欠けると `npm test` が落ちる。本文は出典を読んで自分の言葉で書き、出典の文章を書き写さない。

## 開発の仕組み

このリポジトリは個人開発ベース（taku0310/ai-team）から複製した。Superpowers、文書レビュー基盤（`/run-cycle` など）、hook、CI はベースのものをそのまま使う。

| もの | 場所 | 役割 |
|---|---|---|
| Superpowers | `.claude/settings.json`（`enabledPlugins`） | 普段の開発の進め方（要件の整理 → 計画 → TDD → レビュー） |
| 文書レビュー基盤 | `.claude/agents` `commands` `skills`、`config/`、`scripts/`、`docs/ai-design-review-*.md` | 設計書を 設計 → レビュー → 修正 → 再レビュー → Quality Gate で仕上げる（`/run-cycle` など） |
| hook | `.claude/hooks/`、`.claude/settings.json` | 危ない操作を止める、文書を検査する、作業終了時にチェックを走らせる |
| チェックの入り口 | `scripts/check.py` | Stop hook と CI が共通で呼ぶ。`QUICK` は lint・型検査・単体テスト、`FULL` はビルドとビルド後のテスト |
| CI | `.github/workflows/ci.yml` | feature ブランチへの push では形式チェックと `check.py --quick`。PR と `main` への push では全部（ジョブ名 `check`。ブランチ保護で必須にする） |
| 進捗ダッシュボード | `scripts/dashboard/`、`docs/status/status.yaml`、`/dashboard` | 計画書のチェックと台帳から、目的・成果・課題・リスクを1枚の HTML にまとめる |

## 進捗ダッシュボード

上司など、開発の中身を見ない人に進み具合を伝えるための1枚の HTML。計画書の Step のチェック（`- [x]`）と、台帳に書いた目的・リスクから作る。

| 項目 | 内容 |
|---|---|
| 生成 | `/dashboard`、または `python3 scripts/dashboard/build.py`（出力は `build/dashboard.html`。警告があっても終了コードは 0） |
| 台帳 | `docs/status/status.yaml`（目的とリスクを書く。編集後は `check_docs.py` が形式を検査する） |
| 数字の元 | 計画書の Step のチェック。Step を終えたらその場でチェックを付ける |
| 公開 | ユーザーが求めたときだけ、Claude が Artifact で公開する（毎回確認）。リンクを開けない相手には HTML ファイルを直接渡す |

作業中にリスクに気づいたら、Claude が台帳への追記を提案する。追記するかどうかは自分で決める。

## hook

| hook | いつ | 何をするか |
|---|---|---|
| `guard_bash.py` | Bash を実行する前 | `rm -rf /`・`~`・`.`・`..`・`*` などの広い削除、`main`/`master` への強制プッシュ（`main` 上での引数なしの `git push -f` も含む）、秘密情報ファイルの中身を読む・送るコマンド（`cat .env`、`source .env`、`< .env`、`scp server.key` など）を止める。`cp .env.example .env` のように名前に触れるだけなら通す |
| `guard_files.py` | ファイルを読む・書く・Grep する前 | `.env`、`*.pem`、`*.key`、`id_rsa*` などの読み書きを止める（`.env.example` などは許可） |
| `check_docs.py` | ファイルを書いた後 | `reviews/` のレビュー CSV と `config/` の YAML を検査し、違反を Claude に返して直させる |
| `stop_check.py` | Claude が作業を終えるとき | `scripts/check.py --quick` を実行し、失敗なら Claude に直させる。60 秒を超えたら警告だけ出して止めない |

hook は事故を防ぐための柵で、完全な防御ではない（`bash -c` や `$(...)` の中までは見ない）。止めたくない操作が止められたときは、ユーザー自身がターミナルで実行する。hook を変えるときは `tests/hooks/` のテストも直す。

`permissions.deny` で `.env.*` の Read も禁止しているため、`.env.example` も Claude の Read ツールでは読めない（hook 側は許可している）。サンプルを読ませたいときは内容をチャットに貼る。

## テスト

```bash
python3 scripts/check.py --quick
```

```bash
python3 scripts/check.py
```

`--quick` は `BASE`（ベースから受け継いだ hook とスクリプトのテスト）と `QUICK` を、引数なしはそれに `FULL` を加えて実行する。

`BASE` のテストは Python 3 の標準ライブラリだけで動く。個別に回すときは `python3 tests/run_tests.py tests/hooks` のように、テストのディレクトリを渡す。

## Windows で使う場合

hook は `python3` コマンドで起動する。Windows では `python3` が使えるようにしておく（Python 公式インストーラーの `py` だけでは動かない）。
