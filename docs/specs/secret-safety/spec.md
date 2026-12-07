Status: Approved

# 秘密の値と、公開の安全性を試験で見張る

要件：`docs/requirements.md` の 5 節（AC-5-1〜AC-5-6）

## 振る舞い

### 値の出どころの欄（AC-5-1）

- 伏せ字を有効にしているとき、出どころの一覧に YAML の行を示すかどうかは、**その行に秘密の属性が含まれるか**で決めます。押したセルが秘密かどうかではありません。`{ ip: 203.0.113.2, remote_as: 65010, password: ... }` のように、秘密でない属性（`remote_as`）と同じ行に秘密の値があることがあるためです。
- 行に含まれる属性は、行の中の `<名前>:` から読みます。それぞれを、押したセルと同じ map のパスで、秘密の判定（`isSecret`）にかけます。フローの書き方（`{ ... }`）では、1 行の属性はどれも同じ map に属します。ブロックの書き方では、1 行に 1 つの属性です。
- 秘密の属性を含む行は示さず、ファイル名と行番号だけを示し、「秘密の値を含むため、YAML の行は表示しません」と添えます。変更前と変更後の両方の一覧で同じです。
- 秘密の属性を含まない行と、伏せ字を無効にしたときは、今のとおり YAML の行を示します。
- この判定は、DOM を使わない関数として `src/sheets.js` に置き、試験できるようにします。`src/app.js` はその結果を表示するだけにします。
- 形は `mock.md` を参照してください。

### 秘密の判定（AC-5-2）

`catalog/overrides.yaml` の `secrets` を次のように変えます。画面の伏せ字（`src/model.js` の `isSecret`）と公開前の検査（`tests/check_public.py`）は、同じ判定を使います。

- 属性名の一部に当たっていたパターン（`auth_key`、`private_key`、`privacy_key`、`authorization_key`）を、属性名の終わりに当たる形（`(^|_)auth_key$` など）にします。これで `auth_key_id`（鍵の番号）は伏せなくなります。
- 新しく `except`（秘密ではないものの一覧）を置きます。属性名（どのパスでも秘密ではない）と、属性のパス（そのパスでだけ秘密ではない）の両方を書けます。
  - 属性名：`ssh_public_key`（公開鍵）、`hash_key`（ポートチャネルの負荷分散のハッシュの種類。選べる値は `src-ip`、`dst-ip`、`l4-src-port`、`l4-dst-port`）
  - パス：タグの名前の `key`（`tenants.application_profiles.endpoint_groups.tag_annotations.key`、`tenants.application_profiles.useg_endpoint_groups.tag_annotations.key`、`tenants.l3outs.external_endpoint_groups.tag_annotations.key`、`tenants.application_profiles.endpoint_security_groups.tag_selectors.key`）
  - ほかの `key`（MCP、RADIUS、TACACS+、NTP の鍵、BFD と HSRP の認証）は秘密の鍵なので、伏せたままにします
- `except` の名前とパスは、最新のカタログに実在することを試験で確かめます。
- パターンは、画面でも公開前の検査でも、大文字と小文字を区別せずに当てます（今は画面だけが区別しない）。
- 2026-12-07 時点で、nac-aci 2.1.0 のカタログで伏せている属性は次のとおりです：`auth_key`、`auth_key_id`、`authorization_key`、`bgp_password`、`communities`、`community`、`config_passphrase`、`hash_key`、`key`、`monitoring_password`、`name`（SNMP のコミュニティ名など、パスで指定したもの）、`password`、`pre_shared_key`、`privacy_key`、`private_key`、`registration_token`、`ssh_passphrase`、`ssh_private_key`、`ssh_public_key`。この変更で外れるのは、`auth_key_id`、`ssh_public_key`、`hash_key`、タグの名前の `key` です。

### 漏れを見張る試験（AC-5-3）

見本データの秘密の値（`sample-not-a-real-` で始まるもの）が、伏せ字を有効にしたときの次の出力のどこにも現れないことを、`tests/run.js` で確かめます。

- シート（すべてのセル）
- Excel（書き出したブックを読み戻し、すべてのシートのすべてのセル）
- CLI の差分のレポート（Markdown と HTML）。秘密の値を変えた変更想定のデータを試験の中で作り、差分に秘密の属性の行が出るようにして確かめる
- 値の出どころの一覧（AC-5-1 で作る関数の結果）

