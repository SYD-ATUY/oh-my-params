Status: In Review

# docs/release-2.0.0

- 承認の対象：`f275307`（`docs/release-2.0.0`）
- 変更の区分：重要（理由：配布物の作成。`AGENTS.md` 2.4）

## 承認していただく事項

1. `docs/release-2.0.0` を `main` に取り込む（`VERSION` を `2.0.0` に、`CHANGELOG.md` の 2.0.0 の節に日付と、記載が漏れていた変更を加える）
2. 取り込んだ `main` で、配布物 `dist/oh-my-params.html`（2.0.0）を作る。作るのは、人間がタグ `v2.0.0` を push したときの `ci.yml` の `release` の job
3. 下の「動作を検証していない部分」を知ったうえで、2.0.0 をリリースする

## 人間が行うこと（タグの push の前）

1. 取り込んだ後の `main` を push し、デモ（`https://syd-atuy.github.io/oh-my-params/`）で画面を確かめる（`PROJECT.md` 3 節「画面の確認」）。少なくとも、見本データの読み込み（`?demo`、`?demo=compare`）、シートの表示、子のリストの要約とポインタを乗せたときの表、参照先へ移る操作、列のフィルター、ガイドの各章、Excel の出力と、それを Excel で開いたときの保護と表示
2. 問題がなければ、`git tag v2.0.0` と `git push origin v2.0.0` を実行する。ルールセットは `main` だけにかかるので、タグの push は妨げない
3. Actions で `release` の job が、公開前の検査を通ってからリリースに HTML を添付することを確かめる

## 報告

1. 変更内容（タスク：なし）：
   - `VERSION`：`2.0.0-dev` → `2.0.0`
   - `CHANGELOG.md`：見出しを `2.0.0 (2026-12-07)` にし、子のリスト、参照へ移る操作、列のフィルター、入力の欄の折りたたみ、ガイドの Multi-Pod の章の変更、js-yaml 4.3.3（3 件の脆弱性の修正とマージキーの上限）、公開前の検査、CI の変更を加えた
2. 確認方法と結果（`PROJECT.md` 3 節「リリース前」）：
   - `npm test`（終了コード 0）：`tests/run.js` 227 件成功、`tests/test_check_public.py` 38 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。HTML の版の表示は `2.0.0`、カタログは 2.1.0 と 2.0.0。`node bin/omp.js` の表示も `Oh My Params 2.0.0`
   - smoke test：公式の nac-aci の例 2 つ × カタログ 2 版で、すべて ok
   - 公開の前の検査（禁止語つき、`--history --require-denylist`）：`0 finding(s) in history (456 files in 168 commits; allowed: 4)`
   - 同梱のライブラリの確認（2026-12-07、GitHub Advisory Database）：js-yaml 4.3.3、ExcelJS 4.4.0、`THIRD_PARTY_NOTICES.txt` にある ExcelJS のファイルの依存先 180 個のどれにも、取り下げられていない既知の脆弱性はなかった。問い合わせの方法が正しいことは、js-yaml 4.1.0（5 件が返る）と ExcelJS 1.5.0（1 件が返る）で確かめた
   - 画面の確認：未実施（人間が行う。上の「人間が行うこと」の 1）
3. 動作を検証していない部分（配布物に含まれる spec のすべて。追跡表の生成の仕組みはまだないので、各 spec の `e2e.feature` と `spec.md` から手で写した）：
   - **画面と Excel**：このリリースの前に、ブラウザでの操作も、Excel で開くことも、エージェントは一度も行っていない（人間の確認を待つ）
   - `docs/specs/public-check/`：
     - シナリオ：すべて実施済み（14 件は試験、AC-1-9 は CI で確認）
     - 前提：A1 未確認。A2、A3、A4、A5 は一部確認。A6 は確認済み
   - `docs/specs/ci-actions/`：
     - シナリオ：「リリース」（AC-2-2）と「カタログの更新」（AC-2-2）が未実施。リリースは、このリリースのタグの push で確かめる
     - 前提：B1 は一部確認、B2・B3 は確認済み、B4・B5 は未確認
   - `docs/specs/ci-permissions/`：
     - シナリオ：「書き込みの権限はリリースの job だけ」（AC-3-1）は、spec には未反映。2026-12-07 の CI の実行 `47743711540` で、`test` の job の権限が `Contents: read` と `Metadata: read` だけであることは確かめた。「リリース」（AC-3-2、AC-3-3）は未実施で、このリリースのタグの push で確かめる
     - 前提：C1〜C4 は spec では未確認のまま。C1 は上の実行で、C3 は手元（`feat/ci-permissions-1` の記録）で、C4 はドキュメントで、それぞれ一部を確かめた。C2（別の job の成果物を取れること）はリリースで初めて確かめる
   - `docs/specs/js-yaml-update/`：
     - シナリオ：4 件とも、試験と手動の確認で確かめた（`feat/js-yaml-update-1` の記録）。spec の結果の注記には、まだ反映していない
     - 前提：spec では D1〜D3 が未確認、D4・D5 が一部確認のまま。D1 は Node.js で読めることを、D2 と D3 は試験と smoke test で、D5 は試験で確かめた（同じ記録）。D1 のうち、ブラウザで読めることは未確認（画面の確認で確かめられる）
4. spec・設計判断との差分、上流に戻すべき疑問点：
   - `ci-permissions` と `js-yaml-update` の spec の「前提と確かめ方」の状態と結果の注記が、記録で分かっていることより古い。リリースの後、確かめた結果の記録として更新する
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `pages` のデプロイの手順が、6 回の実行のうち 2 回、成果物の取得で失敗した（再実行で成功）。`build` と `deploy` の job に分けると起きにくくなる見込み
