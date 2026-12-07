Status: In Review

# docs/spec-ui-logic

- 承認の対象：`57d4f51`（`docs/spec-ui-logic`）
- 変更の区分：重要（理由：実装で `build.py` の読み込みの一覧を変える。`PROJECT.md` 7 節「公開の検査と CI・配布の仕組み」）

## 承認していただく事項

1. spec 一式 `docs/specs/ui-logic/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 移すものを、`spec.md` の表の 6 つにする。値の出どころの欄（秘密の値の判断はすでに `src/sheets.js` にある）、図、ガイド、Excel の出力は移さない
3. 画面は変わらないので、モックは作らない（`mock.md` にその理由を書いた）。代わりに、手動のシナリオで、移す前の版と並べて操作して確かめる
4. 要件の受け入れ基準が無い変更なので、`e2e.feature` のシナリオにタグを付けない

## 報告

1. 変更内容：B3 の spec 一式（タスク：なし。実装は `tasks.md` の 1、2）
2. 確認方法と結果：
   - `src/app.js` を読み、判断だけをしていて試験の無い処理を拾った
     - 行の絞り込みは、`renderSheet` と `openColFilter` に同じ処理が 2 か所ある
     - 全シートの検索は、見出しの列と既定値のセルを見ない（上限 200 件）
     - 参照先の行は、同じテナント → `common` → テナントを問わない、の順で探す
   - `tests/run.js` の privacy の試験が `src/` のすべてのファイルを見ることを確かめた（新しいファイルも対象になる）
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：実装はまだないので、`e2e.feature` の 7 シナリオは未実施。前提 H1・H2 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
