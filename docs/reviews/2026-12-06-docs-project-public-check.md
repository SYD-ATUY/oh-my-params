Status: In Review

# docs/project-public-check

- 承認の対象：`e382669`（`docs/project-public-check`）
- 変更の区分：重要（理由：開発上の取り決め `PROJECT.md` の変更。`PROJECT.md` 7 節）
- 前提：`feat/public-check-8` を先に取り込む（この変更は、取り込んだ後のワークフローを説明している）

## 承認していただく事項

1. `PROJECT.md` の 3 節（初回セットアップ、事前チェックの中身、公開の前の検査）と、9 節（`main` への push、秘密情報の扱い）の更新。`PROJECT.md` の `Status:` を人間が `Approved` に書き換える
2. 初回セットアップに、このリポジトリだけの作者の設定（`Oh My Params` / `noreply@example.com`）を加える。2026-12-06 に人間が決めた作者を、手順として残すもの

## 報告

1. 変更内容：`docs/specs/public-check/tasks.md` のタスク 8 にある「`PROJECT.md` 3 節と 9 節の更新」（タスク：8 の一部）。あわせて、`feat/public-check-7` の記録の 6 で挙げた作者の設定を加えた
2. 確認方法と結果：`npm test`（197 件成功、38 件成功、`check_public` 指摘 0 件）、`python3 build.py` 成功。書いたコマンドは、`feat/public-check-8` の作業ツリーで実行して確かめたもの
3. 動作を検証していない部分：
   - 文書だけの変更
   - 書いた CI の振る舞い（secret がないと公開しない）は、GitHub Actions で実行していない（`feat/public-check-8` の記録の 3 と同じ。AC-1-9 と前提 A1〜A3 は未確認）
   - pre-commit のフックが worktree ごとに要るかは、今も未確認

## 差分の全文

