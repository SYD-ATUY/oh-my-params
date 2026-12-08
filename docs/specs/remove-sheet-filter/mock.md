Status: In Review

# シートの絞り込みの欄をやめる：モック

操作の流れが変わるので、触れるモックを試作のブランチ `proto/remove-sheet-filter-mock` で作る（`AGENTS.md` 3.1）。ここでは画面の形を文字で示す。

## シートの上の帯

今：

```text
▾ Sheets  [Filter this sheet (substring)        ]  [Clear column filters]  apic.tenants.bridge_domains
```

変更後：

```text
▾ Sheets  [Clear column filters]  apic.tenants.bridge_domains
```

「Clear column filters」は、列ごとのフィルタが掛かっているときだけ出る（今と同じ）。

見本データ（`?demo`）での例。

## 子の件数のリンクを押したとき（Bridge Domain → Subnet）

```text
Bridge Domain / Subnet：1 / 2 行 × 10 列
tenant ▼(掛かっている) | bridge_domain ▼(掛かっている) | ip              | ...
TENANT-A               | BD-WEB                        | 198.51.100.1/24 | ...
```

## 論理構成図の EPG の箱を押したとき

```text
Application Profile / Endpoint Group：1 / 2 行 × 15 列
tenant ▼(掛かっている) | application_profile | name ▼(掛かっている) | ...
TENANT-A               | AP-1                | EPG-WEB              | ...
```
