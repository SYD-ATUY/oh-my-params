Status: In Review

# docs/spec-secret-change

- 承認の対象：`879c723`（`docs/spec-secret-change`）
- 変更の区分：重要（理由：秘密の値の扱いの要件と spec の変更。`PROJECT.md` 7 節）
- きっかけ：`feat/secret-safety-3` の記録の承認事項 3。2026-12-07、人間の決定「2.0.1 に含める」

## 承認していただく事項

1. 要件 AC-5-6 の追加（伏せ字のときも、秘密の値だけの変更を差分に変更として示す。値は伏せたまま）。`docs/requirements.md` の `Status:` を人間が `Approved` に書き換える
2. `docs/specs/secret-safety/` の変更：`spec.md`（AC-5-6 の節と前提 E6）、`e2e.feature`（シナリオを 1 つ追加）、`tasks.md`（タスク 4 を追加）。3 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）

## 報告

1. 変更内容：上のとおり（タスク：なし。実装は `tasks.md` の 4）
2. 確認方法と結果：
   - 2026-12-07、CLI で、見本データの BGP の `password` の値だけを変えた変更想定のデータとの差分を作り、伏せ字のときは「No changes.」、`--no-mask` のときは変更として出ることを確かめた
   - `src/diff.js` が、セルの表示の値（`cellKey = (c) => c.v`）で比べていること、`src/xlsx.js` が表示の値 `v` を書き出していることを読んだ
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、追加したシナリオは未実施。前提 E6 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/docs/requirements.md b/docs/requirements.md
index 2fc23cf..17a2d3d 100644
--- a/docs/requirements.md
+++ b/docs/requirements.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 要件
 
@@ -115,6 +115,7 @@ GitHub Actions は、Node.js 20 で動くアクションの廃止を進めてい
 - AC-5-3：見本データの秘密の値が、伏せ字を有効にしたときの出力（シート、Excel、CLI の Markdown と HTML のレポート、値の出どころの欄）のどこにも現れないことを、試験で確かめる。
 - AC-5-4：`=`、`+`、`-`、`@` で始まる値も、Excel には数式ではなく文字列として書くことを、試験で確かめる。
 - AC-5-5：画面のコード、同梱のライブラリ、ビルドした HTML に、外部と通信する API（`fetch`、`XMLHttpRequest`、`WebSocket` など）と、外部の資源を読み込む指定がないことを、事前チェックの試験で確かめる。
+- AC-5-6：伏せ字を有効にしているときも、秘密の値だけが変わった変更を、差分（画面、CLI のレポート、Excel の変更一覧）に変更として示す。値は、変更前も変更後も伏せ字のままにする（2026-12-07 に、秘密の値だけの変更が「変更なし」になると分かったため。レビューする人が、パスワードなどの変更に気づけるように）。
 
 ### 対象外
 
diff --git a/docs/specs/secret-safety/e2e.feature b/docs/specs/secret-safety/e2e.feature
index 4a4a683..ebc1686 100644
--- a/docs/specs/secret-safety/e2e.feature
+++ b/docs/specs/secret-safety/e2e.feature
@@ -1,4 +1,4 @@
-# Status: Approved
+# Status: In Review
 # language: ja
 # 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
 
@@ -38,6 +38,14 @@
     もし 伏せ字を有効にして、シート、Excel、CLI の Markdown と HTML のレポート、出どころの一覧を作る
     ならば どれにも sample-not-a-real- で始まる値が現れない
 
+  # test: tests/run.js "secrets: a change of a secret value is shown without the value"
+  @AC-5-6 @AC-5-3
+  シナリオ: 秘密の値だけの変更も、値を出さずに差分に示す
+    前提 見本データと、BGP の peer の password の値だけを変えた変更想定のデータがある
+    もし 伏せ字を有効にして、差分（シートの比較、CLI の Markdown と HTML のレポート）を作る
+    ならば password の変更が示される
+    かつ 変更前も変更後も ******** で、元の値はどこにも出ない
+
   # test: tests/run.js "xlsx: values starting with = + - @ are written as text"
   @AC-5-4
   シナリオ: 数式のように見える値も、文字列として書く
diff --git a/docs/specs/secret-safety/spec.md b/docs/specs/secret-safety/spec.md
index a6baa11..dc0289b 100644
--- a/docs/specs/secret-safety/spec.md
+++ b/docs/specs/secret-safety/spec.md
@@ -1,8 +1,8 @@
-Status: Approved
+Status: In Review
 
 # 秘密の値と、公開の安全性を試験で見張る
 
