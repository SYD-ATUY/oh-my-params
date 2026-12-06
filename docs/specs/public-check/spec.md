Status: In Review

# 公開する内容の検査

要件：`docs/requirements.md` の 1 節（AC-1-1〜AC-1-10）

## 振る舞い

`tests/check_public.py` を拡張します。今の検査（公開の IPv4、メールアドレス、禁止語）と、今の呼び出し方（引数なしで git の管理下と未追跡のファイル、引数でファイルを指定）は変えません。

### 加える検査

| 検査 | 対象のファイル | 指摘する条件 | 受け入れ基準 |
| --- | --- | --- | --- |
| 秘密の値 | NaC のデータの YAML（拡張子が `.yaml` / `.yml` で、最上位に `apic` か `defaults` を持つもの） | 秘密の属性の値が、`!env` / `!vault` のタグでも `sample-not-a-real-` で始まる文字列でもない。リストの値は要素ごとに判定する | AC-1-1 |
| 秘密鍵とトークン | すべてのテキストファイル | `-----BEGIN ... PRIVATE KEY-----`、GitHub のトークン（`ghp_` などの接頭辞）、AWS のアクセスキー ID（`AKIA` / `ASIA`）、Slack のトークン（`xox[abprs]-`） | AC-1-2 |
| IPv6 | すべてのテキストファイル | 許す範囲（AC-1-3）の外のアドレス | AC-1-3 |
| シリアル番号 | NaC のデータの YAML | `serial_number` の値が `SAMPLE` で始まらない | AC-1-4 |
| 画像のメタデータ | PNG | `tEXt`、`zTXt`、`iTXt`、`eXIf` のチャンクがある | AC-1-5 |

- 秘密の属性の判定は、`catalog/overrides.yaml` の `secrets`（`attr_patterns` と `paths`）を読みます。画面の伏せ字（`src/model.js` の `isSecret`）と同じ判定で、一覧を 2 か所に持たないためです。`paths` は `apic:` の下（`defaults:` では `defaults.apic:` の下）からのパスで、リストの要素はパスに数えません。
- NaC のデータの YAML として読めないファイル（構文の誤り）は、黙って飛ばさず指摘します。
- PNG 以外のバイナリファイル（UTF-8 として読めないファイル）は、「未検査」として件数とパスを示します。未検査があるだけでは失敗しません。

### 加えるオプション

| オプション | 振る舞い | 受け入れ基準 |
| --- | --- | --- |
| `--history` | 今のファイルの代わりに、`git rev-list --all --objects` でたどれるすべての版のファイル（同じ内容は 1 回）と、すべてのコミットの作者・コミッターの名前とメールアドレス、メッセージを検査する。指摘には、そのファイルの版を含むコミットの短いハッシュを付ける | AC-1-6 |
| `--require-denylist` | 禁止語が 1 つもなければ、検査の前に失敗する（終了コード 2） | AC-1-8 |

- 禁止語は、`.public-denylist` と環境変数 `OMP_PUBLIC_DENYLIST` の両方から読みます。どちらも 1 行に 1 語で、空行と `#` で始まる行は無視します（AC-1-7）。
- 終了コード：0 は指摘なし、1 は指摘あり、2 は使い方の誤り、または `--require-denylist` で禁止語がない。

### 出力

- 指摘は 1 行に 1 件で、`<パス>:<行>: <種類>` の形です。履歴では `<コミット> <パス>:<行>: <種類>` とします。
- 秘密の値、トークン、禁止語そのものは出力しません。種類と場所だけを示します（AC-1-10）。今の IPv4 とメールアドレスの指摘は値を出していますが、これは変えません。公開のアドレスとメールアドレスは、秘密ではなく取り違えの検出のためです。ただし、履歴のコミットの作者とコミッターのメールアドレスは、個人の情報のため出しません。
- 形は `mock.md` を参照してください。

### ワークフロー

- `pages.yml`：checkout を全履歴（`fetch-depth: 0`）にし、ビルドの前に `python3 tests/check_public.py --history --require-denylist` を実行します。禁止語は GitHub の secret `PUBLIC_DENYLIST` から環境変数 `OMP_PUBLIC_DENYLIST` で渡します（AC-1-9）。
- `ci.yml`：タグ `v*` のときだけ、リリースの前に同じ検査を実行します。pull request と `main` への push では、今のとおり禁止語なしの検査を行います。fork からの pull request には secret が渡らないためです。
- `.gitignore` に `*:Zone.Identifier` を足します。Windows で展開したファイルに付き、展開元のパス（ユーザー名を含む）が書かれているためです。

### 人間が行うこと

- GitHub の secret `PUBLIC_DENYLIST` に、顧客名、サイトコード、ホスト名、社内のドメイン名を 1 行に 1 語で設定します。設定するまで、`pages.yml` とリリースは失敗します。
- リモートに初めて push する前に、手元で `python3 tests/check_public.py --history --require-denylist` を実行します。履歴に指摘があれば、書き換えるかどうかを判断します。
- リリースの前に、`docs/images/` のスクリーンショットに写ったものを見て確かめます。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| A1 | GitHub Actions の secret は、fork からの pull request のワークフローには渡らない | CI（GitHub のドキュメントと、fork からの pull request での実行） | 未確認 |
| A2 | GitHub の secret は、複数行の値を持ち、環境変数でそのまま渡せる | CI | 未確認 |
| A3 | `actions/checkout` で `fetch-depth: 0` にすると、すべてのブランチとタグの履歴が取得され、`git rev-list --all` でたどれる | CI | 未確認 |
| A4 | GitHub Actions のログは、secret の値と完全に一致する文字列を伏せるが、それだけに頼らない（出力に禁止語を出さないことで守る） | 単体試験（AC-1-10 の試験） | 未確認 |
| A5 | PNG のテキストのメタデータは、`tEXt`・`zTXt`・`iTXt`・`eXIf` のチャンクだけに入る（PNG 仕様 第 3 版） | 単体試験（チャンクを入れた PNG を作って検査する） | 未確認 |
| A6 | PyYAML の `compose` は、`!env` / `!vault` のタグとマージキー（`<<`）を含む NaC のデータを、タグを解決せずに読める | 単体試験（`tests/fixtures/` のすべての YAML を読む） | 未確認 |

確かめ方の「CI」は、`PROJECT.md` 3 節の区分に加える提案です（`docs/project-md` のレビューで扱う）。
