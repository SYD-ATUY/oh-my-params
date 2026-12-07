Status: In Review

# feat/impact-coverage-1

- 承認の対象：`f2e3e35`（`feat/impact-coverage-1`）
- 変更の区分：通常（理由：試験と試験データの追加だけ。ツールの振る舞いは変わらない。`PROJECT.md` 7 節の「重要」の対象に触れない）

## 承認していただく事項

1. `feat/impact-coverage-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/impact-coverage/tasks.md` の 1）：
   - `tests/fixtures/references/references.nac.yaml`（新規、架空のデータ）：見本データで使われていない 7 件の参照（EPG と AAEP の VMware VMM ドメイン、VMM ドメインの VLAN プール、External EPG の provider、Leaf のスイッチプロファイルとインターフェースプロファイル、Pod のポリシー）を使う
   - `tests/run.js`：試験 `refs: every reference in the table shows up as an impact` を加えた。参照の表の 27 件のそれぞれについて、見本データか新しい試験データで、参照元の行の参照先（`referents`）から影響範囲（`referrers`）を引くと、その参照元の行が出ることを確かめる
   - `tests/fixtures/README.md`：新しいフォルダの説明を加えた
2. 確認方法と結果：
   - 試験を先に書き、フォルダがないために失敗することを確かめた。次に、空のフォルダで、見本データだけでは出ないと判定される関係が、spec に書いた 7 件と一致することを確かめた（試験の判定が正しく働くことの確認）。そのあと試験データを作り、通ることを確かめた
   - 新しい試験データを `node bin/omp.js check` にかけ、指摘 0 件（知らない属性、参照切れがない）
   - `npm test`（終了コード 0）：`tests/run.js` 243 件成功（カタログ 2 版のそれぞれで、この試験も通った）、`tests/test_check_public.py` 39 件成功（新しい試験データを含む）、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - `docs/specs/impact-coverage/e2e.feature`：実施したのは AC-6-3 のシナリオ。AC-6-1、AC-6-2 は未実施（タスク 2、3）
   - 前提 G3 は、この試験で確かめた（7 件とも、ほかの設定に依存しない最小のデータで成り立った）。spec の状態の列は、まとめて更新する
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
