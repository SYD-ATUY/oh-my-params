Status: Approved

# PROJECT.md

この文書は、共通の `AGENTS.md` を Oh My Params に適用するための補足です。共通規則を繰り返さず、このプロジェクトに固有の事実、制約、確認方法だけを書きます。

- 実際に確認できた内容を書きます。推測は事実のように書かず、「未確認」と確認方法を書きます。
- まだ決まっていない事項は「未定」とし、決める時期と方法を書きます。エージェントの提案は「案」と明記します。案は、この文書の承認で決定になります。

## `AGENTS.md` が決めさせている事項

| `AGENTS.md` の箇所 | 決めること | この文書の節 |
| --- | --- | --- |
| 2.1、第 6 章 | 追跡表の作り方、受け入れ基準とシナリオの書き方 | 8 |
| 2.2 工程 1 | モックの形式 | 10 |
| 2.4 | 記録の書式、承認を書く場所、取り込みの手順、配布物と作り方 | 9 |
| 2.5 | 「重要」に当たる対象、手続きの実績の集め方 | 7、9 |
| 第 4 章 | 閉じ込める決定 | 5 |
| 第 5 章 | 言語ごとの書式・静的解析 | 4 |
| 第 6 章 | 実行コマンドと場面、確かめ方の区分、外部の環境が要る試験の結果の残し方 | 3、8 |
| 第 8 章（レビューの重大度「壊れているもの」が参照する） | プロジェクト固有の不変条件 | 6 |

## 1. プロジェクトの概要（必須）

- ビジョン：**From Parameter Sheets to Source of Truth.** ネットワーク構成の管理を、パラメータシート中心から、Git の YAML を正とする形へ移す入口になります。パラメータシートという形は残し、正は Git に移します。機能を足すかどうかは、この向きに沿うか（パラメータシートを手で管理しなくてよくなる方向か）で判断します（2026-12-07 に人間が決定）。英語版の README では、「パラメータシート」が日本の現場の言葉で海外には伝わりにくいため、「From Spreadsheets to Source of Truth.」と言い換えます（2026-12-07 に人間が決定）。
- 目的：Cisco ACI の Network as Code（NaC、nac-aci モジュール）の YAML を、`terraform apply` の前に人が読み、レビューし、文書にできるようにします。Git で版管理された YAML を正とし、パラメータシートなどはすべて読み取り専用の生成物として出力します。
- 主な利用者：NaC で ACI を運用するネットワークエンジニアと、変更のレビュー担当者。
- 対象範囲：
  - ブラウザで開く HTML 1 ファイル（パラメータシート、確認事項、論理構成図、ガイド、変更前後の比較、Excel 出力）
  - CLI（`omp build` / `check` / `diff`）と、CI でプルリクエストをレビューする例（`examples/pr-review.yml`）
  - nac-aci モジュールから生成するデータモデルのカタログ
- 対象外：
  - APIC や Terraform の操作（設定の反映、実機の状態の取得）
  - 編集した Excel の取り込み（意図して設けない。README の「正は Git の YAML、パラメータシートは生成物」）

## 2. 構成と技術（必須）

