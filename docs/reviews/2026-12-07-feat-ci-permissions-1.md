Status: In Review

# feat/ci-permissions-1

- 承認の対象：`4fb1720`（`feat/ci-permissions-1`）
- 変更の区分：重要（理由：CI と配布の仕組み。`PROJECT.md` 7 節）
- 前提：`docs/spec-security-findings`（spec `docs/specs/ci-permissions/` を含む）を先に取り込む。CI の権限の spec は承認済みで、js-yaml の spec の変更とは関係しない

## 承認していただく事項

1. `feat/ci-permissions-1` を `main` に取り込む
2. spec に書いていなかった次の扱いを、spec の解釈として認める（認めない場合は spec の変更として扱う）：
   - `test` の job の checkout から `fetch-depth: 0` を除いた。全履歴が要るのは公開前の検査だけで、それは `release` の job に移ったため。残すと「the publishing check reads the whole history」というコメントが誤りになる

## 報告

1. 変更内容（タスク：`docs/specs/ci-permissions/tasks.md` の 1）：
   - `ci.yml` の全体の権限を `contents: read` にした
   - `test` の job：今までの手順から「Check what gets published」と「Release」を除いた
   - `release` の job を新しく作った：タグ `v*` のときだけ、`test` の後に動き、`contents: write` を持つ。checkout（全履歴、`persist-credentials: false`）、Python と PyYAML、公開前の検査、`test` の job の成果物のダウンロード（`actions/download-artifact@v8`）、リリースへの添付の順
2. 確認方法と結果：
   - ワークフローを PyYAML で読み、全体と job ごとの権限、`if`、`needs`、手順の並びが spec のとおりであることを確かめた
   - 前提 C3：認証の情報を持たない clone で `python3 tests/check_public.py --history` を実行し、動くこと（指摘 0 件）を確かめた（手元。CI では未確認）
   - 前提 C4：`softprops/action-gh-release@v3` の `action.yml` で、`token` の既定値が `github.token` であることを確かめた（ドキュメント。CI では未確認）
   - `actions/download-artifact` の `v8` のタグが実在することを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - **新しい `ci.yml` は、GitHub Actions で一度も実行していない**
   - `docs/specs/ci-permissions/e2e.feature` の 2 シナリオは未実施：
     - 書き込みの権限はリリースの job だけ（AC-3-1）：取り込んだ後の push で、`test` の job の権限を Actions のログで確かめる
     - リリース（AC-3-2、AC-3-3）：次のリリースで、人間がタグを push したとき
   - 前提 C1、C2 は未確認。C3、C4 は一部確認（上の 2）
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
