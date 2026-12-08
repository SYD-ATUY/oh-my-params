Status: In Review

# feat/remove-sheet-filter-1

- 承認の対象：`fbed3c8`（`feat/remove-sheet-filter-1`）
- 変更の区分：通常（理由：利用者から見た振る舞いを変える。`PROJECT.md` 7 節の対象には触れない）

## 承認していただく事項

1. `feat/remove-sheet-filter-1` を `main` に取り込む
2. B3 の記録の更新（`AGENTS.md` 2.3。spec の再承認なしに、この記録の承認で更新する）：
   - `docs/specs/ui-logic/e2e.feature` の試験の注記を、名前を変えた試験に合わせた
   - 前提 H1・H2 の状態と、手動のシナリオの結果（2026-12-08 に人間が 6 つの操作を確認）を書いた

## 報告

1. 変更内容（タスク：`docs/specs/remove-sheet-filter/tasks.md` の 1）：
   - `src/app.html`：シートの絞り込みの欄を消した
   - `src/app.js`：
     - 欄の処理を消した（状態、入力のイベント、欄を空にする 5 か所、行数の表示の条件）
     - 子の件数のリンクは `Vw.childFilter`、論理構成図の箱は `Vw.nameFilter` で、列ごとのフィルタを掛けて移る
   - `src/view.js`：`filterRows` から文字の絞り込みを消した。`childFilter` と `nameFilter` を足した
   - `src/i18n-en.js`：欄の文言を消した
   - `tests/run.js`：
     - 試験 3 件を足した
     - 行の絞り込みの試験から文字の部分を消し、名前を "view: rows are filtered by changes and column values" に変えた
2. 確認方法と結果：
   - 試験を先に書き、4 件が落ちることを確かめてから実装した。触れるモックのコードは使わずに書き直した（試作のブランチは spec の承認の後に消した）
   - 試験で確かめたこと：
     - 子の件数のリンク：Bridge Domain `BD-WEB` から Subnet の `tenant` = `TENANT-A`・`bridge_domain` = `BD-WEB`。`BD-WEB2` の子は残らない
     - 前提 H1：見本データと references の、子の件数のセルのすべてで、フィルタで残る行が子の行（`childview.js` の index）と一致した
     - 図の箱：`tenant` と `name` の列。同じ名前のものはすべて残る
     - 前提 H2：見本データの図の箱が指すシートが、どれも両方の列を持つ
     - HTML・英訳の表・`src/app.js` に欄が残っていない
   - `npm test`（終了コード 0）：`tests/run.js` 281 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `node --check src/app.js`、`python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **ブラウザで動かしていない**。`docs/specs/remove-sheet-filter/e2e.feature` の手動のシナリオ「画面で列ごとのフィルタに移る」は未実施。ビルドした HTML を作業用の場所に置いた（`oh-my-params-no-sheet-filter.html`）
   - 前提 H3（列ごとのフィルタだけで困らない）は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
