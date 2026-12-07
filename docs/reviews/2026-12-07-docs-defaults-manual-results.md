Status: In Review

# docs/defaults-manual-results

- 承認の対象：`9cab7f4`（`docs/defaults-manual-results`）
- 変更の区分：軽微（理由：確かめた結果の記録だけで、振る舞いを変えない。`AGENTS.md` 2.3 により spec の再承認は要らない）

## 承認していただく事項

2026-12-07 に、人間が画面と Excel を見て「確認し承認しました」とした。その内訳として、次のとおり記録する。見ていない項目があれば、その番号を保留にしてください（保留の項目は未確認のまま残します）。

1. `docs/specs/default-certainty/` の前提 H1：Excel で開いて、メモが読めた（保護したシート）
2. `docs/specs/default-certainty/` の前提 H2：灰色と青みの灰色を、画面と Excel で見分けられた（印刷は未確認のまま）
3. `docs/specs/default-conditions/` の前提 H4：琥珀色を、灰色・青みの灰色・橙色と、画面と Excel で見分けられた（印刷は未確認のまま）
4. 両方の spec の手動のシナリオ「画面と Excel で見分けられる」：日本語の画面と Excel で確認済み（英語の画面と印刷のプレビューは未確認のまま）
5. `docs/specs/default-certainty/` の前提 H3：試験 "defaults: the version state decides the notice" で確認済み（人間の確認ではなく、試験の結果の記録）

## 報告

1. 変更内容：上の 5 件を、`spec.md` の「前提と確かめ方」の状態と、`e2e.feature` の `# result:` の行に書いた（タスク：なし）
2. 確認方法と結果：`npm test`（終了コード 0。261 件成功）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 印刷（前提 H2・H4 の印刷の部分）
   - 英語の画面での表示
   - 見ていただいたファイルは作業用の場所で作ったもの：画面と `b2b.xlsx` はコミット `65ff0b5`、`p.xlsx` は `1ec4935` の内容。どちらも `main` に取り込んだ内容と同じ
