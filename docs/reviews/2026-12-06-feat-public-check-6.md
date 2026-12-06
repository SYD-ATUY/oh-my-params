Status: In Review

# feat/public-check-6

- 承認の対象：`78631cf`（`feat/public-check-6`）
- 変更の区分：重要（理由：公開の検査 `tests/check_public.py` の振る舞いを変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/public-check-6` を `main` に取り込む
2. spec に書いていなかった次の扱いを、spec の解釈として認める（認めない場合は spec の変更として扱う）：
   - 知らないオプション（`--` で始まる引数）は、終了コード 2 で止める。今までは、ファイルのパスとして扱って黙って飛ばしていた。`--require-denylist` の書き間違いで、禁止語なしの検査が通るのを防ぐため
   - `.public-denylist` と `OMP_PUBLIC_DENYLIST` に同じ語があれば、1 つにする

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 6）：
   - `tests/check_public.py`：
     - 禁止語を、`.public-denylist` に加えて環境変数 `OMP_PUBLIC_DENYLIST` からも読む。書き方の規則は同じで、1 行 1 語、空行と `#` で始まる行を除く
     - `--require-denylist` を付けたときに禁止語が 1 つもなければ、検査せずに終了コード 2 で止める（出力は `mock.md` のとおり）
     - 知らないオプションは、終了コード 2 で止める
   - `tests/test_check_public.py`：5 件を加え、2 件を直した（33 件）。スクリプトを実行する試験は、手元の `OMP_PUBLIC_DENYLIST` を消してから実行する
2. 確認方法と結果：
   - 試験を先に書き、失敗することを確かめてから実装した
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 33 件成功、リポジトリ全体の `check_public` 指摘 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境のもの）
   - リポジトリ全体に対して、`OMP_PUBLIC_DENYLIST` に製品名を入れて実行し、17 件の指摘が出ること（環境変数の語が実際に使われること）を確かめた
3. 動作を検証していない部分：
   - このタスクで実施したシナリオ：`test_denylist_from_env`（AC-1-7、AC-1-10）、`test_require_denylist`（AC-1-8）
   - `test_require_denylist` は、作業ツリーに `.public-denylist` があると、スキップする（「通過」ではない）。今の作業ツリーにはないため、実行して通った
   - 未実施のシナリオ：
     - `test_history`（AC-1-6）
     - 手動：検査を通らなければ公開しない（AC-1-9）
     - `test_history_allowlist`、`test_allowlist_format`（AC-1-11。spec の変更は、`docs/requirements.md` の承認を待っている）
   - 前提 A2（GitHub の secret の複数行の値を、環境変数でそのまま渡せる）は未確認。手元の環境変数では、複数行の値を読めることを試験で確かめた。前提 A1、A3〜A5 も未確認
   - CI で `tests/test_check_public.py` は、まだ実行されない（タスク 8）
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
