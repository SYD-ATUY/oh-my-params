Status: In Review

# feat/public-check-5

- 承認の対象：`660eded`（`feat/public-check-5`）
- 変更の区分：重要（理由：公開の検査 `tests/check_public.py` の振る舞いを変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/public-check-5` を `main` に取り込む
2. spec に書いていなかった次の扱いを、spec の解釈として認める（認めない場合は spec の変更として扱う）：
   - 途中で切れた PNG（チャンクの長さがファイルの終わりを越える、IEND がない）は、指摘ではなく「未検査」として示す。メタデータがないことを確かめられないため
   - PNG かどうかは、拡張子ではなく先頭のシグネチャで判断する

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 5）：
   - `tests/check_public.py`：
     - ファイルをバイト列で読み、`check_file()` で PNG とテキストを振り分ける
     - PNG は `tEXt`、`zTXt`、`iTXt`、`eXIf` のチャンクを種類ごとに 1 件指摘する。中身は出さない。行のない指摘は `<パス>: <内容>` の形
     - UTF-8 として読めないほかのファイルは、今までは黙って飛ばしていた。これを「not checked (binary): <n> file(s)」とパスの一覧で示すようにした。終了コードには影響しない
   - `tests/test_check_public.py`：3 件を加えた（29 件）。そのうち 1 件は、`docs/images/` の 12 枚にメタデータがないことを確かめる
2. 確認方法と結果：
   - 試験を先に書き、関数がないため失敗することを確かめてから実装した
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 29 件成功、リポジトリ全体の `check_public` 指摘 0 件、未検査 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境のもの）
3. 動作を検証していない部分：
   - このタスクで実施したシナリオ：`test_png_metadata`、`test_binary_not_checked`（AC-1-5）
   - 未実施のシナリオ：
     - `test_history`（AC-1-6）
     - `test_denylist_from_env`（AC-1-7）
     - `test_require_denylist`（AC-1-8）
     - 手動：検査を通らなければ公開しない（AC-1-9）
     - `docs/public-check-allowlist` が承認されたら：`test_history_allowlist`、`test_allowlist_format`（AC-1-11）
   - 前提 A5（PNG のテキストのメタデータは、この 4 種類のチャンクだけに入る）は、仕様の読みに基づく。試験で入れたのは `tEXt` と `eXIf` だけで、`zTXt` と `iTXt` の検出は、同じ判定の一覧に入れただけで試験していない。ほかのチャンクにテキストが入らないことも確かめていない
   - 前提 A1〜A4 は未確認
   - JPEG、GIF、SVG などの画像は、今のリポジトリにない。JPEG と GIF は「未検査」として示す。SVG はテキストとして検査する
   - CI で `tests/test_check_public.py` は、まだ実行されない（タスク 8）
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
