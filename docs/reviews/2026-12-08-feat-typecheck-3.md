Status: In Review

# feat/typecheck-3

- 承認の対象：`a8e710c`（`feat/typecheck-3`）
- 変更の区分：重要（理由：`src/sheets.js` の値と既定値の処理、`src/diff.js` の比較に触れる。`PROJECT.md` 7 節。振る舞いは変えない）

## 承認していただく事項

1. `feat/typecheck-3` を `main` に取り込む
2. 確かめた結果の記録の更新（`AGENTS.md` 2.3。spec の再承認なしに、この記録の承認で更新する）：`docs/specs/typecheck/` の前提 H1・H3 の状態と、手動のシナリオ「型の誤りで CI が落ちる」の結果（2026-12-08 に人間が行った CI の確認）

## 報告

1. 変更内容（タスク：`docs/specs/typecheck/tasks.md` の 3）：
   - `types/omp.d.ts`：次の形を足した
     - セルの `cmp`（伏せた値の比べるための元の値）と、行の `src`（出どころを引くための元の map）。どちらも列挙されない属性
     - 列の `gone`
     - シートの `apic`・`diff`・`onlyBefore`
     - 組み立て中のシート（`SheetDraft`）、カタログに無い属性（`UnknownAttr`）
     - 比較の結果（`ChangeCount`・`Change`・`SheetDiff`）、確認事項とその比較（`Check`・`CheckDiff`）
   - `tsconfig.json`：`src/sheets.js` と `src/diff.js` を足し、AC-9-1 の 5 つがすべて対象になった
   - `tests/run.js`：AC-9-1 の 5 つが対象に入っていることを、試験で確かめるようにした
   - `src/sheets.js`、`src/diff.js`：`// @ts-check` と JSDoc の型。コードの書き方を変えたのは次の所だけで、どれも振る舞いは同じ：
     - `sheets.js` の `buildSheets` の引数 `opts` を、受け取る名前 `options` と、既定を足した `opts` に分けた（中身は同じ）
     - `sheets.js` の `sheetFor`・`roots`：`Map` の取り出しを、取り出してから使う形にした
     - `sheets.js` の仕上げ：組み立て中のシートを Sheet に作り替える所と、並べ替えの一時的な番号（`_i`・`_o`）に、型の注記（`any`）を書いた。作り替えはその場の書き換えのまま
     - `sheets.js` の `auxSheets`：`split(".").pop()` の結果に型を書いた（文字列の `split` は 1 つ以上の要素を返す）
     - `sheets.js` の `isMap`・`isTag`、`root.OMP.nac`：`model.js` と同じ形にした
     - `diff.js` の比較の 1 シート分：`a || b` を先に `base` にした。列はどちらも `base.columns`。削除の行の見出しを `rowLabel(base, r)` にした（`rowLabel` は 1 つ目の引数を使わない）
     - `diff.js` の `pick` と `pool`：`Map` の取り出しを、取り出してから使う形にした
2. 確認方法と結果：
   - `tsc`：指摘 0 件。途中で出た 2 件にコードの誤りは無かった（`has` の後の `get`、`split` の最後の要素）
   - 型の検査が効いていることを、わざと誤りを入れて確かめた（元に戻した）：
     - セルの `n` に文字を入れると指摘された
     - 変更の種類を `"changed"` と書き誤ると指摘された
   - `npm test`（終了コード 0）：`tests/run.js` 285 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功（HTML はコメントの分だけ増えた）。smoke test：4 通りすべて ok
   - CI の確認（2026-12-08、人間）：`main` の push で `typecheck` が成功し、試作のプルリクエスト #1 で `typecheck` が失敗・`test` が成功した。実行の番号は `gh run view` で確かめた
3. 動作を検証していない部分：
   - 前提 H4（Dependabot が `package-lock.json` を見る）は未確認。GitHub の画面（Security → Dependabot）で人間が確かめる
   - この変更の型の検査は、GitHub の CI ではまだ動いていない（push の後に動く）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：`src/checks.js`・`src/refs.js`・`src/xlsx.js` などにも、同じやり方で型の検査を広げられる（要件 9 節の対象外。今は `Check` の形だけを書いた）
