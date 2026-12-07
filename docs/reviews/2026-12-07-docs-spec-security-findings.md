Status: In Review

# docs/spec-security-findings

- 承認の対象：`71e76bb`（`docs/spec-security-findings`。`3b99b2b` と `71e76bb` の 2 コミット。`3b99b2b` への承認は、`71e76bb` が入ったため無効）
- 変更の区分：重要（理由：CI と配布の仕組み、YAML の読み込み（値の決め方）、開発上の取り決め `PROJECT.md` にかかわる。`PROJECT.md` 7 節）
- きっかけ：2026-12-07 のレビューの指摘 3 件（`main` の保護、Dependabot、`ci.yml` の権限）と、その調査で見つけた `vendor/js-yaml.min.js` の既知の脆弱性

## 承認していただく事項

1. 要件の 3 節（CI の権限を最小にする。AC-3-1〜AC-3-3）と 4 節（同梱の js-yaml の既知の脆弱性を直す。AC-4-1〜AC-4-3）。`docs/requirements.md` の `Status:` を人間が `Approved` に書き換える
2. spec 一式 `docs/specs/ci-permissions/` と `docs/specs/js-yaml-update/`（それぞれ `spec.md`、`e2e.feature`、`plan.md`、`tasks.md`）。画面と生成物が変わらないため、モックはない。8 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
3. `PROJECT.md` の変更：
   - 3 節に「同梱のライブラリの確認（リリース前）」を加え、「リリース前」に含める
   - 9 節に、GitHub の設定の方針（`main` のルールセットは force push と削除の禁止だけ、Dependabot はアラートとセキュリティ更新だけ。どちらも 2026-12-07 の人間の決定）を加える
   - 「現在の状態・未確認事項」から、`OWNER` の行を消す（`docs/replace-owner` で直した）

   `PROJECT.md` の `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容：上の要件、spec、`PROJECT.md` の変更（タスク：なし。実装は各 `tasks.md` の 1）
2. 確認方法と結果：
   - `vendor/js-yaml.min.js` の先頭の表記が 4.1.0 であること、GitHub Advisory Database で、4.x の 4.3.2 未満に当たる high が 3 件あることを確かめた（2026-12-07）
   - js-yaml の 4.x の最新が 4.3.3（npm の `v4-legacy`）であること、4.1.0 から 4.3.3 の変更履歴（spec の前提 D3）を読んだ
   - `vendor/exceljs.min.js` が 4.4.0 で最新版であり、ExcelJS 本体の既知の脆弱性（1.6.0 未満）に当たらないことを確かめた
   - `actions/download-artifact` の最新が v8 であることを確かめた
   - `npm test`（終了コード 0。223 件成功、38 件成功、`check_public` 指摘 0 件）、`python3 build.py`：成功
   - 作業の途中で、パッケージ名と版を `@` でつないだ書き方が `check_public` にメールアドレスと誤検出された。最初のコミットでは、事前チェックの失敗を見落としてコミットしていた（コマンドの連ね方で `npm test` の終了コードを見ていなかった）。このブランチは手元にしかなく、まだ承認されていなかったので、そのコミットを取り消し（`git reset --soft`）、書き方を変えてコミットし直した。取り消したコミットは、どのブランチからもたどれない
3. 動作を検証していない部分：
   - 2 つの spec の `e2e.feature` の 5 シナリオは、すべて未実施（実装はまだ）
   - 前提 C1〜C4、D1〜D3 は未確認。D4 は一部確認（範囲と変更履歴を読んだ）
   - ExcelJS の同梱の依存先の既知の脆弱性は、確かめていない（`PROJECT.md` の「同梱のライブラリの確認」で扱う）
   - `main` のルールセットと Dependabot の設定は、人間が GitHub で行う。まだ設定されていない
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `check_public.py` のメールアドレスの判定が、`<パッケージ名>@<版>`（ドメインの部分が数字だけ）を誤検出する。ドメインの最後の部分が数字だけのものを除けば防げる（検査の振る舞いの変更なので、別の要件として扱う）

## 差分の全文

```diff
diff --git a/PROJECT.md b/PROJECT.md
index a64bdc0..5729e13 100644
--- a/PROJECT.md
+++ b/PROJECT.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # PROJECT.md
 
