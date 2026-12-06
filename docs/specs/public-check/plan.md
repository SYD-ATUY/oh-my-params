Status: In Review

# 公開する内容の検査：実装の方針

## 置き場所

- 検査は `tests/check_public.py` 1 ファイルのまま拡張します。呼び出し側（`npm test`、`scripts/pre-commit`、ワークフロー）は、このファイルの引数だけを知っていればよく、検査の種類が増えても呼び出し側は変わりません。
- 試験は `tests/test_check_public.py`（Python の `unittest`、依存なし）に置き、`npm test` に加えます。今の試験（`tests/run.js`）は Node.js で、Python のスクリプトを試すには向かないためです。

## 中身の構成

- 「1 つのテキストを検査して指摘を返す」純粋な関数（パスと内容を受け取り、`(行, 種類)` の一覧を返す）を中心に置きます。今のファイルと履歴のどちらも、この関数に内容を渡すだけにします（`AGENTS.md` 第 4 章の、判断と I/O を分ける）。
- 秘密の値とシリアル番号は、行ごとの正規表現ではなく、PyYAML の `compose` でノードの木を作って判定します。フローの書き方（`{ ip: ..., password: x }`）と複数行の値を、行の正規表現では取りこぼすためです。ノードは行番号を持つので、指摘に行を付けられます。
- 秘密の属性の一覧は `catalog/overrides.yaml` の `secrets` を読みます（spec 参照）。
- 履歴は、`git rev-list --all --objects` で blob とパスを列挙し、`git cat-file --batch` でまとめて読みます。同じ blob は 1 回だけ検査します。指摘のあった blob だけ、`git log --all --find-object=<blob>` で最初に入ったコミットを引きます。

## 依存

- `tests/check_public.py` が PyYAML を使うようになります。PyYAML は `build.py` と `catalog/` がすでに使っていて、CI でも入れています。新しい依存ではありませんが、`scripts/pre-commit` と `npm test` にも PyYAML が要るようになります。`PROJECT.md` 3 節の初回セットアップには、すでに書いてあります。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| NaC のデータの YAML が読めない | 指摘する（spec） |
| `catalog/overrides.yaml` が読めない、`secrets` がない | 検査せずに終了コード 2 で止める。秘密の判定なしに「指摘 0 件」と出さないため |
| `--history` を git のリポジトリの外で実行した、浅い clone だった | 終了コード 2 で止める。浅い clone（`git rev-parse --is-shallow-repository` が true）では、履歴の全体を検査したことにならないため |
| UTF-8 として読めないファイル | PNG はメタデータを検査し、それ以外は「未検査」として示す |
| 禁止語に空白だけの行がある | 無視する（今の振る舞い） |

## 試験の書き方の注意

- 試験のコードの中に、秘密鍵のブロックやトークンをそのままの形で書きません。試験のファイル自体が検査に引っかかり、本物と見分けにくくなるためです。文字列は実行時に組み立てます（例：`"-----BEGIN " + "PRIVATE KEY-----"`）。
- 履歴の試験は、一時ディレクトリに作ったリポジトリで行います。このリポジトリの履歴には依存しません。

## 変更の区分

重要（`PROJECT.md` 7 節「公開の検査と CI・配布の仕組み」）。
