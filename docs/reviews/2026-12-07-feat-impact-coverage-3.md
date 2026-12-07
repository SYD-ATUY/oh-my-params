Status: In Review

# feat/impact-coverage-3

- 承認の対象：`37eabb2`（`feat/impact-coverage-3`）
- 変更の区分：通常（理由：行の詳細の欄の表示の追加。`PROJECT.md` 7 節の「重要」の対象に触れない）

## 承認していただく事項

1. `feat/impact-coverage-3` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/impact-coverage/tasks.md` の 3）：
   - `src/app.js`：行の詳細の欄（参照先と影響範囲）の最後に、件数にかかわらず常に、注意書き「参照の表（catalog/overrides.yaml）にある関係と、名前から推定したポリシーの関係だけを示しています。ほかにも参照しているものがある場合があります。」を出す。今の「なし（参照の表にある関係の範囲）」の表示は残した
   - `src/i18n-en.js`：その英訳（「Only relations in the reference table (catalog/overrides.yaml) and policy relations inferred from names are shown. Other objects may refer to this one too.」）
2. 確認方法と結果：
   - 注意書きを足した後、英訳を足す前に `tests/run.js` を実行し、訳の漏れの試験（`i18n: every translated text in src/ has an English entry ...`）が失敗することを確かめた。英訳を足して通ることを確かめた
   - `node --check src/app.js`：構文の誤りなし
   - `npm test`（終了コード 0）：`tests/run.js` 245 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。ビルドした HTML に英語の注意書きがあることを確かめた
3. 動作を検証していない部分：
   - **画面で、注意書きが欄の最後に出ることを、ブラウザでは見ていない**（`docs/specs/impact-coverage/e2e.feature` の手動のシナリオ「影響範囲の欄に、表にない関係があることを常に示す」（AC-6-1）は未実施。人間が確かめる。撮影（A3）の影響範囲の画像で見られる）
   - 前提 G1 は未確認、G2 は一部確認のまま。G3 は、タスク 1 の試験で確かめた（spec の状態の列は、まとめて更新する）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