@@ -74,7 +74,8 @@ Status: Approved
 | 画面の確認 | `python3 build.py` の後、`dist/oh-my-params.html` を Chrome か Edge で開く（`?demo`、`?demo=compare`、`&lang=en` / `&lang=ja`） | 人間が行う。エージェントは自動の試験で代えられない画面の確認を未実施と報告する |
 | Output 文書の生成 | 未定 | 8 節を参照 |
 | 公開の前（最初の push の前、リリースの前） | `OMP_PUBLIC_DENYLIST=<禁止語> python3 tests/check_public.py --history --require-denylist` | 人間が行う。履歴のすべての版と、コミットの作者・コミッター・メッセージを検査する。禁止語は 1 行 1 語。CI では `pages.yml` と、タグでの `ci.yml` が、secret `PUBLIC_DENYLIST` を使って同じ検査を行い、通らなければ公開しない（`docs/specs/public-check/`） |
-| リリース前 | `npm test && python3 build.py`、smoke、画面の確認、公開の前の検査 | 人間がタグ `v*` を push すると、`ci.yml` が `dist/oh-my-params.html` をリリースに添付する |
+| 同梱のライブラリの確認（リリース前） | `gh api "advisories?ecosystem=npm&affects=js-yaml@<版>"`、`gh api "advisories?ecosystem=npm&affects=exceljs@<版>"` | 人間か、エージェント（ネットワークが要る）。`vendor/` のファイルは Dependabot が検出しないため、手で確かめる。版は `NOTICE` にある。ExcelJS の同梱の依存先は `THIRD_PARTY_NOTICES.txt` の一覧を見て、既知の脆弱性の有無を確かめる。見つかったら、リリースの前に版を上げるかを人間が決める |
+| リリース前 | `npm test && python3 build.py`、smoke、画面の確認、公開の前の検査、同梱のライブラリの確認 | 人間がタグ `v*` を push すると、`ci.yml` が `dist/oh-my-params.html` をリリースに添付する |
 
 ### 確かめ方の区分（`AGENTS.md` 第 6 章の「前提と確かめ方」）
 
@@ -169,6 +170,7 @@ Status: Approved
 - `main` への push：リモートは未設定です（2026-12-06 時点）。設定した後の `main` への push は人間が行います。`main` への push で `pages.yml` がデモを公開するため、push は公開を兼ねます。`pages.yml` は、公開の前に、履歴の全体を禁止語つきで検査し、通らなければ公開しません（`docs/specs/public-check/`）。そのため、GitHub の secret `PUBLIC_DENYLIST` を設定するまで、デモは公開されません。履歴に残った架空の例（公開のアドレスとメールアドレス）は、`tests/public-allowlist.txt` で許可します。項目の追加は、レビューの記録の承認を経ます。
 - 配布物と作り方：`dist/oh-my-params.html`（`python3 build.py`）。版は `VERSION` に書き、`CHANGELOG.md` を更新します。
 - 配布・デプロイ：人間がタグ `v<版>` を push し、`ci.yml` がリリースに HTML を添付します。GitHub Pages は `main` への push で更新されます。
+- GitHub の設定（人間が行う）：`main` はルールセットで、force push と削除を禁止します。CI が通ることは必須にしていません。今の取り込みの手順（手元でマージし、人間が `main` に直接 push する）では、必須にすると push が拒否されるためです。必須にするのは、プルリクエストで取り込む手順に変えるときに決めます（2026-12-07 に人間が決定）。Dependabot は、アラートと自動のセキュリティ更新だけを使います。版の更新（`.github/dependabot.yml`）は使いません。Dependabot のプルリクエストも、ほかの変更と同じく記録と承認を経て取り込みます。
 - リリース前の確認：3 節の「リリース前」。
 - 手続きの実績の集め方：未定（案：配布のたびに、`docs/reviews/` の記録の数を区分ごとに数え、承認の手戻り（承認が無効になった回数）とあわせて `CHANGELOG.md` の版の節の末尾に書く）。最初の配布のときに決めます。
 - 秘密情報や実環境の扱い：実在の NaC のデータは `data/`、`local/`（git の管理外）に置きます。顧客名、サイトコード、ホスト名、社内のドメイン名は、手元では `.public-denylist`（git の管理外）に、CI では secret `PUBLIC_DENYLIST` に書き、`check_public.py` で検査します。
@@ -200,5 +202,4 @@ Status: Approved
 
 - 現在のリリース・開発段階：`VERSION` は `2.0.0-dev` で、2.0.0 は未リリースです。`feat/child-preview` に、`main` に取り込んでいない 7 コミットがあります。
 - 既存の機能（2.0.0-dev までに作ったもの）の要件と spec は、遡って書きません（2026-12-06 に人間が決定）。`docs/requirements.md` と `docs/specs/` には、これからの変更の分だけを書きます。既存の機能に触れる変更では、その変更で変わる振る舞いだけを要件と spec に書きます。
