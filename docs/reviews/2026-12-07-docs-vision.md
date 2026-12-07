Status: In Review

# docs/vision

- 承認の対象：`3dff79c`（`docs/vision`）
- 変更の区分：重要（理由：開発上の取り決め `PROJECT.md` 1 節の変更を含む。README の変更だけなら軽微）
- きっかけ：2026-12-07、人間が示した外部の提言（Oh My Params の位置づけと、なぜ作ったか）。人間の決定：README と `PROJECT.md` の両方に反映する。英語版では、日本の現場に一言だけ触れる

## 承認していただく事項

1. README（日本語版・英語版）の変更：
   - 題名の直後に、ビジョンの 1 行「From Parameter Sheets to Source of Truth.」
   - 「なぜ作ったか」（英語版は「Why Oh My Params?」）の節：背景、「パラメータシートという形は残し、正は Git に移す」という立場、段階的な移行のモデルの表（各段階で、このツールにすでにある機能だけを書いた。段階 5 はツールの外と明記）
   - 「正は Git の YAML」の節の「パラメータシートを延命させることではありません」を、「手で管理するパラメータシートを…」にした（「形は残す」と矛盾して読まれないため）
2. `PROJECT.md` 1 節の変更：ビジョンを加え、機能を足すかどうかの判断の基準にする。目的の「YAML を正とし」を「Git で版管理された YAML を正とし」にする。古い見出しの名前の参照を直す。`PROJECT.md` の `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：上のとおり（タスク：なし）
2. 確認方法と結果：
   - 移行のモデルの表に書いた機能が実在することを確かめた：`omp diff --before-ref`、`omp check --fail-on`、`omp diff --fail-on-new`（`bin/omp.js`）、`examples/pr-review.yml` の出力（変わるパラメータ、増えた・解消した確認事項、構成図）
   - 表の行と列の数が、日本語版と英語版で揃っていることを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - GitHub での表示（引用のブロック、表）を見ていない
   - 提言の文章のうち、次のものは入れていない：機能の列挙（README の「できること」と重なる）、「業界の構成管理のあり方を変える」などの強い言い方（README では控えた。Code Exchange の紹介文で使うかは人間が判断する）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/PROJECT.md b/PROJECT.md
index 2f445df..9d8314b 100644
--- a/PROJECT.md
+++ b/PROJECT.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # PROJECT.md
 
@@ -22,7 +22,8 @@ Status: Approved
 
 ## 1. プロジェクトの概要（必須）
 
-- 目的：Cisco ACI の Network as Code（NaC、nac-aci モジュール）の YAML を、`terraform apply` の前に人が読み、レビューし、文書にできるようにします。YAML を正とし、パラメータシートなどはすべて読み取り専用の生成物として出力します。
+- ビジョン：**From Parameter Sheets to Source of Truth.** ネットワーク構成の管理を、パラメータシート中心から、Git の YAML を正とする形へ移す入口になります。パラメータシートという形は残し、正は Git に移します。機能を足すかどうかは、この向きに沿うか（パラメータシートを手で管理しなくてよくなる方向か）で判断します（2026-12-07 に人間が決定）。
+- 目的：Cisco ACI の Network as Code（NaC、nac-aci モジュール）の YAML を、`terraform apply` の前に人が読み、レビューし、文書にできるようにします。Git で版管理された YAML を正とし、パラメータシートなどはすべて読み取り専用の生成物として出力します。
 - 主な利用者：NaC で ACI を運用するネットワークエンジニアと、変更のレビュー担当者。
 - 対象範囲：
   - ブラウザで開く HTML 1 ファイル（パラメータシート、確認事項、論理構成図、ガイド、変更前後の比較、Excel 出力）
@@ -30,7 +31,7 @@ Status: Approved
   - nac-aci モジュールから生成するデータモデルのカタログ
 - 対象外：
   - APIC や Terraform の操作（設定の反映、実機の状態の取得）
-  - 編集した Excel の取り込み（意図して設けない。README の「正は YAML、パラメータシートは生成物」）
+  - 編集した Excel の取り込み（意図して設けない。README の「正は Git の YAML、パラメータシートは生成物」）
 
 ## 2. 構成と技術（必須）
 
diff --git a/README.ja.md b/README.ja.md
index 278a683..167bcaf 100644
--- a/README.ja.md
+++ b/README.ja.md
@@ -1,5 +1,7 @@
 # Oh My Params
 
+> **From Parameter Sheets to Source of Truth.** ネットワーク構成の管理を、パラメータシート中心から、Git の YAML を正とする形へ。
+
 **Cisco ACI の [Network as Code（NaC）](https://netascode.cisco.com/) のデータを、反映する前に読む・レビューする・文書にするためのツールです。**
 
 同じ ACI の Terraform プロバイダーを使う場合でも、複雑な MO（管理オブジェクト）構造をリソースとして直接扱うより、NaC の抽象度の高い YAML のほうが、はるかに人間にとって読みやすく整理されています。
@@ -17,9 +19,28 @@
 - **Excel 出力。** 表紙・改版履歴・目次・論理構成図・確認事項を含みます。
 - **日本語と英語。** 画面上部で切り替えます。Excel とレポートも同じ言語で出力します。
 
+## なぜ作ったか
+
+クラウドでは、Terraform などでインフラをコードとして宣言的に定義・管理する Infrastructure as Code（IaC）が当たり前になりました。ネットワークでは、機器ごとの設定や抽象化の難しさから、CLI での設定と、手で管理するパラメータシートを中心にした運用が今も多く残っています。Cisco ACI のコントローラと NaC のデータモデルは、ネットワークを宣言的に定義する土台を用意しました。
+
+それでも、技術だけでは運用は変わりません。パラメータシートは、設計レビュー・承認・構築・運用の引き継ぎといった業務に深く組み込まれていて、いきなりなくすことはできません。問題はパラメータシートという形ではなく、それが構成の唯一の管理元になっていることです。
+
+Oh My Params は、パラメータシートという形は残したまま、正を Git の YAML に移します。シートは必要なときに生成する文書になり、そこから一段ずつ先へ進めます。
+
+| 段階 | 管理のあり方 | Oh My Params でできること |
+| --- | --- | --- |
+| 0 | パラメータシート（Excel）を手で管理し、それが正 | － |
+| 1 | Git の YAML を正にし、パラメータシートは生成する | パラメータシート・論理構成図・Excel の生成（生成物であることを表示し、シートを保護） |
+| 2 | Git で変更の差分を見る | 変更想定との比較、`omp diff --before-ref` |
+| 3 | プルリクエストでレビュー・承認する | [`examples/pr-review.yml`](examples/pr-review.yml)：プルリクエストごとに、変わるパラメータ・増えた確認事項・構成図を書き込む |
+| 4 | CI で構成を自動で検査する | `omp check --fail-on`、`omp diff --fail-on-new` |
+| 5 | `terraform plan` を確かめて適用する | ツールの外（NaC と Terraform の役目） |
+
+どの段階からでも始められます。目指すのは、パラメータシートを作ることではなく、パラメータシートを手で管理しなくてよくすることです。
+
 ### 正は Git の YAML、パラメータシートは生成物
 
-このツールの目的は、手で管理するパラメータシートから、設定をコードで管理する運用へ移ることです。パラメータシートを延命させることではありません。出力するものはすべて **生成物であり、読み取り専用** です。
+このツールの目的は、手で管理するパラメータシートから、設定をコードで管理する運用へ移ることです。手で管理するパラメータシートを延命させることではありません。出力するものはすべて **生成物であり、読み取り専用** です。
 
 - Excel・論理構成図・レポートは編集しないでください。変更は Git の YAML に対して行い、出力し直してください。
 - Excel のシートは既定で保護します（パスワードなし。誤って書き換えないためのもので、セキュリティではありません）。すべてのページの下部に、生成物であること・正は YAML であること・生成日時・元データの識別子を入れます。
diff --git a/README.md b/README.md
index cd07ac0..5a1e712 100644
--- a/README.md
+++ b/README.md
@@ -1,5 +1,7 @@
 # Oh My Params
 
+> **From Parameter Sheets to Source of Truth.** Move network configuration management from hand-maintained parameter sheets to YAML in Git as the single source of truth.
+
 **A tool for reading, reviewing, and documenting Cisco ACI [Network as Code (NaC)](https://netascode.cisco.com/) data before deployment.**
 
 Even with the same ACI Terraform provider, NaC’s higher-level YAML data model is far easier for humans to read than dealing directly with ACI’s complex Managed Object (MO) hierarchy as individual resources.
@@ -20,10 +22,29 @@ However, in enterprise environments, operations teams, change approvers, and eng
 - **Excel output** with cover page, revision history, table of contents, diagrams and findings.
 - **English and Japanese.** Switch in the header; the Excel file and reports follow the language.
 
+## Why Oh My Params?
+
+Infrastructure as Code (IaC) is standard practice in the cloud, where tools like Terraform define and manage infrastructure declaratively. Networks have been slower to follow: device-specific configuration and hard-to-abstract features keep many teams on CLI changes and hand-maintained parameter sheets. Cisco ACI's controller and the NaC data model provide a declarative foundation for the network.
+
+Technology alone does not change operations, though. In many enterprise environments, especially in Japan, parameter sheets are built into design reviews, change approvals, implementation and operational handover, and they cannot simply be dropped. The problem is not the spreadsheet itself; it is the spreadsheet being the only record of the configuration.
+
+Oh My Params keeps the familiar sheets but moves the source of truth to the YAML in Git. Sheets become documents you generate when you need them, and teams can move forward one step at a time:
+
+| Step | How the configuration is managed | What Oh My Params provides |
+| --- | --- | --- |
+| 0 | Hand-maintained parameter sheets (Excel) are the source of truth | – |
+| 1 | The YAML in Git is the source of truth; parameter sheets are generated | Parameter sheets, logical diagrams and Excel output (marked as generated, sheets protected) |
+| 2 | Changes are reviewed as diffs in Git | Comparison with planned data, `omp diff --before-ref` |
+| 3 | Changes are reviewed and approved in pull requests | [`examples/pr-review.yml`](examples/pr-review.yml): every pull request gets the changed parameters, new findings and diagrams |
+| 4 | CI checks the configuration automatically | `omp check --fail-on`, `omp diff --fail-on-new` |
+| 5 | `terraform plan` is reviewed, then applied | Outside this tool (the job of NaC and Terraform) |
+
+You can start at any step. The goal is not to produce parameter sheets, but to stop maintaining them by hand.
+
 ### The YAML in Git is the source of truth. The sheets are not.
 
 This tool exists to move teams from hand-maintained parameter sheets to configuration as code — not to keep
-parameter sheets alive. Everything it produces is **generated, read-only output**:
+hand-maintained parameter sheets alive. Everything it produces is **generated, read-only output**:
 
 - Never edit the Excel file, the diagrams or the reports. Change the YAML in Git and generate them again.
 - Every sheet is protected by default (no password; it prevents accidental edits, it is not security),
```