```diff
diff --git a/PROJECT.md b/PROJECT.md
index 1a6754e..6f67149 100644
--- a/PROJECT.md
+++ b/PROJECT.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # PROJECT.md
 
@@ -67,13 +67,14 @@ Status: Approved
 
 | 場面 | コマンド | 条件・備考 |
 | --- | --- | --- |
-| 初回セットアップ | `pip install pyyaml`、`ln -s ../../scripts/pre-commit .git/hooks/pre-commit` | Node.js 18 以上（CI は 22）と Python 3（CI は 3.12）。PyYAML は `build.py` と `catalog/` に要る。worktree ごとにフックが要るかは未確認（フックは共通の `.git/hooks` にあるため、1 回でよいと見込む） |
-| レビュー前の確認（事前チェック。全区分で必須） | `npm test && python3 build.py` | `npm test` は `node tests/run.js` と `python3 tests/check_public.py`。ビルドで、同梱できない文字（`</script`）や読み込みの誤りを検出する |
+| 初回セットアップ | `pip install pyyaml`、`ln -s ../../scripts/pre-commit .git/hooks/pre-commit`、`git config user.name "Oh My Params"`、`git config user.email noreply@example.com` | Node.js 18 以上（CI は 22）と Python 3（CI は 3.12）。PyYAML は `build.py`、`catalog/`、`tests/check_public.py` に要る。作者の設定は、このリポジトリだけに対して行い、個人の名前とメールアドレスを履歴に入れない（公開前の検査が、コミットの作者とコミッターのアドレスを指摘する）。worktree ごとにフックが要るかは未確認（フックは共通の `.git/hooks` にあるため、1 回でよいと見込む） |
+| レビュー前の確認（事前チェック。全区分で必須） | `npm test && python3 build.py` | `npm test` は `node tests/run.js`、`python3 tests/test_check_public.py`、`python3 tests/check_public.py`。ビルドで、同梱できない文字（`</script`）や読み込みの誤りを検出する |
 | `src/nac.js`・`model.js`・`sheets.js`・`checks.js`・`access.js`・`diagram.js`・`guide.js`・`xlsx.js`、またはカタログの変更 | `node tests/smoke.js <nac-aci-comprehensive-example>/data <nac-aci-simple-example>/data` | 公式の例の取得（`git clone`）にネットワークが要る。CI でも実行する。エージェントが実行できないときは未実施と報告し、CI の結果を記録に書く |
 | nac-aci の新しい版に追随する | `python3 catalog/extract.py <nac-aci のチェックアウト> -o catalog/nac-aci-<版>.json --report`、`python3 catalog/diff.py <前の版の json> <新しい版の json>` | 通常は `catalog-update.yml` がプルリクエストを作る。手で実行するときはネットワークが要る |
 | 画面の確認 | `python3 build.py` の後、`dist/oh-my-params.html` を Chrome か Edge で開く（`?demo`、`?demo=compare`、`&lang=en` / `&lang=ja`） | 人間が行う。エージェントは自動の試験で代えられない画面の確認を未実施と報告する |
 | Output 文書の生成 | 未定 | 8 節を参照 |
-| リリース前 | `npm test && python3 build.py`、smoke、画面の確認 | 人間がタグ `v*` を push すると、`ci.yml` が `dist/oh-my-params.html` をリリースに添付する |
+| 公開の前（最初の push の前、リリースの前） | `OMP_PUBLIC_DENYLIST=<禁止語> python3 tests/check_public.py --history --require-denylist` | 人間が行う。履歴のすべての版と、コミットの作者・コミッター・メッセージを検査する。禁止語は 1 行 1 語。CI では `pages.yml` と、タグでの `ci.yml` が、secret `PUBLIC_DENYLIST` を使って同じ検査を行い、通らなければ公開しない（`docs/specs/public-check/`） |
+| リリース前 | `npm test && python3 build.py`、smoke、画面の確認、公開の前の検査 | 人間がタグ `v*` を push すると、`ci.yml` が `dist/oh-my-params.html` をリリースに添付する |
 
 ### 確かめ方の区分（`AGENTS.md` 第 6 章の「前提と確かめ方」）
 
@@ -165,12 +166,12 @@ Status: Approved
   2. ブランチに `main` を取り込み、事前チェックを実行する。通らなければ取り込まない
   3. `main` で `git merge --no-ff <ブランチ>` を実行し、マージのコミットに記録のパスを書く
   4. worktree とブランチを消す
-- `main` への push：リモートは未設定です（2026-12-06 時点）。設定した後の `main` への push は人間が行います。`main` への push で `pages.yml` がデモを公開するため、push は公開を兼ねます。公開する内容に企業に固有の情報（秘密の値、顧客名、実在のアドレスなど）が含まれていないかの検査は、`docs/specs/public-check/`（承認待ち）で定めます。
+- `main` への push：リモートは未設定です（2026-12-06 時点）。設定した後の `main` への push は人間が行います。`main` への push で `pages.yml` がデモを公開するため、push は公開を兼ねます。`pages.yml` は、公開の前に、履歴の全体を禁止語つきで検査し、通らなければ公開しません（`docs/specs/public-check/`）。そのため、GitHub の secret `PUBLIC_DENYLIST` を設定するまで、デモは公開されません。履歴に残った架空の例（公開のアドレスとメールアドレス）は、`tests/public-allowlist.txt` で許可します。項目の追加は、レビューの記録の承認を経ます。
 - 配布物と作り方：`dist/oh-my-params.html`（`python3 build.py`）。版は `VERSION` に書き、`CHANGELOG.md` を更新します。
 - 配布・デプロイ：人間がタグ `v<版>` を push し、`ci.yml` がリリースに HTML を添付します。GitHub Pages は `main` への push で更新されます。
 - リリース前の確認：3 節の「リリース前」。
 - 手続きの実績の集め方：未定（案：配布のたびに、`docs/reviews/` の記録の数を区分ごとに数え、承認の手戻り（承認が無効になった回数）とあわせて `CHANGELOG.md` の版の節の末尾に書く）。最初の配布のときに決めます。
-- 秘密情報や実環境の扱い：実在の NaC のデータは `data/`、`local/`（git の管理外）に置きます。顧客名、サイトコード、ホスト名は `.public-denylist`（git の管理外）に書き、`check_public.py` で検査します。
+- 秘密情報や実環境の扱い：実在の NaC のデータは `data/`、`local/`（git の管理外）に置きます。顧客名、サイトコード、ホスト名、社内のドメイン名は、手元では `.public-denylist`（git の管理外）に、CI では secret `PUBLIC_DENYLIST` に書き、`check_public.py` で検査します。
 
 ## 10. 画面・操作のモック（必須。`AGENTS.md` 2.2 工程 1）
 
```
