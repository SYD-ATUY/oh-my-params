Status: In Review

# CI のアクションの更新：タスク

ブランチは `feat/ci-actions-<番号>` です。

| # | タスク | 受け入れ基準 | 依存 |
| --- | --- | --- | --- |
| 1 | `ci.yml`、`pages.yml`、`catalog-update.yml` のアクションの版を上げ、`actions/setup-node` に `package-manager-cache: false` を足す | AC-2-1、AC-2-2 | なし |

- 取り込んだ後、人間が `main` を push し、`e2e.feature` の「試験とビルド」と「デモの公開」を Actions の画面で確かめる。「リリース」と「カタログの更新」は、それが起きたときに確かめる。
