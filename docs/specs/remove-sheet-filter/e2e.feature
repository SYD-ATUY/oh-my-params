# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"
# 要件の受け入れ基準が無い変更なので、タグは付けない

機能: シートの絞り込みの欄をやめ、列ごとのフィルタにまとめる

  # test: tests/run.js "view: a child link filters the child sheet by its parent columns"
  シナリオ: 子の件数のリンクから、親の値で絞り込む
    前提 見本データの Bridge Domain の行
    もし その子のシートのフィルタを作る
    ならば 子のシートの見出しの列に、親の行の値が完全一致で掛かり、その親の子の行だけが残る
    かつ 名前が前方で一致する別の親（BD-WEB と BD-WEB2 のような）の子は残らない

  # test: tests/run.js "view: a diagram box filters its sheet by tenant and name"
  シナリオ: 論理構成図の箱から、テナントと名前で絞り込む
    ならば tenant と name の列に完全一致で掛かり、同じ名前のものはすべて残る

  # test: tests/run.js "build: the sheet filter box is gone"
  シナリオ: 絞り込みの欄が無い
    ならば 画面の HTML に絞り込みの欄が無く、その文言も英訳の表に無い

  # manual: ビルドした HTML を ?demo で開き、絞り込みの欄が無いこと、Bridge Domain の subnets の件数を押すと Subnet のシートで tenant と bridge_domain の ▼ が掛かった表示になること、図の箱を押すと tenant と name の ▼ が掛かること、「列の絞り込みを解除」で外れることを確かめる
  シナリオ: 画面で列ごとのフィルタに移る
    ならば 欄が無く、リンクと図の箱から移ると、列ごとのフィルタが掛かって見え、外せる
