Status: In Review

# docs/ci-actions-verified

- 承認の対象：`efd56e5`（`docs/ci-actions-verified`）
- 変更の区分：軽微（理由：確かめた結果の記録だけで、意図を変えない。`AGENTS.md` 2.3 により、spec の再承認なしに、この記録の承認で更新する）

## 承認していただく事項

1. `docs/specs/ci-actions/spec.md` の前提 B1〜B3 の状態の列と、`e2e.feature` の「試験とビルド」「デモの公開」への結果の注記を、下の差分のとおり更新する

## 報告

1. 変更内容：2026-12-07 の push（`c30a98f..80f7053`）の後の CI の結果を、spec に反映した（タスク：なし）
2. 確認方法と結果：
   - `gh run view` で、実行 `47730350228`（ci）と `47730350265`（pages）が成功したこと、各手順の結果、注記（ANNOTATIONS）が出ていないことを確かめた
   - デモのページが HTTP 200 を返し、`feat/child-preview` の子のリストのコードを含むことを確かめた
   - `npm test`、`python3 build.py`：成功
3. 動作を検証していない部分：
   - `e2e.feature` の「リリース」（次のリリースのとき）と「カタログの更新」（nac-aci の新しい版が出たとき）は未実施
   - 前提 B4、B5 は未確認。B1 は一部確認（`action-gh-release` と `create-pull-request` を除く）
   - デモの画面は、ブラウザで操作していない

## 差分の全文

```diff
diff --git a/docs/specs/ci-actions/e2e.feature b/docs/specs/ci-actions/e2e.feature
index 3ef5464..7e16c7d 100644
--- a/docs/specs/ci-actions/e2e.feature
+++ b/docs/specs/ci-actions/e2e.feature
@@ -6,6 +6,7 @@
   ワークフローの振る舞いを変えずに、アクションを Node.js 24 で動く版にする
 
   # manual: main に push し、Actions の画面で ci の実行が成功し、注記に Node.js 20 の廃止の注意がないことを確かめる
+  # result: 2026-12-07 確認済み（コミット 80f7053）。実行 47730350228 で npm test、smoke test、ビルド、成果物のアップロードが成功し、注記は出なかった
   @AC-2-1 @AC-2-2
   シナリオ: 試験とビルド
     もし main に push する
@@ -13,6 +14,7 @@
     かつ Node.js 20 の廃止の注意が出ない
 
   # manual: main に push し、Actions の画面で pages の実行が成功し、デモのページが開けることを確かめる
+  # result: 2026-12-07 確認済み（コミット 80f7053）。実行 47730350265 で公開前の検査を通り、デモが公開された（HTTP 200）。注記は出なかった
   @AC-2-1 @AC-2-2
   シナリオ: デモの公開
     前提 secret PUBLIC_DENYLIST が設定されている
diff --git a/docs/specs/ci-actions/spec.md b/docs/specs/ci-actions/spec.md
index cf52be4..d780e9b 100644
--- a/docs/specs/ci-actions/spec.md
+++ b/docs/specs/ci-actions/spec.md
@@ -27,8 +27,8 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| B1 | 新しい版でも、このワークフローが使う入力と出力（`fetch-depth`、`node-version`、`python-version`、`name`/`path`、`path`、`files`、`branch`/`title`/`body-path`/`commit-message`/`add-paths`、`page_url`）は変わらない | 各版のリリースノートを読む。CI で実行する | 一部確認（2026-12-07、リリースノートの「Breaking」と「Removed」の項を読んだ。削除された入力と出力（`setup-python` の `pip-install`、`create-pull-request` の `PULL_REQUEST_NUMBER`）は使っていない）。CI では未確認 |
-| B2 | `upload-pages-artifact` v4 から、ドットファイルを成果物に入れない。公開する `_site` には、ドットファイルがない | `pages.yml` の `_site` の作り方を読む（`index.html` と `docs/images` だけ）。CI で公開されたページを開く | 一部確認（2026-12-07、ワークフローを読んだ）。CI では未確認 |
-| B3 | GitHub が用意するランナーは、Node.js 24 のアクションに必要な版（v2.327.1 以上）である | CI | 未確認 |
+| B1 | 新しい版でも、このワークフローが使う入力と出力（`fetch-depth`、`node-version`、`python-version`、`name`/`path`、`path`、`files`、`branch`/`title`/`body-path`/`commit-message`/`add-paths`、`page_url`）は変わらない | 各版のリリースノートを読む。CI で実行する | 一部確認（2026-12-07、リリースノートの「Breaking」と「Removed」の項を読んだ。削除された入力と出力（`setup-python` の `pip-install`、`create-pull-request` の `PULL_REQUEST_NUMBER`）は使っていない。CI の実行 `47730350228`（ci）と `47730350265`（pages）、コミット `80f7053` で、`checkout`、`setup-node`、`setup-python`、`upload-artifact`、`configure-pages`、`upload-pages-artifact`、`deploy-pages` が成功した）。`action-gh-release` と `create-pull-request` は、まだ実行していない |
+| B2 | `upload-pages-artifact` v4 から、ドットファイルを成果物に入れない。公開する `_site` には、ドットファイルがない | `pages.yml` の `_site` の作り方を読む（`index.html` と `docs/images` だけ）。CI で公開されたページを開く | 確認済み（2026-12-07、CI の実行 `47730350265`、コミット `80f7053`。デモが公開され、HTTP 200 を返した） |
+| B3 | GitHub が用意するランナーは、Node.js 24 のアクションに必要な版（v2.327.1 以上）である | CI | 確認済み（2026-12-07、CI の実行 `47730350228`、`47730350265`。GitHub のランナーで、Node.js 20 の廃止の注意なしに成功した） |
 | B4 | `softprops/action-gh-release` v3 は、今と同じくタグのリリースに HTML を添付する | 次のリリースのとき、人間がタグを push して確かめる | 未確認 |
 | B5 | `peter-evans/create-pull-request` v8 は、今と同じくカタログのプルリクエストを作る | nac-aci の新しい版が出て、`catalog-update.yml` がプルリクエストを作ったときに確かめる | 未確認 |
```
