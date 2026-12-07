Status: In Review

# docs/spec-ci-actions

- 承認の対象：`0ff3ca5`（`docs/spec-ci-actions`）
- 変更の区分：重要（理由：CI と配布の仕組みの要件と spec。`PROJECT.md` 7 節）

## 承認していただく事項

1. 要件 `docs/requirements.md` の 2 節（AC-2-1、AC-2-2 と対象外）。`Status:` を人間が `Approved` に書き換える
2. spec 一式 `docs/specs/ci-actions/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`）。画面と生成物が変わらないため、モックはない。各ファイルの `Status:` を人間が `Approved` に書き換える
3. 対象外にした「アクションをコミットのハッシュで固定すること」。固定は、アクションの差し替えによる攻撃への備えとしてよく勧められる。更新の手間が増えるため、今回は見送る案にした

## 報告

1. 変更内容：2026-12-07 の CI の実行で出た、Node.js 20 の廃止の注意への対応の要件と spec（タスク：なし。実装は `tasks.md` の 1）
2. 確認方法と結果：
   - 各アクションの最新の版を、GitHub の API（`releases/latest`）で調べた（2026-12-07）
   - 上げる各メジャー版のリリースノートの、破壊的な変更の項を読んだ（spec の前提 B1、B2）
   - `npm test`、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 新しい版のワークフローは、まだ一度も実行していない。`e2e.feature` の 4 シナリオはすべて手動で、未実施
   - 前提 B1〜B5：B1 と B2 は、リリースノートとワークフローを読んで一部だけ確かめた。B3〜B5 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 3
5. Output 文書の再生成：不要（Output 文書はまだない）
