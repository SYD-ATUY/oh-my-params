Status: In Review

# 既定値の確かさ（出どころと版）：実装の方針

- `src/sheets.js`：既定値のセルを作るとき、`defaultOf` が返す出どころ（`user` / `modfile` / `module`）を、セルに `src` として残す（`masked` で伏せたセルにも残す）。セルの表示の値は変えない。
- `src/version.js`：`defaultCertainty(detected, catalogVersion, hasModuleDefaults)` を加える（DOM を使わない。`matched` / `mismatch` / `unknown` を返す）。画面と CLI の両方が使う。
- `src/xlsx.js`：`book.meta` に版の状態と注意の文を渡し、表紙・各シートの 2 行目・目次の凡例に書く。`src` が `user` のセルは、色を青みの灰色にし、メモを付ける。色の値は名前の付いた定数にする。
- `src/app.js`：凡例、ヘッダーの版の表示、出どころの欄の文、セルの色（CSS の変数を 1 つ足す）。判断は `version.js` と `sheets.js` に任せ、表示だけをする。
- `bin/omp.js`：`omp build` は Excel に、`omp diff` はレポートの先頭に、版の状態の注意を入れる。
- 文言は `t()` で書き、英訳を `src/i18n-en.js` に足す。
- 変更の区分：**重要**（`PROJECT.md` 7 節の「値の決め方」（`sheets.js` の既定値の処理、`version.js`）と「出力が生成物であることの表示と保護」（`xlsx.js`）に触れる）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| 出どころの分からない既定値（将来、別の出どころが増えたとき） | (a) として扱い、試験で出どころの種類を見張る |
| 利用者の版の読み取りに失敗する | `unknown` として注意を出す（黙って `matched` にしない） |
