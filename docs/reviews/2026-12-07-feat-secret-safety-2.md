Status: In Review

# feat/secret-safety-2

- 承認の対象：`577c7ea`（`feat/secret-safety-2`）
- 変更の区分：重要（理由：秘密の値の扱い。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/secret-safety-2` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/secret-safety/tasks.md` の 2）：
   - `catalog/overrides.yaml`：パターン `private_key`、`auth_key`、`privacy_key`、`authorization_key` を、属性名の終わりに当たる形（`(^|_)auth_key$` など）にした。`secrets.except` を加えた（属性名 `ssh_public_key`、`hash_key`。パス：タグの `key` の 4 か所）
   - `src/model.js`：`isSecret` が `except` を読み、属性名かパスが `except` にあれば秘密ではないとする
   - `tests/check_public.py`：`load_secrets` が `except` も返し、パターンを大文字と小文字を区別せずに当てる（画面と同じ）。NaC のデータの検査が `except` を読む
   - `tests/run.js`：試験を 2 件加えた（`secrets: key ids and public keys are not masked`、`overrides: secrets.except names and paths exist in the newest catalog`）
   - `tests/test_check_public.py`：試験を 1 件加えた（`test_secret_judgement_matches_viewer`）
2. 確認方法と結果：
   - 試験を先に書き、3 件とも失敗することを確かめてから実装した
   - nac-aci 2.1.0 のカタログで、秘密と判定される属性を数え直した：`auth_key`、`authorization_key`、`bgp_password`、`communities`、`community`、`config_passphrase`、`key`、`monitoring_password`、`name`、`password`、`pre_shared_key`、`privacy_key`、`private_key`、`registration_token`、`ssh_passphrase`、`ssh_private_key`。外れたのは spec のとおり `auth_key_id`、`ssh_public_key`、`hash_key`。`key` が秘密のまま残るのは、MCP、RADIUS、TACACS+（2 か所）、NTP の鍵、BFD（2 か所）、HSRP の 8 か所で、タグの 4 か所は外れた
   - `npm test`（終了コード 0）：`tests/run.js` 233 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
   - 禁止語つきの履歴の検査（`--history --require-denylist`）：0 件
3. 動作を検証していない部分：
   - 画面とExcel で、外れた属性が値のまま表示されることを、ブラウザでは見ていない（`isSecret` を試験した。シートは `isSecret` で伏せる）
   - `docs/specs/secret-safety/e2e.feature`：AC-5-1 と AC-5-2 の 3 シナリオを実施した。AC-5-3〜AC-5-5 の 4 シナリオは未実施（タスク 3）
   - 前提：E3 は確認済み。E1、E2、E4、E5 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
