# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 同梱の js-yaml の既知の脆弱性を直す

  # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js が、先頭の表記の 1 行と、除いた source map の行のほかは npm の dist/js-yaml.min.js と同じであること、先頭の表記が 4.3.3 であることを確かめる
  # result: 2026-12-07 確認済み（コミット aa079de）。tarball の sha512 が npm の値と一致し、vendor/js-yaml.min.js は先頭の表記の 1 行と除いた source map の行のほかは npm の dist/js-yaml.min.js と同じ（diff）。NOTICE の表記は 4.3.3
  @AC-4-1 @AC-4-3
  シナリオ: 修正版を同梱する
    もし js-yaml を 4.3.3 にする
    ならば vendor/js-yaml.min.js は、先頭の版とライセンスの表記と、除いた source map の行のほかは、npm の js-yaml の 4.3.3 の dist/js-yaml.min.js と同じである
    かつ NOTICE の版の表記は 4.3.3 である

  # test: tests/run.js（"yaml:" で始まる試験と "provenance:" の試験を含む全体）と tests/smoke.js
  @AC-4-2
  シナリオ: YAML の読み方は変わらない
    もし js-yaml を 4.3.3 にする
    ならば 今の単体試験と、公式の nac-aci の例の smoke test がすべて通る

  # test: tests/run.js "yaml: large legitimate merges load"
  @AC-4-4
  シナリオ: 正当な大きい取り込みは読める
    前提 20 個のキーのテンプレートを、5000 個の要素が << で取り込む YAML がある
    もし その YAML を読む
    ならば 読み込みは成功し、すべての要素にテンプレートのキーがある

  # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"
  @AC-4-1
  シナリオ: マージキーの連鎖で止まらない
    前提 マージキーを大量に連ねた YAML がある
    もし その YAML を読む
    ならば 読み込みは、1 秒以内に誤りとして終わる
