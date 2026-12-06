Status: In Review

# feat/public-check-3

- 承認の対象：`30f943b`（`feat/public-check-3`）
- 変更の区分：重要（理由：公開の検査 `tests/check_public.py` の振る舞いを変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/public-check-3` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 3）：
   - `tests/check_public.py`：すべてのテキストファイルで、次のものを検査する。指摘には種類と行だけを出し、値は出さない
     - PEM の秘密鍵のブロック（`-----BEGIN ... PRIVATE KEY-----`。RSA、EC、OPENSSH、ENCRYPTED などを含む）
     - GitHub のトークン（`ghp_`、`gho_`、`ghu_`、`ghs_`、`ghr_` に 36 文字以上が続くもの、`github_pat_` に 22 文字以上が続くもの）
     - AWS のアクセスキー ID（`AKIA` / `ASIA` に英大文字と数字 16 文字が続くもの）
     - Slack のトークン（`xoxa-`、`xoxb-`、`xoxp-`、`xoxr-`、`xoxs-` に 10 文字以上が続くもの）
   - `tests/test_check_public.py`：2 件を加えた（24 件）。そのうち 1 件は、公開鍵、証明書、短い見本の文字列を指摘しないことを確かめる
2. 確認方法と結果：
   - 試験を先に書き、`test_private_key_and_tokens` が失敗することを確かめてから実装した
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 24 件成功、リポジトリ全体の `check_public` 指摘 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境のもの）
3. 動作を検証していない部分：
   - このタスクで実施したシナリオ：`test_private_key_and_tokens`（AC-1-2、AC-1-10）
   - 未実施のシナリオ：
     - `test_ipv6`（AC-1-3）
     - `test_png_metadata`、`test_binary_not_checked`（AC-1-5）
     - `test_history`（AC-1-6）
     - `test_denylist_from_env`（AC-1-7）
     - `test_require_denylist`（AC-1-8）
     - 手動：検査を通らなければ公開しない（AC-1-9）
   - 前提 A1〜A5 は未確認（A6 は `feat/public-check-2` で試験により確かめた）
   - トークンの形は、各サービスが公開している接頭辞と長さに基づく。本物のトークンでは確かめていない（確かめるべきでもない）。各サービスが形を変えた場合は検出できない
   - 形の決まっていない秘密（任意のパスワードの文字列など）は、この検査では見つけない。NaC のデータの中の秘密はタスク 2 の検査で、それ以外は禁止語で扱う
   - CI で `tests/test_check_public.py` は、まだ実行されない（タスク 8）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
