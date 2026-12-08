Status: In Review

# データの形を型で書く：タスク

ブランチは `feat/typecheck-<番号>` です。どれも、型の検査が通ることと、既存の試験・smoke が通ることを確かめます。

| # | タスク | 依存 |
| --- | --- | --- |
| 1 | 仕組みの用意（`tsconfig.json`、`types/omp.d.ts` の土台、`package.json`、`package-lock.json`、`ci.yml` の job、試験 2 件）と、`src/view.js` の型 | なし |
| 2 | `src/nac.js` と `src/model.js` の型（カタログ・overrides・既定値の形を `types/omp.d.ts` に足す） | 1 |
| 3 | `src/sheets.js` と `src/diff.js` の型（セル・行・シート・比較の結果の形を仕上げる） | 2 |

- 手動のシナリオ「型の誤りで CI が落ちる」は、タスク 1 を push した後に人間が行う。