-- README のデモのリンクと `examples/pr-review.yml` の `OWNER` が置き換えられていません。リモートを設定するときに直します。
 - `docs/agents-rationale.md`（`AGENTS.md` から参照）がリポジトリにありません。
diff --git a/docs/requirements.md b/docs/requirements.md
index 02d1a3c..3039e15 100644
--- a/docs/requirements.md
+++ b/docs/requirements.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 要件
 
@@ -64,3 +64,37 @@ GitHub Actions は、Node.js 20 で動くアクションの廃止を進めてい
 
 - アクションをコミットのハッシュで固定すること。今のとおり、メジャー版のタグで指定する。固定すると、更新のたびにハッシュを調べ直す手間が増えるため。固定が必要になったら、別の要件にする。
 - 自己ホストのランナー（使っていない）。
+
+## 3. CI の権限を最小にする
+
+### 背景
+
+`ci.yml` は、ワークフローの全体に `contents: write` を付けている。リリースのときにしか要らない書き込みの権限が、pull request と `main` への push のたびに、試験やビルドで実行するコードにも渡っている（2026-12-07 のレビューの指摘）。
+
+### 受け入れ基準
+
+- AC-3-1：`ci.yml` の全体の権限は `contents: read` にし、`contents: write` は、タグのときだけ動くリリースの job にだけ付ける。
+- AC-3-2：リリースの job は、今と同じく、公開前の検査（`--history --require-denylist`）を通ってから、試験とビルドの job で作った `dist/oh-my-params.html` をリリースに添付する。検査を通らなければ添付しない。
+- AC-3-3：リリースの job の checkout は、認証の情報を作業ツリーに残さない（`persist-credentials: false`）。この job で実行するリポジトリのコードが、書き込みの権限を使えないようにするため。
+
+### 対象外
+
+- `catalog-update.yml` の権限（プルリクエストを作るのに `contents: write` と `pull-requests: write` が要る。job は 1 つで、分けても権限は減らない）。
+- `main` の保護と Dependabot の設定（GitHub のリポジトリの設定で、人間が行う）。
+
+## 4. 同梱の js-yaml の既知の脆弱性を直す
+
+### 背景
+
+`vendor/js-yaml.min.js` は 4.1.0 で、GitHub Advisory Database に、4.x で 4.3.2 未満に当たる high の既知の脆弱性が 3 件ある（GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m。どれも特定の YAML で CPU を使い切るサービス拒否）。このツールは利用者の YAML を読み、`examples/pr-review.yml` のように、プルリクエストのデータを CI で読む使い方がある。同梱のファイルは、Dependabot が検出しない（2026-12-07 のレビューの指摘）。
+
+### 受け入れ基準
+
+- AC-4-1：`vendor/js-yaml.min.js` を、上の既知の脆弱性が直った 4.x の版（4.3.3）にする。ファイルは npm の公開されたパッケージから取り、npm が示す完全性のハッシュと一致することを確かめる。
+- AC-4-2：YAML の読み方を変えない。今の試験（タグ、core schema、マージキーとアンカー、構文の誤りの行、値の出どころ）と、公式の nac-aci の例の smoke test が、そのまま通る。
+- AC-4-3：`NOTICE` の版の表記を新しい版にする。
+
+### 対象外
+
+- js-yaml 5.x への移行（API が変わり、5.x にも既知の脆弱性がある）。
+- `vendor/exceljs.min.js`（4.4.0 は最新版で、ExcelJS 本体の既知の脆弱性には当たらない。同梱の依存先は、リリース前の確認で扱う）。
diff --git a/docs/specs/ci-permissions/e2e.feature b/docs/specs/ci-permissions/e2e.feature
new file mode 100644
index 0000000..ab2ff69
--- /dev/null
+++ b/docs/specs/ci-permissions/e2e.feature
@@ -0,0 +1,17 @@
+# Status: In Review
+# language: ja
+# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
+
+機能: CI の権限を最小にする
+
+  # manual: ci.yml を読み、全体が contents: read で、contents: write が release の job にだけあることを確かめる。main への push の実行で、test の job の権限（Set up job のログの GITHUB_TOKEN Permissions）が Contents: read であることを確かめる
+  @AC-3-1
+  シナリオ: 書き込みの権限はリリースの job だけ
+    もし main に push する
+    ならば test の job は書き込みの権限を持たない
+
+  # manual: 次のリリースで、人間がタグ v<版> を push し、release の job が公開前の検査を通ってから HTML を添付することを確かめる
+  @AC-3-2 @AC-3-3
+  シナリオ: リリース
+    もし タグ v<版> を push する
+    ならば release の job が公開前の検査を通り、test の job で作った HTML をリリースに添付する
diff --git a/docs/specs/ci-permissions/plan.md b/docs/specs/ci-permissions/plan.md
new file mode 100644
index 0000000..7b8c72b
--- /dev/null
+++ b/docs/specs/ci-permissions/plan.md
@@ -0,0 +1,13 @@
+Status: In Review
+
+# CI の権限を最小にする：実装の方針
+
+- `ci.yml` だけを変えます。`test` の job の手順は、2 つの手順を `release` の job に移すほかは変えません。
+- 手元では、ワークフローを PyYAML で読み、job の構成、権限、手順の並びが spec のとおりであることを確かめます。`--history` が認証なしの clone で動くこと（前提 C3）は、手元で確かめられます。リリースそのものは、タグを push したときにしか確かめられません。
+- 変更の区分：重要（`PROJECT.md` 7 節「公開の検査と CI・配布の仕組み」）。
+
+## 失敗経路
+
+| 場面 | 扱い |
+| --- | --- |
+| タグの push で `release` の job が失敗する | リリースは作られないか、HTML が添付されない。直す変更を記録を作って行い、タグを付け直すかは人間が判断する |
diff --git a/docs/specs/ci-permissions/spec.md b/docs/specs/ci-permissions/spec.md
new file mode 100644
index 0000000..a860a91
--- /dev/null
+++ b/docs/specs/ci-permissions/spec.md
@@ -0,0 +1,26 @@
+Status: In Review
+
+# CI の権限を最小にする
+
+要件：`docs/requirements.md` の 3 節（AC-3-1〜AC-3-3）
+
+## 振る舞い
+
+`ci.yml` を 2 つの job に分けます。画面と生成物は変わらないので、モックはありません。
+
+| job | 動くとき | 権限 | 手順 |
+| --- | --- | --- | --- |
+| `test` | pull request、`main` への push、タグ | `contents: read`（全体の既定） | 今の手順から「Check what gets published」と「Release」を除いたもの（試験、smoke test、ビルド、成果物のアップロード） |
+| `release` | タグ `v*` のときだけ（`needs: test`） | `contents: write` | checkout（全履歴、`persist-credentials: false`）、Python と PyYAML、公開前の検査（`--history --require-denylist`、secret `PUBLIC_DENYLIST`）、`test` の成果物のダウンロード（`actions/download-artifact@v8`）、リリースへの添付 |
+
+- 公開前の検査は、今は `test` の job の中でタグのときだけ動いています。これを `release` の job に移します。検査を通らなければ、添付の手順に進みません（AC-3-2）。
+- 添付するファイルは、`test` の job で作って成果物にしたものです。`release` の job ではビルドし直しません。試験を通ったビルドと、添付するファイルを同じにするためです。
+
+## 前提と確かめ方
+
+| # | 前提 | 確かめ方 | 状態 |
+| --- | --- | --- | --- |
+| C1 | job ごとの `permissions` は、ワークフロー全体の `permissions` を、その job について置き換える | GitHub のドキュメント。CI でタグを push する | 未確認 |
+| C2 | `actions/download-artifact@v8` は、同じ実行の別の job が `actions/upload-artifact@v7` で上げた成果物を取れる | CI でタグを push する | 未確認 |
+| C3 | `persist-credentials: false` でも、`--history` の検査（手元の git だけを読む）は動く | CI でタグを push する。手元では、認証なしの clone で `--history` を実行する | 未確認 |
+| C4 | `softprops/action-gh-release` は、checkout の認証の情報ではなく、自分の `token`（既定は `GITHUB_TOKEN`）でリリースを作る | アクションのドキュメント。CI でタグを push する | 未確認 |
diff --git a/docs/specs/ci-permissions/tasks.md b/docs/specs/ci-permissions/tasks.md
new file mode 100644
index 0000000..f3060ea
--- /dev/null
+++ b/docs/specs/ci-permissions/tasks.md
@@ -0,0 +1,7 @@
+Status: In Review
+
+# CI の権限を最小にする：タスク
+
+| # | タスク | 受け入れ基準 | 依存 |
+| --- | --- | --- | --- |
+| 1 | `ci.yml` を `test` と `release` の 2 つの job に分け、全体の権限を `contents: read` にする | AC-3-1〜AC-3-3 | なし |
diff --git a/docs/specs/js-yaml-update/e2e.feature b/docs/specs/js-yaml-update/e2e.feature
new file mode 100644
index 0000000..9d0de73
--- /dev/null
+++ b/docs/specs/js-yaml-update/e2e.feature
@@ -0,0 +1,25 @@
+# Status: In Review
+# language: ja
+# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
+
+機能: 同梱の js-yaml の既知の脆弱性を直す
+
+  # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js の先頭の版の表記が 4.3.3 であることを確かめる
+  @AC-4-1 @AC-4-3
+  シナリオ: 修正版を同梱する
+    もし js-yaml を 4.3.3 にする
+    ならば vendor/js-yaml.min.js は npm の js-yaml の 4.3.3 の dist/js-yaml.min.js と同じである
+    かつ NOTICE の版の表記は 4.3.3 である
+
+  # test: tests/run.js（"yaml:" で始まる試験と "provenance:" の試験を含む全体）と tests/smoke.js
+  @AC-4-2
+  シナリオ: YAML の読み方は変わらない
+    もし js-yaml を 4.3.3 にする
+    ならば 今の単体試験と、公式の nac-aci の例の smoke test がすべて通る
+
+  # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"（タスクで加える）
+  @AC-4-1
+  シナリオ: マージキーの連鎖で止まらない
+    前提 マージキーを大量に連ねた YAML がある
+    もし その YAML を読む
+    ならば 読み込みは、長く止まらずに、誤りとして終わる
diff --git a/docs/specs/js-yaml-update/plan.md b/docs/specs/js-yaml-update/plan.md
new file mode 100644
index 0000000..1bef65d
--- /dev/null
+++ b/docs/specs/js-yaml-update/plan.md
@@ -0,0 +1,14 @@
+Status: In Review
+
+# 同梱の js-yaml の既知の脆弱性を直す：実装の方針
+
+- `npm pack` で js-yaml の 4.3.3 を取るか、レジストリの tarball を直接取り、`sha512` の完全性のハッシュを確かめてから `dist/js-yaml.min.js` と `LICENSE` を取り出します。npm の依存は足しません（`vendor/` に置くだけ）。
+- 試験を先に書きます：マージキーを大量に連ねた YAML が、4.1.0 では長く止まる（または非常に遅い）ことと、4.3.3 では誤りとして早く終わることを確かめる試験を `tests/run.js` に加えます。時間を測る試験は不安定になりやすいので、上限は十分に大きく取り（数秒）、4.3.3 が誤り（`maxTotalMergeKeys` などの上限）で終わることを主に確かめます。
+- 変更の区分：重要（`PROJECT.md` 7 節「値の決め方」。YAML の読み込みは `nac.js` を通じて値の決め方の土台になる）。
+
+## 失敗経路
+
+| 場面 | 扱い |
+| --- | --- |
+| ハッシュが一致しない | 同梱しない。記録に書いて止める |
+| 今の試験か smoke test が落ちる | 振る舞いが変わったので、spec の変更として扱う（黙って試験を合わせない） |
diff --git a/docs/specs/js-yaml-update/spec.md b/docs/specs/js-yaml-update/spec.md
new file mode 100644
index 0000000..460ea73
--- /dev/null
+++ b/docs/specs/js-yaml-update/spec.md
@@ -0,0 +1,22 @@
+Status: In Review
+
+# 同梱の js-yaml の既知の脆弱性を直す
+
+要件：`docs/requirements.md` の 4 節（AC-4-1〜AC-4-3）
+
+## 振る舞い
+
+`vendor/js-yaml.min.js` を 4.1.0 から 4.3.3 にします。YAML の読み方は変えません。画面と生成物は変わらないので、モックはありません。
+
+- 取り元：npm の `js-yaml の 4.3.3` のパッケージ（`https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz`）の `dist/js-yaml.min.js`。npm が示す完全性のハッシュ（`sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==`）と、取ったパッケージが一致することを確かめます。
+- `vendor/js-yaml.LICENSE` は、パッケージの `LICENSE` と同じ内容にします。
+- `NOTICE` の `js-yaml 4.1.0` を `js-yaml 4.3.3` にします。
+
+## 前提と確かめ方
+
+| # | 前提 | 確かめ方 | 状態 |
+| --- | --- | --- | --- |
+| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 未確認 |
+| D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 未確認 |
+| D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 未確認 |
+| D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。攻撃の YAML では試していない） |
diff --git a/docs/specs/js-yaml-update/tasks.md b/docs/specs/js-yaml-update/tasks.md
new file mode 100644
index 0000000..633a773
--- /dev/null
+++ b/docs/specs/js-yaml-update/tasks.md
@@ -0,0 +1,7 @@
+Status: In Review
+
+# 同梱の js-yaml の既知の脆弱性を直す：タスク
+
+| # | タスク | 受け入れ基準 | 依存 |
+| --- | --- | --- | --- |
+| 1 | マージキーの連鎖の試験を先に書き、`vendor/js-yaml.min.js` と `vendor/js-yaml.LICENSE` を 4.3.3 にし、`NOTICE` の版を直す | AC-4-1〜AC-4-3 | なし |
```

## 更新（2026-12-07、`71e76bb`）

承認の後、タスクに入ったところで、承認された js-yaml の spec のままでは問題が 2 つあると分かったため、spec の変更を足しました（`AGENTS.md` 2.3）。js-yaml の同梱は、この変更が承認されるまで止めています。

1. 4.3.3 の最小化したファイルには、4.1.0 にあった版と MIT ライセンスの表記（`/*! js-yaml ... @license MIT */`）がない。そのまま入れると、配布する HTML から js-yaml のライセンスの表記が消える。また、最後に存在しない `.map` への参照がある。→ 表記を加え、参照を除く（AC-4-1 に追記、spec）
2. 4.3.0 から、マージキーで取り込むキーの総数に既定で 10000 の上限がある。2026-12-07 に手元で試したところ、20 個のキーのテンプレートを 499 個の要素に取り込むだけで拒まれた。NaC（Terraform）にはない制限で、規模の大きい利用者のデータが読めなくなる。公式の例は `<<` を使っていないので、smoke test では見つからない。→ `nac.js` で上限を 1,000,000 にする（AC-4-4 を追加、spec の前提 D5）。1,000,000 では、正当なデータ（計 10 万キー）が 67ms で読め、攻撃の連鎖（長さ 2000〜20000）は 300ms 以内に誤りで止まった

改めて承認していただく事項：

4. 要件の AC-4-1 の追記と AC-4-4 の追加。`docs/requirements.md` の `Status:` を人間が `Approved` に書き換える
5. `docs/specs/js-yaml-update/` の 4 ファイルの変更。`Status:` を人間が `Approved` に書き換える
6. この記録の承認（事項 1〜3 も、承認の対象が変わったので改めて）

`PROJECT.md` の `Status:` は、まだ `In Review` のまま（事項 3）。

### 更新の確認方法と結果

- npm の js-yaml の 4.3.3 の tarball を取り、完全性のハッシュが一致することを確かめた。`dist/js-yaml.min.js` に版とライセンスの表記がないこと、最後に `sourceMappingURL` があることを確かめた
- `nac.js` の `parseYaml` を通して、マージキーの連鎖を 4.1.0 と 4.3.3 で比べた（4.1.0：長さ 500・1000・2000 で 53・194・912ms で読み込む。4.3.3：30ms 以内に誤り）
- `npm test`（終了コード 0）、`python3 build.py`：成功

### 更新の差分の全文

```diff
diff --git a/docs/requirements.md b/docs/requirements.md
index 7258c9c..42f80cf 100644
--- a/docs/requirements.md
+++ b/docs/requirements.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 要件
 
