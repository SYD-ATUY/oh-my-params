Status: In Review

# feat/references-complete-1

- 承認の対象：`3676675`（`feat/references-complete-1`）
- 変更の区分：重要（理由：参照の表（`catalog/overrides.yaml`）と、影響範囲・参照切れの確認の判断に触れる。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/references-complete-1` を `main` に取り込む
2. **spec に無かったこと**：参照の表に `since` を足した。nac-aci 2.0.0 のカタログに無いリストを使う 2 件（TACACS の宛先グループ、PIMv6 の Static RP）に `since: 2.1.0` を付け、それより古いカタログでは `model.references()` が返さない。既定値の条件の一覧（`default_inherited`）と同じ考え方
3. **今の試験の書き換え**：「名前から推定しない」ことを確かめる試験が、`fabric_policies.vmware_vmm_domains.vcenters.credential_policy` は参照ではない、と書いていた。付表で、nac-aci のソースから参照先（`credential_policies`）を決めて手で足したので、「推定した参照ではない」を確かめる形にした（推定しない規則の確かめは残っている）

## 報告

1. 変更内容（タスク：`docs/specs/references-complete/tasks.md` の 1）：
   - `catalog/overrides.yaml`：名前 1 つの参照 67 件を、承認していただいた付表（`classification.md`）から写して足した。どれも `check: false`。範囲は、参照元と参照先がどちらも `tenants` の下なら `tenant`、ほかは `global`
   - `tests/reference-excluded.yaml`（新規）：対象外 53 件と理由（付表から写した）
   - `src/checks.js`：`check: false` の参照を、参照切れの確認に使わない
   - `src/model.js`：`references()` が `since` を見る
   - `types/omp.d.ts`：`Reference` に `check` と `since`
   - `tests/reference-candidates.js`・`tests/reference-candidates.txt`：対象外を除いて書き出す。一覧は「まだ分けていない候補」になり、190 件から 70 件（組の参照の部分。タスク 2 で 0 件になる）
   - `tests/fixtures/references/added.nac.yaml`（新規）：足した参照のそれぞれに、参照元と参照先を 1 つずつ置いた試験データ（名前はすべて例の値）。カタログの構造（親、リストか map か、キー）から、作業用の場所のスクリプトで作った
   - `tests/run.js`：
     - 試験 1 件（足した参照で参照切れを指摘しない）
     - 候補の試験が対象外の一覧を確かめる（候補でなくなったもの、理由の無いものを落とす）
     - 参照の書き誤りの試験と、影響範囲の試験が `since` を見る
     - 承認していただく事項 3 の書き換え
2. 確認方法と結果：
   - 試験を先に書き、落ちることを確かめてから直した。途中で、予期しない失敗が 2 つあり、原因を調べて承認していただく事項 2・3 のとおりに扱った
   - 影響範囲の試験：表のすべての参照（手書き 27 件と、足した 67 件）が、試験データで影響範囲に出た（AC-10-5 の名前 1 つの分）
   - 参照切れの試験：足した参照の参照先が無くても指摘されず、手書きの参照（BD の VRF）は今までどおり指摘された
   - `npm test`（終了コード 0）：`tests/run.js` 287 件成功、`tests/test_check_public.py` 40 件成功、`check_public` 指摘 0 件。型の検査（`npm run typecheck`）：指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 画面で、足した参照が参照先の欄・影響範囲・シートのリンクに出ることは見ていない（試験では、影響範囲と参照先の判断を確かめた）。手動のシナリオはタスク 3 の後
   - 組の参照（70 件の部分、33 の組）はタスク 2
   - 前提 H4（nac-aci 2.0.0 の候補）：2.0.0 のカタログで、足した参照の書き誤りの試験は通った（`since` の 2 件を除く）。2.0.0 の候補を分け終えているかは、タスク 2 の試験で確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2・3
5. Output 文書の再生成：不要（Output 文書はまだない）
