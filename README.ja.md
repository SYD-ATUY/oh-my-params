# Oh My Params

**Cisco [Network as Code（NaC）](https://netascode.cisco.com/) の普及を加速させ、レガシーなドキュメント管理文化からコード中心の管理文化への移行を支援する OSS です。**
Cisco ACI の NaC YAML を、`terraform apply` の前に読む・レビューする・検証する・文書（Excel・論理構成図）にするためのブラウザ＆CLI ツールとして機能します。

[**デモを試す**](https://syd-atuy.github.io/oh-my-params/?demo=compare&lang=ja)（架空の見本データで、ブラウザ内だけで動きます） · [English](README.md)

![パラメータシートと値の出どころ](docs/images/ja/sheets.png)

### 主な特徴

- **HTML 1 ファイル・インストール不要・オフライン完結。** Chrome か Edge で開くだけで動作します。バックエンドも外部通信もなく、YAML はブラウザの外に出ません。
- **データモデル全体に対応。** データ内のすべてのリストをシートにし、APIC GUI と同じく Tenant / Fabric のタブに分けます。[nac-aci](https://github.com/netascode/terraform-aci-nac-aci) モジュールから生成するため、新しいリリースにも追随できます。
- **nac-aci 2.0.0 と 2.1.0 に対応。** Terraform のファイル（`*.tf` や `.terraform/modules/modules.json`）から版を自動読み取りし、その版のデータモデルを使います。ほかの版では近い旧版を使い、画面上部に警告を出します（[対応バージョン](#対応バージョン)）。
- **実機に入る値を表示。** YAML で省略した値は NaC の既定値（または `defaults.nac.yaml`）で埋め、斜体で示します。モジュールの既定値は灰色、`defaults.nac.yaml` の値は青みの灰色、別の要素の値が先に使われることがあるものは琥珀色です。複数ファイルは NaC と同じ `yaml_merge` 規則で結合します。
- **監査・レビュー対応の Excel ＆ CI レポート。** 表紙・改版履歴・目次・論理構成図・確認事項を含む読み取り専用 Excel を出力でき、CLI（`node bin/omp.js`）からプルリクエスト用の Markdown / HTML レポートも生成できます。
- **日本語と英語。** 画面上部または `--lang ja|en` で切り替えられます。Excel とレポートも同じ言語で出力します。

### 動作要件

| 実行形態 | 必要な環境 |
| ----- | ----- |
| **ブラウザ UI** | Chrome または Edge（インストール・サーバー不要） |
| **CLI / CI** | Node.js 18 以上（`npm install` 不要） |
| **カタログ抽出・ビルド** *（任意）* | Python 3 + `pyyaml` |

## なぜ作ったか

クラウドでは、Terraform などでインフラをコードとして宣言的に定義・管理する Infrastructure as Code（IaC）が当たり前になりました。ネットワークでは、機器ごとの設定や抽象化の難しさから、CLI での設定と、手で管理するパラメータシートを中心にした運用が今も多く残っています。Cisco ACI のコントローラと NaC のデータモデルは、ネットワークを宣言的に定義する土台を用意しました。同じ ACI の Terraform プロバイダーを使う場合でも、複雑な MO（管理オブジェクト）構造をリソースとして直接扱うより、NaC の抽象度の高い YAML のほうが、はるかに人間にとって読みやすく整理されています。

それでも、技術だけでは運用は変わりません。日々の運用担当者や変更の承認者、あるいは ACI に詳しくないエンジニアにとって、YAML だけで設定の全体像や変更の影響を把握するのは簡単ではありません。大事な値は複数のファイルに分かれ、多くはモジュール側の既定値に隠れており、わずか 2 行の差分が別テナントのポートに影響することもあるためです。また、パラメータシートは設計レビュー・承認・構築・運用の引き継ぎといった業務に深く組み込まれていて、いきなりなくすことはできません。問題はパラメータシートという形ではなく、それが構成の唯一の管理元になっていることです。

**Oh My Params** は、コードを書くエンジニア（コーダー）と非コーダーをつなぐ橋渡しとして作られました。パラメータシートという形は残したまま、Git で版管理された NaC の YAML（ネットワークのあるべき状態）を唯一の正（Single Source of Truth）とし、非コーダーや運用担当者が読み慣れた形（パラメータシート・論理構成図・設定場所のガイド）を自動生成します。これにより、`terraform apply` の前に変更の全体像と影響範囲をわかりやすく示し、そこから一段ずつ先へ進めます。

| 段階 | 管理のあり方 | Oh My Params でできること |
| ----- | ----- | ----- |
| 0 | パラメータシート（Excel）を手で管理し、それが正 | － |
| 1 | Git の YAML を正にし、パラメータシートは生成する | パラメータシート・論理構成図・Excel の生成（生成物であることを表示し、シートを保護） |
| 2 | Git で変更の差分を見る | 変更想定との比較、`omp diff --before-ref` |
| 3 | プルリクエストでレビュー・承認する | [examples/pr-review.yml](examples/pr-review.yml)：プルリクエストごとに、変わるパラメータ・増えた確認事項・構成図を書き込む |
| 4 | CI で構成を自動で検査する | `omp check --fail-on`、`omp diff --fail-on-new` |
| 5 | `terraform plan` を確かめて適用する | ツールの外（NaC と Terraform の役目） |

どの段階からでも始められます。目指すのは、パラメータシートを作ることではなく、パラメータシートを手で管理しなくてよくすることです。

### パラメータシートが担ってきた 5 つの役割

パラメータシートを手で管理するのをやめるなら、それが担ってきた役割にも、置き換え先が要ります。NaC では、次のように置き換わります。

![パラメータシートが担ってきた 5 つの役割の、これまでと NaC での置き換え：設計の合意はプルリクエストのレビュー、承認・納品の証跡は承認コミットと Oh My Params の生成物、構築時の入力値は Terraform による自動反映、試験の正解は plan 差分ゼロと nac-test、運用の参照先は Git の履歴と Oh My Params](docs/images/ja/five-jobs.png)

プルリクエストのレビュー：[examples/pr-review.yml](examples/pr-review.yml) · 試験：[nac-test](https://github.com/netascode/nac-test)

### 正は Git の YAML、パラメータシートは生成物

このツールの目的は、手で管理するパラメータシートから、設定をコードで管理する運用へ移ることです。手で管理するパラメータシートを延命させることではありません。出力するものはすべて **生成物であり、読み取り専用** です。

- Excel・論理構成図・レポートは編集しないでください。変更は Git の YAML に対して行い、出力し直してください。
- Excel のシートは既定で保護します（パスワードなし。誤って書き換えないためのもので、セキュリティではありません）。すべてのページの下部に、生成物であること・正は YAML であること・生成日時・元データの識別子を入れます。
- 編集した Excel を取り込む機能は、意図して設けていません。実機と乖離したパラメータシートこそ、このツールが無くしたい問題だからです。

## できること

### 反映前に変更をレビューする

現在のデータを読み込み、その横に変更後（変更想定）のデータを読み込みます。行の追加・変更・削除（変更したセルには変更前の値）、この変更で増えた・解消した確認事項、論理構成図の変わる箇所を示します。
手元で変更を計画・検証するときに使います。プルリクエストのレビューでは、コマンドラインが同じことを行います（[CI での利用](#ci-での利用)）。

![現在と変更想定の比較](docs/images/ja/compare.png)

### 変更の影響範囲を知る

行番号を押すと、そのオブジェクトが参照しているものと、それを参照しているものを数段たどって示します。たとえば VLAN Pool からは、ドメイン、AAEP、ポリシーグループ、ポート、それを使う EPG まで分かります。

![VLAN Pool の影響範囲](docs/images/ja/impact.png)

### 値の出どころを知る

セルを押すと、その値を書いたファイルと行を示します。複数のファイルが書いている場合は、上書きの順と採用された値を示します。既定値の場合はその旨を示します。

### NaC が通してしまう誤りを見つける

キーの重複、参照切れ、同じパス・VLAN の Static Port、ポートで使えるドメインの VLAN Pool の範囲外の VLAN、EPG のドメインが無い AAEP、同じリーフで複数 EPG に使われている VLAN、インターフェース設定の方式から見て NaC が無視する設定、データモデルに無い属性を検出します。
公式の `nac-aci` comprehensive example では、実際の不整合を 2 件見つけます。

![確認事項](docs/images/ja/checks.png)

### 論理構成を見る

テナントごとに VRF → Bridge Domain → EPG、Contract（Provider / Consumer）、L3Out と External EPG を、列を固定した配置で描きます。同じ YAML からは常に同じ図になります。図は生成するもので、手で直すものではありません。

![論理構成図](docs/images/ja/diagram.png)

### ACI のどこに何があるかを学ぶ

Access Policy・Tenant・L3Out・Fabric 共通設定の 4 章で、オブジェクトの連鎖を 1 段ずつ組み上げ、各オブジェクトの APIC GUI の場所・YAML のパス・APIC クラス・シートを示します。
Static Port・EPG・L3Out インターフェース・Pod を選ぶと、読み込んだデータで連鎖をたどり、切れている箇所を示します。データを読み込む前は架空の見本データで表示します。

![ガイド：Static Port をたどる](docs/images/ja/guide.png)

### その他

- 各シートに **APIC クラス名**（`fvBD`、`fvRsPathAtt` など）を表示します。オブジェクトブラウザ、`moquery`、API ドキュメントとの対応付けに使えます。
- **全シート検索**：IP・VLAN・ノード・名前で全シートの行を探せます。
- **秘密の値は既定で伏せ字** にします。`!env` / `!vault` は解決せず、書かれたとおりに表示します。ブラウザ版・CLI ともに外部通信を行わず、完全にローカルで動作します。

## 使い方

1. [Releases](https://github.com/SYD-ATUY/oh-my-params/releases) から `oh-my-params.html` をダウンロードし、Chrome か Edge で開きます（[デモページ](https://syd-atuy.github.io/oh-my-params/?lang=ja)でも使えます）。**見本データを読み込む** を押すと、手元のデータが無くても試せます。

2. `*.nac.yaml` ファイル、またはデータのフォルダごと左の欄にドロップします。ファイルは上から順に結合します（後のファイルが優先。フォルダはパスの昇順）。NaC と同じ順です。

3. **Tenant** / **Fabric** のシート、**確認事項**、**論理構成図**、**ガイド** を見ます。

4. 変更をレビューするときは、**変更想定と比べる（レビュー）** にチェックを入れ、2 つ目の欄に変更後のデータをドロップします。

5. Excel に出力するときは、**表紙・Excel 出力** で表紙を記入し、ダウンロードします。シートは既定で保護します（**シートを保護する** のチェックを外すと保護しません）。

シートが示すのは YAML に書いた意図です。実機と一致するのは `terraform plan` で差分が無いときです。

実際の NaC データで試すときは、公式の例 [nac-aci-simple-example](https://github.com/netascode/nac-aci-simple-example) か [nac-aci-comprehensive-example](https://github.com/netascode/nac-aci-comprehensive-example) を取得し、`data` フォルダをドロップしてください。

デモのリンク：`?demo` で見本データ、`?demo=compare` で見本の変更後データも読み込みます。`&lang=ja` か `&lang=en` で言語を指定できます。

## コマンドライン

Node.js 18 以上が必要です。`npm install` は不要です。
```sh
git clone https://github.com/SYD-ATUY/oh-my-params && cd oh-my-params

node bin/omp.js build data/ -o params.xlsx                 # Excel（論理構成図なし）
node bin/omp.js check data/ --fail-on error                # error があれば終了コード 1
node bin/omp.js diff data/ --before-ref main -o review.md  # このブランチの変更を main と比べる
node bin/omp.js diff new/ --before old/ -o review.html     # 変わった論理構成図を含む HTML レポート
```

| オプション | 意味 |
| ----- | ----- |
| `--before <path...>` / `--before-ref <git-ref>` | 比べる相手：フォルダ、または Git の別の版の同じパス |
| `-o <file>` | レポートの出力先。`.md` は Markdown、`.html` は図入り HTML（省略時は Markdown を標準出力へ） |
| `--svg-dir <dir>` | 変わったテナントの論理構成図を SVG で出力 |
| `--xlsx <file>` | 変更一覧付きの Excel も出力 |
| `--fail-on error\|warn` | `check`：この水準以上の指摘があれば終了コード 1 |
| `--fail-on-new error\|warn` | `diff`：この変更でこの水準以上の指摘が増えたら終了コード 1 |
| `--no-mask`、`--no-defaults`、`--catalog <version>` | 秘密の値を表示、既定値だけの列を出さない、nac-aci のバージョンを指定 |
| `--lang ja\|en` | レポート・確認事項・Excel の言語（省略時は環境変数 `LANG` から決定） |
| `--module-defaults <file>` | モジュールの `defaults/defaults.yaml`（省略時は `.terraform/modules` の下を探す） |
| `--no-protect` | `build`：シートを保護しない |

終了コードは `0` が正常、`1` が指摘あり、`2` が使い方または YAML の誤りです。

### CI での利用

[examples/pr-review.yml](examples/pr-review.yml) は、データを変更するプルリクエストごとに `omp diff` を実行し、レポートをコメントとして投稿し、論理構成図と Excel を添付します。GitHub の外には何も送りません。

## 仕組み
```
nac-aci モジュール（defaults/defaults.yaml、aci_*.tf、modules/*/main.tf）
        │  catalog/extract.py
        ▼
catalog/nac-aci-<version>.json    自動生成：階層・リストのキー・属性・既定値・APIC クラス
catalog/overrides.yaml            手で管理：タブとグループ・キー・秘密の値・参照関係
        │  build.py
        ▼
dist/oh-my-params.html            1 ファイル：画面＋カタログ＋js-yaml＋ExcelJS
bin/omp.js                        同じ処理をコマンドラインから
```

- オブジェクトのリストごとに 1 シート（例：`tenants.bridge_domains.subnets`）。親のキーが先頭の列になります。入れ子の map は列（`ospf.area`）、入れ子のリストは子のシートになります。
- リストの外にある値は、グループごとの *Settings* シートに出します。
- カタログに無いデータも表示し、確認事項に挙げます。捨てるデータはありません。

結合規則は NaC の `yaml_merge` と同じです。map は再帰的に結合し、後のスカラー値が優先されます（衝突として報告）。リストの要素は、共通の単純な属性が 1 つ以上あり、共通の単純な属性がすべて等しいときに結合します（「name で結合」ではありません）。すでにそのような重複を含むリストは連結し、単純な値のリストは追加します。

インターフェースの設定は、データの書き方に合わせて読みます。`interface_policies`（`new_interface_configuration` または `auto_generate_*`。FEX は `fexes[]`）と、Leaf / Spine の Switch・Interface Profile（FEX はセレクタの `fex_id` と `fex_interface_profiles`）のどちらにも対応し、Leaf と Spine は別々に判定します。

## 対応バージョン

| nac-aci | カタログ |
| ----- | ----- |
| 2.1.0 | `catalog/nac-aci-2.1.0.json` |
| 2.0.0 | `catalog/nac-aci-2.0.0.json` |

### 使っている nac-aci の版に合わせる

既定値はリリースごとに変わります（2.1.0 では `fabric_isis_bfd` が true から false になりました）。シートは、実際に反映に使う版のデータモデルで作るのが正確です。

- **版**：Terraform のルートフォルダ（またはデータと一緒に `main.tf` と `.terraform/modules/modules.json`）をドロップすると、版を読み取って合うカタログを選びます。読み取り元は、`.terraform/modules/modules.json`（`terraform init` で入った版）か、`*.tf` の `source = "netascode/nac-aci/aci"` の `module` ブロックです。その版のカタログが同梱されていなければ、最も近い旧版を使い、画面上部に警告を出します。コマンドラインも同じで、データの隣と親のフォルダを探します。
- **既定値**：モジュールの `defaults/defaults.yaml`（`.terraform/modules/<名前>/` の下）をドロップすると、同梱の既定値の代わりにその内容を使います。カタログが同梱されていない版でも、既定値はその版のものになります。`defaults.nac.yaml` の値が優先されるのは変わりません。コマンドラインは自動で探すか、`--module-defaults <file>` で指定します。
- **フォルダ**：フォルダを読み込むとき、`.terraform/` の中は `modules.json` とモジュールの既定値だけを読みます。モジュールに含まれる例の YAML がデータに混ざることはありません。
- **新しいリリース**：`catalog-update` ワークフローが `nac-aci` の新しいリリースのカタログを作り、変わった内容（追加・削除されたパスと属性、既定値の変更、APIC クラスの変更、直す必要のある `overrides.yaml` の項目）を載せたプルリクエストを出します（`python3 catalog/diff.py 旧.json 新.json`）。

複数のカタログを組み込めます。画面で選べます（既定は最新）。画面上部のアーキテクチャの選択欄は、このツールが読める NaC のデータモデルを示します。今は APIC（Cisco ACI）のみです。`nac-aci` が新しいリリースを出すと、`catalog-update` ワークフローが新しいカタログを抽出します。

## 制限事項

- カタログは公式のスキーマではなく、モジュールのソースから導いています。不足する属性も表示され、不明な属性として挙がります。`catalog/overrides.yaml` の `extra_attrs` に登録するか、抽出処理を改善してください。
- APIC クラスは 383 リスト中 267 件を自動で対応付けています。誤りが分かっているものは `apic_classes` で補正しています。
- 参照と影響範囲は `overrides.yaml` の参照表に従います。表に無い関係は表示されません。データモデルの中の参照らしい属性は、すべて参照表に載せるか（テナント名・アプリケーションプロファイル名・EPG 名の組で 1 つのものを指す参照を含む）、理由を付けて対象外（`tests/reference-excluded.yaml`）にしていて、nac-aci の新しい版で増えると試験が落ちます。こうして足した参照は、影響範囲とリンクには出ますが、参照切れの確認にはまだ使いません。
- YAML のマージキー（`<<`）で入った値は、出どころを表示できません。
- nac-aci が条件付きで使う既定値は、条件に合わなければ表示せず、別の要素の値が先に使われることがあるものは琥珀色で示します。扱うのは `catalog/overrides.yaml` に挙げたものだけです。`scripts/default-condition-candidates.py` が nac-aci のソースから候補を探し、新しい候補が増えると試験が落ちます。
- ガイドの APIC GUI の場所は APIC 6.0 を前提とし、すべてを実機で確かめてはいません。FEX の扱いは `nac-aci` のソースに従っており、FEX のあるファブリックでは確かめていません。
- 論理構成図はアプリケーション EPG が対象です。uSeg EPG、ESG、サービスグラフ、L4-L7 デバイスはまだ描きません。
- コマンドラインでは Excel に論理構成図を入れられません（描画にブラウザが必要なため）。代わりに SVG を出力します。

## 開発
```sh
python3 -m pip install pyyaml
npm test                         # 単体テスト（npm パッケージ不要）と固有情報の検査
node tests/smoke.js DIR...       # 実際の NaC データで確認。CI では公式の nac-aci の例を使用
python3 build.py                 # -> dist/oh-my-params.html
```

ファイル構成と `nac-aci` の新リリースへの対応手順は [README.md](README.md#development) を参照してください。

### 実データをコミットしない

テストデータは架空のものにしてください（RFC 5737 のアドレス、作った名前。`tests/fixtures/README.md` 参照）。顧客名・拠点コード・ホスト名は `.public-denylist`（Git の管理外）に書き、フックを有効にします。
```sh
ln -s ../../scripts/pre-commit .git/hooks/pre-commit
```

## 貢献

Issue とプルリクエストを歓迎します。問題を示す小さな架空の YAML を添えてください。実際の設定は載せないでください。

## ライセンス

[Apache License 2.0](LICENSE) です。

同梱しているサードパーティのコード：js-yaml と ExcelJS（MIT）、および ExcelJS の同梱パッケージ。[NOTICE](NOTICE) と [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) を参照してください。カタログには `nac-aci` モジュール（Apache-2.0）から導いたデータを含みます。

本ツールは独立したプロジェクトであり、Cisco とは関係がなく、Cisco による承認・サポートもありません。Cisco、Cisco ACI、APIC は Cisco Systems, Inc. の商標です。
