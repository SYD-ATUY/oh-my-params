Status: Approved

# CI のアクションの更新

要件：`docs/requirements.md` の 2 節（AC-2-1、AC-2-2）

## 振る舞い

ワークフローの手順、入力、条件は変えず、アクションの版だけを上げます。版は、2026-12-07 時点の最新のメジャー版です。

| アクション | 今 | 新 | 使っているワークフロー |
| --- | --- | --- | --- |
| `actions/checkout` | v4 | v7 | ci、pages、catalog-update |
| `actions/setup-node` | v4 | v7 | ci、pages、catalog-update |
| `actions/setup-python` | v5 | v7 | ci、pages、catalog-update |
| `actions/upload-artifact` | v4 | v7 | ci |
| `actions/configure-pages` | v5 | v6 | pages |
| `actions/upload-pages-artifact` | v3 | v5 | pages |
| `actions/deploy-pages` | v4 | v5 | pages |
| `softprops/action-gh-release` | v2 | v3 | ci（タグのとき） |
| `peter-evans/create-pull-request` | v6 | v8 | catalog-update |

- `actions/setup-node` には `package-manager-cache: false` を加えます。v5 から、パッケージマネージャーのキャッシュが自動で働くようになりました。このプロジェクトには依存も lockfile もないので、キャッシュは要りません。自動の判定に任せず、明示的に切ります。
- 画面と生成物は変わらないので、モックはありません。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| B1 | 新しい版でも、このワークフローが使う入力と出力（`fetch-depth`、`node-version`、`python-version`、`name`/`path`、`path`、`files`、`branch`/`title`/`body-path`/`commit-message`/`add-paths`、`page_url`）は変わらない | 各版のリリースノートを読む。CI で実行する | 一部確認（2026-12-07、リリースノートの「Breaking」と「Removed」の項を読んだ。CI の実行 `47730350228`、`47730350265` で、`checkout`、`setup-node`、`setup-python`、`upload-artifact`、`configure-pages`、`upload-pages-artifact`、`deploy-pages` が、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`） で `download-artifact`、`action-gh-release` が成功した）。`create-pull-request` は、まだ実行していない |
| B2 | `upload-pages-artifact` v4 から、ドットファイルを成果物に入れない。公開する `_site` には、ドットファイルがない | `pages.yml` の `_site` の作り方を読む（`index.html` と `docs/images` だけ）。CI で公開されたページを開く | 確認済み（2026-12-07、CI の実行 `47730350265`、コミット `80f7053`。デモが公開され、HTTP 200 を返した） |
| B3 | GitHub が用意するランナーは、Node.js 24 のアクションに必要な版（v2.327.1 以上）である | CI | 確認済み（2026-12-07、CI の実行 `47730350228`、`47730350265`。GitHub のランナーで、Node.js 20 の廃止の注意なしに成功した） |
| B4 | `softprops/action-gh-release` v3 は、今と同じくタグのリリースに HTML を添付する | 次のリリースのとき、人間がタグを push して確かめる | 確認済み（2026-12-07、CI の実行 `47759583414`（タグ `v2.0.0`、コミット `0f9c2d2`）。リリースが作られ、`oh-my-params.html` が添付された） |
| B5 | `peter-evans/create-pull-request` v8 は、今と同じくカタログのプルリクエストを作る | nac-aci の新しい版が出て、`catalog-update.yml` がプルリクエストを作ったときに確かめる | 未確認 |
