Status: Approved

# デモの公開を安定させる

要件：`docs/requirements.md` の 8 節（AC-8-1〜AC-8-3）

## 振る舞い

`pages.yml` を 2 つの job に分けます。画面と生成物は変わらないので、モックはありません。

| job | 権限 | 手順 |
| --- | --- | --- |
| `build` | `contents: read`（全体の既定） | 今の手順のうち、checkout（全履歴）、Node.js と Python、`npm test`、公開前の検査（禁止語つき）、`build.py`、`_site` の作成、`configure-pages`、`upload-pages-artifact` |
| `deploy`（`needs: build`） | `pages: write`、`id-token: write` | `deploy-pages` を最大 3 回。1 回目が失敗したら 60 秒待って 2 回目、2 回目も失敗したら 180 秒待って 3 回目。3 回とも失敗したらワークフローを失敗にする。`environment` の `url` は、成功した回の `page_url` |

- `deploy` の job は、リポジトリのコードを checkout も実行もしません（`deploy-pages` は成果物を公開するだけ）。
- `concurrency`（`group: pages`、`cancel-in-progress: true`）は今のまま、ワークフロー全体に付けます。
- やり直しの回数と待ち時間は、これまでの失敗が、人間の再実行（数分後）で直っていたことによります。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| F1 | 別の job でアップロードした `github-pages` の成果物を、`deploy-pages` が受け取れる（GitHub の公式の雛形のうち、Jekyll などの雛形と同じ形。静的なサイトの雛形は job が 1 つ） | CI | 確認済み（2026-12-07、CI の実行 `47786620919`、コミット `01ebb4d`。`build` の job でアップロードした成果物を、`deploy` の job の `deploy-pages` が受け取り、公開した） |
| F2 | 同じ成果物に対して、`deploy-pages` を同じ job の中で続けて呼んでよい（人間の再実行と同じく、新しいデプロイが作られる） | CI。失敗を意図的には起こせないので、起きたときに確かめる | 未確認 |
| F3 | 「成果物の情報が取れない」失敗は、アップロードとデプロイを別の job にすると起きにくくなる | 公開の実行の記録を、配布物を作るときに数える | 未確認 |
| F4 | ステップの `continue-on-error: true` と `steps.<id>.outcome` で、失敗したときだけ次の手順を動かせる | CI | 一部確認（2026-12-07、CI の実行 `47786620919`。1 回目が成功し、`outcome` が `failure` のときだけ動く手順はスキップされた。失敗したときに動くことは、まだ確かめていない） |