@@ -90,9 +90,10 @@ GitHub Actions は、Node.js 20 で動くアクションの廃止を進めてい
 
 ### 受け入れ基準
 
-- AC-4-1：`vendor/js-yaml.min.js` を、上の既知の脆弱性が直った 4.x の版（4.3.3）にする。ファイルは npm の公開されたパッケージから取り、npm が示す完全性のハッシュと一致することを確かめる。
+- AC-4-1：`vendor/js-yaml.min.js` を、上の既知の脆弱性が直った 4.x の版（4.3.3）にする。ファイルは npm の公開されたパッケージから取り、npm が示す完全性のハッシュと一致することを確かめる。配布する HTML に js-yaml の版と MIT ライセンスの表記が残るよう、ファイルの先頭にその表記を加える（4.3.3 の最小化したファイルには表記がない）。
 - AC-4-2：YAML の読み方を変えない。今の試験（タグ、core schema、マージキーとアンカー、構文の誤りの行、値の出どころ）と、公式の nac-aci の例の smoke test が、そのまま通る。
 - AC-4-3：`NOTICE` の版の表記を新しい版にする。
+- AC-4-4：マージキー（`<<`）で大量に取り込む正当なデータ（取り込むキーが計 10 万個）も、今と同じく読める。4.3.0 から、取り込むキーの総数に既定で 10000 の上限があり、NaC（Terraform）にはない制限なので、上限を引き上げる。攻撃のための連鎖は、引き上げた上限でも、1 秒以内に誤りとして止める。
 
 ### 対象外
 
