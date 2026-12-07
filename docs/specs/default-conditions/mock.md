Status: In Review

# 条件によって使われない既定値の文字のモック

## 種類 1：Data Plane Policing のシート

今（2.0.1）：

```text
name   | type | conform_action | peak_rate | conform_mark_cos
POL-A  | 1R2C | transmit       | 0         | unspecified        ← すべて灰色斜体（既定値）
POL-B  | 2R3C | mark           | 0         | unspecified
```

変更後：

```text
name   | type | conform_action | peak_rate | conform_mark_cos
POL-A  | 1R2C | transmit       |           |                    ← 使われないので既定値を出さない
POL-B  | 2R3C | mark           | 0         | unspecified        ← 使われるので灰色斜体で出す
```

`POL-A` の `type` と `conform_action` は既定値（灰色斜体）、`POL-B` は書いた値（黒）。

## 種類 2：VMware VMM ドメインのシート

```text
name     | vlan_pool | allocation
VMM-1    | POOL-DYN  | dynamic      ← 琥珀色斜体
```

- Excel：セルのメモ「別の要素の値が先に使われることがあります：参照する VLAN プールの allocation」
- 画面：ポインタを乗せると同じ文。値の出どころの欄：

```text
出どころ：allocation = dynamic
  YAML に書かれていないため、同梱のカタログ（nac-aci 2.1.0）の既定値を表示しています。
  別の要素の値が先に使われることがあります：参照する VLAN プールの allocation
```

## 凡例（画面と Excel の目次）

```text
灰色斜体 ＝ モジュールの既定値　　青みの灰色斜体 ＝ defaults.nac.yaml の値　　琥珀色斜体 ＝ 別の要素の値が先に使われることがある既定値
```

琥珀色の行は、そのような値があるときだけ出す。

## overrides.yaml の形

```yaml
default_conditions:
  tenants.policies.data_plane_policing_policies:
    peak_rate: { when: { type: 2R3C }, written_only: true }
    conform_mark_cos: { when: { conform_action: mark }, written_only: true }
  tenants.policies.ip_sla_policies:
    http_uri: { when: { sla_type: http } }
  tenants.vrfs:
    enforcement_direction: { unless: { ndo_managed: true } }

default_inherited:
  fabric_policies.vmware_vmm_domains:
    allocation: 参照する VLAN プールの allocation
```

- `written_only: true`：条件の値は YAML に書いた値だけを見る（nac-aci が `try(x.type == "2R3C", false)` と書いているもの）。無ければ、書いた値か既定値を見る
- `default_inherited` の説明は、画面の言語に合わせて英訳する（`src/i18n-en.js`）
