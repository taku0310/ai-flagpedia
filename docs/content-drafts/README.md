# 未確認の下書き

ここにあるのは、**まだユーザーが確認していない**国の本文の下書き。サイトには出ない（`src/content/countries/` にないため）。

- 形は `src/content/countries/<code>.md` と同じ（frontmatter と3つの見出し）。`tests/unit/drafts.test.ts` が、国旗の画像以外の検査を通す。
- 照合の記録と、国ごとの確認の状態は `docs/content-review/` にある。

## サイトに入れる手順

1. 設計書（`docs/superpowers/specs/2026-11-30-flagpedia-design.md`）の「本文の確認」のとおり、別のエージェントが出典と照合した結果を `docs/content-review/` で読む。
2. ユーザーが国ごとに確認する。確認したと言った国だけ、`docs/content-review/` の状態を「確認済み（日付）」にする。
3. 国旗の SVG を Wikimedia Commons から取り込む（ファイル名・取得元・サイズを示して、ユーザーの許可を取ってから）。`public/flags/SOURCES.md` に出典を書く。
4. ファイルを `src/content/countries/` に移し、`python3 scripts/check.py` を通す。
