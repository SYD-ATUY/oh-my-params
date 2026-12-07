Status: In Review

# docs/public-check-verified

- 承認の対象：`634d5af`（`docs/public-check-verified`）
- 変更の区分：軽微（理由：確かめた結果の記録だけで、意図を変えない。`AGENTS.md` 2.3 により、spec の再承認なしに、この記録の承認で更新する）

## 承認していただく事項

1. `docs/specs/public-check/spec.md` の「前提と確かめ方」の状態の列（A2〜A6）と、`e2e.feature` の AC-1-9 のシナリオへの結果の注記を、下の差分のとおり更新する
2. 手動の確認の結果を、`# manual:` の次の行に `# result: <日付> <結果>（コミット <ハッシュ>）。<根拠>` と書く形を、この場かぎりの形として認める。`PROJECT.md` 8 節は、手動の確認の結果の残し方を未定にしている。決めるときは `PROJECT.md` の変更として提案する

## 報告

1. 変更内容：2026-12-06〜07 に確かめた結果を、spec に反映した（タスク：なし）
2. 確認方法と結果：
   - CI の実行 `47728170558`（secret なし）と `47728476403`（secret あり。再実行で成功）の、ログと手順の結果を `gh run view` で読んだ。どちらもコミット `c30a98f` の実行
   - デモのページ `https://syd-atuy.github.io/oh-my-params/` が HTTP 200 を返し、版が `2.0.0-dev` であることを確かめた
   - `npm test`、`python3 build.py`：成功
3. 動作を検証していない部分：
   - A1（fork からの pull request に secret が渡らない）：未確認
   - A2〜A5：一部だけ確認（どこまで確かめたかは、差分の状態の列に書いた）
   - 画面のデモの中身（見本データの読み込みなど）は、ブラウザで操作していない
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - 承認していただく事項の 2
   - `spec.md` の表の下の「確かめ方の『CI』は、`PROJECT.md` 3 節の区分に加える提案です」は、すでに `PROJECT.md` に入ったので古い。意図にかかわらない文だが、状態の列ではないので、この記録では直していない
6. 範囲外で気づいた改善点：
   - GitHub Actions が Node.js 20 のアクション（`checkout@v4`、`setup-node@v4`、`setup-python@v5`、`configure-pages@v5`、`deploy-pages@v4`、`upload-artifact@v4`）について、廃止の注意を出している
   - README と `examples/pr-review.yml` の `OWNER` を `SYD-ATUY` に置き換えられる

## 差分の全文

```diff
diff --git a/docs/specs/public-check/e2e.feature b/docs/specs/public-check/e2e.feature
index 3108412..89ba1cb 100644
--- a/docs/specs/public-check/e2e.feature
+++ b/docs/specs/public-check/e2e.feature
@@ -116,6 +116,7 @@
     ならば 終了コードは 2 である
 
   # manual: PUBLIC_DENYLIST を設定しない状態と設定した状態で pages.yml を実行し、前者ではデプロイの前に失敗し、後者では公開されることを Actions の画面で確かめる
+  # result: 2026-12-07 確認済み（コミット c30a98f）。設定しない状態：実行 47728170558 で検査が終了コード 2、デプロイまで進まなかった。設定した状態：実行 47728476403 で検査を通り公開された（1 回目はデプロイの手順が GitHub 側の成果物の取得で失敗し、再実行で成功）
   @AC-1-9
   シナリオ: 検査を通らなければ公開しない
     前提 GitHub の secret PUBLIC_DENYLIST が設定されていない
diff --git a/docs/specs/public-check/spec.md b/docs/specs/public-check/spec.md
index 7994870..8361cb4 100644
--- a/docs/specs/public-check/spec.md
+++ b/docs/specs/public-check/spec.md
@@ -68,10 +68,10 @@ Status: Approved
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
 | A1 | GitHub Actions の secret は、fork からの pull request のワークフローには渡らない | CI（GitHub のドキュメントと、fork からの pull request での実行） | 未確認 |
-| A2 | GitHub の secret は、複数行の値を持ち、環境変数でそのまま渡せる | CI | 未確認 |
-| A3 | `actions/checkout` で `fetch-depth: 0` にすると、すべてのブランチとタグの履歴が取得され、`git rev-list --all` でたどれる | CI | 未確認 |
-| A4 | GitHub Actions のログは、secret の値と完全に一致する文字列を伏せるが、それだけに頼らない（出力に禁止語を出さないことで守る） | 単体試験（AC-1-10 の試験） | 未確認 |
-| A5 | PNG のテキストのメタデータは、`tEXt`・`zTXt`・`iTXt`・`eXIf` のチャンクだけに入る（PNG 仕様 第 3 版） | 単体試験（チャンクを入れた PNG を作って検査する） | 未確認 |
-| A6 | PyYAML の `compose` は、`!env` / `!vault` のタグとマージキー（`<<`）を含む NaC のデータを、タグを解決せずに読める | 単体試験（`tests/fixtures/` のすべての YAML を読む） | 未確認 |
+| A2 | GitHub の secret は、複数行の値を持ち、環境変数でそのまま渡せる | CI | 一部確認（2026-12-07、CI の実行 `47728476403`、コミット `c30a98f`）。secret から禁止語が 1 つ以上届いた（`--require-denylist` が終了コード 2 にならなかった）。複数行のすべてが届いたかは、出力に語を出さないため確かめていない |
+| A3 | `actions/checkout` で `fetch-depth: 0` にすると、すべてのブランチとタグの履歴が取得され、`git rev-list --all` でたどれる | CI | 一部確認（2026-12-07、CI の実行 `47728476403`、コミット `c30a98f`）。GitHub にある `main` の 92 コミットがすべて検査された。リポジトリにはブランチが 1 つしかなく、タグもないため、複数のブランチとタグの場合は確かめていない |
+| A4 | GitHub Actions のログは、secret の値と完全に一致する文字列を伏せるが、それだけに頼らない（出力に禁止語を出さないことで守る） | 単体試験（AC-1-10 の試験） | 一部確認（2026-12-06、単体試験 `test_denylist_from_env`、`test_private_key_and_tokens`）。出力に禁止語とトークンを出さないことは確かめた。GitHub のログの伏せ字そのものは確かめていない |
+| A5 | PNG のテキストのメタデータは、`tEXt`・`zTXt`・`iTXt`・`eXIf` のチャンクだけに入る（PNG 仕様 第 3 版） | 単体試験（チャンクを入れた PNG を作って検査する） | 一部確認（2026-12-06、単体試験 `test_png_metadata`）。`tEXt` と `eXIf` を入れた PNG で検出できることを確かめた。`zTXt`・`iTXt` の検出と、ほかのチャンクにテキストが入らないことは確かめていない |
+| A6 | PyYAML の `compose` は、`!env` / `!vault` のタグとマージキー（`<<`）を含む NaC のデータを、タグを解決せずに読める | 単体試験（`tests/fixtures/` のすべての YAML を読む） | 確認済み（2026-12-06、単体試験 `test_fixtures_have_no_findings`、`test_secret_allowed_forms`、`test_secret_through_merge_key`） |
 
 確かめ方の「CI」は、`PROJECT.md` 3 節の区分に加える提案です（`docs/project-md` のレビューで扱う）。
```
