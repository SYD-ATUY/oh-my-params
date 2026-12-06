Status: In Review

# docs/public-check-ci-npm-test

- 承認の対象：`b580360`（`docs/public-check-ci-npm-test`）
- 変更の区分：重要（理由：事前チェックと CI の仕組みにかかわるタスクの変更。`PROJECT.md` 7 節）

## 承認していただく事項

1. `docs/specs/public-check/tasks.md` のタスク 8 に、CI（`ci.yml`、`pages.yml`、`catalog-update.yml`）の試験を `npm test` にそろえる作業を加える。`tasks.md` の `Status:` を人間が `Approved` に書き換える

差分の全文：

```diff
-Status: Approved
+Status: In Review
-| 8 | `pages.yml` と `ci.yml` に公開前の検査を入れ、`.gitignore` に `*:Zone.Identifier` を足す。`PROJECT.md` 3 節と 9 節のコマンドと手順を更新する変更を、別の `docs/` ブランチで提案する | AC-1-9 | 6、7 |
+| 8 | `pages.yml` と `ci.yml` に公開前の検査を入れ、`.gitignore` に `*:Zone.Identifier` を足す。`ci.yml`、`pages.yml`、`catalog-update.yml` で個別に実行している試験を `npm test` にそろえ、`tests/test_check_public.py` も CI で動くようにする。`PROJECT.md` 3 節と 9 節のコマンドと手順を更新する変更を、別の `docs/` ブランチで提案する | AC-1-9 | 6、7 |
```

## 報告

1. 変更内容：タスク 8 の範囲を広げた（タスク：なし。`feat/public-check-1` の記録の 4 で提案し、2026-12-06 にチャットで人間が方針を決めたもの）
2. 確認方法と結果：`npm test`（197 件成功、11 件成功、`check_public` 指摘 0 件）、`python3 build.py` 成功
3. 動作を検証していない部分：
   - 文書だけの変更。`docs/specs/public-check/e2e.feature` の 13 シナリオと前提 A1〜A6 は、今も未実施・未確認（`feat/public-check-1` の記録と同じ）
   - `catalog-update.yml` を `npm test` にすると、`check_public.py` が新しいカタログも検査する。カタログに公開のアドレスなどが含まれていると、カタログの更新が「試験の失敗」として報告される。今のカタログ 2 つは指摘 0 件