| 場所 | 役割 | 言語・主要な依存 |
| --- | --- | --- |
| `src/nac.js` | YAML の読み込みと、NaC と同じ規則による複数ファイルの結合、出どころの記録 | JavaScript。DOM を使わない |
| `src/model.js` | カタログと補正（overrides）の参照 | JavaScript。DOM を使わない |
| `src/sheets.js` | 結合したデータからシートを組み立てる。秘密の値を伏せる | JavaScript。DOM を使わない |
| `src/access.js` | ポートと Interface Policy Group の対応（NaC の書き方の違いを吸収する） | JavaScript。DOM を使わない |
| `src/checks.js` | 整合性の確認事項 | JavaScript。DOM を使わない |
| `src/version.js` | 利用者の nac-aci の版の検出とカタログの選択、モジュールの既定値の判別 | JavaScript。DOM を使わない |
| `src/refs.js` | 参照の両方向の索引（影響範囲） | JavaScript。DOM を使わない。`feat/child-preview` で追加（`main` には未取り込み） |
| `src/childview.js` | 子のリストを親の行で見せる | JavaScript。DOM を使わない。`feat/child-preview` で追加（`main` には未取り込み） |
| `src/diagram.js` | テナントの論理構成図（SVG） | JavaScript。DOM を使わない |
| `src/guide.js` | ガイドの章（参照をたどって SVG で示す） | JavaScript。DOM を使わない |
| `src/diff.js` | 変更前後のシートと確認事項の比較 | JavaScript。DOM を使わない |
| `src/xlsx.js` | Excel のブック（書式、シートの保護、生成物である旨の表示） | JavaScript、ExcelJS |
| `src/i18n.js`、`src/i18n-en.js` | 文言の切り替え（日本語の文がキー、英訳は `i18n-en.js`） | JavaScript |
| `src/app.js`、`src/app.html`、`src/style.css` | 画面（DOM を扱うのはここだけ） | JavaScript、HTML、CSS |
| `bin/omp.js` | CLI | Node.js 18 以上 |
| `build.py` | `src/`・`vendor/`・カタログ・見本データ・`VERSION` を `dist/oh-my-params.html` 1 ファイルにまとめる | Python 3、PyYAML |
| `catalog/extract.py`、`catalog/diff.py` | nac-aci からのカタログの生成と、版どうしの差分 | Python 3、PyYAML |
| `catalog/nac-aci-*.json` | データモデルのカタログ（生成物。手で直さない） | JSON |
| `catalog/overrides.yaml` | カタログへの人手の補正（タブとグループ、参照、カタログの不足） | YAML |
| `vendor/` | 同梱のライブラリ（js-yaml、ExcelJS） | 最小化済みの JavaScript |
| `tests/run.js` | 単体の試験（依存なし） | Node.js |
| `tests/smoke.js` | 公式の nac-aci の例のデータで、例外が出ないことを確かめる | Node.js。データの取得にネットワークが要る |
| `tests/check_public.py` | 公開するファイルに実在のデータが入っていないかの検査 | Python 3 |
| `tests/fixtures/` | 架空の試験データ（`sample/`、`issues/`、`sample_v2/`）。`sample/` と `sample_v2/` は画面の見本データとしても同梱される | YAML |
| `scripts/pre-commit` | コミットするファイルへの `check_public.py` | sh |
| `.github/workflows/` | `ci.yml`（試験とビルド、タグでリリース）、`pages.yml`（`main` への push でデモを GitHub Pages に公開）、`catalog-update.yml`（毎週、nac-aci の新しい版のカタログのプルリクエストを作る） | GitHub Actions |

## 3. 開発・確認コマンド（必須。`AGENTS.md` 第 6 章）

| 場面 | コマンド | 条件・備考 |
| --- | --- | --- |
| 初回セットアップ | `pip install pyyaml`、`ln -s ../../scripts/pre-commit .git/hooks/pre-commit`、`git config user.name "<GitHub のユーザー名>"`、`git config user.email "<ID>+<GitHub のユーザー名>@users.noreply.github.com"` | Node.js 18 以上（CI は 22）と Python 3（CI は 3.12）。PyYAML は `build.py`、`catalog/`、`tests/check_public.py` に要る。作者の設定は、このリポジトリだけに対して行い、個人のメールアドレスを履歴に入れない（公開前の検査が、コミットの作者とコミッターのアドレスを指摘する）。メールアドレスは、自分の GitHub の noreply アドレス（Settings → Emails に表示される）にする。`noreply@example.com` のような、だれのものでもないつもりのアドレスは使わない。2026-12-07 に、`noreply@example.com` が無関係の GitHub アカウントに登録されていて、コミットがすべてそのアカウントの作として表示されていたため、履歴を書き換えた。worktree ごとにフックが要るかは未確認（フックは共通の `.git/hooks` にあるため、1 回でよいと見込む） |
| レビュー前の確認（事前チェック。全区分で必須） | `npm test && python3 build.py` | `npm test` は `node tests/run.js`、`python3 tests/test_check_public.py`、`python3 tests/check_public.py`。ビルドで、同梱できない文字（`</script`）や読み込みの誤りを検出する |
| `src/nac.js`・`model.js`・`sheets.js`・`checks.js`・`access.js`・`diagram.js`・`guide.js`・`xlsx.js`、またはカタログの変更 | `node tests/smoke.js <nac-aci-comprehensive-example>/data <nac-aci-simple-example>/data` | 公式の例の取得（`git clone`）にネットワークが要る。CI でも実行する。エージェントが実行できないときは未実施と報告し、CI の結果を記録に書く |
| nac-aci の新しい版に追随する | `python3 catalog/extract.py <nac-aci のチェックアウト> -o catalog/nac-aci-<版>.json --report`、`python3 catalog/diff.py <前の版の json> <新しい版の json>` | 通常は `catalog-update.yml` がプルリクエストを作る。手で実行するときはネットワークが要る |
| 画面の確認 | `python3 build.py` の後、`dist/oh-my-params.html` を Chrome か Edge で開く（`?demo`、`?demo=compare`、`&lang=en` / `&lang=ja`） | 人間が行う。エージェントは自動の試験で代えられない画面の確認を未実施と報告する |
| Output 文書の生成 | 未定 | 8 節を参照 |
| 公開の前（最初の push の前、リリースの前） | `OMP_PUBLIC_DENYLIST=<禁止語> python3 tests/check_public.py --history --require-denylist` | 人間が行う。履歴のすべての版と、コミットの作者・コミッター・メッセージを検査する。禁止語は 1 行 1 語。CI では `pages.yml` と、タグでの `ci.yml` が、secret `PUBLIC_DENYLIST` を使って同じ検査を行い、通らなければ公開しない（`docs/specs/public-check/`） |
| 同梱のライブラリの確認（リリース前） | `gh api "advisories?ecosystem=npm&affects=js-yaml@<版>"`、`gh api "advisories?ecosystem=npm&affects=exceljs@<版>"` | 人間か、エージェント（ネットワークが要る）。`vendor/` のファイルは Dependabot が検出しないため、手で確かめる。版は `NOTICE` にある。ExcelJS の同梱の依存先は `THIRD_PARTY_NOTICES.txt` の一覧を見て、既知の脆弱性の有無を確かめる。見つかったら、リリースの前に版を上げるかを人間が決める |
| リリース前 | `npm test && python3 build.py`、smoke、画面の確認、公開の前の検査、同梱のライブラリの確認 | 人間がタグ `v*` を push すると、`ci.yml` が `dist/oh-my-params.html` をリリースに添付する |

