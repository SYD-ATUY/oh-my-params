Status: In Review

# 同梱の js-yaml の既知の脆弱性を直す

要件：`docs/requirements.md` の 4 節（AC-4-1〜AC-4-3）

## 振る舞い

`vendor/js-yaml.min.js` を 4.1.0 から 4.3.3 にします。YAML の読み方は変えません。画面と生成物は変わらないので、モックはありません。

- 取り元：npm の `js-yaml の 4.3.3` のパッケージ（`https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz`）の `dist/js-yaml.min.js`。npm が示す完全性のハッシュ（`sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==`）と、取ったパッケージが一致することを確かめます。
- `vendor/js-yaml.LICENSE` は、パッケージの `LICENSE` と同じ内容にします。
- `NOTICE` の `js-yaml 4.1.0` を `js-yaml 4.3.3` にします。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 未確認 |
| D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 未確認 |
| D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 未確認 |
| D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。攻撃の YAML では試していない） |
