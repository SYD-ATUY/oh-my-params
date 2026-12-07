Status: In Review

# feat/ui-logic-1

- 承認の対象：`82a71df`（`feat/ui-logic-1`）
- 変更の区分：重要（理由：`build.py` の読み込みの一覧を変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/ui-logic-1` を `main` に取り込む
2. spec に無い試験を 1 件足した：`src/` のすべての `.js` が `build.py` の `SCRIPTS` にあり、`src/app.js` が最後であること（前提 H2 を、手で見ずに試験で見張るため）

## 報告

1. 変更内容（タスク：`docs/specs/ui-logic/tasks.md` の 1）：
   - `src/view.js`（新規）：`filterRows`（変更だけ・文字・列の値の絞り込み）、`columnValues`（列の値ごとの行数と並べ方）、`searchSheets`（全シートの検索）、`cellValues`、`BLANK`
   - `src/app.js`：上の処理を `view.js` を呼ぶ形に置き換えた。`renderSheet` と `openColFilter` にあった同じ絞り込みは、`filterRows` 1 つになった。表示の文（「（空白）」など）は `app.js` に残した
   - `build.py`：`SCRIPTS` の `src/app.js` より前に `src/view.js` を足した
   - `tests/run.js`：試験 4 件（view 3 件、build 1 件）
2. 確認方法と結果：
   - 移す前の処理を読んで振る舞いを試験に書いた。`src/view.js` が無い状態で試験が落ちる（読み込みで止まる）ことを確かめてから、処理を書き写した
   - 試験で確かめたこと：
     - 変更だけ・文字（大文字と小文字を区別しない、既定値のセルも見る、空白だけの文字は絞り込まない）・列の値（改行で区切った値、空のセル、列どうしは「かつ」）
     - 値の並べ方（数字は数として、空白は最後、同じ行の重複は 1）
     - 検索（行の名前と値、見出しの列と既定値の値は見ない、上限を超えた件数も数える）
     - 空の入力
   - build の試験は、`build.py` から `src/view.js` を消すと落ちることを確かめた（元に戻した）
   - ビルドした HTML で、`view.js` が `app.js` より前にあることを確かめた
   - `node --check src/app.js`：成功
   - `npm test`（終了コード 0）：`tests/run.js` 269 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件（privacy の試験は `src/view.js` も見ている）
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **ブラウザで動かしていない**（この環境にはブラウザが無い）。`src/app.js` の置き換えた部分（文字の絞り込み、列の絞り込みの ▼、変更だけ、全シートの検索）が画面で今までどおり動くかは未確認。手動のシナリオ「画面で今までどおり動く」は、タスク 2 の後に人間が行う（spec のとおり）
   - 前提 H1 は試験の範囲で確かめた（移す前の処理を写した試験）。画面との突き合わせは未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