### 確かめ方の区分（`AGENTS.md` 第 6 章の「前提と確かめ方」）

| 区分 | 方法 | 実施する人 |
| --- | --- | --- |
| 単体試験 | `node tests/run.js` | エージェント |
| 公式の例 | `tests/smoke.js` を nac-aci の公式の例のデータで実行する（ローカルまたは CI） | エージェント（ネットワークがない場合は CI の結果で人間が確認） |
| ブラウザ | ビルドした HTML を Chrome / Edge で操作する | 人間 |
| Excel | 出力した `.xlsx` を Excel で開く（保護、書式、図の表示） | 人間 |
| nac-aci の実際の振る舞い | nac-aci のソースを読む、または検証環境で `terraform plan` を実行する | ソースを読むのはエージェント。`terraform plan` は人間（検証環境があるかは未確認） |
| 試作 | `proto/` のブランチでビルドした HTML を触る | 人間 |
| CI | GitHub Actions のワークフローを実行し、Actions の画面で結果を見る（fork からの pull request、secret の有無など、手元で再現できない条件） | 人間（エージェントは、結果を見られる場合に記録に写す） |

## 4. プロジェクト固有の規則（必須。`AGENTS.md` 第 5 章）

- 画面以外のモジュールは DOM に触れず、ブラウザと Node.js の両方で読み込める形にします — `tests/run.js`、`tests/smoke.js`、`bin/omp.js` が同じコードを Node.js で使うためです。
- 実行時の依存は `vendor/` に同梱したものだけにします。npm の依存を足さず、外部のスクリプトや資源を読み込みません — HTML 1 ファイルで、インストールせずに、オフラインで動かすためです。
- 文言は `t("日本語の文")` で書き、英訳を `src/i18n-en.js` に足します — 訳が漏れると `tests/run.js` が失敗します。
- `catalog/nac-aci-*.json` は手で直しません。カタログの不足と補正は `catalog/overrides.yaml` に書きます — カタログは `catalog/extract.py` の生成物です。
- 試験データと見本データは架空のものだけにします（`tests/fixtures/README.md`）。アドレスは文書用（RFC 5737）とプライベートの範囲だけにします — `tests/check_public.py` が検査します。
- 書式と静的解析：未定。今はフォーマッタもリンタもありません。導入するときは、解く問題を書いて `chore/` で提案します（`AGENTS.md` 第 4 章）。それまでは既存のコードの書き方に合わせます。
- コミットメッセージは英語で書きます（`AGENTS.md` 5.1 の 14 を上書き）。コメントとドキュメントは `AGENTS.md` のとおり日本語です。ただし `README.md`、`CHANGELOG.md`、`LICENSE` などの公開する利用者向けの文書と、ワークフローのコメントは、既存のとおり英語です — 公開するリポジトリで、既存の履歴と利用者向けの文書が英語のためです（2026-12-06 に人間が決定）。

