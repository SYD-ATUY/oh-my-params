Status: In Review

# docs/readme-five-roles

- 承認の対象：`c47585d`（`docs/readme-five-roles`）
- 変更の区分：軽微（理由：README の説明の追加だけ。ツールの振る舞いは変わらない）

## 承認していただく事項

1. `docs/readme-five-roles` を `main` に取り込む
2. 人間が示したスライドで空欄だった「運用の参照先」の置き換え先を、「Git の main ブランチの YAML（ネットワークのあるべき状態）」とし、Oh My Params が担うことを「その YAML を、パラメータシート・構成図・ガイドとして読めるようにする。実機と一致するのは、`terraform plan` の差分がゼロのとき」とする案

## 報告

1. 変更内容：README の「なぜ作ったか」（英語版は「Why Oh My Params?」）の節に、「パラメータシートが担ってきた 5 つの役割」（英語版は「Five jobs the spreadsheet used to do」）の表を加えた。役割ごとに、これまで、NaC での置き換え、Oh My Params が担うことを並べた。2026-12-07 に人間が示した 2 枚のスライドの観点による（タスク：なし）
2. 確認方法と結果：
   - 表の行（見出しと 5 行）と列の数が、日本語版と英語版で揃っていることを確かめた
   - 「試験の正解」に書いた nac-test が実在すること（`netascode/nac-test`、Robot Framework と pyATS の試験を動かす CLI、アーカイブされていない）を GitHub の API で確かめた
   - Oh My Params が担うことに書いた機能（プルリクエストへの書き込み、Excel の生成物の表示と識別子）は、README の既存の説明と `examples/pr-review.yml` にあるもの
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：GitHub での表示を見ていない。nac-test を、このプロジェクトでは使っていない（NaC の利用者が使う道具として挙げた）
