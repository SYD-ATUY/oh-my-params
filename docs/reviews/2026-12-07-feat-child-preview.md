Status: In Review

# feat/child-preview

- 承認の対象：`f0fdefc`（`feat/child-preview`。7 コミット）
- 変更の区分：重要（理由：`build.py`（配布物の作り方）と `src/checks.js` に触れる。`PROJECT.md` 7 節。`checks.js` の変更はコメント 1 行だけ）
- 経緯：`AGENTS.md` を導入する前（2026-12-06）に作られ、引き継いだブランチ。2.0.0-dev の既存の機能の一部として扱い、要件と spec は遡って書かない（`PROJECT.md`「現在の状態・未確認事項」）。そのため、spec 一式、モック、追跡表はない

## 承認していただく事項

1. `feat/child-preview` を `main` に取り込む
2. 取り込んだ後、push すると、デモのページ（GitHub Pages）にこの 7 コミットの画面の変更が出る（push は人間が行う）

## 報告

1. 変更内容（タスク：なし。コミットごと）：
   - `0c6eacb` 子のリスト：親の行の件数のセルに、子が 1〜3 行なら要約を出し、ポインタを乗せると子の行を小さな表で見せる（`src/childview.js` を新規。`build.py` の同梱する一覧に加えた）
   - `93d6818` ヘッダー：版の表示がメニューに重ならない
   - `8a5d23e` 参照：ポリシーの参照を、属性の名前から推定する（`model.references()`）。表のセルから参照先へ移れる。推定した参照は、確認事項の参照切れには使わない（APIC の既定のポリシー名を書くことがあるため。`checks.js` にその理由のコメントを足した）
   - `6d7d988` 列のフィルター（Excel のオートフィルターのようなもの）。版を右下に表示
   - `11e56d7` 入力の欄を左に折りたためる
   - `d68609f` ガイド：⑤ Contract、⑥ Multi-Pod / IPN、⑦ 管理アクセス、⑧ Route control の 4 章。見本データに、2 つ目の Pod と infra の L3Out、mgmt テナント、export の route map を加えた
   - `f0fdefc` ガイド：`multipod: true` のない infra の L3Out も、Multi-Pod の章に出す
2. 確認方法と結果（2026-12-07。`main`（`c30a98f`）とマージした内容で、コミットせずに確かめ、マージは取り消した）：
   - マージに衝突はない
   - `npm test`：`tests/run.js` 223 件成功（`main` より 26 件多い。子のリスト 4、参照 2、ガイド 7 の試験を含む）、`tests/test_check_public.py` 38 件成功（1 件スキップ。作業ツリーに `.public-denylist` があるため。スキップは通過ではない）、リポジトリ全体の `check_public` 指摘 0 件（禁止語あり）
   - `python3 build.py`：成功（1599 KiB）
   - `node tests/smoke.js`：公式の nac-aci の例 2 つ（comprehensive、simple）× カタログ 2 版で、すべて ok。確認事項の warn が 1 件出るのは、例のデータ自体の不整合で、`main` と同じ
   - `python3 tests/check_public.py --history --require-denylist`：このブランチを含む全履歴で指摘 0 件（2026-12-06 の確認）
3. 動作を検証していない部分：
   - **画面の操作は、ブラウザで一度も確かめていない**：子のリストの要約とポインタを乗せたときの表、参照先へ移る操作、列のフィルター、入力の欄の折りたたみ、ヘッダーの版の表示、ガイドの新しい 4 章の表示。試験は、DOM を使わない部分（`childview.js`、`model.references()`、`guide.js`）だけを確かめている
   - Excel の出力は、このブランチで開いていない
   - 推定した参照（`model.references()`）が、実際の APIC のポリシーの参照と合っているかは、試験の 2 件（Interface Policy Group の例）だけで確かめた
   - spec がないため、未実施のシナリオと未確認の前提の一覧はない
4. spec・設計判断との差分、上流に戻すべき疑問点：なし（spec がない）
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：
   - `CHANGELOG.md` に、子のリスト、参照へ移る操作、列のフィルター、入力の欄の折りたたみが書かれていない（ガイドの 4 章と見本データだけが書かれている）
