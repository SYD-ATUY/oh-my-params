Status: In Review

# docs/spec-secret-except

- 承認の対象：`23069d4`（`docs/spec-secret-except`）
- 変更の区分：重要（理由：秘密の値の扱いの spec の変更。`PROJECT.md` 7 節）
- きっかけ：タスク 2（秘密の判定）に入ったところで、承認された spec の「`hash_key` と `key` は使い道を確かめきれないので伏せたまま」が、nac-aci のソースと食い違うと分かった。`AGENTS.md` 2.3 に従い、タスク 2 を止めて spec の変更を提案する

## 承認していただく事項

1. `docs/specs/secret-safety/spec.md` の変更：`except` に属性名とパスの両方を書けるようにし、`hash_key`（属性名）とタグの名前の `key`（4 つのパス）を加える。ほかの `key` は伏せたまま。パターンは、画面でも公開前の検査でも、大文字と小文字を区別せずに当てる。前提 E3 を確認済みにする
2. `docs/specs/secret-safety/e2e.feature` の AC-5-2 の 2 シナリオに、`hash_key`、タグの `key`、MCP の `key` を加える
3. 2 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）

## 報告

1. 変更内容：上のとおり（タスク：なし。`tasks.md` のタスク 2 の中身が広がる。`tasks.md` 自体は変えない）
2. 確認方法と結果（2026-12-07）：
   - nac-aci 2.1.0 のカタログで、`key` と `hash_key` を持つパスを数え上げた（`key`：MCP、RADIUS、TACACS+、TACACS の宛先、NTP の鍵、BFD の認証 2 つ、HSRP のグループ、タグ 4 つ。`hash_key`：ポートチャネルのポリシー）
   - nac-aci（`netascode/terraform-aci-nac-aci` の main）で、`hash_key` は `modules/terraform-aci-port-channel-policy/variables.tf` の説明が「Hash key. Choices: ``, `src-ip`, `dst-ip`, `l4-src-port`, `l4-dst-port`」、`tag_annotations` は `aci_tenants.tf` で `{ key = tag.key, value = tag.value }`、`modules/terraform-aci-endpoint-group/variables.tf` で「tagAnnotation children ... key and value required」、`key` は「最大 64 文字の名前」であることを読んだ
   - `src/model.js` はパターンを大文字と小文字を区別せず（`i`）、`tests/check_public.py` は区別して当てていることを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - `tag_selectors` の `key` は、`tag_annotations` と同じ「タグの名前」として扱った。ESG のモジュールの説明は読んでいない
   - 読んだのは nac-aci の main の版で、2.0.0 と 2.1.0 のタグの版ではない
   - タスク 2、3 は未実施
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 1
5. Output 文書の再生成：不要（Output 文書はまだない）

## 差分の全文

