Status: In Review

# docs/diagram-more-results

- 承認の対象：`d2933f2`（`docs/diagram-more-results`）
- 変更の区分：軽微（確かめた結果の記録だけ。`AGENTS.md` 2.3）

## 承認していただく事項

1. `docs/diagram-more-results` を `main` に取り込む

## 報告

1. 変更内容（タスク：なし）：
   - `docs/specs/diagram-more/e2e.feature`：手動のシナリオ（AC-12-7）に、2026-12-09 に人間が画面で確かめた結果を書いた（`7a945c1` のビルド。足した箱からシートの行へ移ること、英語の画面、状況の行の EPG の内訳。日本語・暗いテーマの見え方は `d29d6e2` で確認）
   - `docs/specs/diagram-more/spec.md`：前提 H2・H3 を、試験で確かめたので「確認済み」にした（`tests/run.js` の "tenants without the new objects are drawn as before" と "subjects with filters and service graphs are nested in the contract box"）
2. 確認方法と結果：`npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：なし（`docs/specs/diagram-more` の 5 シナリオと前提 H1〜H3 は、すべて確かめた）
