Status: In Review

# docs/project-md

- 承認の対象：`2f7238c`（`docs/project-md`。`ddb7d2e`、`7f7b689`、`2f7238c` の 3 コミット。`0ab58cf` は記録の追加）
- 変更の区分：重要（理由：開発上の取り決め（`AGENTS.md`、`PROJECT.md`）を定める。`PROJECT.md` 7 節）

## 承認していただく事項

1. `AGENTS.md` をこのリポジトリに導入する（汎用の規則をそのまま。sha256 `27589451cfdce0d45936db64c54fe633f63abd3060c18a38c3d4abcc6e209bea`）
2. `PROJECT.md` の内容。「案」と書いた事項（4 節の書式・静的解析を除く 8 節、9 節の案）は、承認によって決定になる
3. `PROJECT.md` の `Status:` を、人間が `Approved` に書き換える
4. `docs/reviews/README.md`（記録の書式と雛形）。`Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：`AGENTS.md` の導入、`PROJECT.md` の新規作成、レビューの記録の雛形（タスク：なし）。2026-12-06 の人間の決定を反映した（コミットメッセージは英語、既存の機能の要件は遡らない）。`docs/spec-public-check` で使う確かめ方の区分「CI」を 3 節に加えた。
2. 確認方法と結果：
   - `node tests/run.js`：197 件成功、失敗 0（`main` の内容）
   - `python3 tests/check_public.py`：指摘 0 件（`.public-denylist` なし。一般の検査だけ）
   - `PROJECT.md` に書いた事実は、README、ソースの冒頭のコメント、ワークフロー、`build.py`、`bin/omp.js` と突き合わせた。`src/` に外部との通信がないことは grep で確かめた
3. 動作を検証していない部分：
   - `python3 build.py`：未実施（この環境に PyYAML がない）
   - `tests/smoke.js`：未実施（文書だけの変更で、ネットワークも要る）
   - `PROJECT.md` の機能の記述（Excel の保護とフッター、伏せ字）は、README とコメントに基づく。動かして確かめていない
   - worktree ごとに pre-commit フックが要るかは未確認
   - spec がないため、未実施のシナリオと未確認の前提はない
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - `PROJECT.md` 7 節は「重要」の変更の記録に差分の全文を載せるとしているが、この記録には `AGENTS.md` の全文を載せず、変更なしで導入したことを sha256 で示した。差分は `git show ddb7d2e` で見られる。全文が要る場合は追記する
   - `AGENTS.md` が参照する `docs/agents-rationale.md` がない
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `PROJECT.template.md` はコミットしていない。適用が済んだ後は不要と考えた。残すなら追加する
   - README と `examples/pr-review.yml` の `OWNER` がまだ置き換えられていない
