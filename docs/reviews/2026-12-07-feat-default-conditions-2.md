Status: In Review

# feat/default-conditions-2

- 承認の対象：`df793c7`（`feat/default-conditions-2`）
- 変更の区分：重要（理由：`catalog/overrides.yaml` の値の決め方の一覧と、カタログ更新の自動化。`PROJECT.md` 7 節）
- 共有設定の変更：`.github/workflows/catalog-update.yml`（候補の一覧の作り直しと、プルリクエストに含めるファイルの追加）

## 承認していただく事項

1. `feat/default-conditions-2` を `main` に取り込む
2. 対象外の一覧の置き場所を `tests/default-condition-excluded.yaml` にした（spec は場所を決めていなかった。照合の試験だけが使うため、`catalog/overrides.yaml` には置かない）
3. `default_conditions`・`default_inherited` の一覧は、まだ表示に使っていない（タスク 3・4 で使う）。照合の試験が使うため、このタスクで入れた

## 報告

1. 変更内容（タスク：`docs/specs/default-conditions/tasks.md` の 2）：
   - `scripts/default-condition-candidates.py`：nac-aci の `aci_*.tf` から、条件式の片側でだけ使う既定値（`branch`）と、別の要素の値の後の受け皿の既定値（`inherited`）を抜き出す。標準ライブラリだけ
   - `tests/default-condition-candidates.txt`：nac-aci 2.1.0 で作った候補 63 件（`branch` 54、`inherited` 9）
   - `catalog/overrides.yaml`：`default_conditions`（6 パス、26 属性）と `default_inherited`（7 パス。L3Out の 3 つは `default_key: pod`）
   - `tests/default-condition-excluded.yaml`：対象外 9 件と理由
   - `tests/run.js`：照合の試験と、一覧の書き誤りの試験の 2 件
   - `.github/workflows/catalog-update.yml`：新しい版のカタログを作るとき、候補の一覧も作り直してプルリクエストに含める
2. 確認方法と結果：
   - スクリプトの候補のうちシートに既定値が出るもの（42 件）は、調査の結果（種類 1 の 26 属性、種類 2、対象外）と一致した
   - 試験が働くことを、壊して確かめた：対象外から 1 件消すと照合の試験が落ち、条件の属性名を書き誤ると書き誤りの試験が落ちた（どちらも元に戻した）
   - 前提 H2：nac-aci 2.0.0 を取得してスクリプトを実行した（候補 58 件）。シートに出る候補で、一覧にも対象外にも無いものは 0 件。2.1.0 との違いは、名前の組み立て（`name_suffix`）3 件と、**VMM ドメインの `allocation` の 2 件**。2.0.0 では、VMM ドメインの `allocation` は既定値を素直に使い、VLAN プールの値を引かない（`aci_fabric_policies.tf` の 664 行と 1390 行）
   - `npm test`（終了コード 0）：`tests/run.js` 255 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - カタログ更新の自動化の変更は、GitHub で動かしていない（次に nac-aci の新しい版が出たときに動く）
   - 抜き出しは 1 行ずつで、行をまたぐ書き方は見ない（前提 H3）
   - `e2e.feature` のうち実施したのは「候補の一覧に漏れがない」だけ。ほかの 4 シナリオは未実施。前提 H4 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - **前提 H2 は、VMM ドメインの `allocation` で前提と違った**。`overrides.yaml` は版を問わず使われるため、このままタスク 4 に進むと、nac-aci 2.0.0 を使う人にも琥珀色の印が付く（誤り）。spec の変更として扱いが要る（タスク 4 の前に決める。タスク 3 には影響しない）
5. Output 文書の再生成：不要（Output 文書はまだない）
