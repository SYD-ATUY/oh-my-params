Status: In Review

# シートの絞り込みの欄をやめる：実装の方針

- `src/view.js`：
  - `filterRows` から文字の絞り込み（`text`）を消す（使う所が無くなるため。`AGENTS.md` 5.1 の 9）
  - `childFilter(parentRow, childSheet)`：子のシートの見出しの列と、親の行の rid の各部分から、列ごとのフィルタ（Map(列番号 -> Set)）を作る
  - `nameFilter(sheet, tenant, name)`：`tenant` と `name` の列のフィルタを作る
- `src/app.js`：欄の処理（`filterText`、入力のイベント、欄を空にする処理）を消し、子の件数のリンクと図の箱は、上の関数で `colFilt` を作って移る。
- `src/app.html`：欄を消す。`src/i18n-en.js`：欄の文言を消す。
- 変更の区分：**通常**（利用者から見た振る舞いを変える。`PROJECT.md` 7 節の対象には触れない：`build.py` も秘密の値の処理も変えない）。
- B3（`docs/specs/ui-logic/`）のタスク 2 を取り込んでから行う（`src/view.js` と `src/app.js` を変えるため）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| 子のシートの見出しの列の数と、親の rid の部分の数が合わない | 合う分だけ掛ける。前提 H1 の試験で、見本データでは合うことを確かめる |
| 図の箱が指すシートに `tenant` か `name` の列が無い | 無い列には掛けない。前提 H2 の試験で見張る |
| 移った先のシートに、その値の行が無い | 0 行になる（今の欄と同じ）。フィルタは外せる |