diff --git a/docs/specs/js-yaml-update/e2e.feature b/docs/specs/js-yaml-update/e2e.feature
index 9092226..5d69980 100644
--- a/docs/specs/js-yaml-update/e2e.feature
+++ b/docs/specs/js-yaml-update/e2e.feature
@@ -1,14 +1,14 @@
-# Status: Approved
+# Status: In Review
 # language: ja
 # 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
 
 機能: 同梱の js-yaml の既知の脆弱性を直す
 
-  # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js の先頭の版の表記が 4.3.3 であることを確かめる
+  # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js が、先頭の表記の 1 行と、除いた source map の行のほかは npm の dist/js-yaml.min.js と同じであること、先頭の表記が 4.3.3 であることを確かめる
   @AC-4-1 @AC-4-3
   シナリオ: 修正版を同梱する
     もし js-yaml を 4.3.3 にする
-    ならば vendor/js-yaml.min.js は npm の js-yaml の 4.3.3 の dist/js-yaml.min.js と同じである
+    ならば vendor/js-yaml.min.js は、先頭の版とライセンスの表記と、除いた source map の行のほかは、npm の js-yaml の 4.3.3 の dist/js-yaml.min.js と同じである
     かつ NOTICE の版の表記は 4.3.3 である
 
   # test: tests/run.js（"yaml:" で始まる試験と "provenance:" の試験を含む全体）と tests/smoke.js
