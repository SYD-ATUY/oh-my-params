Status: In Review

# 公開する内容の検査：タスク

ブランチは `feat/public-check-<番号>` です。各タスクは、試験を先に書いてから実装します。

| # | タスク | 受け入れ基準 | 依存 |
| --- | --- | --- | --- |
| 1 | `tests/test_check_public.py` を作り、`npm test` に加える。今の検査（IPv4、メールアドレス、`.public-denylist`）の試験を書き、検査を「テキストを受け取って指摘を返す関数」に分ける（振る舞いは変えない） | なし（土台） | なし |
| 2 | NaC のデータの YAML の秘密の値と、シリアル番号を検査する | AC-1-1、AC-1-4、AC-1-10 | 1 |
| 3 | 秘密鍵とアクセストークンを検査する | AC-1-2、AC-1-10 | 1 |
| 4 | IPv6 のアドレスを検査する | AC-1-3 | 1 |
| 5 | PNG のメタデータを検査し、未検査のファイルを示す | AC-1-5 | 1 |
| 6 | 環境変数の禁止語と、`--require-denylist` | AC-1-7、AC-1-8、AC-1-10 | 1 |
| 7 | `--history` と、履歴の許可リスト `tests/public-allowlist.txt`。今の履歴に残る架空の例（`docs/specs/public-check/mock.md` の版など）を許可リストに加える | AC-1-6、AC-1-11 | 2〜6 |
| 8 | `pages.yml` と `ci.yml` に公開前の検査を入れ、`.gitignore` に `*:Zone.Identifier` を足す。`ci.yml`、`pages.yml`、`catalog-update.yml` で個別に実行している試験を `npm test` にそろえ、`tests/test_check_public.py` も CI で動くようにする。`PROJECT.md` 3 節と 9 節のコマンドと手順を更新する変更を、別の `docs/` ブランチで提案する | AC-1-9 | 6、7 |

- タスク 1〜7 は、どれも `tests/check_public.py` を変えるため、並行して作業すると衝突します。1 つずつ順に行います。
- 人間が行うこと（spec の「人間が行うこと」）は、タスク 8 の取り込みの前に済ませていただく必要があります。済ませないと、取り込んだ後の `main` への push で `pages.yml` が失敗します。
