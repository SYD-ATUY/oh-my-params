Status: In Review

# docs/verified-2.0.0

- 承認の対象：`e3c976d`（`docs/verified-2.0.0`）
- 変更の区分：軽微（理由：確かめた結果の記録だけで、意図を変えない。`AGENTS.md` 2.3 により、spec の再承認なしに、この記録の承認で更新する）

## 承認していただく事項

1. `ci-actions`、`ci-permissions`、`js-yaml-update` の 3 つの spec の「前提と確かめ方」の状態の列と、`e2e.feature` の結果の注記を、下の差分のとおり更新する。`js-yaml-update` の試験の注記から「（タスクで加える）」を除く（試験はすでにある）

## 報告

1. 変更内容：v2.0.0 のリリース（2026-12-07）までに確かめた結果を、spec に反映した（タスク：なし）
2. 確認方法と結果：
   - タグ `v2.0.0` の CI の実行 `47759583414` を `gh` で読んだ。`test` と `release` の job の全手順が成功。`release` の job の権限は `Contents: write`、checkout は `persist-credentials: false`、公開前の検査は 0 件、成果物の受け取りに成功、リリースを作り `oh-my-params.html` を添付
   - リリースに添付されたファイルと、`test` の job の成果物をダウンロードし、SHA-256 が一致することを確かめた。添付されたファイルの版の表示が `2.0.0` で、js-yaml 4.3.3 の表記を含むことを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 前提 D1 のうち、ブラウザで js-yaml が読めること（人間の画面の確認を待つ）
   - 前提 A1、B5、D4 の `!!omap`、`ci-actions` の「カタログの更新」のシナリオ（nac-aci の新しい版が出たとき）
   - リリースのページの本文（リリースノート）は空のまま

## 差分の全文

```diff
diff --git a/docs/specs/ci-actions/e2e.feature b/docs/specs/ci-actions/e2e.feature
index 7e16c7d..297b7ae 100644
--- a/docs/specs/ci-actions/e2e.feature
+++ b/docs/specs/ci-actions/e2e.feature
@@ -23,6 +23,7 @@
     かつ Node.js 20 の廃止の注意が出ない
 
   # manual: 次のリリースで、人間がタグ v<版> を push し、リリースに HTML が添付されることを確かめる
+  # result: 2026-12-07 確認済み（コミット 0f9c2d2、タグ v2.0.0）。実行 47759583414 で、公開前の検査を通り、リリースに oh-my-params.html が添付された
   @AC-2-2
   シナリオ: リリース
     もし タグ v<版> を push する
diff --git a/docs/specs/ci-actions/spec.md b/docs/specs/ci-actions/spec.md
index d780e9b..3c53a26 100644
--- a/docs/specs/ci-actions/spec.md
+++ b/docs/specs/ci-actions/spec.md
@@ -27,8 +27,8 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| B1 | 新しい版でも、このワークフローが使う入力と出力（`fetch-depth`、`node-version`、`python-version`、`name`/`path`、`path`、`files`、`branch`/`title`/`body-path`/`commit-message`/`add-paths`、`page_url`）は変わらない | 各版のリリースノートを読む。CI で実行する | 一部確認（2026-12-07、リリースノートの「Breaking」と「Removed」の項を読んだ。削除された入力と出力（`setup-python` の `pip-install`、`create-pull-request` の `PULL_REQUEST_NUMBER`）は使っていない。CI の実行 `47730350228`（ci）と `47730350265`（pages）、コミット `80f7053` で、`checkout`、`setup-node`、`setup-python`、`upload-artifact`、`configure-pages`、`upload-pages-artifact`、`deploy-pages` が成功した）。`action-gh-release` と `create-pull-request` は、まだ実行していない |
+| B1 | 新しい版でも、このワークフローが使う入力と出力（`fetch-depth`、`node-version`、`python-version`、`name`/`path`、`path`、`files`、`branch`/`title`/`body-path`/`commit-message`/`add-paths`、`page_url`）は変わらない | 各版のリリースノートを読む。CI で実行する | 一部確認（2026-12-07、リリースノートの「Breaking」と「Removed」の項を読んだ。CI の実行 `47730350228`、`47730350265` で、`checkout`、`setup-node`、`setup-python`、`upload-artifact`、`configure-pages`、`upload-pages-artifact`、`deploy-pages` が、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`） で `download-artifact`、`action-gh-release` が成功した）。`create-pull-request` は、まだ実行していない |
 | B2 | `upload-pages-artifact` v4 から、ドットファイルを成果物に入れない。公開する `_site` には、ドットファイルがない | `pages.yml` の `_site` の作り方を読む（`index.html` と `docs/images` だけ）。CI で公開されたページを開く | 確認済み（2026-12-07、CI の実行 `47730350265`、コミット `80f7053`。デモが公開され、HTTP 200 を返した） |
 | B3 | GitHub が用意するランナーは、Node.js 24 のアクションに必要な版（v2.327.1 以上）である | CI | 確認済み（2026-12-07、CI の実行 `47730350228`、`47730350265`。GitHub のランナーで、Node.js 20 の廃止の注意なしに成功した） |