-要件：`docs/requirements.md` の 5 節（AC-5-1〜AC-5-5）
+要件：`docs/requirements.md` の 5 節（AC-5-1〜AC-5-6）
 
 ## 振る舞い
 
@@ -49,6 +49,13 @@ Status: Approved
 - 見つけたら失敗にするもの：`fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`importScripts`、`new Worker(`、`src=` と `href=`（`<link>`）と CSS の `url(` と `@import` のうち `http:` / `https:` / `//` で始まるもの
 - 人が押して開くリンク（`<a href="https://...">`）は、自動の読み込みではないので対象外です
 
+### 秘密の値の変更を差分に示す（AC-5-6）
+
+- 今の差分（`src/diff.js`）は、セルの表示の値で比べるので、伏せた秘密の値は、変更前も変更後も `********` で同じになり、変更として出ない。
+- 秘密の属性のセル（伏せたセル）に、元の値から作った「比べるための値」を持たせる。持たせ方は、列挙されない属性（`Object.defineProperty` の `enumerable: false`）にする。`Object.assign` のコピー、`JSON.stringify`、Excel の書き出し（表示の値 `v` を使う）には乗らない。
+- 差分は、変更前と変更後の両方が秘密のセルのときは、この値で比べる。それ以外は今のとおり表示の値で比べる。
+- 変更として出すときの表示は、変更前も変更後も `********`。画面では変更したセルとして色が付き、CLI のレポートと Excel の変更一覧には、その属性の行が出る。
+
 ## 前提と確かめ方
 
 | # | 前提 | 確かめ方 | 状態 |
@@ -57,4 +64,5 @@ Status: Approved
 | E2 | Excel は、文字列のセルの中身を数式として計算しない | 人間が、書き出した Excel を Excel で開く | 未確認 |
 | E3 | `hash_key` とタグの `key` は秘密ではなく、ほかの `key` は秘密の鍵である | nac-aci のソースで使い道を読む | 確認済み（2026-12-07、nac-aci の main。`modules/terraform-aci-port-channel-policy/variables.tf` の `hash_key` は選べる値が `src-ip` などのハッシュの種類。`aci_tenants.tf` と `modules/terraform-aci-endpoint-group/variables.tf` で、`tag_annotations` は `{ key, value }` のタグで、`key` は 64 文字までの名前） |
 | E4 | 外部との通信は、上に挙げた API と書き方でしか起きない（ブラウザの機能として） | MDN などの資料と照らし合わせる | 未確認 |
+| E6 | 列挙されない属性は、`Object.assign`、スプレッド構文、`JSON.stringify` に乗らない（JavaScript の仕様） | 単体試験（AC-5-3 の試験で、出力に元の値が出ないことを見張る） | 未確認 |
 | E5 | 同梱の ExcelJS は、Node.js で、書き出したブックを読み戻せる（`xlsx.load`） | 単体試験 | 未確認 |
diff --git a/docs/specs/secret-safety/tasks.md b/docs/specs/secret-safety/tasks.md
index 1d83ff4..657b0d6 100644
--- a/docs/specs/secret-safety/tasks.md
+++ b/docs/specs/secret-safety/tasks.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 秘密の値と、公開の安全性を試験で見張る：タスク
 
@@ -9,6 +9,7 @@ Status: Approved
 | 1 | 出どころの行を示すかの判定を `src/sheets.js` の関数にし、秘密の属性を含む行を示さないようにする。`src/app.js` はその結果を表示する | AC-5-1 | なし |
 | 2 | 秘密の判定のパターンを属性名の終わりに当たる形にし、`except` を加える。画面と公開前の検査の両方で使う | AC-5-2 | なし |
 | 3 | 見張りの試験：見本の秘密の値がどの出力にも出ないこと、Excel の文字列、外部との通信がないこと | AC-5-3〜AC-5-5 | 1、2 |
+| 4 | 秘密の値だけの変更を、値を出さずに差分に示す（`src/sheets.js` で比べるための値を持たせ、`src/diff.js` で使う） | AC-5-6 | 3 |
 
 - タスク 1 と 2 は、どちらも秘密の判定に触れるので、1 つずつ順に行います。
 - 3 つとも取り込んだら、2.0.1 として配布物を作る記録を作ります（`CHANGELOG.md` と `VERSION`）。
```
