Status: In Review

# docs/spec-defaults-only

- 承認の対象：`aa46669`（`docs/spec-defaults-only`）
- 変更の区分：重要（理由：カタログの抽出（`catalog/`）と、値の決め方（シートの列）にかかわる spec。`PROJECT.md` 7 節）

## 承認していただく事項

1. spec 一式 `docs/specs/defaults-only/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 読まない属性の判定（`spec.md` の 3 つの条件）。丸ごとモジュールへ渡す要素は判定しない
3. L3Out の `pod` の `ignore_attrs`（4 件）を消し、`unread` の印に任せる
4. 実装を 1 つのタスクにまとめる（抽出とシートの変更は、カタログを作り直さないと確かめられないため）

## 報告

1. 変更内容：要件 11 節の spec 一式（タスク：なし。実装は `tasks.md` の 1）
2. 確認方法と結果（試作。作業用の場所で、nac-aci 2.1.0 と 2.0.0）：
   - `catalog/extract.py` の写しに判定を足して実行した。2.1.0 は 25 件（要件の調査の偽の列 24 と、最上位の `version`）、2.0.0 も同じ 25 件。本物の 8 列は含まない
   - 途中で 2 回、判定を直した：(1) 2.0.0 の AAEP の `endpoint_groups`（丸ごと渡す）の中身を「読まない」と取り違えた。(2) 親でほかの属性を読まない要素を一律に外すと、BGP Route Reflector の `pod_id` と、Fabric の SPAN の `access_paths.module` を見落とした
   - モックの例は、見本データで確かめた。最初は EPG の Subnet のシートで書いたが、見本データにそのシートが無かったので、見本データに出る偽の列（Physical Domain の `allocation` など 7 列）に書き直した
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、`e2e.feature` の 3 シナリオは未実施。前提 H2 は未確認、H3 は一部だけ確認
   - 試作の判定の写しは、作業用の場所にあり、リポジトリには入っていない（実装で、試験を先に書いて取り込む）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
