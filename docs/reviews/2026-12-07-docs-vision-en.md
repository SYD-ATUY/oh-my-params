Status: In Review

# docs/vision-en

- 承認の対象：`3cad784`（`docs/vision-en`）
- 変更の区分：重要（理由：`PROJECT.md` 1 節のビジョンへの書き添え。README の変更だけなら軽微）

## 承認していただく事項

1. 英語版の README の変更：
   - 標語を「From Spreadsheets to Source of Truth.」、その説明を「Move network configuration management from manually maintained spreadsheets to YAML in Git as the single source of truth.」にする（2026-12-07 の人間の決定。案 1）
   - 「Why」の節で、世界共通の課題として書いた所（背景の段落、表の段階 0、最後の文）を「spreadsheets」にする。日本に触れる一文は「especially in Japan, where they are called parameter sheets, configuration spreadsheets are ...」として、日本での呼び名を添える
   - 「parameter sheets」は、ツールの出力の呼び名として残す（画面と Excel の呼び名と揃えるため）
2. `PROJECT.md` 1 節のビジョンに、英語版の README ではこの言い換えを使うことを書き添える。`PROJECT.md` の `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：上のとおり（タスク：なし）。日本語版の README は変えていない
2. 確認方法と結果：`npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - GitHub での表示を見ていない
   - 人間が示した補足の一文（「Oh My Params bridges traditional network documentation workflows and Network as Code, ...」）は入れていない。英語版の冒頭の 3 段落目が、同じ「橋渡し」を述べているため
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/PROJECT.md b/PROJECT.md
index 47f7f4f..217dec7 100644
--- a/PROJECT.md
+++ b/PROJECT.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # PROJECT.md
 
@@ -22,7 +22,7 @@ Status: Approved
 
 ## 1. プロジェクトの概要（必須）
 
-- ビジョン：**From Parameter Sheets to Source of Truth.** ネットワーク構成の管理を、パラメータシート中心から、Git の YAML を正とする形へ移す入口になります。パラメータシートという形は残し、正は Git に移します。機能を足すかどうかは、この向きに沿うか（パラメータシートを手で管理しなくてよくなる方向か）で判断します（2026-12-07 に人間が決定）。
+- ビジョン：**From Parameter Sheets to Source of Truth.** ネットワーク構成の管理を、パラメータシート中心から、Git の YAML を正とする形へ移す入口になります。パラメータシートという形は残し、正は Git に移します。機能を足すかどうかは、この向きに沿うか（パラメータシートを手で管理しなくてよくなる方向か）で判断します（2026-12-07 に人間が決定）。英語版の README では、「パラメータシート」が日本の現場の言葉で海外には伝わりにくいため、「From Spreadsheets to Source of Truth.」と言い換えます（2026-12-07 に人間が決定）。
 - 目的：Cisco ACI の Network as Code（NaC、nac-aci モジュール）の YAML を、`terraform apply` の前に人が読み、レビューし、文書にできるようにします。Git で版管理された YAML を正とし、パラメータシートなどはすべて読み取り専用の生成物として出力します。
 - 主な利用者：NaC で ACI を運用するネットワークエンジニアと、変更のレビュー担当者。
 - 対象範囲：
diff --git a/README.md b/README.md
index 5a1e712..eb50eb5 100644
--- a/README.md
+++ b/README.md
@@ -1,6 +1,6 @@
 # Oh My Params
 
-> **From Parameter Sheets to Source of Truth.** Move network configuration management from hand-maintained parameter sheets to YAML in Git as the single source of truth.
+> **From Spreadsheets to Source of Truth.** Move network configuration management from manually maintained spreadsheets to YAML in Git as the single source of truth.
 
 **A tool for reading, reviewing, and documenting Cisco ACI [Network as Code (NaC)](https://netascode.cisco.com/) data before deployment.**
 
@@ -24,22 +24,22 @@ However, in enterprise environments, operations teams, change approvers, and eng
 
 ## Why Oh My Params?
 
-Infrastructure as Code (IaC) is standard practice in the cloud, where tools like Terraform define and manage infrastructure declaratively. Networks have been slower to follow: device-specific configuration and hard-to-abstract features keep many teams on CLI changes and hand-maintained parameter sheets. Cisco ACI's controller and the NaC data model provide a declarative foundation for the network.
+Infrastructure as Code (IaC) is standard practice in the cloud, where tools like Terraform define and manage infrastructure declaratively. Networks have been slower to follow: device-specific configuration and hard-to-abstract features keep many teams on CLI changes and hand-maintained spreadsheets. Cisco ACI's controller and the NaC data model provide a declarative foundation for the network.
 
-Technology alone does not change operations, though. In many enterprise environments, especially in Japan, parameter sheets are built into design reviews, change approvals, implementation and operational handover, and they cannot simply be dropped. The problem is not the spreadsheet itself; it is the spreadsheet being the only record of the configuration.
+Technology alone does not change operations, though. In many enterprise environments, especially in Japan, where they are called parameter sheets, configuration spreadsheets are built into design reviews, change approvals, implementation and operational handover, and they cannot simply be dropped. The problem is not the spreadsheet itself; it is the spreadsheet being the only record of the configuration.
 
 Oh My Params keeps the familiar sheets but moves the source of truth to the YAML in Git. Sheets become documents you generate when you need them, and teams can move forward one step at a time:
 
 | Step | How the configuration is managed | What Oh My Params provides |
 | --- | --- | --- |
-| 0 | Hand-maintained parameter sheets (Excel) are the source of truth | – |
+| 0 | Hand-maintained spreadsheets (Excel) are the source of truth | – |
 | 1 | The YAML in Git is the source of truth; parameter sheets are generated | Parameter sheets, logical diagrams and Excel output (marked as generated, sheets protected) |
 | 2 | Changes are reviewed as diffs in Git | Comparison with planned data, `omp diff --before-ref` |
 | 3 | Changes are reviewed and approved in pull requests | [`examples/pr-review.yml`](examples/pr-review.yml): every pull request gets the changed parameters, new findings and diagrams |
 | 4 | CI checks the configuration automatically | `omp check --fail-on`, `omp diff --fail-on-new` |
 | 5 | `terraform plan` is reviewed, then applied | Outside this tool (the job of NaC and Terraform) |
 
-You can start at any step. The goal is not to produce parameter sheets, but to stop maintaining them by hand.
+You can start at any step. The goal is not to produce parameter sheets, but to stop maintaining spreadsheets by hand.
 
 ### The YAML in Git is the source of truth. The sheets are not.
 
```