-| B4 | `softprops/action-gh-release` v3 は、今と同じくタグのリリースに HTML を添付する | 次のリリースのとき、人間がタグを push して確かめる | 未確認 |
+| B4 | `softprops/action-gh-release` v3 は、今と同じくタグのリリースに HTML を添付する | 次のリリースのとき、人間がタグを push して確かめる | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。リリースが作られ、`oh-my-params.html` が添付された） |
 | B5 | `peter-evans/create-pull-request` v8 は、今と同じくカタログのプルリクエストを作る | nac-aci の新しい版が出て、`catalog-update.yml` がプルリクエストを作ったときに確かめる | 未確認 |
diff --git a/docs/specs/ci-permissions/e2e.feature b/docs/specs/ci-permissions/e2e.feature
index 66b67c9..520a12a 100644
--- a/docs/specs/ci-permissions/e2e.feature
+++ b/docs/specs/ci-permissions/e2e.feature
@@ -5,12 +5,14 @@
 機能: CI の権限を最小にする
 
   # manual: ci.yml を読み、全体が contents: read で、contents: write が release の job にだけあることを確かめる。main への push の実行で、test の job の権限（Set up job のログの GITHUB_TOKEN Permissions）が Contents: read であることを確かめる
+  # result: 2026-12-07 確認済み（コミット 52f2f4d ほか）。実行 47743711540 の test の job の権限は Contents: read と Metadata: read。release の job はタグのときだけ動き、main への push ではスキップされた
   @AC-3-1
   シナリオ: 書き込みの権限はリリースの job だけ
     もし main に push する
     ならば test の job は書き込みの権限を持たない
 
   # manual: 次のリリースで、人間がタグ v<版> を push し、release の job が公開前の検査を通ってから HTML を添付することを確かめる
+  # result: 2026-12-07 確認済み（コミット 0f9c2d2、タグ v2.0.0）。実行 47759583414 で、release の job（権限は Contents: write、persist-credentials: false）が公開前の検査を通ってから、test の job の成果物（SHA-256 が一致）をリリースに添付した
   @AC-3-2 @AC-3-3
   シナリオ: リリース
     もし タグ v<版> を push する
