Status: In Review

# feat/pages-stable-1

- 承認の対象：`de4e06e`（`feat/pages-stable-1`）
- 変更の区分：重要（理由：CI と配布の仕組み。`PROJECT.md` 7 節）
- 前提：`docs/spec-pages-stable`（要件 8 節と spec `docs/specs/pages-stable/`）を先に取り込む

## 承認していただく事項

1. `feat/pages-stable-1` を `main` に取り込む
2. spec からの次の違いを認める（認めない場合は spec の変更として扱う）：
   - `build` の job の権限を、spec の `contents: read` だけでなく、`pages: read` も付けた。`configure-pages` が Pages の設定を読む API（GitHub の「Get a GitHub Pages site」）は、`pages` の読み取りの権限を要求するため。公開の権限（`pages: write`、`id-token: write`）は付けていないので、AC-8-1 は満たす

## 報告

1. 変更内容（タスク：`docs/specs/pages-stable/tasks.md` の 1）：`.github/workflows/pages.yml`
   - ワークフロー全体の権限を `contents: read` だけにした
   - `build` の job（権限 `contents: read`、`pages: read`）：今までの手順から `deploy-pages` を除いたもの
   - `deploy` の job（`needs: build`、権限 `pages: write`、`id-token: write`、`environment: github-pages`）：`deploy-pages` を最大 3 回。1 回目と 2 回目は `continue-on-error: true`、失敗したときだけ 60 秒と 180 秒待って次を動かす。3 回目は失敗を許さないので、3 回とも失敗すればワークフローが失敗になる。`environment` の `url` は、成功した回の `page_url`
2. 確認方法と結果：
   - 変更の前と後のワークフローを PyYAML で読み、全体と job ごとの権限、`needs`、`environment`、`concurrency` が spec のとおりであること、`build` の job の手順が、今までの手順から `deploy-pages` を除いたものと一致することを確かめた
   - やり直しの手順の `if` と `continue-on-error` が、plan のとおりであることを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - **新しい `pages.yml` は、GitHub Actions で一度も実行していない**
   - `docs/specs/pages-stable/e2e.feature`：「公開の権限はデプロイの job だけ」（AC-8-1、AC-8-3）は、取り込んだ後の push で確かめる。「デプロイが失敗したら、時間を置いてやり直す」（AC-8-2）は、失敗が実際に起きたときにしか確かめられない
   - 前提 F1〜F4 は未確認。`configure-pages` に `pages: read` で足りること（上の 2）も、CI で確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
