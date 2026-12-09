# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: nac-aci が YAML から読まない属性を、シートの列にしない

  # test: tests/run.js "catalog: attributes nac-aci never reads from YAML are marked unread"
  @AC-11-2 @AC-11-3
  シナリオ: 読まない属性に印が付き、読む属性には付かない
    ならば EPG のサブネットの primary_ip、VXLAN の L3Out のノードの router_id_as_loopback、BGP Route Reflector の pod_id などに unread の印がある
    かつ Fault Severity の initial_severity、Static Route の Next Hop の type には印が無い（2 つのカタログの両方で）

  # test: tests/run.js "sheets: unread attributes get no default column and are reported when written"
  @AC-11-1 @AC-11-4 @AC-11-5
  シナリオ: 読まない属性は列にせず、書かれていれば知らせる
    前提 Physical Domain と、L3Out のノードとインターフェースがある試験データ（見本データ）
    もし シートを作る
    ならば Physical Domain の allocation、L3Out のインターフェースの forged_transmit の列が無い
    かつ Physical Domain に allocation を書いた行があれば、データモデルに無い属性として確認事項に出て、書いた値はシートに出る
    かつ L3Out のノードの pod_id の既定値は、今のとおり 1

  # manual: ?demo で、Physical Domain のシートに allocation の列が無いこと、L3Out / Node Profile / Interface Profile / Interface のシートに forged_transmit・mac_change・promiscous_mode の列が無いことを確かめる
  # result: 2026-12-09 確認済み（コミット f0803ac）。人間が ?demo で、Physical Domain のシートに allocation の列が無いこと、L3Out / Node Profile / Interface Profile / Interface のシートに forged_transmit・mac_change・promiscous_mode の列が無いことを確かめた
  @AC-11-1
  シナリオ: 画面で偽の列が無い
    ならば Physical Domain と L3Out のインターフェースのシートに、偽の列が無い
