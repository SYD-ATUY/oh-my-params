Status: In Review

# docs/spec-pages-stable

- 承認の対象：`703ab52`（`docs/spec-pages-stable`）
- 変更の区分：重要（理由：CI と配布の仕組みの要件と spec。`PROJECT.md` 7 節）
- きっかけ：2026-12-07 に決めたワークロードの A1（`pages` の安定）

## 承認していただく事項

1. 要件 8 節（デモの公開を安定させる。AC-8-1〜AC-8-3 と対象外）。`docs/requirements.md` の `Status:` を人間が `Approved` に書き換える
2. spec 一式 `docs/specs/pages-stable/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`）。画面と生成物が変わらないので、モックはない。4 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
3. やり直しの回数と待ち時間（最大 3 回、60 秒と 180 秒）

## 報告

1. 変更内容：要件 8 節と spec 一式（タスク：なし。実装は `tasks.md` の 1）
2. 確認方法と結果：
   - `pages` の 10 回の実行（再実行を含めて 14 回の試行）を、GitHub の API で数えた。失敗した 4 回の試行は、どれもデプロイの手順だけ（実行 `47728476403` の 1 回目、`47754996381` の 1 回目、`47774656073` の 1 回目と 2 回目）。10 回とも、人間の再実行で公開された
   - `pages.yml` が、ワークフロー全体に `pages: write` と `id-token: write` を付けていることを読んだ
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、`e2e.feature` の 2 シナリオは未実施。前提 F1〜F4 は未確認
   - やり直しが効くか（F2、F3）は、失敗を意図的に起こせないので、実際に失敗が起きたときにしか確かめられない
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/docs/requirements.md b/docs/requirements.md
index 88371bc..36357b1 100644
--- a/docs/requirements.md
+++ b/docs/requirements.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 要件
 
