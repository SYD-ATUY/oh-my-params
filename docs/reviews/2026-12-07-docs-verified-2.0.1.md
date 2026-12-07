Status: In Review

# docs/verified-2.0.1

- 承認の対象：`ace276c`（`docs/verified-2.0.1`）
- 変更の区分：軽微（理由：確かめた結果の記録だけで、意図を変えない。`AGENTS.md` 2.3 により、spec の再承認なしに、この記録の承認で更新する）

## 承認していただく事項

1. `secret-safety` の前提 E2 と、`js-yaml-update` の前提 D1 を確認済みにし、`secret-safety` の手動のシナリオ「Excel で開いても計算されない」に結果を書く（下の差分のとおり）

## 報告

1. 変更内容：v2.0.1 のリリースの前に人間が確かめた結果を、spec に反映した（タスク：なし）
2. 確認方法と結果：
   - 2026-12-07、人間が版 2.0.1 のデモで、出どころの欄（秘密の値を含む行を示さない、含まない行は示す）、`auth_key_id` が既定値として見えること、Excel で開いても `=1+1` などが計算されないことを確かめ、「問題なし」と報告した
   - タグ `v2.0.1` の CI の実行 `47776268692`：`test` と `release` の job が成功。`release` の job の権限は `Contents: write`、公開前の検査は 0 件。リリースに添付された `oh-my-params.html` は、`test` の job の成果物と SHA-256 が一致し、版の表示は `2.0.1`
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 前提 E4、E6（一部）、A1、A2〜A5（一部）、B1（一部）、B5、D4（一部）と、`ci-actions` の「カタログの更新」のシナリオ
   - v2.0.0 と v2.0.1 のリリースノート（本文）は空のまま

## 差分の全文

```diff
diff --git a/docs/specs/js-yaml-update/spec.md b/docs/specs/js-yaml-update/spec.md
index d173a6e..338845d 100644
--- a/docs/specs/js-yaml-update/spec.md
+++ b/docs/specs/js-yaml-update/spec.md
@@ -20,7 +20,7 @@ Status: Approved
 
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
-| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 一部確認（2026-12-07、Node.js で読めることを `tests/run.js` と CLI で確かめた。ブラウザで読めることは、人間の画面の確認を待つ） |
+| D1 | 4.3.3 の UMD の最小化したファイルは、今と同じく、ブラウザ（`window.jsyaml`）と Node.js（`require`）の両方で読める | 単体試験（`tests/run.js` は Node.js で読む）。ビルドした HTML をブラウザで開く | 確認済み（2026-12-07。Node.js では `tests/run.js` と CLI で、ブラウザでは、人間が版 2.0.1 のデモで見本データを読み込み、シートと出どころの欄が表示されることを確かめた） |
 | D2 | `nac.js` が使う `CORE_SCHEMA.extend`、`Type`、`types.merge`、`loadAll` の `listener` の選択肢は、4.3.3 でも同じに動く | 単体試験（タグ、core schema、マージキー、構文の誤りの行、値の出どころの試験） | 確認済み（2026-12-07、`tests/run.js` の YAML の試験 4 件と値の出どころの試験が、4.3.3 で通った。CI の実行 `47759583414` でも通った） |
 | D3 | 4.2.0 からの変更（アンダースコアを含む数字を文字列として読む、入れ子の深さ 100・マージキーの総数 10000・マージの並びの長さ 100 の上限、内容の字下げのない最上位のブロックスカラーを拒む）は、普通の NaC のデータに影響しない | 単体試験と、公式の nac-aci の例の smoke test。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめる | 確認済み（2026-12-07、`tests/run.js` と、公式の nac-aci の例の smoke test が通った。`tests/fixtures/` にアンダースコアを含む数字がないことを確かめた） |
 | D5 | 上限を 1,000,000 にすると、正当なデータ（20 個のキーを 5000 個に取り込む。計 10 万個）は読め、攻撃の連鎖（長さ 2000〜20000）は 1 秒以内に誤りで止まる | 単体試験。2026-12-07 に手元で測った（正当なデータ 67ms で読めた。連鎖は 300ms 以内に止まった。既定の 10000 では、20 個のキーを 499 個に取り込むだけで拒まれた） | 確認済み（2026-12-07、試験 `yaml: large legitimate merges load` と `yaml: very deep merge chains are rejected instead of hanging` が通った） |
diff --git a/docs/specs/secret-safety/e2e.feature b/docs/specs/secret-safety/e2e.feature
index 0e1b4c8..25839a8 100644
--- a/docs/specs/secret-safety/e2e.feature
+++ b/docs/specs/secret-safety/e2e.feature
@@ -54,6 +54,7 @@
     ならば それらのセルは文字列で、数式ではない
 
   # manual: 上の Excel を Excel で開き、セルが計算されずに文字として表示されることを確かめる
+  # result: 2026-12-07 確認済み（版 2.0.1、コミット dd76e08）。人間が Excel で開き、4 つの値が計算されずに文字のまま表示された
   @AC-5-4
   シナリオ: Excel で開いても計算されない
     前提 上の試験で書き出した Excel がある
diff --git a/docs/specs/secret-safety/spec.md b/docs/specs/secret-safety/spec.md
index b5a116f..162a7c0 100644
--- a/docs/specs/secret-safety/spec.md
+++ b/docs/specs/secret-safety/spec.md
@@ -61,7 +61,7 @@ Status: Approved
 | # | 前提 | 確かめ方 | 状態 |
 | --- | --- | --- | --- |
 | E1 | ExcelJS は、JavaScript の文字列の値を、`=` で始まっても文字列のセルとして書く | 単体試験（書き出して読み戻す） | 確認済み（2026-12-07、単体試験 `xlsx: values starting with = + - @ are written as text`。書き出して読み戻したセルに数式がない） |
-| E2 | Excel は、文字列のセルの中身を数式として計算しない | 人間が、書き出した Excel を Excel で開く | 未確認 |
+| E2 | Excel は、文字列のセルの中身を数式として計算しない | 人間が、書き出した Excel を Excel で開く | 確認済み（2026-12-07、人間が、版 2.0.1 のデモで `=1+1`、`+1`、`-1`、`@SUM(A1)` を説明に持つデータから Excel を出力し、Excel で開いて、計算されずに文字のまま表示されることを確かめた） |
 | E3 | `hash_key` とタグの `key` は秘密ではなく、ほかの `key` は秘密の鍵である | nac-aci のソースで使い道を読む | 確認済み（2026-12-07、nac-aci の main。`modules/terraform-aci-port-channel-policy/variables.tf` の `hash_key` は選べる値が `src-ip` などのハッシュの種類。`aci_tenants.tf` と `modules/terraform-aci-endpoint-group/variables.tf` で、`tag_annotations` は `{ key, value }` のタグで、`key` は 64 文字までの名前） |
 | E4 | 外部との通信は、上に挙げた API と書き方でしか起きない（ブラウザの機能として） | MDN などの資料と照らし合わせる | 未確認 |
 | E6 | 列挙されない属性は、`Object.assign`、スプレッド構文、`JSON.stringify` に乗らない（JavaScript の仕様） | 単体試験（AC-5-3 の試験で、出力に元の値が出ないことを見張る） | 一部確認（2026-12-07、単体試験 `secrets: a change of a secret value is shown without the value` で、比較の結果を JSON にしても元の値が出ないこと、CLI で書き出した Excel に元の値がないことを確かめた。仕様そのものは資料と照らし合わせていない） |
```
