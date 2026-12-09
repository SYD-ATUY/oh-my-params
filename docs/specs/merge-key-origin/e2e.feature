# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
# 要件の受け入れ基準が無い変更なので、タグは付けない

機能: マージキーで取り込んだ値の出どころを示す

  # test: tests/run.js "yaml: values brought in by a merge key point to the anchor's lines"
  シナリオ: マージキーの値の出どころ
    前提 アンカーを付けた BD と、マージキーでそれを取り込んで一部を書き換えた BD
    ならば 取り込んだ値の出どころはアンカーの行、書き換えた値の出どころは書き換えた行
    かつ 複数のマップを並べたときは、先のマップの行

  # test: tests/run.js "secrets: provenance hides YAML lines that contain a secret"
  シナリオ: 秘密の値の行は今のとおり示さない
    前提 アンカーの行に秘密の値がある
    ならば その値を押しても、行の中身は示さない

  # manual: マージキーを使った YAML を画面に読み込み、取り込んだ値のセルを押して、出どころの欄にアンカーの行が出ることを確かめる
  シナリオ: 画面で出どころが出る
    ならば 取り込んだ値の出どころの欄に、アンカーの行が出る
