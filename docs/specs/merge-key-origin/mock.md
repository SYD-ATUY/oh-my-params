Status: In Review

# マージキーの出どころ：文字のモック

画面の形は変えない。値の出どころの欄に、行が出るようになる。

今（BD-2 の行の `unicast_routing` のセルを押す）：

```text
出どころ：unicast_routing = false
  出どころを特定できませんでした（件数の列・マージキー（<<）で入った値など）。
```

変更後：

```text
出どころ：unicast_routing = false
  tenant.nac.yaml:3    unicast_routing: false     ← spec.md の例の、アンカーを付けたマップの行
```
