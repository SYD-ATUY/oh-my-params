# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 秘密の値と、公開の安全性を試験で見張る

  # test: tests/run.js "secrets: provenance hides YAML lines that contain a secret"
  @AC-5-1
  シナリオ: 秘密の値を含む行は、出どころの欄に出さない
    前提 見本データを、伏せ字を有効にして読み込む
    もし BGP の peer の password のセルの出どころを求める
    ならば ファイル名と行番号が示される
    かつ YAML の行は示されない
    もし 同じ行の remote_as のセルの出どころを求める
    ならば YAML の行は示されない
    もし 秘密の属性を含まない行のセルの出どころを求める
    ならば YAML の行が示される

  # test: tests/run.js "secrets: key ids and public keys are not masked"
  @AC-5-2
  シナリオ: 秘密ではない属性は伏せない
    前提 auth_key_id、ssh_public_key、hash_key、タグの key、MCP の key、auth_key、password を持つデータがある
    もし 伏せ字を有効にしてシートを作る
    ならば auth_key_id、ssh_public_key、hash_key、タグの key は値のまま示され、MCP の key、auth_key、password は伏せられる

  # test: tests/test_check_public.py "test_secret_judgement_matches_viewer"
  @AC-5-2
  シナリオ: 公開前の検査も同じ判定で動く
    前提 auth_key_id、ssh_public_key、hash_key、タグの key に見本でない値を書いた NaC のデータがある
    もし 公開前の検査を実行する
    ならば それらは指摘されない
    かつ MCP の key に見本でない値を書くと指摘される

  # test: tests/run.js "secrets: sample secrets appear in no output"
  @AC-5-3
  シナリオ: 見本の秘密の値は、どの出力にも出ない
    前提 見本データと、秘密の値を変えた変更想定のデータがある
    もし 伏せ字を有効にして、シート、Excel、CLI の Markdown と HTML のレポート、出どころの一覧を作る
    ならば どれにも sample-not-a-real- で始まる値が現れない

  # test: tests/run.js "secrets: a change of a secret value is shown without the value"
  @AC-5-6 @AC-5-3
  シナリオ: 秘密の値だけの変更も、値を出さずに差分に示す
    前提 見本データと、BGP の peer の password の値だけを変えた変更想定のデータがある
    もし 伏せ字を有効にして、差分（シートの比較、CLI の Markdown と HTML のレポート）を作る
    ならば password の変更が示される
    かつ 変更前も変更後も ******** で、元の値はどこにも出ない

  # test: tests/run.js "xlsx: values starting with = + - @ are written as text"
  @AC-5-4
  シナリオ: 数式のように見える値も、文字列として書く
    前提 =1+1、+1、-1、@SUM(A1) を値に持つデータがある
    もし Excel を書き出して読み戻す
    ならば それらのセルは文字列で、数式ではない

  # manual: 上の Excel を Excel で開き、セルが計算されずに文字として表示されることを確かめる
  # result: 2026-12-07 確認済み（版 2.0.1、コミット dd76e08）。人間が Excel で開き、4 つの値が計算されずに文字のまま表示された
  @AC-5-4
  シナリオ: Excel で開いても計算されない
    前提 上の試験で書き出した Excel がある
    もし Excel で開く
    ならば セルは計算されず、書かれた文字のまま表示される

  # test: tests/run.js "privacy: no network APIs or external resources in the viewer and vendor code"
  @AC-5-5
  シナリオ: 外部と通信するコードがない
    もし 画面のコード、スタイル、同梱のライブラリを検査する
    ならば 外部と通信する API と、外部の資源を自動で読み込む書き方は見つからない
