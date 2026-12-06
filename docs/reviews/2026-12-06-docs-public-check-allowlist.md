Status: In Review

# docs/public-check-allowlist

- 承認の対象：`87d39e6`（`docs/public-check-allowlist`）
- 変更の区分：重要（理由：公開の検査の要件と spec の変更。`PROJECT.md` 7 節）

## 承認していただく事項

1. 要件 AC-1-11（履歴の許可リスト）を加える。`docs/requirements.md` の `Status:` を人間が `Approved` に書き換える
2. spec 一式の変更（`spec.md` の「履歴の許可リスト」の節と「人間が行うこと」、`e2e.feature` の 2 シナリオ、`tasks.md` のタスク 7、`mock.md` の許可の件数）。変更した 4 ファイルの `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：履歴に残った架空の例（公開のアドレスとメールアドレス）を、履歴を書き換えずに許可する仕組みを、要件と spec に加えた（タスク：なし。2026-12-06 に人間が 3 つの案から選んだもの）。許可できる種類を、アドレスとメールアドレスに限った。秘密の値、トークン、秘密鍵、禁止語、シリアル番号が履歴にあれば、許可せずに取り除く（秘密は無効にし、履歴を書き換える）前提のため
2. 確認方法と結果：`npm test`（197 件成功、26 件成功、`check_public` 指摘 0 件）、`python3 build.py` 成功
3. 動作を検証していない部分：
   - 文書だけの変更。加えた 2 シナリオ（`test_history_allowlist`、`test_allowlist_format`）は未実施（タスク 7 で作る）
   - ほかの未実施のシナリオ：`test_png_metadata`、`test_binary_not_checked`（AC-1-5）、`test_history`（AC-1-6）、`test_denylist_from_env`（AC-1-7）、`test_require_denylist`（AC-1-8）、手動の AC-1-9
   - 前提 A1〜A5 は未確認
   - 今の履歴で許可が要る指摘が何件あるかは、`--history` を作るまで分からない。少なくとも、`845b2af`（`mock.md`）と `694b6ee`（`feat/public-check-4` の記録）に、架空の公開の IPv6 アドレスがある
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/docs/requirements.md b/docs/requirements.md
index 6bdb4e3..2bd093e 100644
--- a/docs/requirements.md
+++ b/docs/requirements.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 要件
 
@@ -37,6 +37,7 @@ Status: Approved
 - AC-1-8：禁止語が必須だと指定すると、禁止語が 1 つもないときは失敗する。
 - AC-1-9：公開するワークフロー（`pages.yml` のデプロイ、`ci.yml` のリリース）は、公開の前に、履歴の検査と禁止語を必須にした検査を実行し、通らなければ公開しない。
 - AC-1-10：指摘の出力に、秘密の値、トークン、禁止語そのものを出さない（CI のログが公開されうるため）。
+- AC-1-11：履歴の検査では、許可リストに書いた版のファイルの行の指摘を、理由とともに許可する。許可できるのは、公開のアドレスとメールアドレスの指摘だけとする（架空の例の書き間違いが履歴に残っても、履歴を書き換えずに公開できるようにするため。秘密の値、トークン、秘密鍵、禁止語、シリアル番号は、許可せず、取り除く）。許可リストの項目のうち、履歴の中に当たる指摘がないものも指摘する。
 
 ### 対象外
 
diff --git a/docs/specs/public-check/e2e.feature b/docs/specs/public-check/e2e.feature
index 779acaa..ecea427 100644
--- a/docs/specs/public-check/e2e.feature
+++ b/docs/specs/public-check/e2e.feature
@@ -1,4 +1,4 @@
-# Status: Approved
+# Status: In Review
 # language: ja
 # 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
 
@@ -82,6 +82,24 @@
     かつ コミットのメッセージと作者のメールアドレスが指摘される
     かつ 作者のメールアドレスそのものは出力されない
 
+  # test: tests/test_check_public.py "test_history_allowlist"
+  @AC-1-11
+  シナリオ: 履歴に残った架空の例を、許可リストで許す
+    前提 一時的なリポジトリで、公開のアドレスと禁止語を同じ行に含むファイルをコミットし、次のコミットで消した
+    かつ 許可リストに、その版のファイルとその行と理由がある
+    かつ 許可リストに、履歴にない版のファイルの項目がある
+    もし 履歴の検査を実行する
+    ならば アドレスの指摘は許可され、件数が示される
+    かつ 禁止語の指摘は残る
+    かつ 履歴にない項目が指摘される
+
+  # test: tests/test_check_public.py "test_allowlist_format"
+  @AC-1-11
+  シナリオ: 書式の誤った許可リストでは検査しない
+    前提 許可リストに、理由のない項目がある
+    もし 履歴の検査を実行する
+    ならば 終了コードは 2 である
+
   # test: tests/test_check_public.py "test_denylist_from_env"
   @AC-1-7 @AC-1-10
   シナリオ: 環境変数の禁止語で検査する
diff --git a/docs/specs/public-check/mock.md b/docs/specs/public-check/mock.md
index eda4648..b9e1db5 100644
--- a/docs/specs/public-check/mock.md
+++ b/docs/specs/public-check/mock.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 出力の文字のモック
 
@@ -27,7 +27,7 @@ $ python3 tests/check_public.py --history --require-denylist
 3f2a9c1 tests/fixtures/sample/tenant_a.nac.yaml:72: secret value in password (use !env, !vault or sample-not-a-real-...)
 a16bed3 commit author e-mail
 a16bed3 commit message:3: denylisted word
-check_public: 3 finding(s) in history (128 files in 36 commits)
+check_public: 3 finding(s) in history (128 files in 36 commits; allowed: 2)
 ```
 
 ## 禁止語がないとき（`--require-denylist`、終了コード 2）
