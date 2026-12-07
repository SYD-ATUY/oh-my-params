# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 影響範囲で、出ていない関係があることを伝え、網羅を広げる

  # manual: 見本データで Bridge Domain の行を押し、行の詳細の欄の最後に注意書きが出ることを、日本語と英語の画面で確かめる
  @AC-6-1
  シナリオ: 影響範囲の欄に、表にない関係があることを常に示す
    もし 行を押して、参照先と影響範囲の欄を開く
    ならば 件数にかかわらず、参照の表と推定の関係だけを示している旨の注意書きが出る

  # test: tests/run.js "refs: reference-like attributes not in the table match the recorded list"
  @AC-6-2
  シナリオ: 参照らしいのに表にない属性の一覧を見張る
    前提 tests/reference-candidates.txt に、今の一覧がある
    もし 最新のカタログから一覧を作る
    ならば 基準のファイルと同じである
    かつ 違えば、増えたものと減ったものの名前が示されて、試験が失敗する

  # test: tests/run.js "refs: every reference in the table shows up as an impact"
  @AC-6-3
  シナリオ: 参照の表の各関係が、影響範囲に出る
    前提 見本データと、tests/fixtures/references の試験データがある
    もし 参照の表の各関係について、参照先の行から影響範囲を引く
    ならば どの関係でも、参照している行が 1 件以上出る
