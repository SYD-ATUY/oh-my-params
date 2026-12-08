Status: In Review

# docs/requirements-typecheck

- 承認の対象：`9160066`（`docs/requirements-typecheck`）
- 変更の区分：重要（理由：要件の追加。実装で CI（`.github/workflows/`）と開発の道具の依存を変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `docs/requirements.md` に 9 節「データの形を型で書き、CI で確かめる」を足した。ファイルの `Status:` を `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 2026-12-07 の人間の決定の反映：TypeScript には書き換えず、JSDoc の型と `// @ts-check` にする。型の検査は CI でだけ行う
3. 要件にした次の判断：
   - 最初の対象を `src/nac.js`・`src/model.js`・`src/sheets.js`・`src/diff.js`・`src/view.js` にする（値の流れの中心と、B3 で作ったモジュール）
   - 型の検査を `npm test` の事前チェックに入れない（手元で `npm install` を要らないままにするため）
   - 道具（TypeScript）の版を固定し、Dependabot の対象にする
   - 型を書く途中で見つかった誤りは、型の変更と分けて直す

## 報告

1. 変更内容：要件 9 節の追加（タスク：なし。spec 一式は承認の後に作る）
2. 確認方法と結果：
   - `PROJECT.md` 4 節（実行時の依存は `vendor/` だけ）を読み、型の検査の道具は配布物にも実行時にも入らないので、この決まりに反しないと判断した。そのことを AC-9-3 に書いた
   - DOM を直接使っているのは `src/app.js` だけ（`document.`・`window.` を数えた）。ほかのモジュールは対象にできる
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：要件だけの変更で、実装は無い。`tsc` が今のコードにどれだけの指摘を出すかは、まだ試していない（spec を作るときに試作で確かめる）
4. spec・設計判断との差分、上流に戻すべき疑問点：`PROJECT.md` 4 節の「npm の依存を足さず」は、実行時の依存のことと読んだ。開発の道具の依存も含む意味なら、`PROJECT.md` の変更（人間の承認）が要る
5. Output 文書の再生成：不要（Output 文書はまだない）
