Status: In Review

# 既定値の確かさの文字のモック

## 画面：シートの下の凡例

今（2.0.1）：

```text
灰色斜体 ＝ 既定値
```

変更後（`defaults.nac.yaml` を読み込んだとき）：

```text
灰色斜体 ＝ モジュールの既定値　　青みの灰色斜体 ＝ defaults.nac.yaml の値
```

## 画面：ヘッダーの版の表示

| 状態 | 表示 | 説明（ポインタを乗せる） |
| --- | --- | --- |
| `matched` | `nac-aci 2.1.0` | 今のまま |
| `mismatch` | `nac-aci 2.1.0`（警告の色） | 既定値は nac-aci 2.1.0 のカタログのもので、使っている nac-aci 2.2.0 のものではありません。 |
| `unknown` | `nac-aci 2.1.0`（警告の色） | 使っている nac-aci の版が分からないため、既定値は nac-aci 2.1.0 のカタログのものです。 |

## 画面：既定値のセルを押したとき（値の出どころの欄）

```text
出どころ：unicast_routing = true
  YAML に書かれていないため、同梱のカタログ（nac-aci 2.1.0）の既定値を表示しています。
  使っている nac-aci の版が分からないため、既定値は nac-aci 2.1.0 のカタログのものです。
```

`defaults.nac.yaml` の値のとき（見本データの Static Port。見本の `defaults.nac.yaml` が `deployment_immediacy: immediate` を設定している）：

```text
出どころ：deployment_immediacy = immediate
  YAML に書かれていないため、defaults.nac.yaml の値を表示しています。
```

## Excel：各シートの上（`unknown` のとき）

```text
A1: Bridge Domain
A2: apic.tenants.bridge_domains　　使っている nac-aci の版が分からないため、既定値は nac-aci 2.1.0 のカタログのものです。（橙色）
A3: No. | Tenant | name | vrf | unicast_routing | ...
A4: 1   | TENANT-A | BD-WEB | VRF-1 | true（灰色斜体） | ...
```

- `matched` のときは、2 行目は今のまま（データモデルのパスだけ）。

## Excel：`defaults.nac.yaml` の値のセル

```text
Static Port のシートの deployment_immediacy の列：immediate（青みの灰色斜体。セルのメモ「既定値：defaults.nac.yaml」）
```

## Excel：目次のシートの凡例

```text
凡例
  灰色斜体の値（灰色）        モジュールの既定値（YAML で省略された項目）
  青みの灰色斜体の値（青み）  defaults.nac.yaml の値
  使っている nac-aci の版が分からないため、既定値は nac-aci 2.1.0 のカタログのものです。（橙色。matched のときは出さない）
```

## CLI：`omp diff` のレポートの先頭（Markdown、`mismatch` のとき）

```text
# パラメータの変更（... → ...）

nac-aci 2.1.0 / Oh My Params 2.0.1
既定値は nac-aci 2.1.0 のカタログのもので、使っている nac-aci 2.2.0 のものではありません。
```