@@ -17,9 +17,16 @@
     もし js-yaml を 4.3.3 にする
     ならば 今の単体試験と、公式の nac-aci の例の smoke test がすべて通る
 
+  # test: tests/run.js "yaml: large legitimate merges load"（タスクで加える）
+  @AC-4-4
+  シナリオ: 正当な大きい取り込みは読める
+    前提 20 個のキーのテンプレートを、5000 個の要素が << で取り込む YAML がある
+    もし その YAML を読む
+    ならば 読み込みは成功し、すべての要素にテンプレートのキーがある
+
   # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"（タスクで加える）
   @AC-4-1
   シナリオ: マージキーの連鎖で止まらない
     前提 マージキーを大量に連ねた YAML がある
     もし その YAML を読む
-    ならば 読み込みは、長く止まらずに、誤りとして終わる
+    ならば 読み込みは、1 秒以内に誤りとして終わる
diff --git a/docs/specs/js-yaml-update/plan.md b/docs/specs/js-yaml-update/plan.md
index 9df5718..b788a71 100644
--- a/docs/specs/js-yaml-update/plan.md
+++ b/docs/specs/js-yaml-update/plan.md
@@ -1,9 +1,12 @@
-Status: Approved
+Status: In Review
 
 # 同梱の js-yaml の既知の脆弱性を直す：実装の方針
 
