Status: In Review

# 値の出どころの欄の文字のモック

見本データの BGP の peer の行（`tenant_a.nac.yaml` の 72 行目）。値とファイルの中身は見本のものです。

```yaml
- { ip: 203.0.113.2, remote_as: 65010, password: sample-not-a-real-password }
```

## 今（2.0.0）：`password` のセルを押したとき

```text
出どころ：password = ********
  tenant_a.nac.yaml：72 行目  - { ip: 203.0.113.2, remote_as: 65010, password: sample-not-a-real-password }
```

## 変更後：`password` のセルを押したとき

```text
出どころ：password = ********
  tenant_a.nac.yaml：72 行目
  秘密の値を含むため、YAML の行は表示しません。
```

## 変更後：同じ行の `remote_as` のセルを押したとき

```text
出どころ：remote_as = 65010
  tenant_a.nac.yaml：72 行目
  秘密の値を含むため、YAML の行は表示しません。
```

同じ行に秘密の属性（`password`）があるので、秘密でないセルでも行を示しません。

## 変更後：秘密の属性を含まない行（変わらない）

```text
出どころ：bridge_domain = BD-WEB
  tenant_a.nac.yaml：19 行目  bridge_domain: BD-WEB
```
