Status: In Review

# nac-aci が読まない属性：文字のモック

見本データ（`?demo`）での例。見本データには、偽の列が 7 列出ている（Physical Domain の `allocation`、DNS Policy の `mgmt_epg_oob`、L3Out の Interface Profile の `target_dscp`、Interface の `forged_transmit`・`mac_change`・`promiscous_mode` など）。

## Physical Domain のシート

今（2.0.1）：

```text
name         | vlan_pool | allocation
PHYS-SERVERS | POOL-PHYS | static        ← allocation は灰色斜体（既定値）。nac-aci は読まない（割り当ては VLAN Pool の側で決まる）
```

変更後：

```text
name         | vlan_pool
PHYS-SERVERS | POOL-PHYS
```

## 利用者が読まない属性を書いていたとき（確認事項）

Physical Domain に `allocation: dynamic` を書いた場合：

```text
要確認  データモデルに無い属性（1 件）
  access_policies.physical_domains.allocation（PHYS-SERVERS）
```

シートには、書いた値（`dynamic`）を黒で出す。
