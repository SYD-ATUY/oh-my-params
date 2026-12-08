Status: In Review

# feat/typecheck-2

- 承認の対象：`dde5adc`（`feat/typecheck-2`）
- 変更の区分：重要（理由：`src/nac.js` の値の決め方（結合）と `src/model.js` の既定値の処理に触れる。`PROJECT.md` 7 節「値の決め方」。振る舞いは変えない）

## 承認していただく事項

1. `feat/typecheck-2` を `main` に取り込む
2. ほかのモジュールの読み込み（`model.js` の `N = require("./nac.js")`）には型を付けず `any` にした。モジュールの登録の形（IIFE と `window.OMP`）のままでは、モジュールどうしの関数の型をつなげられないため。受け渡すデータの形は `types/omp.d.ts` で書いた。つなげるには、モジュールの書き方を変える別の変更が要る

## 報告

1. 変更内容（タスク：`docs/specs/typecheck/tasks.md` の 2）：
   - `types/omp.d.ts`：YAML の値（`YamlValue`・`YamlMap`・`YamlTag`）、読み込む文書、値の出どころ（`Origin`）、結合の記録（`MergeEvents` など）、結合の結果（`Combined`）、カタログ（`Catalog`・`CatalogNode`・`CatalogAttr`）、overrides（`Overrides`・`DefaultCondition`・`InheritedEntry`）、既定値（`DefaultValue`）、タブの置き場所（`Placement`）を足した。`Reference` に `inferred` を足した
   - `tsconfig.json`：`src/nac.js` と `src/model.js` を対象に足した
   - `src/nac.js`、`src/model.js`：`// @ts-check` と JSDoc の型。コードの書き方を変えたのは次の所だけで、どれも振る舞いは同じ：
     - `nac.js` の `catch`：受け取った値と作る `Error` に型を書いた（値の扱いは同じ）
     - `nac.js` の結合：当たった要素を変数 `target` に入れて型を書いた（`index` は map の要素にだけ作るので、当たった要素は map）
     - `model.js` の `isMap`：`nac.js` から受け取る関数に型を書いた
     - `model.js` の `defaultOf`：`tree && tree.apic` を `isMap(tree) ? tree.apic : undefined` にした。map でない値の `.apic` はどちらも `undefined` になる
     - `model.js` の `references`：`Map` の取り出しを、作ってから使う形にした
     - `model.js` の `root.OMP.nac`：`(root.OMP || {}).nac` にした。`OMP` が無いときは、どちらも次の行で止まる
     - `model.js` の `apicClasses`：空の配列の `concat` に型を書いた
2. 確認方法と結果：
   - `tsc`：指摘 0 件。途中で出た指摘にコードの誤りは無かった（`isMap` の型の書き方、ほかのモジュールから受け取る関数、既定の見出しの関数の戻り値の型）
   - 型の検査が効いていることを、わざと誤りを入れて確かめた（元に戻した）：
     - 既定値の出どころを `"users"` と書き誤ると、`DefaultSource` に無いと指摘された
     - 結合の衝突の記録から `after` を消すと、指摘された
   - `npm test`（終了コード 0）：`tests/run.js` 285 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - GitHub の CI での型の検査（タスク 1 の手動のシナリオ。push の後に人間が確かめる）
   - `src/sheets.js` と `src/diff.js` はタスク 3
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
