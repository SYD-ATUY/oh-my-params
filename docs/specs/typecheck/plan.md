Status: In Review

# データの形を型で書く：実装の方針

- 足すファイル：`tsconfig.json`、`types/omp.d.ts`、`package-lock.json`。変えるファイル：`package.json`（`devDependencies` と `scripts.typecheck`）、`.github/workflows/ci.yml`（job を足す）、対象のモジュール（コメントと、振る舞いの変わらない書き方の変更だけ）。
- `tsconfig.json` の `include` は対象のモジュールと `types/` だけにする。対象を広げるときは、ここに足す。
- 型の検査の job は、試験の job と並べて動かし、リリースの job の前提にはしない（型の検査は配布物を変えないため）。→ 承認していただく事項にする
- 変更の区分：**重要**（`.github/workflows/` と開発の道具の依存を変える。`PROJECT.md` 7 節）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| npm のレジストリに届かず、CI で `npm ci` が失敗する | job が失敗する。再実行する（試験の job は影響を受けない） |
| TypeScript の新しい版で、今まで通った型が通らなくなる | 版を固定しているので、更新するときだけ起きる。更新は記録を通す |
| 型を書いていて、振る舞いの誤りが見つかった | 直さずに記録に書き、別の変更にする（AC-9-5） |
