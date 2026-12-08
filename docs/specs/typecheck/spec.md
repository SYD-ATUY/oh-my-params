Status: Approved

# データの形を型で書き、CI で確かめる

要件：`docs/requirements.md` の 9 節（AC-9-1〜AC-9-5）

## 試作で分かったこと（2026-12-08）

対象の 5 つのモジュール（`src/nac.js`・`src/model.js`・`src/sheets.js`・`src/diff.js`・`src/view.js`）に、型の注記を書かないまま型の検査を掛けた（リポジトリの外で、`checkJs`）。

| 道具と設定 | 指摘 | 時間 |
| --- | --- | --- |
| TypeScript 5.9.3、既定 | 16 件 | 1.2 秒 |
| TypeScript 7.0.2、`strict` | 355 件（うち 279 件は関数の中の引数の型が無いこと：TS7006） | 0.2 秒 |
| TypeScript 7.0.2、`strict`、`noImplicitAny` だけ外す | 12 件 | 0.2 秒 |

指摘にコードの誤りは無かった。どれも型が書かれていないために出たもの：セルの形（`n`・`t`・`src`・`inh`・`cond`、行の `rid`）、ブラウザの `root.OMP` と Node の `require`、例外の値（`catch (e)` の `e`）、真偽値どうしの引き算（並べ替え）。

## 振る舞い

### 道具と設定

- TypeScript 7.0.2 を使う（2026-12-08 時点の最新。速い）。版は `package.json` の開発用の依存（`devDependencies`）に固定し、`package-lock.json` をコミットする。
- 設定（`tsconfig.json`）：`allowJs` を有効にして JavaScript を読ませ、`checkJs` は使わずに、対象のファイルの先頭の `// @ts-check` で検査を有効にする（対象を 1 ファイルずつ広げられるように）。`strict` を有効にし、`noImplicitAny` だけ外す。外から呼ぶ関数とデータの形には、AC-9-1 のとおり型を書く（関数の中の小さなコールバックの引数には書かない）。`noEmit`（出力しない）。
- 実行時の依存と配布物は変えない（AC-9-3）。型は JSDoc のコメントと、配布物に入らない宣言のファイルだけに書く。

### データの形の定義（AC-9-1）

- 1 つの宣言のファイル `types/omp.d.ts` に置く：セル（`Cell`）、行（`Row`）、シート（`Sheet`）、列（`Column`）、カタログ（`Catalog`・`CatalogNode`・`CatalogAttr`）、overrides、既定値（`DefaultValue`）、比較の結果など。
- ブラウザの `window.OMP`（モジュールの登録先）と、Node の `require`・`module` の最小の宣言も、同じファイルに置く（`@types/node` は足さない）。
- 各モジュールは `/** @typedef {import("../types/omp").Cell} Cell */` の形で参照する。

### 実行する場所

- CI：`ci.yml` に型の検査の job を足す（`npm ci` のあと `npm run typecheck`）。型の誤りがあれば CI が失敗する（AC-9-2）。権限は `contents: read` だけ（要件 3 節）。
- 手元：`npm install` をすれば `npm run typecheck` で実行できる（任意）。事前チェック（`npm test && python3 build.py`）は変えない（AC-9-3）。
- 道具の更新：Dependabot の脆弱性の更新（このリポジトリで有効にしているもの）が `package-lock.json` を見る（AC-9-4）。版の更新を自動で提案する設定（`dependabot.yml`）は足さない（2026-12 に人間が「アラートと脆弱性の更新だけ」と決めたため）。

### 型を書くときに直すもの（AC-9-5）

型の検査のために書き方を変えるのは、振る舞いの変わらないものだけにする（例：真偽値の引き算を `Number(a) - Number(b)` にする、`catch (e)` の `e` の型を書く）。振る舞いが変わる誤りが見つかったら、直さずに記録し、別の変更として扱う。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| H1 | TypeScript 7.0.2 は、JSDoc の `@typedef`・`import()` の型・`@param`・`@returns` を、`// @ts-check` のファイルで読む | 試験（CI の型の検査が、わざと誤った型で落ちることを確かめる） | 確認済み（2026-12-08）。手元で、わざと入れた型の誤り（タスク 1〜3 で 7 つ）をすべて見つけた。GitHub の CI でも、試作のプルリクエスト #1 で typecheck の job が型の誤り 3 件で失敗した（実行 48018248200） |
| H2 | `package-lock.json` は公開の検査（`tests/check_public.py`）に引っかからない | 試作で確かめた（TypeScript 7 のロックファイルで指摘 0 件） | 確認済み（2026-12-08） |
| H3 | 型の注記（コメント）を足しても、ビルドした HTML と CLI の振る舞いは変わらない | 既存の試験と smoke がすべて通る | 確認済み（2026-12-08）。タスク 1〜3 のそれぞれで、既存の試験・smoke がすべて通った |
| H4 | Dependabot の脆弱性の更新は、`package-lock.json` の開発用の依存も見る | GitHub の画面の Dependabot alerts で、人間が確かめる | 未確認 |
