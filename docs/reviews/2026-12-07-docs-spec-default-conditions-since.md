Status: In Review

# docs/spec-default-conditions-since

- 承認の対象：`7186398`（`docs/spec-default-conditions-since`）
- 変更の区分：重要（理由：承認済みの spec の、値の決め方にかかわる変更。`PROJECT.md` 7 節）

## 承認していただく事項

1. `docs/specs/default-conditions/` の変更（`spec.md`、`mock.md`、`plan.md`、`tasks.md`）。4 ファイルを `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 2026-12-07 の人間の決定の反映：VMM ドメインの `allocation` の印は、nac-aci 2.1.0 からのカタログでだけ付ける（`since: 2.1.0`）
3. 前提 H2 の状態を「確認済み（前提と違った）」にした

## 報告

1. 変更内容：前提 H2 の結果（`feat/default-conditions-2` で確かめた）を受けた spec の変更。`overrides.yaml` の `default_inherited` の項目に `since` を書けるようにする。実装はタスク 4
2. 確認方法と結果：
   - nac-aci 2.0.0 の `aci_fabric_policies.tf` の 664 行（VMware）と 1390 行（Nutanix）は `allocation = try(each.value.allocation, local.defaults…allocation)` で、VLAN プールを引かない。2.1.0 では 687 行と 1460 行で引く
   - 2.0.0 と 2.1.0 の候補の違いは、ほかに名前の組み立て（`name_suffix`）3 件だけ（シートの列にならない）
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだない。`e2e.feature` のうち実施したのは「候補の一覧に漏れがない」だけ（`feat/default-conditions-2` を取り込んだ後）。前提 H4 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
