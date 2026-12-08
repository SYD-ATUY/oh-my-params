Status: In Review

# nac-aci が読まない属性：実装の方針

- `catalog/extract.py`：`spec.md` の判定で、属性に `unread: true` を付ける。試作の写しの判定を、試験を書いてから取り込む。
- `catalog/nac-aci-2.0.0.json`・`catalog/nac-aci-2.1.0.json`：作り直す（生成物。手で直さない）。作り直す前と後を比べ、`unread` の印のほかに差が無いことを確かめる（前提 H2）。
- `src/model.js`：`isUnread(path, attr)`。`types/omp.d.ts` の `CatalogAttr` に `unread?: boolean`。
- `src/sheets.js`：既定値の列を作る 2 か所で、`unread` を飛ばす。`known()`（データモデルにある属性か）で、`unread` を無いものとして扱う。
- `catalog/overrides.yaml`：L3Out の `pod` の `ignore_attrs` 4 件を消す。
- `.github/workflows/catalog-update.yml` は変えない（抽出が印を付ける）。
- 変更の区分：**重要**（`catalog/` と、値の決め方（シートの列）。`PROJECT.md` 7 節）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| nac-aci の新しい版で、読む書き方が変わり、本物の列に印が付く | 試験（本物の 8 列に印が無い）が落ちる。判定を直すか、記録で扱いを決める |
| 作り直したカタログに、印のほかの差が出る | 取り込まない。原因（抽出の写しと今の抽出の違い、nac-aci の取得の違い）を調べる |
