Status: In Review

# docs/spec-public-check

- 承認の対象：`845b2af`（`docs/spec-public-check`）
- 変更の区分：重要（理由：公開の検査と CI・配布の仕組みの要件と spec。`PROJECT.md` 7 節）
- 前提：`docs/project-md`（`AGENTS.md` と `PROJECT.md`）の承認。受け入れ基準と注記の形は、`PROJECT.md` 8 節の案に従っている

## 承認していただく事項

1. 要件 `docs/requirements.md` の 1 節（AC-1-1〜AC-1-10 と対象外）。`Status:` を人間が `Approved` に書き換える
2. spec 一式 `docs/specs/public-check/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。文字のモック `mock.md` で出力の形を確かめていただく（画面の操作の流れは変わらないため、触れるモックは作っていない）。各ファイルの `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：公開する内容の検査の要件と spec 一式（タスク：なし。実装のタスクは `tasks.md` の 1〜8）
2. 確認方法と結果：
   - `node tests/run.js`：197 件成功、失敗 0
   - `python3 tests/check_public.py`：指摘 0 件（`.public-denylist` なし）
   - 背景の事実を確かめた：`pages.yml` は `check_public.py` を実行しない。CI には `.public-denylist` がない。`docs/images/` の PNG 12 枚には、今はテキストのメタデータがない。今の見本データの秘密の値は、すべて `!env` か `sample-not-a-real-` で、シリアル番号はすべて `SAMPLE` で始まる（どれも 2026-12-06）
3. 動作を検証していない部分：
   - 実装がないため、`e2e.feature` の 13 シナリオはすべて未実施
   - `spec.md` の前提 A1〜A6 はすべて未確認
   - `python3 build.py`：未実施（この環境に PyYAML がない）
   - `e2e.feature` の 1 行目を `Status:` にしたため、`# language: ja` が 2 行目にある。Gherkin のツールがこれを言語の指定として読むかは未確認（このプロジェクトでは、今は Gherkin のツールを使っていない）
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - 確かめ方の区分「CI」は、`PROJECT.md` 3 節にまだない。`docs/project-md` に加えて提案する
   - 検査を通すまで公開できなくなるため、secret `PUBLIC_DENYLIST` の設定（人間）が、タスク 8 の取り込みの前に要る
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `tests/check_public.py` は `LICENSE` と `THIRD_PARTY_NOTICES.txt` を飛ばすが、`NOTICE` は検査している（今は指摘なし）
