Status: In Review

# docs/issue-templates

- 承認の対象：`d11013a`（`docs/issue-templates`）
- 変更の区分：軽微（理由：Issue のひな形だけ。ツールの振る舞いも、ワークフローも変わらない）

## 承認していただく事項

1. `docs/issue-templates` を `main` に取り込む

## 報告

1. 変更内容（タスク：なし。2026-12-07 の人間の決定）：`.github/ISSUE_TEMPLATE/` に、GitHub の Issue フォームを 2 つと設定を置いた（公開のリポジトリなので英語）
   - `bug_report.yml`：実データを貼らない注意（見本データか、架空の最小の YAML で再現する）、起きたこと、架空の YAML、Oh My Params の版（必須）、nac-aci の版、使った場所（ブラウザ・デモ・CLI・CI）、ブラウザと OS、実データを含まないことの確認（必須）
   - `feature_request.yml`：プロジェクトの向き（From Spreadsheets to Source of Truth、編集したシートの取り込みは対象外）、困っていること、望む形、架空の YAML、実データを含まないことの確認（必須）
   - `config.yml`：ひな形のない Issue を止め、デモへのリンクを示す
2. 確認方法と結果：3 つのファイルを PyYAML で読み、各項目の `id` が重ならず、`label` があることを確かめた。付けるラベル（`bug`、`enhancement`）がリポジトリにあること、本文の「Load sample data」が画面の英語の表記にあることを確かめた。`npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：GitHub の「New issue」の画面での表示を見ていない（取り込んで push した後に見られる）。Issue フォームの書式の細かい規則は、GitHub での表示でしか確かめられない
