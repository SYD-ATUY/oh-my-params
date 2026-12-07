Status: In Review

# feat/default-certainty-3

- 承認の対象：`a5e2ae0`（`feat/default-certainty-3`）
- 変更の区分：重要（理由：画面での値の表示。`docs/specs/default-certainty/` の一部）

## 承認していただく事項

1. `feat/default-certainty-3` を `main` に取り込む
2. 画面の青みの灰色は、テーマごとに次の値にした：暗い色 `#6c8db3`、明るい色 `#5b7290`（Excel と同じ）、NaC `#7fb6c9`（NaC のテーマは、もともと既定値の色が青みの灰色 `#7c8aa3` なので、水色寄りにした）
3. ヘッダーの版の警告は、spec の `mismatch` と `unknown` に加えて、今までどおり「版が違うが、モジュールの `defaults.yaml` を読み込んだ」ときも出す（今の警告を弱めないため）

## 報告

1. 変更内容（タスク：`docs/specs/default-certainty/tasks.md` の 3）：
   - `src/app.js`：
     - `defaults.nac.yaml` の値のセルに `u` の印を付け、ポインタを乗せると「既定値：defaults.nac.yaml」と出す
     - 凡例を「灰色斜体 ＝ モジュールの既定値」と「青みの灰色斜体 ＝ defaults.nac.yaml の値」にした。2 つ目は、`defaults.nac.yaml` の値があるときだけ出す
     - ヘッダーの版の表示を、版が分からないときも警告の見た目にし、説明に版の注意を足した
     - 既定値のセルの出どころの欄の文を、出どころ（`user` / `modfile` / `module`）ごとに分けた。同梱のカタログの値には、版の注意を添える
   - `src/style.css`：テーマごとの色の変数 `--user-default-ink`
   - `src/i18n-en.js`：英訳を足し、使わなくなった 2 件を消した
2. 確認方法と結果：
   - `node --check src/app.js`：成功
   - `npm test`（終了コード 0）：`tests/run.js` 251 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件。英訳の漏れの試験も通っている
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
   - 画面の変更は DOM の部分で、この環境にはブラウザがないため、試験も目視もしていない
3. 動作を検証していない部分：
   - **画面の表示は、ブラウザで一度も確かめていない**（色、凡例、ヘッダーの警告、出どころの欄の文、ポインタを乗せたときの説明、比較中の表示）。比較中にセルを作り直す `src/diff.js` を通しても `src` が残ることは、Node で見本データの比較（`sample` → `sample_v2`）を作って確かめた（同梱のカタログの既定値 346 セル、`defaults.nac.yaml` の値 3 セル）が、画面での見え方は未確認
   - `docs/specs/default-certainty/e2e.feature` の手動のシナリオ「画面と Excel で見分けられる」：未実施
   - 前提 H1（Excel で保護したシートのメモ）、H2（色の見分けやすさ）：未確認
   - 画面から出力する Excel（タスク 2 で入れた部分）：ブラウザで未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2、3
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：画面の「使い方」の文（「灰色斜体で表示します」）に、青みの灰色の説明を足すとよい