@@ -149,3 +149,21 @@ YAML で省略した値は、モジュールの既定値（または `defaults.n
 ### 対象外
 
 - 条件付きの既定値の条件を、すべて判定できるようにすること（判定できないものは (c) として示す）。
+
+## 8. デモの公開を安定させる
+
+### 背景
+
+`pages.yml` の 10 回の実行（再実行を含めて 14 回の試行、2026-12-07 時点）のうち、4 回の試行が、デプロイの手順（`actions/deploy-pages`）だけで失敗した。試験、公開前の検査、ビルドは、どの試行でも通っていた。エラーは 2 種類：「No artifacts named "github-pages" were found」（成果物の情報が取れない）が 2 回、「Deployment failed, try again later.」が 2 回。どれも、人間が再実行して公開できた。push のたびに再実行が要るのは負担で、公開が遅れる。
+
+また、ワークフロー全体に `pages: write` と `id-token: write` が付いていて、試験とビルドでリポジトリのコードを実行する手順にも、公開の権限が渡っている（`ci.yml` で直したのと同じ種類の問題。要件 3 節）。
+
+### 受け入れ基準
+
+- AC-8-1：試験・公開前の検査・ビルド・成果物のアップロードと、デプロイを、別の job に分ける。`pages: write` と `id-token: write` は、デプロイの job にだけ付ける。
+- AC-8-2：デプロイが失敗したときは、時間を置いて、決めた回数まで自動でやり直す。決めた回数で通らなければ、ワークフローを失敗にする（黙って成功にしない）。
+- AC-8-3：公開する内容と、公開前の検査を通らなければ公開しないこと（AC-1-9）は変えない。
+
+### 対象外
+
+- GitHub Pages の側の不調そのもの。やり直しで足りない場合は、人間が再実行する。
diff --git a/docs/specs/pages-stable/e2e.feature b/docs/specs/pages-stable/e2e.feature
new file mode 100644
index 0000000..76d914c
--- /dev/null
+++ b/docs/specs/pages-stable/e2e.feature
@@ -0,0 +1,20 @@
+# Status: In Review
+# language: ja
+# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
+
+機能: デモの公開を安定させる
+
+  # manual: main に push し、Actions の画面で build と deploy の 2 つの job が動き、build の job の権限（Set up job のログの GITHUB_TOKEN Permissions）に Pages と IdToken がないことを確かめる
+  @AC-8-1 @AC-8-3
+  シナリオ: 公開の権限はデプロイの job だけ
+    もし main に push する
+    ならば build の job が試験・公開前の検査・ビルドを行い、deploy の job が公開する
+    かつ build の job は公開の権限を持たない
+
+  # manual: デプロイの失敗が起きたときに、Actions の画面で、やり直しの手順が動いて公開されたか、3 回とも失敗してワークフローが失敗になったかを確かめる
+  @AC-8-2
+  シナリオ: デプロイが失敗したら、時間を置いてやり直す
+    前提 デプロイの 1 回目が失敗する
+    もし 待ってからやり直す
+    ならば 2 回目か 3 回目で公開される
+    かつ 3 回とも失敗したときは、ワークフローが失敗になる
diff --git a/docs/specs/pages-stable/plan.md b/docs/specs/pages-stable/plan.md
new file mode 100644
index 0000000..11b2f87
--- /dev/null
+++ b/docs/specs/pages-stable/plan.md
@@ -0,0 +1,16 @@
+Status: In Review
+
+# デモの公開を安定させる：実装の方針
+
+- `pages.yml` だけを変えます。`build` の job の手順は、今の手順から `deploy-pages` を除いたものです。
+- やり直しは、`deploy-pages` の手順を 3 つ並べて書きます。1 つ目と 2 つ目に `continue-on-error: true` を付け、2 つ目と 3 つ目は、前の手順の `outcome` が `failure` のときだけ動かします。待ち時間は、その間に `sleep` の手順を置きます。3 つ目には `continue-on-error` を付けないので、3 回とも失敗すればワークフローが失敗になります。
+- 新しいアクションや依存は足しません（`deploy-pages` を繰り返すだけ）。
+- 手元では、ワークフローを PyYAML で読み、job の構成、権限、手順の並び、条件が spec のとおりであることを確かめます。実際の振る舞いは CI でしか確かめられません。
+- 変更の区分：重要（`PROJECT.md` 7 節「公開の検査と CI・配布の仕組み」）。
+
+## 失敗経路
+
+| 場面 | 扱い |
+| --- | --- |
+| 公開前の検査で失敗する | 今のとおり `build` の job が失敗し、`deploy` の job は動かない（何も公開されない） |
+| 3 回とも失敗する | ワークフローが失敗になる。人間が時間を置いて再実行する |
diff --git a/docs/specs/pages-stable/spec.md b/docs/specs/pages-stable/spec.md
new file mode 100644
index 0000000..5dcc2aa
--- /dev/null
+++ b/docs/specs/pages-stable/spec.md
@@ -0,0 +1,27 @@
+Status: In Review
+
+# デモの公開を安定させる
+
+要件：`docs/requirements.md` の 8 節（AC-8-1〜AC-8-3）
+
+## 振る舞い
+
+`pages.yml` を 2 つの job に分けます。画面と生成物は変わらないので、モックはありません。
+
+| job | 権限 | 手順 |
+| --- | --- | --- |
+| `build` | `contents: read`（全体の既定） | 今の手順のうち、checkout（全履歴）、Node.js と Python、`npm test`、公開前の検査（禁止語つき）、`build.py`、`_site` の作成、`configure-pages`、`upload-pages-artifact` |
+| `deploy`（`needs: build`） | `pages: write`、`id-token: write` | `deploy-pages` を最大 3 回。1 回目が失敗したら 60 秒待って 2 回目、2 回目も失敗したら 180 秒待って 3 回目。3 回とも失敗したらワークフローを失敗にする。`environment` の `url` は、成功した回の `page_url` |
+
+- `deploy` の job は、リポジトリのコードを checkout も実行もしません（`deploy-pages` は成果物を公開するだけ）。
+- `concurrency`（`group: pages`、`cancel-in-progress: true`）は今のまま、ワークフロー全体に付けます。
+- やり直しの回数と待ち時間は、これまでの失敗が、人間の再実行（数分後）で直っていたことによります。
+
+## 前提と確かめ方
+
+| # | 前提 | 確かめ方 | 状態 |
+| --- | --- | --- | --- |
+| F1 | 別の job でアップロードした `github-pages` の成果物を、`deploy-pages` が受け取れる（GitHub の公式の雛形のうち、Jekyll などの雛形と同じ形。静的なサイトの雛形は job が 1 つ） | CI | 未確認 |
+| F2 | 同じ成果物に対して、`deploy-pages` を同じ job の中で続けて呼んでよい（人間の再実行と同じく、新しいデプロイが作られる） | CI。失敗を意図的には起こせないので、起きたときに確かめる | 未確認 |
+| F3 | 「成果物の情報が取れない」失敗は、アップロードとデプロイを別の job にすると起きにくくなる | 公開の実行の記録を、配布物を作るときに数える | 未確認 |
+| F4 | ステップの `continue-on-error: true` と `steps.<id>.outcome` で、失敗したときだけ次の手順を動かせる | CI | 未確認 |
diff --git a/docs/specs/pages-stable/tasks.md b/docs/specs/pages-stable/tasks.md
new file mode 100644
index 0000000..dcd8ebf
--- /dev/null
+++ b/docs/specs/pages-stable/tasks.md
@@ -0,0 +1,7 @@
+Status: In Review
+
+# デモの公開を安定させる：タスク
+
+| # | タスク | 受け入れ基準 | 依存 |
+| --- | --- | --- | --- |
+| 1 | `pages.yml` を `build` と `deploy` の job に分け、公開の権限を `deploy` の job だけにし、デプロイのやり直しを入れる | AC-8-1〜AC-8-3 | なし |
```