```diff
diff --git a/docs/specs/secret-safety/e2e.feature b/docs/specs/secret-safety/e2e.feature
index c91b10d..30a4235 100644
--- a/docs/specs/secret-safety/e2e.feature
+++ b/docs/specs/secret-safety/e2e.feature
@@ -1,4 +1,4 @@
-# Status: Approved
+# Status: In Review
 # language: ja
 # 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
 
@@ -19,16 +19,17 @@
   # test: tests/run.js "secrets: key ids and public keys are not masked"
   @AC-5-2
   シナリオ: 秘密ではない属性は伏せない
-    前提 auth_key_id と ssh_public_key と auth_key と password を持つデータがある
+    前提 auth_key_id、ssh_public_key、hash_key、タグの key、MCP の key、auth_key、password を持つデータがある
     もし 伏せ字を有効にしてシートを作る
-    ならば auth_key_id と ssh_public_key は値のまま示され、auth_key と password は伏せられる
+    ならば auth_key_id、ssh_public_key、hash_key、タグの key は値のまま示され、MCP の key、auth_key、password は伏せられる
 
   # test: tests/test_check_public.py "test_secret_judgement_matches_viewer"
   @AC-5-2
   シナリオ: 公開前の検査も同じ判定で動く
-    前提 auth_key_id と ssh_public_key に見本でない値を書いた NaC のデータがある
+    前提 auth_key_id、ssh_public_key、hash_key、タグの key に見本でない値を書いた NaC のデータがある
     もし 公開前の検査を実行する
-    ならば その 2 つは指摘されない
+    ならば それらは指摘されない
+    かつ MCP の key に見本でない値を書くと指摘される
 
   # test: tests/run.js "secrets: sample secrets appear in no output"
   @AC-5-3
diff --git a/docs/specs/secret-safety/spec.md b/docs/specs/secret-safety/spec.md
index 2470347..307a6c1 100644
--- a/docs/specs/secret-safety/spec.md
+++ b/docs/specs/secret-safety/spec.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # 秘密の値と、公開の安全性を試験で見張る
 
@@ -20,8 +20,13 @@ Status: Approved
 `catalog/overrides.yaml` の `secrets` を次のように変えます。画面の伏せ字（`src/model.js` の `isSecret`）と公開前の検査（`tests/check_public.py`）は、同じ判定を使います。
 
 - 属性名の一部に当たっていたパターン（`auth_key`、`private_key`、`privacy_key`、`authorization_key`）を、属性名の終わりに当たる形（`(^|_)auth_key$` など）にします。これで `auth_key_id`（鍵の番号）は伏せなくなります。
-- 新しく `except`（秘密ではない属性名の一覧）を置き、`ssh_public_key`（公開鍵）を入れます。`(^|_)key$` に当たりますが、秘密ではないためです。
-- 2026-12-07 時点で、nac-aci 2.1.0 のカタログで伏せている属性は次のとおりです：`auth_key`、`auth_key_id`、`authorization_key`、`bgp_password`、`communities`、`community`、`config_passphrase`、`hash_key`、`key`、`monitoring_password`、`name`（SNMP のコミュニティ名など、パスで指定したもの）、`password`、`pre_shared_key`、`privacy_key`、`private_key`、`registration_token`、`ssh_passphrase`、`ssh_private_key`、`ssh_public_key`。この変更で、`auth_key_id` と `ssh_public_key` だけが外れます。`hash_key` と `key` は、何に使うか確かめきれないので、伏せたままにします。
+- 新しく `except`（秘密ではないものの一覧）を置きます。属性名（どのパスでも秘密ではない）と、属性のパス（そのパスでだけ秘密ではない）の両方を書けます。
+  - 属性名：`ssh_public_key`（公開鍵）、`hash_key`（ポートチャネルの負荷分散のハッシュの種類。選べる値は `src-ip`、`dst-ip`、`l4-src-port`、`l4-dst-port`）
+  - パス：タグの名前の `key`（`tenants.application_profiles.endpoint_groups.tag_annotations.key`、`tenants.application_profiles.useg_endpoint_groups.tag_annotations.key`、`tenants.l3outs.external_endpoint_groups.tag_annotations.key`、`tenants.application_profiles.endpoint_security_groups.tag_selectors.key`）
+  - ほかの `key`（MCP、RADIUS、TACACS+、NTP の鍵、BFD と HSRP の認証）は秘密の鍵なので、伏せたままにします
+- `except` の名前とパスは、最新のカタログに実在することを試験で確かめます。
+- パターンは、画面でも公開前の検査でも、大文字と小文字を区別せずに当てます（今は画面だけが区別しない）。
+- 2026-12-07 時点で、nac-aci 2.1.0 のカタログで伏せている属性は次のとおりです：`auth_key`、`auth_key_id`、`authorization_key`、`bgp_password`、`communities`、`community`、`config_passphrase`、`hash_key`、`key`、`monitoring_password`、`name`（SNMP のコミュニティ名など、パスで指定したもの）、`password`、`pre_shared_key`、`privacy_key`、`private_key`、`registration_token`、`ssh_passphrase`、`ssh_private_key`、`ssh_public_key`。この変更で外れるのは、`auth_key_id`、`ssh_public_key`、`hash_key`、タグの名前の `key` です。
 
 ### 漏れを見張る試験（AC-5-3）
 
@@ -50,6 +55,6 @@ Status: Approved
 | --- | --- | --- | --- |
 | E1 | ExcelJS は、JavaScript の文字列の値を、`=` で始まっても文字列のセルとして書く | 単体試験（書き出して読み戻す） | 未確認 |
 | E2 | Excel は、文字列のセルの中身を数式として計算しない | 人間が、書き出した Excel を Excel で開く | 未確認 |
-| E3 | `hash_key` と `key` は秘密の値でありうる（伏せたままにしてよい） | nac-aci のソースで使い道を読む | 未確認 |
+| E3 | `hash_key` とタグの `key` は秘密ではなく、ほかの `key` は秘密の鍵である | nac-aci のソースで使い道を読む | 確認済み（2026-12-07、nac-aci の main。`modules/terraform-aci-port-channel-policy/variables.tf` の `hash_key` は選べる値が `src-ip` などのハッシュの種類。`aci_tenants.tf` と `modules/terraform-aci-endpoint-group/variables.tf` で、`tag_annotations` は `{ key, value }` のタグで、`key` は 64 文字までの名前） |
 | E4 | 外部との通信は、上に挙げた API と書き方でしか起きない（ブラウザの機能として） | MDN などの資料と照らし合わせる | 未確認 |
 | E5 | 同梱の ExcelJS は、Node.js で、書き出したブックを読み戻せる（`xlsx.load`） | 単体試験 | 未確認 |
```
