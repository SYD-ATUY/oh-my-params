# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 論理構成図に、uSeg EPG・ESG・サービスグラフ・L4-L7 デバイスを描く

  # test: tests/run.js "diagram: uSeg EPGs and ESGs are drawn in the EPG column"
  @AC-12-1 @AC-12-2
  シナリオ: uSeg EPG と ESG を EPG の列に描く
    前提 uSeg EPG と ESG（EPG セレクタと IP セレクタ）を持つテナントの試験データ
    ならば uSeg EPG は BD の下に、BD と Contract への線付きで描かれる
    かつ ESG は VRF の枠の中に描かれ、選ぶ EPG とセレクタの数が箱の中にあり、Contract への線がある

  # test: tests/run.js "diagram: subjects with filters and service graphs are nested in the contract box"
  @AC-12-3 @AC-12-4
  シナリオ: Contract の中に Subject・Filter・サービスグラフを描く
    ならば Contract の箱の中に Subject の箱があり、方向の設定・逆向きのポート・QoS・Filter（ポート）が書かれている
    かつ サービスグラフの箱が Subject の箱の中にあり、L4-L7 デバイスの名前と種類が書かれている
    かつ 方向別の Subject は、方向ごとの Filter・QoS が書かれ、サービスグラフに方向が付く。定義の無いものには missing の印がある
    かつ Subject・Filter・デバイスが多くても、箱が重ならない

  # test: tests/run.js "diagram: tenants without the new objects are drawn as before"
  @AC-12-5
  シナリオ: 使わないテナントの図は変わらない
    ならば 見本データの図の、Contract の外の箱と線が、今と同じ

  # test: tests/run.js "diff: diagram marks cover uSeg EPGs, ESGs and service graphs"
  @AC-12-6
  シナリオ: 比較の印
    前提 uSeg EPG・ESG・Subject・サービスグラフのテンプレート・L4-L7 デバイスを変えた変更想定
    ならば それぞれの箱（デバイスはそのサービスグラフの箱）に、変更の印が付く

  # manual: 例の YAML を画面に読み込み、論理構成図で、足した箱の見え方と、箱を押すとシートの行へ移ることを、日本語と英語の画面で確かめる
  # result: 2026-12-09 確認済み（コミット 7a945c1）。人間が試験データ（tests/fixtures/diagram）を画面に読み込み、足した箱からシートの行へ移ること、英語の画面での見え方と状況の行の EPG の内訳を確かめた。日本語の画面（暗いテーマ）の見え方は d29d6e2 で確かめた
  @AC-12-7
  シナリオ: 画面で足した箱からシートへ移る
    ならば uSeg EPG・ESG・Subject・サービスグラフの箱を押すと、そのシートの行へ移る
