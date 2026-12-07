Status: In Review

# feat/secret-safety-3

- 承認の対象：`7933608`（`feat/secret-safety-3`）
- 変更の区分：重要（理由：秘密の値の扱いと外部との通信の見張りを、事前チェックに加える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/secret-safety-3` を `main` に取り込む
2. spec からの次の 2 つの違いを認める（認めない場合は spec の変更として扱う）：
   - **AC-5-3 の試験のデータ**：spec は「秘密の値を変えた変更想定のデータで、差分に秘密の属性の行が出るようにする」としたが、今の差分は伏せた後の表示（`********`）で比べるので、**秘密の値だけの変更は差分に出ない**（2026-12-07 に CLI で確かめた。`--no-mask` では出る）。そこで、同じ行の秘密でない値（`remote_as`）も変え、その行がレポートに出ることを確かめたうえで、秘密の値が出ないことを確かめた
   - **AC-5-5 の規則**：spec は `importScripts` の名前を見つけたら失敗としたが、同梱の ExcelJS にある 2 か所は、`!self.importScripts` のように Worker の中かを見分けるためのもの（setImmediate の代わりの処理）で、呼び出しではない。規則を呼び出し（`importScripts(`）に絞った。呼び出しは、`vendor/` と `src/` に 0 件
3. 上の 1 つ目で分かった「伏せ字のとき、秘密の値だけの変更がレビューで見えない」ことを、新しい要件（例：「秘密の値が変わったことは、値を出さずに差分に示す」）として扱うかを、人間が決める

## 報告

1. 変更内容（タスク：`docs/specs/secret-safety/tasks.md` の 3）：`tests/run.js` に試験を 3 件加えた（最新のカタログの回でだけ動く）
   - `secrets: sample secrets appear in no output`（AC-5-3）：見本データの全シートの全セル（100 を超える）と、その全セルの出どころの行、CLI の差分のレポート（Markdown と HTML）、CLI で書き出した Excel を読み戻した全セル（100 を超える）に、`sample-not-a-real-` が出ないこと
   - `xlsx: values starting with = + - @ are written as text`（AC-5-4）：`=1+1`、`+1`、`-1`、`@SUM(A1)` を説明に持つデータを CLI で Excel に書き出して読み戻し、どれも数式ではない（`formula` がなく、種類が数式でない）こと
   - `privacy: no network APIs or external resources in the viewer and vendor code`（AC-5-5）：`src/` の `.js`、`.html`、`.css` と `vendor/` の `.js` に、`fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`importScripts(`、`new Worker(`、外部の資源を読み込む要素の `src` / `href`、`.src` / `.href` への外部の URL の代入、CSS の外部の `url(`、`@import` がないこと
2. 確認方法と結果：
   - 3 件とも、今のコードで通る見込みの見張りの試験として書いた。最初の実行で 2 つの問題が出て、どちらも試験の側を直した：Excel の読み戻しに `readFile` を使ったが、同梱の ExcelJS はブラウザ向けで Node.js のファイルの読み込みを使えなかった（`xlsx.load` に替えた。前提 E5 はこれで確認）。`importScripts` は上の 2 のとおり
   - `npm test`（終了コード 0）：`tests/run.js` 239 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 前提 E2（Excel で開いても計算されない）は、手動のシナリオで、人間が Excel で開いて確かめる
   - 前提 E4（外部との通信は、挙げた API と書き方でしか起きない）は、資料と照らし合わせていない
   - 画面の出どころの欄と、外れた属性の表示は、ブラウザで見ていない（タスク 1、2 の記録と同じ）
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2 と 3
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `tests/run.js` の `xlsx: sheets are protected ...` の試験は `async` の関数だが、`test()` は Promise を待たない。今は中に `await` がないので実害はない
   - 最新のカタログの回でだけ動く試験は、もう一方の回では何もせずに「ok」と数えられる（今ある試験と同じ書き方）