-- `npm pack` で js-yaml の 4.3.3 を取るか、レジストリの tarball を直接取り、`sha512` の完全性のハッシュを確かめてから `dist/js-yaml.min.js` と `LICENSE` を取り出します。npm の依存は足しません（`vendor/` に置くだけ）。
-- 試験を先に書きます：マージキーを大量に連ねた YAML が、4.1.0 では長く止まる（または非常に遅い）ことと、4.3.3 では誤りとして早く終わることを確かめる試験を `tests/run.js` に加えます。時間を測る試験は不安定になりやすいので、上限は十分に大きく取り（数秒）、4.3.3 が誤り（`maxTotalMergeKeys` などの上限）で終わることを主に確かめます。
+- `npm pack` で js-yaml の 4.3.3 を取るか、レジストリの tarball を直接取り、`sha512` の完全性のハッシュを確かめてから `dist/js-yaml.min.js` と `LICENSE` を取り出します。先頭に版とライセンスの表記を加え、source map の行を除きます（spec）。npm の依存は足しません（`vendor/` に置くだけ）。
+- 試験を先に書きます（どちらも `nac.js` の `parseYaml` を通す）：
+  - マージキーの連鎖（長さ 5000）が、誤りとして 1 秒以内に終わること。4.1.0 は誤りにならずに読み込む（長さに対して二乗で遅くなる。2026-12-07 に、長さ 2000 で 912ms）ので、この試験は 4.1.0 では失敗する
+  - 正当な大きい取り込み（20 個のキー × 5000 個）が読めること。4.3.3 の既定の上限では失敗し、`maxTotalMergeKeys` を渡すと通る
+  - 時間を測る試験は不安定になりやすいので、上限は十分に大きく取り（1 秒）、誤りで終わることを主に確かめます
 - 変更の区分：重要（`PROJECT.md` 7 節「値の決め方」。YAML の読み込みは `nac.js` を通じて値の決め方の土台になる）。
 
 ## 失敗経路
