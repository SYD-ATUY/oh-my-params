Status: In Review

# feat/secret-safety-1

- 承認の対象：`572f1a9`（`feat/secret-safety-1`）
- 変更の区分：重要（理由：秘密の値の扱い。`PROJECT.md` 7 節。2.0.0 の不具合の修正）

## 承認していただく事項

1. `feat/secret-safety-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/secret-safety/tasks.md` の 1）：
   - `src/sheets.js`：`provenanceLines(sheet, row, col, sources, model, opts)` を加えた。出どころごとに `{ source, line, text }` を返し、行を示さないときは `text` の代わりに `hidden: true` を返す。伏せ字のときは、行の中の属性名（`名前:`）を読み、どれかが秘密の属性なら、または押したセルが秘密なら、または属性名を読み取れないなら、行を示さない。`overrides.yaml` の `paths` で秘密にした属性は、パスの最後の名前でも秘密とみなす（`name` を除く）
   - `src/app.js`：`provenanceHtml` は `provenanceLines` の結果を表示するだけにした。行を示さないときは「秘密の値を含むため、YAML の行は表示しません。」と添える。変更前と変更後の両方の一覧で同じ
   - `src/i18n-en.js`：その文言の英訳
   - `tests/run.js`：試験 `secrets: provenance hides YAML lines that contain a secret` を加えた
2. 確認方法と結果：
   - 試験を先に書き、関数がないため失敗することを確かめてから実装した
   - 試験で確かめたこと（見本データ、カタログ 2 版のそれぞれで）：BGP の peer の `password` と、同じ行の `remote_as` の出どころは、`tenant_a.nac.yaml` の 72 行目を示し、行は示さない。EPG の `bridge_domain` は行（`bridge_domain: BD-WEB`）を示す。伏せ字を無効にすると、`password` の行も示す
   - `node --check src/app.js`：構文の誤りなし
   - `npm test`（終了コード 0）：`tests/run.js` 229 件成功、`tests/test_check_public.py` 38 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **画面の出どころの欄を、ブラウザで見ていない**（`app.js` の表示。判定は試験した関数による）
   - `docs/specs/secret-safety/e2e.feature`：実施したのは AC-5-1 のシナリオだけ。AC-5-2〜AC-5-5 の 6 シナリオは未実施（タスク 2、3）
   - 前提 E1〜E5 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - 秘密の判定のパターンを、`src/model.js` は大文字と小文字を区別せずに（`i`）、`tests/check_public.py` は区別して使っている。タスク 2 で揃える
