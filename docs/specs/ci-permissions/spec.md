Status: Approved

# CI の権限を最小にする

要件：`docs/requirements.md` の 3 節（AC-3-1〜AC-3-3）

## 振る舞い

`ci.yml` を 2 つの job に分けます。画面と生成物は変わらないので、モックはありません。

| job | 動くとき | 権限 | 手順 |
| --- | --- | --- | --- |
| `test` | pull request、`main` への push、タグ | `contents: read`（全体の既定） | 今の手順から「Check what gets published」と「Release」を除いたもの（試験、smoke test、ビルド、成果物のアップロード） |
| `release` | タグ `v*` のときだけ（`needs: test`） | `contents: write` | checkout（全履歴、`persist-credentials: false`）、Python と PyYAML、公開前の検査（`--history --require-denylist`、secret `PUBLIC_DENYLIST`）、`test` の成果物のダウンロード（`actions/download-artifact@v8`）、リリースへの添付 |

- 公開前の検査は、今は `test` の job の中でタグのときだけ動いています。これを `release` の job に移します。検査を通らなければ、添付の手順に進みません（AC-3-2）。
- 添付するファイルは、`test` の job で作って成果物にしたものです。`release` の job ではビルドし直しません。試験を通ったビルドと、添付するファイルを同じにするためです。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| C1 | job ごとの `permissions` は、ワークフロー全体の `permissions` を、その job について置き換える | GitHub のドキュメント。CI でタグを push する | 確認済み（2026-12-07。CI の実行 `47743711540` の `test` の job の権限は `Contents: read` と `Metadata: read`、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`） の `release` の job の権限は `Contents: write`） |
| C2 | `actions/download-artifact@v8` は、同じ実行の別の job が `actions/upload-artifact@v7` で上げた成果物を取れる | CI でタグを push する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`release` の job が `test` の job の成果物を取り、リリースに添付したファイルは、成果物と SHA-256 が一致した） |
| C3 | `persist-credentials: false` でも、`--history` の検査（手元の git だけを読む）は動く | CI でタグを push する。手元では、認証なしの clone で `--history` を実行する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`persist-credentials: false` の checkout で、公開前の検査（`--history --require-denylist`）が 0 件で通った） |
| C4 | `softprops/action-gh-release` は、checkout の認証の情報ではなく、自分の `token`（既定は `GITHUB_TOKEN`）でリリースを作る | アクションのドキュメント。CI でタグを push する | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。`persist-credentials: false` のまま、`action-gh-release` がリリースを作り、ファイルを添付した） |
