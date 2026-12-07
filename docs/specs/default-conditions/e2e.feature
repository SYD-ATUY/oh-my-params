# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 条件によって使われない既定値を区別して示す

  # test: tests/run.js "default conditions: a default is left out when its condition is not met"
  @AC-7-1
  シナリオ: 条件に合わないときは既定値を出さない
    前提 type を書かない Data Plane Policing と、type が 2R3C のものがある
    もし シートを作る
    ならば 前者の peak_rate は空で、後者の peak_rate は既定値
    かつ defaults.nac.yaml で type を 2R3C にしても、前者の peak_rate は空（書いた値だけを見る）
    かつ sla_type を書かない IP SLA の http_uri は空で、sla_type が http のものは既定値

  # test: tests/run.js "default conditions: inherited defaults are marked"
  @AC-7-1 @AC-7-2
  シナリオ: 別の要素の値が先に使われる既定値に印を付ける
    前提 allocation を書かない VMware VMM ドメインがある
    もし シートを作り、Excel を書き出して読み戻す
    ならば allocation のセルは琥珀色の斜体で、メモに先に使われる値がある
    かつ 凡例に琥珀色の行がある

  # test: tests/run.js "default conditions: L3Out pod_id replaces the pod column"
  @AC-7-1
  シナリオ: L3Out の pod の列を pod_id にまとめる
    前提 pod_id を書いたノードと、書かないノードがある L3Out
    もし シートを作る
    ならば pod の列は無い
    かつ pod_id を書かないノードの pod_id は既定値 1 で、種類 2 の印がある

  # test: tests/run.js "default conditions: every candidate from the module is listed"
  @AC-7-1
  シナリオ: 候補の一覧に漏れがない
    前提 nac-aci の .tf から抜き出した候補の一覧
    ならば どの候補も、default_conditions、default_inherited、対象外の一覧のどれかに載っている

  # manual: 見本データ（?demo）と Excel で、琥珀色が灰色・青みの灰色・橙色と見分けられること、凡例、ポインタを乗せたときの説明、出どころの欄の文を、日本語と英語で確かめる
  # result: 2026-12-07 確認済み（コミット 65ff0b5）。人間が日本語の画面と Excel で見た。英語の画面と印刷のプレビューは未確認
  @AC-7-2 @AC-7-3
  シナリオ: 画面と Excel で見分けられる
    前提 見本データ
    もし 画面と Excel を見る
    ならば 別の要素の値が先に使われることがある既定値を、ほかの既定値と見分けられる