## 5. 閉じ込める決定（必須。`AGENTS.md` 第 4 章）

| 将来変わりうる決定 | 閉じ込める場所 |
| --- | --- |
| nac-aci のデータモデル（パス、属性、既定値、APIC クラス） | `catalog/nac-aci-*.json`（生成）、`catalog/overrides.yaml`（補正） |
| NaC の複数ファイルの結合規則（terraform-provider-utils の yaml_merge） | `src/nac.js` |
| ポートと Policy Group の対応を決める NaC の書き方 | `src/access.js` |
| nac-aci の版の見分け方とカタログの選び方 | `src/version.js` |
| シートの並び（タブとグループ） | `catalog/overrides.yaml` の `tabs` |
| Excel の書式（表紙、改版履歴、保護、フッター） | `src/xlsx.js` |
| 論理構成図の配置 | `src/diagram.js` |
| 確認事項の規則 | `src/checks.js` |
| ガイドの章と、APIC GUI の場所の表記 | `src/guide.js` |
| 英語の文言 | `src/i18n-en.js` |
| 公開してよいアドレスの範囲と禁止語 | `tests/check_public.py`、`.public-denylist`（git の管理外） |

## 6. 重要な制約・不変条件（必須）

1. 読み込んだ YAML をブラウザやマシンの外へ送りません。画面のコードに外部との通信（`fetch`、`XMLHttpRequest` など）と外部の資源の読み込みを入れません（根拠：README、`bin/omp.js` の冒頭。2026-12-06 に `src/` に通信がないことを grep で確認）。
2. 値と既定値は NaC と同じ規則で決めます。結合は yaml_merge と同じにし、省略した値はモジュールの既定値（`defaults.nac.yaml` があればそちら）で埋めます。既定値から来た値は、明示した値と見分けられるように示します（根拠：`src/nac.js`、`src/sheets.js`、`src/xlsx.js`）。
3. 出力（Excel、図、レポート）は読み取り専用の生成物です。Excel のシートは既定で保護し、生成物であること、正は YAML であること、生成日時、元データの識別子を入れます。編集した出力を取り込む機能は作りません（根拠：README、`src/xlsx.js`）。
4. 秘密の値は、画面と Excel で既定で伏せ字にします。`!env` / `!vault` は解決せず、書かれたとおりに示します（根拠：README、`src/sheets.js`）。
5. 同じ入力からは同じ論理構成図を描きます（根拠：`src/diagram.js` の冒頭）。
6. リポジトリと配布物に実在のデータ（顧客名、サイト、公開アドレス、実在の YAML）を入れません（根拠：`tests/fixtures/README.md`、`tests/check_public.py`）。
7. CLI の終了コードを変えません。0 は正常、1 は `--fail-on` / `--fail-on-new` 以上の指摘あり、2 は使い方か入力の誤りです。利用者の CI が判定に使います（根拠：`bin/omp.js` の冒頭）。

## 7. 変更の区分（必須。`AGENTS.md` 2.5）

次のどれかに触れる変更は「重要」です。

| 対象 | 主な場所 | 影響・関連資料 |
| --- | --- | --- |
| 値の決め方（結合、既定値、カタログの選び方） | `src/nac.js`、`src/version.js`、`src/sheets.js` の値と既定値の処理、`catalog/` | 実機に入る値を誤って示し、レビューを誤らせる（不変条件 2） |
| 確認事項の判定 | `src/checks.js`、`src/access.js` | 誤りの見落とし、または誤った指摘 |
| 変更前後の比較 | `src/diff.js` | 変更の見落とし |
| 秘密の値の扱いと、外部との通信 | `src/sheets.js`、`src/xlsx.js`、`src/app.js`、`bin/omp.js` | 秘密の値や構成の漏えい（不変条件 1、4） |
| 出力が生成物であることの表示と保護 | `src/xlsx.js` | 不変条件 3 |
| CLI の引数と終了コード | `bin/omp.js` | 利用者の CI の判定が変わる（不変条件 7） |
| 公開の検査と CI・配布の仕組み | `tests/check_public.py`、`scripts/pre-commit`、`.github/workflows/`、`build.py` | 実在のデータの公開、誤った配布物 |

