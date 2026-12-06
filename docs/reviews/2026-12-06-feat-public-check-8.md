Status: In Review

# feat/public-check-8

- 承認の対象：`f2378c9`（`feat/public-check-8`）
- 変更の区分：重要（理由：CI と配布の仕組み、事前チェックの内容を変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/public-check-8` を `main` に取り込む
2. 取り込むと、次の 2 つが揃うまで、`main` への push で `pages.yml` が失敗し、デモが公開されなくなることを承知する。タグでのリリースも同じ：
   - GitHub の secret `PUBLIC_DENYLIST` の設定（人間）
   - 履歴の書き換え（人間。コミットの作者とコミッターの個人のメールアドレス 100 件の解消）

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 8）：
   - `.github/workflows/pages.yml`：
     - checkout を全履歴（`fetch-depth: 0`）にした
     - `node tests/run.js` を `npm test` に替えた
     - ビルドの前に `python3 tests/check_public.py --history --require-denylist` を実行する。禁止語は secret `PUBLIC_DENYLIST` から `OMP_PUBLIC_DENYLIST` で渡す
   - `.github/workflows/ci.yml`：
     - checkout を全履歴にした
     - `node tests/run.js` と `check_public.py` を `npm test` にまとめた
     - タグ `v*` のときだけ、リリースの前に同じ公開前の検査を実行する
   - `.github/workflows/catalog-update.yml`：新しいカタログの試験を `npm test` にした。新しいカタログのファイルも `check_public.py` で検査される
   - `.gitignore`：`*:Zone.Identifier` を加えた
2. 確認方法と結果：
   - 3 つのワークフローを PyYAML で読み、手順の並びが意図どおりであることを確かめた（GitHub Actions では実行していない）
   - `git check-ignore` で、`*:Zone.Identifier` が無視されることを確かめた
   - 公開前の検査の手順を手元で再現した：
     - 禁止語なし：終了コード 2（「no denylisted words」）
     - 禁止語あり：100 件の指摘で失敗した（339 版のファイル、91 コミット、`allowed: 4`）。100 件はすべて、履歴の書き換えを待っているコミットのメールアドレス
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 38 件成功、リポジトリ全体の `check_public` 指摘 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境のもの）
3. 動作を検証していない部分：
   - **ワークフローは、GitHub Actions で一度も実行していない**（リモートがない）
   - 手動のシナリオ AC-1-9（検査を通らなければ公開しない）は未実施。リモートを設定した後に、人間が Actions の画面で確かめる
   - 前提 A1（fork からの pull request には secret が渡らない）、A2（secret の複数行の値が環境変数にそのまま渡る）、A3（`fetch-depth: 0` ですべてのブランチとタグがたどれる）は未確認。どれも CI で確かめる。A4、A5 も未確認
   - `ci.yml` の `upload-artifact` は、公開前の検査より前にあり、タグでなくても実行される。公開リポジトリの Actions の成果物は、ログインした誰でも取得できる。中身はビルドした HTML で、今のファイル（`npm test` の、禁止語なしの検査を通ったもの）から作られる。spec（AC-1-9）が対象にしているのは Pages とリリースだけなので、変えていない
   - `docs/specs/public-check/e2e.feature` のほかのシナリオは、すべて試験で確かめた（タスク 2〜7）
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - `ci.yml` の成果物（`upload-artifact`）を、公開前の検査の対象にするか（上の 3）。する場合は spec の変更になる
   - `PROJECT.md` 3 節と 9 節の更新は、`tasks.md` のとおり別の `docs/` ブランチで提案する
5. Output 文書の再生成：不要（Output 文書はまだない）
