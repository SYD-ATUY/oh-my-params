# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
# 要件の受け入れ基準が無い変更なので、タグは付けない（振る舞いを変えないことを確かめる）

機能: 画面の判断の処理を、DOM を使わない関数に移す

  # test: tests/run.js "view: rows are filtered by changes and column values"
  シナリオ: 行の絞り込み
    もし 変更のある行だけ、文字、列の値で絞り込む
    ならば 今までと同じ行が残る（改行で区切られた値、空のセル、大文字と小文字を含む）

  # test: tests/run.js "view: column values are counted and ordered like Excel"
  シナリオ: 列の値の一覧
    ならば 値ごとの行数が出て、数字は数として並び、空白は最後

  # test: tests/run.js "view: search finds row names and values, not defaults"
  シナリオ: 全シートの検索
    ならば 行の名前と値で見つかり、見出しの列と既定値のセルでは見つからず、上限を超えた件数も数える

  # test: tests/run.js "view: the view falls back to the first tab, group and sheet that exist"
  シナリオ: タブとシートの選び直し
    ならば 選んでいたものが無くなったら、順番どおりで最初にあるものを選ぶ

  # test: tests/run.js "view: a reference goes to the same tenant first, then common"
  シナリオ: 参照先の行
    ならば 同じテナント、common、テナントを問わない、の順に探す

  # test: tests/run.js "view: reference columns follow the reference table"
  シナリオ: 参照の列
    ならば 参照の表の参照元の列だけが、参照先のパスと一緒に返る

  # manual: ビルドした HTML を ?demo で開き、文字の絞り込み、列の絞り込み（▼）、変更だけ（比較中）、全シートの検索、タブとグループの切り替え、参照の値を押して参照先へ移る、を移す前の版（main）と並べて操作し、同じ結果になることを確かめる
  # result: 2026-12-08 確認済み（コミット ddf0102。移す前は 54c4544 の内容）。人間が 6 つの操作を並べて行い、同じ結果だった。シートの絞り込みの欄は、子の件数のセル（画面は要約、値は件数）で引っかからないことがあると分かった（移す前からの振る舞い）。欄は docs/specs/remove-sheet-filter でやめた
  シナリオ: 画面で今までどおり動く
    もし 移した後の画面で、絞り込み・検索・タブの切り替え・参照先への移動をする
    ならば 移す前と同じ結果になる
