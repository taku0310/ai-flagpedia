# 文書レビュー基盤の確認（2026-12-06）

計画 Task 6（R1 の確認）の記録。ai-flagpedia で `/run-cycle requirements_spec flagpedia` を1回通し、hook と手順書が複製先で想定どおり動くかを確かめた。

## 結果

1回目の Quality Gate で BLOCKED になり、手順書どおりそこで止まった。

| 確かめたこと | 結果 |
| --- | --- |
| `/run-cycle` が止まるところまで進むか | 進んだ。設計 → レビュー → Review Management → Quality Gate の順に動いた |
| 要求仕様書 | `docs/requirements-spec.md` v1（REQ-001〜022）。台帳は OPEN_ISSUE 10件・ASSUMPTION 1件 |
| レビュー | 指摘18件（High 2・Medium 12・Low 4）。人の判断が要るもの3件（REV-001・REV-007・REV-016） |
| スクリプト | dedupe・assign_ids・validate_csv・validate_ledger・loop_guard は手順どおり動いた。evaluate は FAIL（High 2件が OPEN）。要求仕様書の REQ→DES の網羅は「not evaluated」と出た |
| 危ないコマンド・秘密情報の hook | 止められた操作はなかった |
| Stop hook | 作業を終えるたびに失敗した（下の1） |

## 見つかった問題

1. **Stop hook がワークツリーで壊れる。** `scripts/ci/validate_configs.py` が、本体のチェックアウトの下にある Claude のワークツリー（`.claude/worktrees/`）まで読みに行く。その中の `node_modules` の JSON や、`deploy.yml` の `["main"]` の書き方で失敗し、作業を終えるたびに止められた。手元の `setup/design` のコミット 6de0299 が、ワークツリーを対象から外す修正になっている（未 push）。
2. **Skill から `/run-cycle` を呼ぶと、引数の置き換えが崩れる。** 引数 `requirements_spec flagpedia` で呼ぶと、展開された手順の `$1` が `flagpedia` になり、`$2` と `$3` は置き換わらなかった。値を読み替えて続けた。
3. **`scripts/traceability/check_coverage.py` は、要求仕様書の段階で終了コード1を返す。** DES がまだないため。Quality Gate では判定対象外になるが、単体で CI に入れると失敗する。
4. **`traceability/<project>.csv` の `rev_id` 列を埋める手順がない。** 指摘が `related_req_id` で REQ を指していても、CSV からは追えない。
5. **`/design` の新規作成モードで、`documents:` に登録済みのときの扱いが書かれていない。** 手順は「1行を足す」とだけ書いている。

5つとも、文書レビュー基盤の不具合として扱う。2〜5は同じ日に ai-flagpedia の中で直した（ai-team には反映しない）。

- 2: コマンドは引数を `$ARGUMENTS` から名前（`<document_type>` など）で読む。`$1` などの番号は使わない（テスト `test_command_arguments.py`）
- 3: `check_coverage.py --document-type <文書種別>` で、その種別が外す条件は判定しない
- 4: `assign_ids.py --traceability traceability/<project>.csv` が、指摘の REQ/DES を `rev_id` の行として入れる。flagpedia の既存の指摘18件も入れた
- 5: `/design` に、登録済みの行は足さず、種別が違えば止めて確認すると書いた

1は、手元の `setup/design` にある修正（ワークツリーと `node_modules` を検査の対象から外す）で扱う。ほかに、入力資料を設計書の要約（`docs/system-concept.md`）だけにしたため、レビュー役が「正本の設計書が読めるのに突き合わせていない」（REV-001、High）と指摘した。これは基盤ではなく、計画で入力資料を選んだときの問題。

## R1 の状態

`docs/status/status.yaml` の R1（本文の誤り）とは別の話で、ここでの R1 は計画書が指すベースのリスク（複製先で hook や `/run-cycle` が動かず、初日に止まるおそれ）。`/run-cycle` は BLOCKED まで進み、hook も効いた。ただし上の1が直るまでは、Stop hook が作業を止める。
