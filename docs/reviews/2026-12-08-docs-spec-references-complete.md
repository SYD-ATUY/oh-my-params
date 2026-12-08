Status: In Review

# docs/spec-references-complete

- 承認の対象：`2a76a1f`（`docs/spec-references-complete`）
- 変更の区分：重要（理由：参照の表（`catalog/`）と、影響範囲・確認事項の判断に触れる spec。`PROJECT.md` 7 節）

## 承認していただく事項

1. spec 一式 `docs/specs/references-complete/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`、付表 `classification.md`）。6 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 190 件の分け方（付表）：名前 1 つの参照 67 件、組の参照の一部 70 件（33 の組の参照）、対象外 53 件
3. 組の参照の書き方（`at`・`from` の並び・`fill`）と、足す参照すべてに `check: false` を付けて参照切れの確認に使わないこと
4. 組の参照のシートのリンクは、組の最後の部分の列（`endpoint_group` など）に付ける

## 報告

1. 変更内容：要件 10 節の spec 一式（タスク：なし。実装は `tasks.md` の 1〜3）
2. 確認方法と結果（調査。作業用の場所で）：
   - nac-aci 2.1.0 を取得し、`catalog/extract.py` の写しに、属性を読んだ行を書き出す処理を足して実行した（作ったカタログは同梱のものと一致することを、前の調査で確かめた写しと同じ作り）。190 件のうち 174 件で、使われている行が分かった
   - 84 件は、nac-aci が値に参照先の `name_suffix` を付ける書き方から、参照先を機械的に決めた。参照先は、どれもカタログのリストだった
   - 残り 106 件は、行と `.tf` を読んで決めた。参照先が分かりにくいもの（スイッチのプロファイルの `interface_profiles`、SPAN の送信元の `destination`、L4-L7 の `device`、SR-MPLS の `external_endpoint_groups`）は、`.tf` とモジュール（`terraform-aci-tenant-span-source-group`）を読んだ
   - 組の参照は、要素ごとに、カタログの属性の一覧から組（EPG・ESG・External EPG・L3Out・VRF・BD・Contract・L4-L7 デバイス）を決めた
   - **途中の誤り 2 つ**を直した：(1) 名前だけで「対象外」にした `filter` の 3 件が、実際は Filter への参照だった（分ける順番の誤り。`.tf` の書き方を先に見るようにした）。(2) 組を 2 つ持つ要素の `tenant` に、1 つ目の組しか書いていなかった
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、`e2e.feature` の 5 シナリオは未実施。前提 H2・H4 は未確認、H3 は一部だけ確認
   - 分け方のうち、機械的に決めた 84 件以外は、人の読み方で決めた。実装のときに、試験データで参照先に当たることを 1 件ずつ確かめる（AC-10-5）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
