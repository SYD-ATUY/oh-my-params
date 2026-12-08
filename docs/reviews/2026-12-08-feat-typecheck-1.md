Status: In Review

# feat/typecheck-1

- 承認の対象：`c0d28c1`（`feat/typecheck-1`）
- 変更の区分：重要（理由：`.github/workflows/ci.yml` と、開発の道具の依存を変える。`PROJECT.md` 7 節）
- 共有設定の変更：`package.json`（`devDependencies` と `scripts.typecheck`）、`package-lock.json`（新規）、`.github/workflows/ci.yml`（job の追加）
- 新しい依存：`typescript` 7.0.2（開発用だけ）。解く問題：モジュールのあいだで受け渡すデータの形の取り違えを、CI で見つける（要件 9 節）

## 承認していただく事項

1. `feat/typecheck-1` を `main` に取り込む
2. CI の型の検査の job は `npm ci --ignore-scripts` で入れる（レジストリから来たパッケージの install のスクリプトを、CI で動かさないため。spec には書いていなかった）

## 報告

1. 変更内容（タスク：`docs/specs/typecheck/tasks.md` の 1）：
   - `types/omp.d.ts`（新規）：
     - セル・行・列・シート・列の絞り込み・検索の結果・タブ・選び直し・参照の形
     - ブラウザの `OMP` と Node の `require`・`module` の最小の宣言
   - `tsconfig.json`（新規）：`allowJs`、`strict`（`noImplicitAny` だけ外す）、`noEmit`。`include` は `types/omp.d.ts` と `src/view.js`
   - `package.json`：`devDependencies` に `typescript` 7.0.2（版を固定）、`scripts.typecheck`。`scripts.test` は変えていない
   - `package-lock.json`（新規）：すべての OS 向けの TypeScript のパッケージが「任意」として載っている（Linux 以外の手元でも使える）
   - `.github/workflows/ci.yml`：job `typecheck` を足した。権限はワークフローの `contents: read` のまま。リリースの job の前提にはしていない
   - `src/view.js`：`// @ts-check` と JSDoc の型。振る舞いの変わらない書き方の変更が 3 か所：
     - 並べ替えの真偽値の引き算を `Number()` にした
     - 空の配列の `concat` に型を書いた
     - `tabsOf` の `Map` の取り出しを、作ってから使う形にした
   - `tests/run.js`：試験 2 件
2. 確認方法と結果：
   - 試験を先に書き、2 件とも落ちることを確かめてから実装した
   - 前提 H1：`src/view.js` に型の誤りをわざと 3 つ入れ、`tsc` がそれぞれ見つけることを確かめた（戻り値の型、列の属性名の書き誤り、セルの属性名の書き誤り）。元に戻すと指摘 0 件
   - CI と同じ手順を手元で再現した：`node_modules` を消して `npm ci --ignore-scripts`、`npm run typecheck`：終了コード 0
   - 前提 H3：`npm test`（終了コード 0）で `tests/run.js` 285 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件（`package-lock.json` と `types/` も検査の対象）。`python3 build.py`：成功（HTML はコメントの分だけ 2 KiB 増えた）。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **GitHub の CI での動き**（job `typecheck` が動くこと、型の誤りで落ちること）。`docs/specs/typecheck/e2e.feature` の手動のシナリオで、push の後に人間が確かめる
   - 前提 H4（Dependabot が `package-lock.json` を見る）は未確認
   - 型を書いたのは `src/view.js` だけ。ほかの 4 つはタスク 2・3
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
