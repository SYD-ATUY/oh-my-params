Status: In Review

# docs/readme-sot-section

- 承認の対象：`a33aa66`（`docs/readme-sot-section`。`eef97fa` と `a33aa66` の 2 コミット）
- 変更の区分：軽微（理由：README の言い方だけ。ツールの振る舞いは変わらない）

## 承認していただく事項

1. `docs/readme-sot-section` を `main` に取り込む

## 報告

1. 変更内容：`docs/readme-sot`（冒頭の段落）に続けて、README の「正は YAML」の節を、Git で版管理された YAML が正である言い方に揃えた（2026-12-07 の人間の指示）（タスク：なし）
   - 日本語：見出し「正は YAML、パラメータシートは生成物」→「正は Git の YAML、パラメータシートは生成物」。「変更は YAML に対して行い」→「変更は Git の YAML に対して行い」
   - 英語：見出し「The YAML is the source of truth.」→「The YAML in Git is the source of truth.」。「Change the YAML and generate them again.」→「Change the YAML in Git and generate them again.」
   - 冒頭の段落の 1 文目（`a33aa66`）：「純正の Terraform リソース」と対比すると、NaC が非公式の仕組みのように読めるため、言い換えた。NaC も同じ ACI の Terraform プロバイダー（`aci_rest_managed`）の上で動き、違いは抽象度である（2026-12-07 の人間の指摘）
     - 日本語：「同じ ACI の Terraform プロバイダーを使う場合でも、複雑な MO（管理オブジェクト）構造をリソースとして直接扱うより、NaC の抽象度の高い YAML のほうが、はるかに人間にとって読みやすく整理されています。」
     - 英語：「Even with the same ACI Terraform provider, NaC’s higher-level YAML data model is far easier for humans to read than dealing directly with ACI’s complex Managed Object (MO) hierarchy as individual resources.」
2. 確認方法と結果：`git diff` で、変えたのが 2 ファイルの 2 行ずつであることを確かめた。`npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - GitHub での表示を見ていない
   - 同じ節の、Excel のフッターを説明する行（日本語「正は YAML であること」、英語「the YAML is the source of truth」）は変えていない。Excel が実際に出す文言（`src/xlsx.js`、`src/i18n-en.js`）の説明なので、フッターの文言を変えるときに合わせて変える（フッターの変更は「重要」で、要件と spec から行う）
