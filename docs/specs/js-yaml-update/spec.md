Status: Approved

# 同梱の js-yaml の既知の脆弱性を直す

要件：`docs/requirements.md` の 4 節（AC-4-1〜AC-4-3）

## 振る舞い

`vendor/js-yaml.min.js` を 4.1.0 から 4.3.3 にします。YAML の読み方は変えません。画面と生成物は変わらないので、モックはありません。要件：AC-4-1〜AC-4-4。

- 取り元：npm の `js-yaml の 4.3.3` のパッケージ（`https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz`）の `dist/js-yaml.min.js`。npm が示す完全性のハッシュ（`sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==`）と、取ったパッケージが一致することを確かめます。
- 同梱するファイルは、パッケージの `dist/js-yaml.min.js` に、次の 2 つだけを加えたものです。それ以外は npm のファイルと同じであることを確かめます。
  - 先頭に `/*! js-yaml 4.3.3 https://github.com/nodeca/js-yaml @license MIT */` の 1 行を加える。4.1.0 の最小化したファイルには、この形の表記がありました。4.3.3 にはないため、そのまま入れると、配布する HTML 1 ファイルから js-yaml の版とライセンスの表記が消えます
  - 最後の `//# sourceMappingURL=js-yaml.min.js.map` の行を除く。`.map` は同梱しないので、開発者ツールが存在しないファイルを取りに行くのを避けます
- `vendor/js-yaml.LICENSE` は、パッケージの `LICENSE` と同じ内容にします（2026-12-07 に、今のものと同じことを確かめた）。
- `src/nac.js` の読み込み（`loadAll`）に、`maxTotalMergeKeys: 1000000` を渡します（AC-4-4）。値は名前の付いた定数にし、理由をコメントに書きます。
- `NOTICE` の `js-yaml 4.1.0` を `js-yaml 4.3.3` にします。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 確認済み（2026-12-07。Node.js では `tests/run.js` と CLI で、ブラウザでは、人間が版 2.0.1 のデモで見本データを読み込み、シートと出どころの欄が表示されることを確かめた） |
| D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 確認済み（2026-12-07、`tests/run.js` の YAML の試験 4 件と値の出どころの試験が、4.3.3 で通った。CI の実行 `47759583414` でも通った） |
| D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 確認済み（2026-12-07、`tests/run.js` と、公式の nac-aci の例の smoke test が通った。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめた） |
| D5 | 上限を 1,000,000 にすると、正当なデータ（20 個のキーを 5000 個に取り込む。計 10 万個）は読め、攻撃の連鎖（長さ 2000〜20000）は 1 秒以内に誤りで止まる | 単体試験。2026-12-07 に手元で測った（正当なデータ 67ms で読めた。連鎖は 300ms 以内に止まった。既定の 10000 では、20 個のキーを 499 個に取り込むだけで拒まれた） | 確認済み（2026-12-07、試験 `yaml: large legitimate merges load` と `yaml: very deep merge chains are rejected instead of hanging` が通った） |
| D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。マージキーの連鎖は、試験 `yaml: very deep merge chains are rejected instead of hanging` で止まることを確かめた。`!!omap` は試していない。`nac.js` が使う CORE スキーマは `!!omap` を読まない） |
