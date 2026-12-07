Status: Approved

# 条件によって使われない既定値を区別して示す

要件：`docs/requirements.md` の 7 節（AC-7-1 の (c)、AC-7-2、AC-7-3）

既定値の出どころと版（(a)(b)(d)）は `docs/specs/default-certainty/` で扱った。この spec は残りの (c) を扱う。

## 調査の結果（nac-aci 2.1.0、2026-12-07）

nac-aci の `.tf` で、既定値を `x = try(obj.attr, local.defaults.apic.<パス>.<属性>)` の形で素直に使わない箇所を、シートに既定値として出る属性に絞って調べた。表示が実際と違いうるのは次の 2 種類だった。

### 種類 1：同じ要素の別の属性の値によっては使われない（26 属性）

既定値が、条件式（`? :`）の片側でだけ使われる。条件は、同じ要素（シートの同じ行）の別の属性を見る。

| パス | 属性 | 使われる条件 | 条件の値の読み方 |
| --- | --- | --- | --- |
| `access_policies.interface_policies.data_plane_policing_policies` と `tenants.policies.data_plane_policing_policies` | `peak_rate`、`peak_rate_unit`、`burst_excessive`、`burst_excessive_unit` | `type` が `2R3C` | YAML に書いた値だけ（`try(x.type == "2R3C", false)`） |
| 同上 | `conform_mark_cos`、`conform_mark_dscp` | `conform_action` が `mark` | 同上 |
| 同上 | `exceed_mark_cos`、`exceed_mark_dscp` | `exceed_action` が `mark` | 同上 |
| 同上 | `violate_mark_cos`、`violate_mark_dscp` | `violate_action` が `mark` | 同上 |
| `tenants.policies.ip_sla_policies` | `http_uri`、`http_method`、`http_version` | `sla_type` が `http` | 書いた値、無ければ既定値（`icmp`） |
| `tenants.l3outs.bgp_infra_peers` と `tenants.l3outs.node_profiles.bgp_infra_peers` | `source_interface_type` | `peer_type` が `wan` | 書いた値、無ければ既定値（`wan`） |
| `tenants.vrfs` | `enforcement_direction` | `ndo_managed` が真でない | 書いた値、無ければ既定値（`false`） |

Data Plane Policing は 2 つのパス × 10 属性で 20 属性。

### 種類 2：別の要素の値が先に使われる（7 属性）

既定値は最後の受け皿で、その前に別の要素の値を引く。ツールは引く先を確かめないため、表示した既定値が実際と違うことがある。

| パス | 属性 | 先に使われる値 |
| --- | --- | --- |
| `fabric_policies.vmware_vmm_domains`、`fabric_policies.nutanix_vmm_domains` | `allocation` | 参照する VLAN プール（`access_policies.vlan_pools`）の `allocation`。**nac-aci 2.1.0 から**（2.0.0 は既定値を素直に使う） |
| `tenants.l3outs.node_profiles.nodes`、`tenants.l3outs.nodes` | `pod_id` | 同じ ID のノード（`node_policies.nodes`）の `pod` |
| `tenants.l3outs.node_profiles.interface_profiles.interfaces`、`tenants.sr_mpls_l3outs.node_profiles.interface_profiles.interfaces`、`tenants.vxlan_l3outs.node_profiles.interface_profiles.interfaces` | `pod_id` | 同じ ID のノード（`node_policies.nodes`）の `pod` |

### L3Out の pod の列（前提 H5 の結果。2026-12-07 に人間が決定）

nac-aci は、L3Out のノードとインターフェースの pod を、YAML の `pod_id` から読む。既定値のキーは `pod` で、名前が違う。カタログは既定値のキーも属性として載せるため、今のシートは YAML に無い `pod` の列に既定値 1 を出している（`pod_id: 2` と書いても、隣に `pod = 1` が灰色で並ぶ）。

- `pod` の列は出さない（`catalog/overrides.yaml` の `ignore_attrs`）。対象：`tenants.l3outs.nodes`、`tenants.l3outs.nodes.interfaces`、`tenants.l3outs.node_profiles.nodes`、`tenants.l3outs.node_profiles.interface_profiles.interfaces`
- `pod_id` を書かないときは、`pod_id` の列に既定値（`pod` の値、1）を、種類 2 の印を付けて出す（`default_inherited` に、既定値を読むキー `pod` を書く）
- `tenants.l3outs.nodes.interfaces` には `pod_id` が無い。pod は親のノードの `pod_id` から決まるので、`pod` の列を出さないだけにする
- SR-MPLS・VXLAN の L3Out のインターフェースは、既定値のキーも `pod_id` で名前が合っている。ただし nac-aci 2.1.0 の `.tf` は、受け皿に `defaults.yaml` に無い `…interfaces.pod` を書いている（nac-aci の側の食い違い。ツールでは直さない）

