Status: In Review

# docs/spec-merge-key-origin

- 承認の対象：`1bf3f6b`（`docs/spec-merge-key-origin`）
- 変更の区分：重要（理由：実装で `src/nac.js` の読み込みに触れる。`PROJECT.md` 7 節。値そのものは変えない）

## 承認していただく事項

1. spec 一式 `docs/specs/merge-key-origin/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 要件を書かずに spec から始める（README の制限事項の解消で、新しい要件ではないため。B3 や、シートの絞り込みの欄と同じ扱い）
3. 実装を 1 つのタスクにまとめる

## 報告

1. 変更内容：spec 一式（タスク：なし。実装は `tasks.md` の 1）
2. 確認方法と結果：
   - 今の振る舞いを確かめた：マージキーで取り込んだ値の出どころは、ファイル名だけで行が無い。直接書いた値には行がある
   - 原因：`src/nac.js` の `lineListener` は、マップを閉じるとき、そのマップに直接書かれたキーの行だけを記録する
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：実装はまだない。前提 H1 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要
