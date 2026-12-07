Status: In Review

# docs/release-2.0.1

- 承認の対象：`3ba76e3`（`docs/release-2.0.1`。`42d2f08` と `3ba76e3` の 2 コミット）
- 変更の区分：重要（理由：配布物の作成。`AGENTS.md` 2.4）

## 承認していただく事項

1. `docs/release-2.0.1` を `main` に取り込む（`VERSION` を `2.0.1` に、`CHANGELOG.md` に 2.0.1 の節、`docs/specs/secret-safety/spec.md` の前提 E1・E5・E6 の状態）
2. 取り込んだ `main` で、配布物 `dist/oh-my-params.html`（2.0.1）を作る。作るのは、人間がタグ `v2.0.1` を push したときの `ci.yml` の `release` の job
3. 下の「動作を検証していない部分」を知ったうえで、2.0.1 をリリースする

## 人間が行うこと（タグの push の前）

1. 取り込んだ後の `main` を push し、デモ（`https://syd-atuy.github.io/oh-my-params/`、右下の版が `2.0.1`）で確かめる：
   - 見本データ（`?demo`）で、L3Out の BGP Peer のシートの `password` のセルと、同じ行の `remote_as` のセルを押し、出どころの欄に 72 行目と「秘密の値を含むため、YAML の行は表示しません。」が出て、YAML の行が出ないこと。EPG の `bridge_domain` を押すと、YAML の行が出ること
   - L3Out の OSPF の `ospf.auth_key_id` の列が、`********` ではなく既定値（灰色の数字）として見えること（見本データの YAML には書かれていないので、モジュールの既定値が出る）
2. Excel で開いて確かめる（spec の前提 E2、手動のシナリオ「Excel で開いても計算されない」）：次の YAML を 1 つのファイルにしてデモか HTML に読み込み、Excel を出力して開き、4 つの値が計算されずに文字のまま表示されること

   ```yaml
   apic:
     tenants:
       - name: TENANT-F
         description: "=1+1"
         bridge_domains:
           - { name: BD-0, description: "+1" }
           - { name: BD-1, description: "-1" }
           - { name: BD-2, description: "@SUM(A1)" }
   ```

3. 問題がなければ、`git tag v2.0.1` と `git push origin v2.0.1` を実行し、Actions で `release` の job がリリースに HTML を添付することを確かめる

## 報告

1. 変更内容（タスク：なし）：
   - `VERSION`：`2.0.0` → `2.0.1`
   - `CHANGELOG.md`：2.0.1 の節（出どころの欄の秘密の値の漏れの修正、秘密の値だけの変更が差分に出ない問題の修正、秘密ではない属性を伏せない、見張りの試験、README）
   - `docs/specs/secret-safety/spec.md`：前提 E1・E5 を確認済み、E6 を一部確認にした（タスク 3・4 の試験による）
2. 確認方法と結果（`PROJECT.md` 3 節「リリース前」）：
   - `npm test`（終了コード 0）：`tests/run.js` 241 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。HTML の版の表示は `2.0.1`。`node bin/omp.js` の表示も `Oh My Params 2.0.1`
   - smoke test：公式の nac-aci の例 2 つ × カタログ 2 版で、すべて ok
   - 公開の前の検査（禁止語つき、`--history --require-denylist`）：`0 finding(s) in history (532 files in 218 commits; allowed: 4)`（`main` で実行）
   - 同梱のライブラリの確認（2026-12-07、GitHub Advisory Database）：js-yaml 4.3.3、ExcelJS 4.4.0、ExcelJS のファイルの依存先 180 個の、計 182 個のどれにも、取り下げられていない既知の脆弱性はなかった。問い合わせ方が正しいことは、js-yaml 4.1.0（5 件が返る）で確かめた
   - 画面の確認と Excel での確認：未実施（人間が行う。上の「人間が行うこと」）
3. 動作を検証していない部分（配布物に含まれる spec のすべて。各 spec の `e2e.feature` と `spec.md` から手で写した）：
   - **画面と Excel**：エージェントは、ブラウザでの操作も、Excel で開くことも行っていない
   - `docs/specs/secret-safety/`：
     - シナリオ：手動の「Excel で開いても計算されない」（AC-5-4）が未実施。ほかの 7 件は試験で確かめた
     - 前提：E2（Excel で計算されない）と E4（外部との通信は挙げた方法でしか起きない）が未確認。E6 は一部確認。E1、E3、E5 は確認済み
   - `docs/specs/public-check/`：シナリオはすべて実施済み。前提は A1 が未確認、A2〜A5 が一部確認、A6 が確認済み
   - `docs/specs/ci-actions/`：シナリオ「カタログの更新」（AC-2-2）が未実施。前提は B1 が一部確認、B5 が未確認、B2〜B4 が確認済み
   - `docs/specs/ci-permissions/`：シナリオはすべて実施済み。前提 C1〜C4 は確認済み
   - `docs/specs/js-yaml-update/`：シナリオはすべて実施済み。前提は D1（ブラウザで読めること）と D4（`!!omap`）が一部確認、D2・D3・D5 が確認済み
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
