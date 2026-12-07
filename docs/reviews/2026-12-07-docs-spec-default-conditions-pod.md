Status: In Review

# docs/spec-default-conditions-pod

- 承認の対象：`b81b8a0`（`docs/spec-default-conditions-pod`）
- 変更の区分：重要（理由：承認済みの spec の、値の決め方にかかわる変更。`PROJECT.md` 7 節）

## 承認していただく事項

1. `docs/specs/default-conditions/` の変更（`spec.md`、`mock.md`、`plan.md`、`tasks.md`、`e2e.feature`）。5 ファイルを `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 2026-12-07 の人間の決定の反映：L3Out の `pod` の列は出さず、`pod_id` に既定値を種類 2 の印付きで出す。YAML から読まれない既定値が列になる問題（候補 32）は、別の課題にする
3. 要件にない次の判断：`default_inherited` に `default_key`（既定値を別の名前のキーから読む）を足す。SR-MPLS・VXLAN の L3Out のインターフェースの `pod_id` も種類 2 に入れる（同じく、同じ ID のノードの pod が先に使われるため）

## 報告

1. 変更内容：`tasks.md` のタスク 1（前提 H5 の確認）の結果と、spec の変更
2. 確認方法と結果：
   - 例の YAML（`pod_id: 2` のノードとインターフェースを持つ L3Out。値は例の値）でシートを作った。`pod_id` の列に 2、YAML に無い `pod` の列に既定値 1（灰色）が並んだ。前提 H5 は正しい
   - nac-aci 2.1.0 の `.tf` の該当行を読んだ：ノードとインターフェースは `pod_id` を読み、既定値は `pod` のキーから取る。`tenants.l3outs.nodes.interfaces` は親のノードの `pod_id` を読む。SR-MPLS・VXLAN の受け皿は `defaults.yaml` に無い `…interfaces.pod`（`defaults.yaml` のキーは `pod_id`）
   - 同梱のカタログ 2.1.0・2.0.0 の両方で、`pod` は既定値 1、`pod_id` は属性として載っていることを確かめた
   - 広い問題の候補：nac-aci 2.1.0 を取得し、`catalog/extract.py` の写しに出力を 1 か所足して実行した（作った カタログは同梱のものと一致）。`defaults.yaml` にあって、抽出が YAML から読まれると見つけなかった属性のうち、シートに列として出るものは 32。抜き打ちで 9 個を `.tf` で確かめ、本当に読まれないもの（`fabric_policies.fabric_bgp_rr.pod_id`、`access_policies.physical_domains.allocation`）と、抽出の読み落とし（`…next_hops.type` は読まれている）が混ざっていた。ほかのパスでは読まれる名前のもの（`router_id_as_loopback`、`target_dscp` など）もあった
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 32 の候補は、1 つずつは確かめていない（別の課題）
   - spec の変更の実装はまだない。`e2e.feature` の新しいシナリオを含め、5 シナリオは未実施。前提 H2、H4 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 3。nac-aci の SR-MPLS・VXLAN の受け皿のキーの食い違いは、nac-aci に知らせてもよい（人間の判断）
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：別の課題の候補（YAML から読まれない既定値の列。nac-aci 2.1.0、抽出をなぞった一覧。精度は未確認）：
   - `fabric_policies.fabric_bgp_rr.pod_id`
   - `fabric_policies.fabric_bgp_ext_rr.pod_id`
   - `fabric_policies.dns_policies.mgmt_epg_oob`
   - `fabric_policies.span.source_groups.sources.access_paths.module`
   - `access_policies.physical_domains.allocation`
   - `access_policies.routed_domains.allocation`
   - `access_policies.monitoring.policies.fault_severity_policies.initial_severity`
   - `access_policies.monitoring.policies.fault_severity_policies.target_severity`
   - `tenants.l3outs.nodes.pod`
   - `tenants.l3outs.nodes.static_routes.next_hops.preference`
   - `tenants.l3outs.nodes.static_routes.next_hops.type`
   - `tenants.l3outs.nodes.interfaces.pod`
   - `tenants.l3outs.nodes.interfaces.forged_transmit`
   - `tenants.l3outs.nodes.interfaces.mac_change`
   - `tenants.l3outs.nodes.interfaces.promiscous_mode`
   - `tenants.l3outs.node_profiles.nodes.pod`
   - `tenants.l3outs.node_profiles.nodes.static_routes.next_hops.preference`
   - `tenants.l3outs.node_profiles.nodes.static_routes.next_hops.type`
   - `tenants.l3outs.node_profiles.interface_profiles.target_dscp`
   - `tenants.l3outs.node_profiles.interface_profiles.interfaces.pod`
   - `tenants.l3outs.node_profiles.interface_profiles.interfaces.forged_transmit`
   - `tenants.l3outs.node_profiles.interface_profiles.interfaces.mac_change`
   - `tenants.l3outs.node_profiles.interface_profiles.interfaces.promiscous_mode`
   - `tenants.application_profiles.endpoint_groups.subnets.primary_ip`
   - `tenants.application_profiles.endpoint_groups.subnets.virtual`
   - `tenants.application_profiles.useg_endpoint_groups.subnets.primary_ip`
   - `tenants.application_profiles.useg_endpoint_groups.subnets.virtual`
   - `tenants.sr_mpls_l3outs.node_profiles.interface_profiles.interfaces.bgp_peers.as_propagate`
   - `tenants.vxlan_l3outs.node_profiles.nodes.router_id_as_loopback`
   - `tenants.vxlan_l3outs.node_profiles.interface_profiles.interfaces.bgp_peers.unicast_address_family`
   - `tenants.policies.monitoring.policies.fault_severity_policies.initial_severity`
   - `tenants.policies.monitoring.policies.fault_severity_policies.target_severity`
