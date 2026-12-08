# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 参照の表に無い関係を、すべて分けて足す

  # test: tests/run.js "references: a reference by several names reaches the row they name together"
  @AC-10-1
  シナリオ: 組の参照が参照先の行に当たる
    前提 AAEP の EPG（tenant・application_profile・endpoint_group）と、Contract の master（tenant と AP を書かない）がある試験データ
    ならば それぞれの組の参照が、名前のそろった EPG の行に当たる
    かつ 名前が 1 つでも違えば当たらない

  # test: tests/run.js "references: every candidate is in the table or excluded with a reason"
  @AC-10-2
  シナリオ: 候補をすべて分けている
    ならば 候補は、どれも参照の表か対象外の一覧にあり、まだ分けていない候補は 0 件

  # test: tests/run.js "refs: every reference in the table shows up as an impact"
  @AC-10-3 @AC-10-5
  シナリオ: 足した参照が影響範囲に出る
    前提 足した参照のそれぞれを使う試験データ
    ならば 参照先の影響範囲に、参照元が出る

  # test: tests/run.js "references: added references are not used to report broken references"
  @AC-10-4
  シナリオ: 足した参照で参照切れを指摘しない
    前提 足した参照の参照先が無い試験データ
    ならば 参照切れの確認事項に出ない

  # manual: リポジトリの tests/fixtures/references のフォルダを画面に読み込み（見本データ ?demo には組の参照を使う要素が無い。2026-12-09 に直した）、AAEP の EPG の行の参照先、参照先の EPG の行の影響範囲、AAEP / Endpoint Group のシートの EPG のリンクを、日本語と英語の画面で確かめる
  @AC-10-3
  シナリオ: 画面で組の参照が出る
    ならば 参照先の欄・影響範囲・シートのリンクに、組の参照が出る
