Status: In Review

# feat/impact-coverage-2

- 承認の対象：`fef958b`（`feat/impact-coverage-2`）
- 変更の区分：通常（理由：影響範囲にかかわる一覧と試験、README の説明。ツールの画面と出力は変わらない。`PROJECT.md` 7 節の「重要」の対象に触れない）

## 承認していただく事項

1. `feat/impact-coverage-2` を `main` に取り込む
2. spec からの次の 2 つの違いを認める（認めない場合は spec の変更として扱う）：
   - **件数**：spec は 191 件と書いたが、実装した関数では 190 件。違う 1 件は `pod_policies.pods.remote_pools.remote_pool` で、自分が入っているリスト（`remote_pools`）しか指していない、行のキーそのもの（参照ではない）。関数は、自分自身のリストを指す候補を除く
   - **一覧の作り直し方**：plan は「たとえば `node -e` の 1 行」を例に挙げたが、エスケープが壊れやすいので、小さなスクリプト `tests/reference-candidates.js` にした（`node tests/reference-candidates.js` で `tests/reference-candidates.txt` を書き直す）

## 報告

1. 変更内容（タスク：`docs/specs/impact-coverage/tasks.md` の 2）：
   - `src/refs.js`：`referenceCandidates(model)` を加えた。リストの属性のうち、名前の複数形（`s`、`es`、`y` → `ies`）がほかのリストの最後の名前と一致し、参照の表と推定にない（入れ子のリストやマップでもない）ものを、指していそうなリストと一緒に返す
   - `tests/reference-candidates.txt`（新規）：最新のカタログ（nac-aci 2.1.0）での一覧（190 件）と、何の一覧か・どう作り直すかの説明
   - `tests/reference-candidates.js`（新規）：一覧を作り直すスクリプト
   - `tests/run.js`：試験 `refs: reference-like attributes not in the table match the recorded list` を加えた。関数の結果と一覧を比べ、増えたもの・減ったものの名前を示して失敗する。参照の表と推定にあるものが一覧に入らないことも確かめる
   - README（英語版と日本語版）の「制約」の、参照の表の行に、表にない参照らしい属性が 190 件あること（多くは複合の参照）と、一覧のファイルを書き添えた
2. 確認方法と結果：
   - 試験を先に書き、一覧のファイルがないために失敗することを確かめた
   - 一覧から 1 行消すと、試験が「Added: <その属性>」と示して失敗し、戻すと通ることを確かめた（見張りとして働くこと）
   - `npm test`（終了コード 0）：`tests/run.js` 245 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功
3. 動作を検証していない部分：
   - `docs/specs/impact-coverage/e2e.feature`：AC-6-2 のシナリオを実施した（AC-6-3 はタスク 1 で実施済み）。AC-6-1 は未実施（タスク 3）
   - 前提 G1（複数形のつくり方で、参照の属性をおおむね拾える）は、取りこぼしを調べていない。G2（複合の参照が大半）は、190 件を種類ごとに数えてはいない
   - GitHub での README の表示は見ていない
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