diff --git a/docs/specs/ci-permissions/spec.md b/docs/specs/ci-permissions/spec.md
index a58505a..5b044c2 100644
--- a/docs/specs/ci-permissions/spec.md
+++ b/docs/specs/ci-permissions/spec.md
@@ -20,7 +20,7 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| C1 | job ごとの `permissions` は、ワークフロー全体の `permissions` を、その job について置き換える | GitHub のドキュメント。CI でタグを push する | 未確認 |
-| C2 | `actions/download-artifact@v8` は、同じ実行の別の job が `actions/upload-artifact@v7` で上げた成果物を取れる | CI でタグを push する | 未確認 |
-| C3 | `persist-credentials: false` でも、`--history` の検査（手元の git だけを読む）は動く | CI でタグを push する。手元では、認証なしの clone で `--history` を実行する | 未確認 |
-| C4 | `softprops/action-gh-release` は、checkout の認証の情報ではなく、自分の `token`（既定は `GITHUB_TOKEN`）でリリースを作る | アクションのドキュメント。CI でタグを push する | 未確認 |
+| C1 | job ごとの `permissions` は、ワークフロー全体の `permissions` を、その job について置き換える | GitHub のドキュメント。CI でタグを push する | 確認済み（2026-12-07。CI の実行 `47743711540` の `test` の job の権限は `Contents: read` と `Metadata: read`、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`） の `release` の job の権限は `Contents: write`） |
+| C2 | `actions/download-artifact@v8` は、同じ実行の別の job が `actions/upload-artifact@v7` で上げた成果物を取れる | CI でタグを push する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`release` の job が `test` の job の成果物を取り、リリースに添付したファイルは、成果物と SHA-256 が一致した） |
+| C3 | `persist-credentials: false` でも、`--history` の検査（手元の git だけを読む）は動く | CI でタグを push する。手元では、認証なしの clone で `--history` を実行する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`persist-credentials: false` の checkout で、公開前の検査（`--history --require-denylist`）が 0 件で通った） |
+| C4 | `softprops/action-gh-release` は、checkout の認証の情報ではなく、自分の `token`（既定は `GITHUB_TOKEN`）でリリースを作る | アクションのドキュメント。CI でタグを push する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`persist-credentials: false` のまま、`action-gh-release` がリリースを作り、ファイルを添付した） |
diff --git a/docs/specs/js-yaml-update/e2e.feature b/docs/specs/js-yaml-update/e2e.feature
index a3d8162..0eda67f 100644
--- a/docs/specs/js-yaml-update/e2e.feature
+++ b/docs/specs/js-yaml-update/e2e.feature
@@ -5,6 +5,7 @@
 機能: 同梱の js-yaml の既知の脆弱性を直す
 
   # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js が、先頭の表記の 1 行と、除いた source map の行のほかは npm の dist/js-yaml.min.js と同じであること、先頭の表記が 4.3.3 であることを確かめる
+  # result: 2026-12-07 確認済み（コミット aa079de）。tarball の sha512 が npm の値と一致し、vendor/js-yaml.min.js は先頭の表記の 1 行と除いた source map の行のほかは npm の dist/js-yaml.min.js と同じ（diff）。NOTICE の表記は 4.3.3
   @AC-4-1 @AC-4-3
   シナリオ: 修正版を同梱する
     もし js-yaml を 4.3.3 にする
@@ -17,14 +18,14 @@
     もし js-yaml を 4.3.3 にする
     ならば 今の単体試験と、公式の nac-aci の例の smoke test がすべて通る
 
-  # test: tests/run.js "yaml: large legitimate merges load"（タスクで加える）
+  # test: tests/run.js "yaml: large legitimate merges load"
   @AC-4-4
   シナリオ: 正当な大きい取り込みは読める
     前提 20 個のキーのテンプレートを、5000 個の要素が << で取り込む YAML がある
     もし その YAML を読む
     ならば 読み込みは成功し、すべての要素にテンプレートのキーがある
 
-  # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"（タスクで加える）
+  # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"
   @AC-4-1
   シナリオ: マージキーの連鎖で止まらない
     前提 マージキーを大量に連ねた YAML がある
diff --git a/docs/specs/js-yaml-update/spec.md b/docs/specs/js-yaml-update/spec.md
index c650564..d173a6e 100644
--- a/docs/specs/js-yaml-update/spec.md
+++ b/docs/specs/js-yaml-update/spec.md
@@ -20,8 +20,8 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 未確認 |
-| D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 未確認 |
-| D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 未確認 |
-| D5 | 上限を 1,000,000 にすると、正当なデータ（20 個のキーを 5000 個に取り込む。計 10 万個）は読め、攻撃の連鎖（長さ 2000〜20000）は 1 秒以内に誤りで止まる | 単体試験。2026-12-07 に手元で測った（正当なデータ 67ms で読めた。連鎖は 300ms 以内に止まった。既定の 10000 では、20 個のキーを 499 個に取り込むだけで拒まれた） | 一部確認（2026-12-07、手元で測った。単体試験はタスクで加える） |
-| D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。攻撃の YAML では試していない） |
+| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 一部確認（2026-12-07、Node.js で読めることを `tests/run.js` と CLI で確かめた。ブラウザで読めることは、人間の画面の確認を待つ） |
+| D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 確認済み（2026-12-07、`tests/run.js` の YAML の試験 4 件と値の出どころの試験が、4.3.3 で通った。CI の実行 `47759583414` でも通った） |
+| D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 確認済み（2026-12-07、`tests/run.js` と、公式の nac-aci の例の smoke test が通った。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめた） |
+| D5 | 上限を 1,000,000 にすると、正当なデータ（20 個のキーを 5000 個に取り込む。計 10 万個）は読め、攻撃の連鎖（長さ 2000〜20000）は 1 秒以内に誤りで止まる | 単体試験。2026-12-07 に手元で測った（正当なデータ 67ms で読めた。連鎖は 300ms 以内に止まった。既定の 10000 では、20 個のキーを 499 個に取り込むだけで拒まれた） | 確認済み（2026-12-07、試験 `yaml: large legitimate merges load` と `yaml: very deep merge chains are rejected instead of hanging` が通った） |
+| D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。マージキーの連鎖は、試験 `yaml: very deep merge chains are rejected instead of hanging` で止まることを確かめた。`!!omap` は試していない。`nac.js` が使う CORE スキーマは `!!omap` を読まない） |
```