diff --git a/docs/specs/js-yaml-update/spec.md b/docs/specs/js-yaml-update/spec.md
index e42993a..e4b6baf 100644
--- a/docs/specs/js-yaml-update/spec.md
+++ b/docs/specs/js-yaml-update/spec.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 同梱の js-yaml の既知の脆弱性を直す
 
@@ -6,10 +6,14 @@ Status: Approved
 
 ## 振る舞い
 
-`vendor/js-yaml.min.js` を 4.1.0 から 4.3.3 にします。YAML の読み方は変えません。画面と生成物は変わらないので、モックはありません。
+`vendor/js-yaml.min.js` を 4.1.0 から 4.3.3 にします。YAML の読み方は変えません。画面と生成物は変わらないので、モックはありません。要件：AC-4-1〜AC-4-4。
 
 - 取り元：npm の `js-yaml の 4.3.3` のパッケージ（`https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz`）の `dist/js-yaml.min.js`。npm が示す完全性のハッシュ（`sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==`）と、取ったパッケージが一致することを確かめます。
-- `vendor/js-yaml.LICENSE` は、パッケージの `LICENSE` と同じ内容にします。
+- 同梱するファイルは、パッケージの `dist/js-yaml.min.js` に、次の 2 つだけを加えたものです。それ以外は npm のファイルと同じであることを確かめます。
+  - 先頭に `/*! js-yaml 4.3.3 https://github.com/nodeca/js-yaml @license MIT */` の 1 行を加える。4.1.0 の最小化したファイルには、この形の表記がありました。4.3.3 にはないため、そのまま入れると、配布する HTML 1 ファイルから js-yaml の版とライセンスの表記が消えます
+  - 最後の `//# sourceMappingURL=js-yaml.min.js.map` の行を除く。`.map` は同梱しないので、開発者ツールが存在しないファイルを取りに行くのを避けます
+- `vendor/js-yaml.LICENSE` は、パッケージの `LICENSE` と同じ内容にします（2026-12-07 に、今のものと同じことを確かめた）。
+- `src/nac.js` の読み込み（`loadAll`）に、`maxTotalMergeKeys: 1000000` を渡します（AC-4-4）。値は名前の付いた定数にし、理由をコメントに書きます。
 - `NOTICE` の `js-yaml 4.1.0` を `js-yaml 4.3.3` にします。
 
 ## 前提と確かめ方
@@ -19,4 +23,5 @@ Status: Approved
 | D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 未確認 |
 | D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 未確認 |
 | D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 未確認 |
+| D5 | 上限を 1,000,000 にすると、正当なデータ（20 個のキーを 5000 個に取り込む。計 10 万個）は読め、攻撃の連鎖（長さ 2000〜20000）は 1 秒以内に誤りで止まる | 単体試験。2026-12-07 に手元で測った（正当なデータ 67ms で読めた。連鎖は 300ms 以内に止まった。既定の 10000 では、20 個のキーを 499 個に取り込むだけで拒まれた） | 一部確認（2026-12-07、手元で測った。単体試験はタスクで加える） |
 | D4 | 4.3.3 で、GHSA-2883-xcg3-v3hh、GHSA-5p4m-2wfm-xmqj、GHSA-52cp-r559-cp3m は直っている | GitHub Advisory Database の影響する版の範囲（どれも 4.3.2 未満）と、js-yaml の変更履歴 | 一部確認（2026-12-07、範囲と変更履歴を読んだ。攻撃の YAML では試していない） |
diff --git a/docs/specs/js-yaml-update/tasks.md b/docs/specs/js-yaml-update/tasks.md
index 7cc9a8d..0ca8736 100644
--- a/docs/specs/js-yaml-update/tasks.md
+++ b/docs/specs/js-yaml-update/tasks.md
@@ -1,7 +1,7 @@
-Status: Approved
+Status: In Review
 
 # 同梱の js-yaml の既知の脆弱性を直す：タスク
 
 | # | タスク | 受け入れ基準 | 依存 |
 | --- | --- | --- | --- |
-| 1 | マージキーの連鎖の試験を先に書き、`vendor/js-yaml.min.js` と `vendor/js-yaml.LICENSE` を 4.3.3 にし、`NOTICE` の版を直す | AC-4-1〜AC-4-3 | なし |
+| 1 | マージキーの連鎖と正当な大きい取り込みの試験を先に書き、`vendor/js-yaml.min.js`（表記を加え、source map の行を除く）と `vendor/js-yaml.LICENSE` を 4.3.3 にし、`src/nac.js` で `maxTotalMergeKeys` を引き上げ、`NOTICE` の版を直す | AC-4-1〜AC-4-4 | なし |
```