@@ -46,3 +46,4 @@ check_public: 0 finding(s) (no .public-denylist; only generic checks ran)
 
 - 「commit author e-mail」は、そのアドレスを出しません。作者のメールアドレスは個人の情報のためです。
 - 1 行目の `password` は属性の名前で、値ではありません。
+- `allowed: 2` は、許可リスト（`tests/public-allowlist.txt`）で許可した指摘の件数です。許可リストのない手元の検査では出しません。
diff --git a/docs/specs/public-check/spec.md b/docs/specs/public-check/spec.md
index f6bc33f..79faeb8 100644
--- a/docs/specs/public-check/spec.md
+++ b/docs/specs/public-check/spec.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 公開する内容の検査
 
@@ -32,6 +32,19 @@ Status: Approved
 - 禁止語は、`.public-denylist` と環境変数 `OMP_PUBLIC_DENYLIST` の両方から読みます。どちらも 1 行に 1 語で、空行と `#` で始まる行は無視します（AC-1-7）。
 - 終了コード：0 は指摘なし、1 は指摘あり、2 は使い方の誤り、または `--require-denylist` で禁止語がない。
 
+### 履歴の許可リスト（AC-1-11）
+
+履歴は、承認なしに書き換えられません（`AGENTS.md` 第 7 章）。架空の例のつもりで書いたアドレスなどが履歴に残ったとき、`--history` が指摘し続けて公開できなくなるのを避けるため、許可リストを置きます。
+
+- 置き場所：`tests/public-allowlist.txt`（git の管理下。CI でも使う）
+- 1 行に 1 項目で、`<blob の 40 桁のハッシュ> <行> <理由>` と書きます。空行と `#` で始まる行は無視します。ハッシュと行だけで特定し、値は書きません（許可リストそのものが検査に引っかからないため）
+- `--history` のときだけ使います。今のファイルの指摘は、ファイルを直せば済むため許可しません
+- 許可できるのは、公開の IPv4・IPv6 アドレスとメールアドレスの指摘だけです。同じ行に、ほかの種類の指摘があれば、それは残ります
+- 指摘のうち許可したものは、件数を `allowed: <n>` として示します
+- 次のときは指摘します：項目に当たる版のファイルが履歴にない、当たる行に許可できる指摘がない
+- 書式の誤り（ハッシュが 40 桁の 16 進数でない、行が正の整数でない、理由がない）は、終了コード 2 で止めます
+- 項目の追加は、ほかの変更と同じく、レビューの記録の承認を経て取り込みます。理由には、架空の値であることと、どの文書の例かを書きます
+
 ### 出力
 
 - 指摘は 1 行に 1 件で、`<パス>:<行>: <種類>` の形です。履歴では `<コミット> <パス>:<行>: <種類>` とします。
@@ -47,7 +60,7 @@ Status: Approved
 ### 人間が行うこと
 
 - GitHub の secret `PUBLIC_DENYLIST` に、顧客名、サイトコード、ホスト名、社内のドメイン名を 1 行に 1 語で設定します。設定するまで、`pages.yml` とリリースは失敗します。
-- リモートに初めて push する前に、手元で `python3 tests/check_public.py --history --require-denylist` を実行します。履歴に指摘があれば、書き換えるかどうかを判断します。
+- リモートに初めて push する前に、手元で `python3 tests/check_public.py --history --require-denylist` を実行します。履歴に指摘があれば、書き換えるか、許可リストに加えるか（公開のアドレスとメールアドレスの架空の例だけ）を判断します。
 - リリースの前に、`docs/images/` のスクリーンショットに写ったものを見て確かめます。
 
 ## 前提と確かめ方
diff --git a/docs/specs/public-check/tasks.md b/docs/specs/public-check/tasks.md
index bde7a7d..b9f96b1 100644
--- a/docs/specs/public-check/tasks.md
+++ b/docs/specs/public-check/tasks.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 公開する内容の検査：タスク
 
@@ -12,7 +12,7 @@ Status: Approved
 | 4 | IPv6 のアドレスを検査する | AC-1-3 | 1 |
 | 5 | PNG のメタデータを検査し、未検査のファイルを示す | AC-1-5 | 1 |
 | 6 | 環境変数の禁止語と、`--require-denylist` | AC-1-7、AC-1-8、AC-1-10 | 1 |
-| 7 | `--history` | AC-1-6 | 2〜6 |
+| 7 | `--history` と、履歴の許可リスト `tests/public-allowlist.txt`。今の履歴に残る架空の例（`docs/specs/public-check/mock.md` の版など）を許可リストに加える | AC-1-6、AC-1-11 | 2〜6 |
 | 8 | `pages.yml` と `ci.yml` に公開前の検査を入れ、`.gitignore` に `*:Zone.Identifier` を足す。`ci.yml`、`pages.yml`、`catalog-update.yml` で個別に実行している試験を `npm test` にそろえ、`tests/test_check_public.py` も CI で動くようにする。`PROJECT.md` 3 節と 9 節のコマンドと手順を更新する変更を、別の `docs/` ブランチで提案する | AC-1-9 | 6、7 |
 
 - タスク 1〜7 は、どれも `tests/check_public.py` を変えるため、並行して作業すると衝突します。1 つずつ順に行います。
```
