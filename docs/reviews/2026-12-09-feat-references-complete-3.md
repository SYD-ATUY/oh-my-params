Status: In Review

# feat/references-complete-3

- 承認の対象：`c9d40f3`（`feat/references-complete-3`）
- 変更の区分：重要（理由：要件 10 節の spec の続き。参照のリンクで移る先の判断）

## 承認していただく事項

1. `feat/references-complete-3` を `main` に取り込む
2. **spec の変更**（`docs/specs/references-complete/e2e.feature`。`# Status:` を `In Review` に戻したので、人間が改めて `# Status: Approved` に書き換える）：手動のシナリオの確かめ方を、見本データ（`?demo`）から、リポジトリの `tests/fixtures/references` のフォルダを読み込む形に直した。見本データには、組の参照を使う要素が 1 つも無かったため（数えた：見本データ 0 件、`tests/fixtures/references` 53 件）

## 報告

1. 変更内容（タスク：`docs/specs/references-complete/tasks.md` の 3）：
   - `src/view.js`（DOM を使わない関数）：
     - `compositeColumns`：組の参照の最後の部分の列（見出しの列は除く）
     - `compositeWhere`：行の値と、行の名前の親の部分（`fill`）から、参照先の行の名前を作る。値がタグ、または既定値のときは書かれていないものとして扱う
     - `findObjectByWhere`：行の名前で参照先の行を探す
   - `src/app.js`：
     - シートの組の参照の列を、参照先の行の名前で移るリンクにした（ポインタを乗せると行の名前を出す）
     - `gotoObject` が行の名前を受け取る
     - 参照先の欄の組の参照のリンクも、行の名前で移る
   - `tests/run.js`：試験 1 件
2. 確認方法と結果：
   - 試験を先に書き、落ちることを確かめてから実装した。試験で確かめたこと：
     - Contract の master（テナントと AP を補う）のリンクが、同じ AP の EPG の行に移る
     - AAEP の EPG（nac-aci 2.1.0 のカタログ）のリンクが、別の AP の同じ名前の EPG ではなく、組の値の行に移る
     - 無い行は見つからない
     - 組の参照の無いシートは、リンクの列が無い
   - 試験を書いていて、master のシートには、親の EPG の見出しの列と、master の `endpoint_group` の列が同じ見出しで並ぶことに気づいた。実装は見出しの列を除いて探す。試験も同じように直した
   - `npm test`（終了コード 0）：`tests/run.js` 293 件成功、`tests/test_check_public.py` 40 件成功、`check_public` 指摘 0 件。型の検査：指摘 0 件。`node --check src/app.js`：成功
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **画面は見ていない**。`docs/specs/references-complete/e2e.feature` の手動のシナリオ「画面で組の参照が出る」は未実施。ビルドした HTML を作業用の場所に置いた（`oh-my-params-refs-links.html`）
   - 前提 H3 の残り（External EPG の master の `l3out` の補い方）は未確認のまま
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：影響範囲の木のリンクも、行の名前（`where`）で移るようにすると、入れ子のリストで同じ見出しが並ぶときに、正しい行へ移れる
