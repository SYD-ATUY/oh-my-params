Status: In Review

# feat/ci-actions-1

- 承認の対象：`ea71e8b`（`feat/ci-actions-1`）
- 変更の区分：重要（理由：CI と配布の仕組み。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/ci-actions-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/ci-actions/tasks.md` の 1）：
   - `ci.yml`、`pages.yml`、`catalog-update.yml` の 9 つのアクションを、spec の表のとおりの版にした
   - `actions/setup-node` に `package-manager-cache: false` を加えた
2. 確認方法と結果：
   - 変更の前と後のワークフローを PyYAML で読み、手順の並び、名前、条件（`if`）、入力（`with`。`package-manager-cache` を除く）、`env`、`id` が同じであることを確かめた
   - 9 つのアクションに、指定したメジャー版のタグ（`@v7` など）が実在することを、GitHub の API で確かめた（2026-12-07）
   - `actions/setup-node@v7` の `action.yml` に `package-manager-cache` という入力があることを確かめた
   - `npm test`、`python3 build.py`：成功
3. 動作を検証していない部分：
   - **新しい版のワークフローは、まだ一度も実行していない**。`docs/specs/ci-actions/e2e.feature` の 4 シナリオは、すべて未実施：
     - 試験とビルド（AC-2-1、AC-2-2）：取り込んだ後の push で確かめる
     - デモの公開（AC-2-1、AC-2-2）：取り込んだ後の push で確かめる
     - リリース（AC-2-2）：次のリリースのとき
     - カタログの更新（AC-2-2）：nac-aci の新しい版が出たとき
   - 前提 B1、B2 は一部確認（リリースノートとワークフローを読んだ）。B3〜B5 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