### Excel の文字列（AC-5-4）

`=`、`+`、`-`、`@` で始まる値を持つデータから Excel を書き出し、読み戻したセルの種類が数式ではなく文字列であることを、`tests/run.js` で確かめます。ExcelJS は、文字列の値を文字列のセルとして書く（数式は `{ formula: ... }` の形で渡したときだけ）ので、今のコードのままで通る見込みです。通らなければ、書き出しを直します。

### 外部との通信がないこと（AC-5-5）

`tests/run.js` で、次のファイルに、外部と通信する API と、外部の資源を自動で読み込む書き方がないことを確かめます。

- 対象：`src/*.js`、`src/app.html`、`src/style.css`、`vendor/*.js`
- 見つけたら失敗にするもの：`fetch(`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`importScripts`、`new Worker(`、`src=` と `href=`（`<link>`）と CSS の `url(` と `@import` のうち `http:` / `https:` / `//` で始まるもの
- 人が押して開くリンク（`<a href="https://...">`）は、自動の読み込みではないので対象外です

### 秘密の値の変更を差分に示す（AC-5-6）

- 今の差分（`src/diff.js`）は、セルの表示の値で比べるので、伏せた秘密の値は、変更前も変更後も `********` で同じになり、変更として出ない。
- 秘密の属性のセル（伏せたセル）に、元の値から作った「比べるための値」を持たせる。持たせ方は、列挙されない属性（`Object.defineProperty` の `enumerable: false`）にする。`Object.assign` のコピー、`JSON.stringify`、Excel の書き出し（表示の値 `v` を使う）には乗らない。
- 差分は、変更前と変更後の両方が秘密のセルのときは、この値で比べる。それ以外は今のとおり表示の値で比べる。
- 変更として出すときの表示は、変更前も変更後も `********`。画面では変更したセルとして色が付き、CLI のレポートと Excel の変更一覧には、その属性の行が出る。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| E1 | ExcelJS は、JavaScript の文字列の値を、`=` で始まっても文字列のセルとして書く | 単体試験（書き出して読み戻す） | 確認済み（2026-12-07、単体試験 `xlsx: values starting with = + - @ are written as text`。書き出して読み戻したセルに数式がない） |
| E2 | Excel は、文字列のセルの中身を数式として計算しない | 人間が、書き出した Excel を Excel で開く | 確認済み（2026-12-07、人間が、版 2.0.1 のデモで `=1+1`、`+1`、`-1`、`@SUM(A1)` を説明に持つデータから Excel を出力し、Excel で開いて、計算されずに文字のまま表示されることを確かめた） |
| E3 | `hash_key` とタグの `key` は秘密ではなく、ほかの `key` は秘密の鍵である | nac-aci のソースで使い道を読む | 確認済み（2026-12-07、nac-aci の main。`modules/terraform-aci-port-channel-policy/variables.tf` の `hash_key` は選べる値が `src-ip` などのハッシュの種類。`aci_tenants.tf` と `modules/terraform-aci-endpoint-group/variables.tf` で、`tag_annotations` は `{ key, value }` のタグで、`key` は 64 文字までの名前） |
| E4 | 外部との通信は、上に挙げた API と書き方でしか起きない（ブラウザの機能として） | MDN などの資料と照らし合わせる | 未確認 |
| E6 | 列挙されない属性は、`Object.assign`、スプレッド構文、`JSON.stringify` に乗らない（JavaScript の仕様） | 単体試験（AC-5-3 の試験で、出力に元の値が出ないことを見張る） | 一部確認（2026-12-07、単体試験 `secrets: a change of a secret value is shown without the value` で、比較の結果を JSON にしても元の値が出ないこと、CLI で書き出した Excel に元の値がないことを確かめた。仕様そのものは資料と照らし合わせていない） |
| E5 | 同梱の ExcelJS は、Node.js で、書き出したブックを読み戻せる（`xlsx.load`） | 単体試験 | 確認済み（2026-12-07、単体試験。同梱の ExcelJS はブラウザ向けで `readFile` は使えないが、`xlsx.load` で読み戻せる） |