- 開発上の取り決め（`AGENTS.md`、この文書、事前チェックの内容とフック）の変更は「重要」として扱い、差分の全文を記録に載せます。

## 8. 追跡表と試験の注記（必須。`AGENTS.md` 2.1、第 6 章）

今は、要件、spec、受け入れ基準、追跡表のいずれもありません（2026-12-06 時点）。既存の機能の要件は遡って書かないため（「現在の状態・未確認事項」）、追跡表に現れるのは、これからの変更の受け入れ基準だけです。

- 受け入れ基準の書き方：未定（案：`docs/requirements.md` に `- AC-<節>-<番号>：<基準>` の形で書く）。`docs/requirements.md` を作るときに決めます。
- シナリオの注記の形：未定（案：`e2e.feature` の各シナリオに `@AC-<節>-<番号>` のタグを付け、直前の行に `# test: tests/run.js "<試験の名前>"`、または `# manual: <確認の手順>` を書く）。最初の spec を作るときに決めます。
- 注記の検査：未定。生成の仕組みと同時に作り、事前チェックに加えます。
- 外部の環境が要る試験の結果の残し方：未定（案：smoke と画面の確認の結果を、確かめたコミットとともに `docs/evidence/` に残す）。
- 追跡表の生成：未定（案：`tests/` に、依存なしの Node.js のスクリプトを置き、`docs/evidence/traceability.md` に出力する）。
- 生成の仕組みがまだない間の扱い：記録の「動作を検証していない部分」は、関係する `e2e.feature` の未実施のシナリオと `spec.md` の未確認の前提から手で写します（`AGENTS.md` 2.4）。生成の仕組みは、最初の spec が承認された後、最初のタスクとして作ります。それより前の変更（spec のない既存の機能）は、確かめた範囲（試験の名前と画面の確認の有無）を記録に直接書きます。
- 生成の仕組みが守ること（どのプロジェクトでも満たす）：
  - すべての受け入れ基準が、追跡表に現れる（シナリオのない基準も「シナリオなし」として現れる）
  - 確かめた状態を追跡でき、未実施・スキップ・結果のないものを「通過」と示さない。手動での確認を「通過」と扱う条件（結果と根拠の残し方）は、この文書で決める
  - 入力の不整合（存在しない受け入れ基準のタグなど）を、黙って捨てずに示す
- 生成の仕組みの変更は、「重要」として扱う（7 節）

## 9. 取り込みと配布の手順（必須。`AGENTS.md` 2.4、2.5）

- 記録の書式と雛形：未定（案：`docs/reviews/README.md` に雛形を置き、記録は `docs/reviews/<YYYY-MM-DD>-<ブランチ名の / を - にしたもの>.md` とする）。最初の記録を作るときに雛形を作ります。
- 記録に書く項目：`AGENTS.md` 2.4 と第 8 章の項目に加えて、変更の区分（2.5）と、その区分にした理由（「重要」の対象に触れるか）を書きます。
- 承認を書く場所：記録の 1 行目の `Status:` に、人間が `Approved` を書きます。書くのは、そのブランチの worktree です。保留にする事項は、`Status:` の直後の行に番号で書き添えます。
- 取り込みの手順（案）：
  1. エージェントが、承認の記入の差分が 1 行目（と保留の書き添え）だけであることを確かめ、記録をコミットする
  2. ブランチに `main` を取り込み、事前チェックを実行する。通らなければ取り込まない
  3. `main` で `git merge --no-ff <ブランチ>` を実行し、マージのコミットに記録のパスを書く
  4. worktree とブランチを消す