### 対象外にしたもの

- 自分のリソースでは素直に使われ、ほかのリソースで条件付きに使われるもの（`access_policies.vlan_pools.allocation`、`node_policies.nodes.pod`、`tenants.services.l4l7_devices.managed` など）。その属性のシートの表示は正しいため
- 名前の組み立て（`name_suffix` など）。シートの列にはならないため
- リソースそのものを作るかどうかの切り替え（`new_interface_configuration` 26 か所、`auto_generate_*` など）。属性ではなくシート全体の話なので、別の課題にする（2026-12-07 に人間が決定）

## 振る舞い

### 種類 1：条件で表示を切り替える

- 条件に合わないときは、既定値を出さない（今の `default_not_applicable` と同じ扱い。空のセル）
- 条件に合うときは、普通の既定値として出す（(a) または (b) の見せ方）
- 条件の値は、表の「条件の値の読み方」に従う（nac-aci の書き方に合わせる）
- 一覧は `catalog/overrides.yaml` の新しいキー `default_conditions` に置く

### 種類 2：印を付ける

- 既定値は今のとおり出したうえで、**琥珀色の斜体**にする（画面と Excel）
- Excel はセルのメモに、画面はポインタを乗せたときの説明と値の出どころの欄に、「別の要素の値が先に使われることがあります：<先に使われる値>」と書く
- 凡例に「琥珀色斜体 ＝ 別の要素の値が先に使われることがある既定値」を足す（そのような値が無ければ出さない）
- 一覧は `catalog/overrides.yaml` の新しいキー `default_inherited` に置く（先に使われる値の説明を含む）
- nac-aci の版によって書き方が違うものは、項目に `since: <版>` を書く。表示に使うカタログの版がそれより古ければ、印を付けない（VMM ドメインの `allocation` は `since: 2.1.0`。2026-12-07 に人間が決定）
- `defaults.nac.yaml` の値（(b)）でも、種類 2 の属性なら琥珀色にする（先に使われる値があるのは同じため）

### 一覧の保守

影響範囲の網羅（`docs/specs/impact-coverage/`）と同じやり方にする。

- nac-aci の `.tf` から候補を抜き出すスクリプトと、抜き出した候補の一覧（`tests/default-condition-candidates.txt`）を置く
- 試験で、候補がすべて `default_conditions`・`default_inherited` か、理由を付けた対象外の一覧のどれかに載っていることを確かめる。nac-aci の更新で候補が増えたら、試験が落ちて気づける
- カタログ更新の自動化（`.github/workflows/catalog-update.yml`）で、候補の一覧も作り直す

形は `mock.md` を参照。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| H1 | 種類 1・2 の表は、nac-aci 2.1.0 の `.tf` の書き方どおり | 調査（2026-12-07、`.tf` の該当行を読んだ） | 確認済み（2026-12-07） |
| H2 | nac-aci 2.0.0 でも同じ条件 | 候補を抜き出すスクリプトを 2.0.0 で実行した（`docs/reviews/2026-12-07-feat-default-conditions-2.md`） | 確認済み（2026-12-07）。前提と違った：VMM ドメインの `allocation` は 2.0.0 では素直に使われる。ほかの種類 1・2 は同じ。`since` で扱う |
| H3 | `.tf` の 1 行で書かれていない条件はほぼ無い（行をまたぐ条件式は 2 か所で、どちらも既定値の条件ではない） | 調査（2026-12-07） | 確認済み（2026-12-07） |
| H4 | 琥珀色は、灰色・青みの灰色・版の注意の橙色と見分けられる | 人間が画面と Excel と印刷で見る | 画面と Excel：確認済み（2026-12-07、人間）。印刷：未確認 |
| H5 | L3Out の一部で、YAML のキーは `pod_id`、既定値のキーは `pod` と名前が違う。今のシートは `pod` の列に既定値を出している | 例の YAML でシートを作り、列を確かめた（`pod_id: 2` のノードに `pod = 1` が並ぶ） | 確認済み（2026-12-07） |

## 別の課題にしたもの

カタログの抽出（`catalog/extract.py`）は、`defaults.yaml` のキーをすべて属性として載せる。nac-aci が YAML から読まないキーも列になるので、H5 と同じずれがほかにもありうる。抽出をなぞって数えた候補は 32 列（L3Out の `pod` を含む）。抜き打ちで確かめると、本当に読まれないもの（`fabric_policies.fabric_bgp_rr.pod_id` など）と、抽出の読み落とし（`tenants.l3outs.node_profiles.nodes.static_routes.next_hops.type` は読まれている）が混ざっていた。1 つずつ確かめる必要があるため、カタログの正確さの課題として別に扱う（2026-12-07 に人間が決定）。候補の一覧は、この変更のレビューの記録に残す。
