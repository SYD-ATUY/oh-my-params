Status: In Review

# docs/readme-sot

- 承認の対象：`4ae7ebe`（`docs/readme-sot`）
- 変更の区分：軽微（理由：README の冒頭の段落の言い方だけ。ツールの振る舞いは変わらない）

## 承認していただく事項

1. `docs/readme-sot` を `main` に取り込む

## 報告

1. 変更内容：README の冒頭の段落で、唯一の正（SoT）を「YAML」から「Git で版管理された NaC の YAML（ネットワークのあるべき状態）」にした。Cisco の Network as Code の説明（SoT は、ネットワーク設定の desired state を収めた Git の版管理リポジトリ）に合わせるため（2026-12-07 の人間の指摘）（タスク：なし）
   - 日本語：「Git で版管理された NaC の YAML（ネットワークのあるべき状態）を唯一の正（Single Source of Truth）としながら、」
   - 英語：「Treating the NaC YAML version-controlled in Git, the desired state of your network, as the Single Source of Truth (SoT), it eliminates」
2. 確認方法と結果：変えたのが冒頭の段落の 1 か所ずつだけであることを `git diff` で確かめた。`npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：GitHub での表示を見ていない。README の「正は YAML、パラメータシートは生成物」の節（英語版は「The YAML is the source of truth. The sheets are not.」）と、Excel のフッターの文言（`src/xlsx.js`、`src/i18n-en.js`）は、同じ言い方のまま残っている
