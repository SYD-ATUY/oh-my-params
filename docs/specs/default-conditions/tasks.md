Status: In Review

# 条件によって使われない既定値：タスク

ブランチは `feat/default-conditions-<番号>` です。各タスクは、試験を先に書いてから実装します。

| # | タスク | 受け入れ基準 | 依存 |
| --- | --- | --- | --- |
| 1 | 前提 H5（`pod` と `pod_id`）を確かめ、結果を報告する。ずれがあれば、spec の変更を提案する（2026-12-07 に完了。この変更） | － | なし |
| 2 | 候補の抽出スクリプトと候補の一覧、照合の試験。nac-aci 2.0.0 でも実行する（前提 H2） | AC-7-1 | なし |
| 3 | 種類 1：`default_conditions` と、条件に合わない既定値を出さない処理 | AC-7-1 | 2 |
| 4 | 種類 2：`default_inherited`（`default_key`・`since` を含む）と、画面・Excel の琥珀色・メモ・凡例。L3Out の `pod` の列を出さない | AC-7-1〜AC-7-3 | 1、2 |

- リソースそのものを作るかどうかの切り替え（`new_interface_configuration`、`auto_generate_*`）は、この spec の対象外。別の課題として扱う。
