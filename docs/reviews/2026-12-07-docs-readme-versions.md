Status: In Review

# docs/readme-versions

- 承認の対象：`0ed4911`（`docs/readme-versions`。2 コミット）
- 変更の区分：軽微（理由：README の 1 行の追加と、確かめた結果の記録。ツールの振る舞いは変わらない。軽微な変更 2 つを 1 つの記録にまとめた）

## 承認していただく事項

1. README（英語版と日本語版）の冒頭の特長の箇条書きに、対応する nac-aci の版（2.0.0 と 2.1.0）と、版が合わないときの動き（近い旧版を使い、画面上部に警告）を 1 行加え、「Supported versions」（「対応バージョン」）の節へ案内する（ワークロードの A2）
2. `docs/specs/pages-stable/` の前提 F1 を確認済み、F4 を一部確認にし、シナリオ「公開の権限はデプロイの job だけ」に結果を書く（下の差分のとおり。`AGENTS.md` 2.3 により、spec の再承認なしに、この記録の承認で更新する）

## 報告

1. 変更内容：上のとおり（タスク：なし）
2. 確認方法と結果：
   - 加えた 1 行の内容は、README の「Supported versions」の節と、`src/version.js` の説明（合う版がなければ近い旧版を使い、警告を出す）と一致する
   - `pages` の実行 `47786620919`（コミット `01ebb4d`）を `gh` で読んだ。`build` と `deploy` の job が 1 回目の試行で成功し、やり直しの手順はスキップされた。`build` の job の権限は `Contents: read`、`Metadata: read`、`Pages: read`
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - GitHub での README の表示と、見出しへのリンク（`#supported-versions`、`#対応バージョン`）が飛ぶことは見ていない
   - デプロイが失敗したときのやり直し（AC-8-2、前提 F2、F3、F4 の残り）は、失敗が起きたときに確かめる

## 差分の全文

```diff
diff --git a/README.ja.md b/README.ja.md
index 2fec6e0..9ec9aab 100644
--- a/README.ja.md
+++ b/README.ja.md
@@ -15,6 +15,7 @@
 
 - **HTML 1 ファイル、インストール不要。** Chrome か Edge で開きます。YAML はブラウザの外に出ません。
 - **データモデル全体に対応。** データ内のすべてのリストをシートにし、APIC GUI と同じく Tenant / Fabric のタブに分けます。[nac-aci](https://github.com/netascode/terraform-aci-nac-aci) モジュールから生成するため、新しいリリースにも追随できます。
+- **nac-aci 2.0.0 と 2.1.0 に対応。** Terraform のファイルから版を読み取り、その版のデータモデルを使います。ほかの版では近い旧版を使い、画面上部に警告を出します（[対応バージョン](#対応バージョン)）。
 - **実機に入る値を表示。** YAML で省略した値は NaC の既定値（または `defaults.nac.yaml`）で埋め、灰色で示します。複数ファイルは NaC と同じ規則で結合します。
 - **Excel 出力。** 表紙・改版履歴・目次・論理構成図・確認事項を含みます。
 - **日本語と英語。** 画面上部で切り替えます。Excel とレポートも同じ言語で出力します。
diff --git a/README.md b/README.md
index 278f4d9..092f291 100644
--- a/README.md
+++ b/README.md
@@ -17,6 +17,7 @@ However, in enterprise environments, operations teams, change approvers, and eng
 - **One HTML file, nothing to install.** Open it in Chrome or Edge. Your YAML never leaves the browser.
 - **The whole data model.** Every list in your data gets a sheet, arranged in Tenant / Fabric tabs like the APIC GUI.
   Generated from the [nac-aci](https://github.com/netascode/terraform-aci-nac-aci) module, so it follows new releases.
+- **nac-aci 2.0.0 and 2.1.0.** The release is read from your Terraform files and its data model is used; for other releases the nearest older one is used, with a warning in the header ([Supported versions](#supported-versions)).
 - **What the fabric will get.** Values you left out are filled with the NaC default (or your `defaults.nac.yaml`) and
   shown in grey. Files are merged with the same rules as NaC.
 - **Excel output** with cover page, revision history, table of contents, diagrams and findings.
diff --git a/docs/specs/pages-stable/e2e.feature b/docs/specs/pages-stable/e2e.feature
index efef89a..02d1144 100644
--- a/docs/specs/pages-stable/e2e.feature
+++ b/docs/specs/pages-stable/e2e.feature
@@ -5,6 +5,7 @@
 機能: デモの公開を安定させる
 
   # manual: main に push し、Actions の画面で build と deploy の 2 つの job が動き、build の job の権限（Set up job のログの GITHUB_TOKEN Permissions）に Pages と IdToken がないことを確かめる
+  # result: 2026-12-07 確認済み（コミット 01ebb4d）。実行 47786620919 で build と deploy の job が成功し、build の job の権限は Contents: read、Metadata: read、Pages: read だけ。configure-pages は Pages: read で動いた
   @AC-8-1 @AC-8-3
   シナリオ: 公開の権限はデプロイの job だけ
     もし main に push する
diff --git a/docs/specs/pages-stable/spec.md b/docs/specs/pages-stable/spec.md
index ebfe882..d264a0f 100644
--- a/docs/specs/pages-stable/spec.md
+++ b/docs/specs/pages-stable/spec.md
@@ -21,7 +21,7 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| F1 | 別の job でアップロードした `github-pages` の成果物を、`deploy-pages` が受け取れる（GitHub の公式の雛形のうち、Jekyll などの雛形と同じ形。静的なサイトの雛形は job が 1 つ） | CI | 未確認 |
+| F1 | 別の job でアップロードした `github-pages` の成果物を、`deploy-pages` が受け取れる（GitHub の公式の雛形のうち、Jekyll などの雛形と同じ形。静的なサイトの雛形は job が 1 つ） | CI | 確認済み（2026-12-07、CI の実行 `47786620919`、コミット `01ebb4d`。`build` の job でアップロードした成果物を、`deploy` の job の `deploy-pages` が受け取り、公開した） |
 | F2 | 同じ成果物に対して、`deploy-pages` を同じ job の中で続けて呼んでよい（人間の再実行と同じく、新しいデプロイが作られる） | CI。失敗を意図的には起こせないので、起きたときに確かめる | 未確認 |
 | F3 | 「成果物の情報が取れない」失敗は、アップロードとデプロイを別の job にすると起きにくくなる | 公開の実行の記録を、配布物を作るときに数える | 未確認 |
-| F4 | ステップの `continue-on-error: true` と `steps.<id>.outcome` で、失敗したときだけ次の手順を動かせる | CI | 未確認 |
+| F4 | ステップの `continue-on-error: true` と `steps.<id>.outcome` で、失敗したときだけ次の手順を動かせる | CI | 一部確認（2026-12-07、CI の実行 `47786620919`。1 回目が成功し、`outcome` が `failure` のときだけ動く手順はスキップされた。失敗したときに動くことは、まだ確かめていない） |
```
