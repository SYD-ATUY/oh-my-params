Status: In Review

# feat/default-conditions-4

- 承認の対象：`65ff0b5`（`feat/default-conditions-4`）
- 変更の区分：重要（理由：`src/model.js`・`src/sheets.js` の値の決め方と、`src/xlsx.js`・`src/app.js` の出力の表示。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/default-conditions-4` を `main` に取り込む
2. 琥珀色の値：Excel と画面の明るい色 `9C7A00`、画面の暗い色 `#c9a227`、NaC `#e0b84a`（版の注意の橙色 `C05A00` と見分けるため、黄色寄りにした）
3. 条件の値がタグで分からない既定値の注意の文：「使われるかは、タグで書かれた条件の値によります。」（spec は「種類 2 と同じ印」とだけ決めていた）。凡例の文は、spec の「別の要素の値が先に使われることがある既定値」のままにした（タグの場合を凡例に足していない）
4. Excel の凡例の説明の文：「YAML で省略された項目。別の要素の値（VLAN プールやノードの値など）が先に使われることがあります。」

## 報告

1. 変更内容（タスク：`docs/specs/default-conditions/tasks.md` の 4）：
   - `catalog/overrides.yaml`：VMM ドメインの 2 項目に `since: 2.1.0`。L3Out の 4 パスの `pod` を `ignore_attrs` に足した
   - `src/model.js`：
     - `inheritedEntry` と `inheritedFrom` を足した。`inheritedFrom` は先に使われる値の説明を返し、`since` よりカタログが古ければ null
     - `defaultOf` は `default_key` があれば、そのキーから既定値を読む（L3Out の `pod_id` は `pod`）
     - 版の比べ方を 1 つ持った。`src/version.js` にも同じものがあるが、読み込みの順で使えないため。2 か所目
   - `src/sheets.js`：既定値のセルに `inh`（先に使われる値の説明）と `cond`（条件の値がタグで判断できない）を残す
   - `src/xlsx.js`：
     - `inh`・`cond` のセルを琥珀色の斜体にし、メモに注意を書く。`defaults.nac.yaml` の値でも琥珀色にし、メモには両方を書く
     - 目次の凡例に琥珀色の行を足す（該当するセルがあるときだけ）
   - `src/app.js`：
     - セルの色とポインタの説明
     - 出どころの欄の注意（Excel のメモと同じ文）
     - 凡例（該当するセルがあるときだけ）
   - `src/style.css`：テーマごとの `--inherited-ink`
   - `bin/omp.js`：Excel に凡例の文を渡す
   - `src/i18n-en.js`：英訳 8 件（`overrides.yaml` の先に使われる値の説明 2 件を含む）
   - `tests/run.js`：
     - 試験を 2 件足した
     - 一覧の試験に、先に使われる値の説明の英訳があることの確認を足した
2. 確認方法と結果：
   - 試験を先に書き、失敗することを確かめてから実装した
   - 試験で確かめたこと：
     - `tests/fixtures/references` の VMM ドメインの `allocation` は、カタログ 2.1.0 で印が付き、2.0.0 で付かない（`since`）
     - 書いた値（VLAN プールの `allocation`）には付かない
     - 条件の値がタグの Data Plane Policing の `peak_rate` に `cond` が付く
     - Excel を書き出して読み戻すと、琥珀色の斜体で、メモに説明があり、目次に凡例の行がある
     - 例の YAML の L3Out で、ノードとインターフェースに `pod` の列が無く、`pod_id` を書かないものは既定値 1 に印付き、書いたものは黒
   - 例のデータ 2 つと見本データで、`main` とこのブランチの既定値のセルを列ごとに比べた。変わったのは次のものだけで、spec どおり：
     - L3Out の `pod` の列（12 セル）が消えた
     - `pod_id` の既定値（印付き）が 7 セル出た。`pod_id` を書いたノードには出ない
     - VMM ドメインの `allocation` 1 セルに印が付いた
   - `npm test`（終了コード 0）：`tests/run.js` 261 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `node --check src/app.js`、`python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - **画面の表示は、ブラウザで確かめていない**（色、ポインタの説明、出どころの欄、凡例）。この環境にはブラウザが無い
   - Excel を実際の Excel で開いての見え方と、印刷での見分けやすさ（前提 H4）。前提 H4 は未確認
   - `docs/specs/default-conditions/e2e.feature` の手動のシナリオ「画面と Excel で見分けられる」は未実施。ほかの 4 シナリオは試験で実施
   - `docs/specs/default-certainty/` の手動のシナリオと前提 H1・H2 も、まだ未確認のまま
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2〜4
5. Output 文書の再生成：不要（Output 文書はまだない）
