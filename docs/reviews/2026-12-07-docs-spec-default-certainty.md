Status: In Review

# docs/spec-default-certainty

- 承認の対象：`a44ec32`（`docs/spec-default-certainty`）
- 変更の区分：重要（理由：値の決め方と、出力の表示にかかわる spec。`PROJECT.md` 7 節）

## 承認していただく事項

1. spec 一式 `docs/specs/default-certainty/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。画面と Excel の表示は、文字のモック `mock.md` で確かめていただく。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 2026-12-07 の人間の決定の反映：見せ方は「色と注記、版は文書全体」。要件 7 節を 2 つに分け、この spec は (a)(b)(d) と、版が分からないとき (e) を扱う。(c)（条件付きの既定値）は、調査の後の別の spec（B2b）
3. 要件にない次の判断：
   - (e)「版が分からないときのカタログの値」を加えた（要件 AC-7-1 は「少なくとも」(a)〜(d) を区別する、としている）。見本データとデモは、版を読み取る Terraform のファイルを含まないので、この状態になる
   - Excel のメモは、`defaults.nac.yaml` の値（(b)）のセルにだけ付ける。モジュールの既定値のセルは数が多く、全部にメモの印が付くと読みにくくなるため、凡例で説明する
   - 青みの灰色の候補は `5B7290`。見分けやすさは、人間が画面・Excel・印刷で確かめる（前提 H2）

## 報告

1. 変更内容：要件 7 節のうち (a)(b)(d)(e) の spec 一式（タスク：なし。実装は `tasks.md` の 1〜3）
2. 確認方法と結果：
   - `src/model.js` の `defaultOf` が出どころ（`user` / `modfile` / `module`）を返し、`src/sheets.js` が捨てていること、`src/app.js` の `versionNote` と `hdrCatalog` の警告、`src/xlsx.js` の既定値の書式（灰色の斜体）と凡例を読んだ
   - モックの例を、見本データで確かめた：Bridge Domain `BD-WEB` の `unicast_routing` は同梱のカタログの既定値（`module`）、Static Port の 3 行の `deployment_immediacy` は `defaults.nac.yaml` の値（`user`、`immediate`）。最初のモックでは、見本データにない例（`name_suffix = _bd`）を書いていたので、差し替えた
   - nac-aci 2.1.0 の `.tf` で、既定値を素直に使う書き方が 1,265 か所、条件や変換の中で使う行が 249 行あることを数えた（(c) を分ける理由）
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、`e2e.feature` の 4 シナリオは未実施。前提 H1〜H3 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 3
5. Output 文書の再生成：不要（Output 文書はまだない）
