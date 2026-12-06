Status: In Review

# feat/public-check-1

- 承認の対象：`b0932d9`（`feat/public-check-1`）
- 変更の区分：重要（理由：公開の検査 `tests/check_public.py` に触れる。`PROJECT.md` 7 節。振る舞いは変えない構造の変更）

## 承認していただく事項

1. `feat/public-check-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 1）：
   - `tests/check_public.py`：1 つのテキストを検査して `(行, 内容)` の一覧を返す `check_text()` と、禁止語を読む `load_denylist()` に分けた。出力、終了コード、対象のファイルは変えていない
   - `tests/test_check_public.py`（新規、`unittest`、依存なし）：スクリプトとしての振る舞い 3 件、`check_text` 6 件、`load_denylist` 2 件。公開の IP とメールアドレスは、このファイル自体が検査に引っかからないよう、実行時に組み立てる
   - `package.json`：`npm test` に `python3 tests/test_check_public.py` を加えた
2. 確認方法と結果：
   - スクリプトとしての振る舞いの 3 件を、分ける前のコードで実行して通ることを確かめてから分けた（残りの 8 件は、関数がまだないため失敗した）
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 11 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境に入れたもので実行した）
3. 動作を検証していない部分：
   - `docs/specs/public-check/e2e.feature` の 13 シナリオは、すべて未実施（タスク 2〜8 で作る）：
     - `test_secret_value_in_nac_yaml`、`test_secret_allowed_forms`、`test_secret_paths_from_overrides`、`test_unparsable_nac_yaml`（AC-1-1、AC-1-10）
     - `test_private_key_and_tokens`（AC-1-2、AC-1-10）
     - `test_ipv6`（AC-1-3）
     - `test_serial_number`（AC-1-4）
     - `test_png_metadata`、`test_binary_not_checked`（AC-1-5）
     - `test_history`（AC-1-6）
     - `test_denylist_from_env`（AC-1-7、AC-1-10）
     - `test_require_denylist`（AC-1-8）
     - 手動：検査を通らなければ公開しない（AC-1-9）
   - `spec.md` の前提 A1〜A6 は、すべて未確認
   - 引数なしの実行（git の管理下と未追跡のファイル）を、外から確かめる試験はない。手元で `npm test` の中で実行し、指摘 0 件だった
   - CI で `tests/test_check_public.py` は実行されない（下の 4）
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - `ci.yml` と `pages.yml` は `npm test` ではなく、`node tests/run.js` と `check_public.py` を個別に実行している。そのため、CI では新しい試験が動かない。`tasks.md` の 8（ワークフローの変更）で `npm test` に揃えることを提案する（`tasks.md` の変更になるため、承認が要る）
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `load_denylist()` は、先頭に空白のある `#` の行をコメントとして扱わない（今の振る舞いのまま残した）
