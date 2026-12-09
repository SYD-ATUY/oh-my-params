Status: In Review

# 論理構成図の追加：実装の方針

- `src/diagram.js`：試作の C の配置を、試験を先に書いてから作り直す（試作のコードは使わない。`AGENTS.md` 3.1）。DOM を使わないまま。Contract の箱の中身（Subject・Filter・サービスグラフ）を組み立てる部分は、配置と分けた関数にする。
- `src/diff.js`：`diagramMarks` に、uSeg EPG・ESG・Subject・サービスグラフのテンプレート・L4-L7 デバイスのシートを足す。
- `src/app.js`：図の箱からシートへ移る処理は、箱の `ref`（パスと名前）で動くので、足した箱の `ref` を正しく持たせれば足りる見込み。
- 例の試験データ：`tests/fixtures/` に、試作の例の YAML を置く（名前はすべて架空）。
- 文言は `t()` で書き、英訳を足す。
- 変更の区分：**重要**（`src/diff.js` の比較に触れる。`PROJECT.md` 7 節）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| ESG の `vrf` が無い・このテナントに無い | 仮の VRF の枠（今の BD と同じ扱い） |
| サービスグラフ・デバイスの定義が無い | missing の印（今の箱と同じ） |
| Subject・Filter・デバイスが多い | Contract の箱が伸びる（箱は重ならない） |
| Filter のエントリーが多い | 2 つまで書き、あとは +N |
