# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 既定値の確かさを区別して示す（出どころと版）

  # test: tests/run.js "defaults: cells keep where a default comes from"
  @AC-7-1
  シナリオ: 既定値のセルに出どころが残る
    前提 見本データ（defaults.nac.yaml で Static Port の deployment_immediacy を設定している）
    もし シートを作る
    ならば Static Port の deployment_immediacy のセルの出どころは defaults.nac.yaml
    かつ Bridge Domain の unicast_routing のセルの出どころは同梱のカタログ

  # test: tests/run.js "defaults: the version state decides the notice"
  @AC-7-1
  シナリオ: 版の状態を決める
    もし 利用者の版、カタログの版、モジュールの defaults.yaml の有無を与える
    ならば 版が同じか defaults.yaml があれば matched、版が違えば mismatch、版が分からなければ unknown

  # test: tests/run.js "xlsx: defaults.nac.yaml values and version notices are marked"
  @AC-7-1 @AC-7-2 @AC-7-3
  シナリオ: Excel で区別する
    前提 見本データ
    もし 版が分からない状態で Excel を書き出して読み戻す
    ならば defaults.nac.yaml の値のセルは青みの灰色の斜体で、メモに出どころがある
    かつ カタログの既定値のセルは今のとおり灰色の斜体で、明示した値は黒
    かつ 表紙、各シートの 2 行目、目次の凡例に、版が分からない旨の注意がある
    かつ 数値のセルは数値のまま

  # manual: 見本データ（?demo）で、Static Port のシートの deployment_immediacy が青みの灰色、ほかの既定値が灰色で見分けられること、凡例が 2 つあること、ヘッダーの版が警告の色で説明が出ること、既定値のセルの出どころの欄の文を、日本語と英語の画面で確かめる。Excel を出力して開き、同じことを確かめる（印刷のプレビューでも見分けられるか）
  # result: 2026-12-07 確認済み（コミット 65ff0b5（画面と b2b.xlsx）、1ec4935（p.xlsx））。人間が日本語の画面と Excel で見た。英語の画面と印刷のプレビューは未確認
  @AC-7-2 @AC-7-3
  シナリオ: 画面と Excel で見分けられる
    前提 見本データ（版を読み取る Terraform のファイルはない）
    もし 画面と Excel を見る
    ならば defaults.nac.yaml の値と、モジュールの既定値と、明示した値を見分けられる
    かつ 版が分からないことが、画面と Excel の両方で分かる
