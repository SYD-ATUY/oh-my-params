Status: In Review

# docs/replace-owner

- 承認の対象：`e113dcd`（`docs/replace-owner`）
- 変更の区分：軽微（理由：README と例のワークフローの、置き字のままだった `OWNER` を、実際のリポジトリの持ち主にするだけ。ツールの振る舞いは変わらない）

## 承認していただく事項

1. `docs/replace-owner` を `main` に取り込む

## 報告

1. 変更内容：`README.md`、`README.ja.md` のデモのリンクと `git clone` の URL、`examples/pr-review.yml` のツールのリポジトリを、`OWNER` から `SYD-ATUY`（Pages のホスト名は `syd-atuy.github.io`）にした（タスク：なし）
2. 確認方法と結果：
   - デモのリンク（`?demo=compare&lang=ja`）とリポジトリの URL が HTTP 200 を返すことを確かめた
   - `grep` で、3 ファイルに `OWNER` が残っていないことを確かめた
   - `npm test`、`python3 build.py`：成功
3. 動作を検証していない部分：
   - `examples/pr-review.yml` を、利用者のリポジトリで実行していない
   - `PROJECT.md`「現在の状態・未確認事項」の「`OWNER` が置き換えられていない」の行は、まだ残っている。`PROJECT.md` の変更は「重要」なので、この軽微な変更には含めていない
