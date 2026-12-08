# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: データの形を型で書き、CI で確かめる

  # test: tests/run.js "typecheck: the checked modules and the shared types are in place"
  @AC-9-1
  シナリオ: 対象のモジュールに型の検査が掛かっている
    ならば 対象の 5 つのモジュールの先頭に // @ts-check があり、データの形は types/omp.d.ts の 1 か所で定義されている

  # manual: ブランチで、対象のモジュールの型をわざと誤らせて push し、CI の型の検査の job が落ちることを確かめる（元に戻す）。CI の画面で、job の権限が contents: read だけであることを確かめる
  # result: 2026-12-08 確認済み（コミット e404384）。main の push の実行 48017721494 で typecheck の job が成功。試作のプルリクエスト #1（a47957d。戻り値の型をわざと誤らせたもの）の実行 48018248200 で、typecheck が失敗し test は成功した。権限はワークフローの contents: read のまま（job に permissions は無い）。プルリクエストは取り込まずに閉じ、ブランチは消した
  @AC-9-2
  シナリオ: 型の誤りで CI が落ちる
    もし 型の誤りがある
    ならば CI の型の検査の job が失敗する

  # test: tests/run.js "typecheck: the tool stays out of the distribution and npm test"
  @AC-9-3 @AC-9-4
  シナリオ: 配布物と事前チェックを変えない
    ならば TypeScript は devDependencies にだけあり、版が固定され、package-lock.json がある
    かつ npm test のスクリプトと、build.py が読むファイルに、型の検査の道具が入っていない

  # test: tests/run.js（既存のすべての試験）と tests/smoke.js
  @AC-9-5
  シナリオ: 振る舞いが変わらない
    ならば 既存の試験と smoke がすべて通る