- `main` への push：リモートは未設定です（2026-12-06 時点）。設定した後の `main` への push は人間が行います。`main` への push で `pages.yml` がデモを公開するため、push は公開を兼ねます。`pages.yml` は、公開の前に、履歴の全体を禁止語つきで検査し、通らなければ公開しません（`docs/specs/public-check/`）。そのため、GitHub の secret `PUBLIC_DENYLIST` を設定するまで、デモは公開されません。履歴に残った架空の例（公開のアドレスとメールアドレス）は、`tests/public-allowlist.txt` で許可します。項目の追加は、レビューの記録の承認を経ます。
- 配布物と作り方：`dist/oh-my-params.html`（`python3 build.py`）。版は `VERSION` に書き、`CHANGELOG.md` を更新します。
- 配布・デプロイ：人間がタグ `v<版>` を push し、`ci.yml` がリリースに HTML を添付します。GitHub Pages は `main` への push で更新されます。
- GitHub の設定（人間が行う）：`main` はルールセットで、force push と削除を禁止します。CI が通ることは必須にしていません。今の取り込みの手順（手元でマージし、人間が `main` に直接 push する）では、必須にすると push が拒否されるためです。必須にするのは、プルリクエストで取り込む手順に変えるときに決めます（2026-12-07 に人間が決定）。Dependabot は、アラートと自動のセキュリティ更新だけを使います。版の更新（`.github/dependabot.yml`）は使いません。Dependabot のプルリクエストも、ほかの変更と同じく記録と承認を経て取り込みます。
- リリース前の確認：3 節の「リリース前」。
- 手続きの実績の集め方：未定（案：配布のたびに、`docs/reviews/` の記録の数を区分ごとに数え、承認の手戻り（承認が無効になった回数）とあわせて `CHANGELOG.md` の版の節の末尾に書く）。最初の配布のときに決めます。
- 秘密情報や実環境の扱い：実在の NaC のデータは `data/`、`local/`（git の管理外）に置きます。顧客名、サイトコード、ホスト名、社内のドメイン名は、手元では `.public-denylist`（git の管理外）に、CI では secret `PUBLIC_DENYLIST` に書き、`check_public.py` で検査します。

## 10. 画面・操作のモック（必須。`AGENTS.md` 2.2 工程 1）

- 文字のモックの形式：`docs/specs/<feature>/mock.md` に、画面の構成を文字の図と項目の一覧で書きます。Excel やレポートの形の変更も、ここに書きます。
- 触れるモックの形式：`proto/<feature>-<内容>` のブランチで画面を作り、`python3 build.py` で作った HTML を、見本データ（`?demo`、`?demo=compare`）で人間が Chrome か Edge で操作して確かめます。

## 任意の補足

### 文書・設計記録

| 種類 | 場所 | 用途 |
| --- | --- | --- |
| 利用者向けの説明 | `README.md`、`README.ja.md` | 英語と日本語の内容を揃える |
| 変更履歴 | `CHANGELOG.md` | 版ごとの変更 |
| 第三者のライセンス | `LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.txt` | `vendor/` を更新したら見直す |
| 要件、spec、設計判断、レビューの記録、証跡 | `docs/requirements.md`、`docs/specs/`、`docs/decisions/`、`docs/reviews/`、`docs/evidence/` | まだない（`AGENTS.md` 2.1） |

### 並列作業・生成物

- `catalog/nac-aci-*.json` は、版ごとに 1 つの worktree でだけ生成します。
- `dist/`、`*.xlsx`、`/data/`、`/local/` は git の管理外です（`.gitignore`）。

### 現在の状態・未確認事項

最終確認日：`2026-12-09`

- 現在のリリース・開発段階：`VERSION` は `2.0.1` です。2.0.0 と 2.0.1 はリリース済みです（タグ `v2.0.0`・`v2.0.1`）。`main` には、2.0.1 の後の変更（要件 6〜11 節など）があり、まだリリースしていません。`feat/child-preview` の変更は、`main` に取り込み済みです。
- 既存の機能（2.0.0-dev までに作ったもの）の要件と spec は、遡って書きません（2026-12-06 に人間が決定）。`docs/requirements.md` と `docs/specs/` には、これからの変更の分だけを書きます。既存の機能に触れる変更では、その変更で変わる振る舞いだけを要件と spec に書きます。
- 未確認事項（人間が確かめるもの）：
  - 既定値の色（灰色・青みの灰色・琥珀色）の、印刷での見分けやすさと、英語の画面での表示（`docs/specs/default-certainty/`、`docs/specs/default-conditions/`）
  - 組の参照の、画面での見え方とリンク（`docs/specs/references-complete/e2e.feature` の手動のシナリオ）
  - Dependabot が `package-lock.json` の開発用の依存を見るか（`docs/specs/typecheck/` の前提 H4。GitHub の Security の画面で）
- 未確認事項（調べが足りないもの）：
  - External EPG の Contract の master で、`l3out` を書かないときに、nac-aci のモジュールが今の L3Out を使うか（`docs/specs/references-complete/` の前提 H3）
  - YAML から読まない属性（カタログの `unread`）を、nac-aci のモジュールの側で読んでいないか。判定はルートの `.tf` だけを見ている（`docs/specs/defaults-only/` の前提 H3）
