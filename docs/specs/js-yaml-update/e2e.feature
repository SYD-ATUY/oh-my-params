# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 同梱の js-yaml の既知の脆弱性を直す

  # manual: npm のパッケージの完全性のハッシュを確かめ、vendor/js-yaml.min.js の先頭の版の表記が 4.3.3 であることを確かめる
  @AC-4-1 @AC-4-3
  シナリオ: 修正版を同梱する
    もし js-yaml を 4.3.3 にする
    ならば vendor/js-yaml.min.js は npm の js-yaml の 4.3.3 の dist/js-yaml.min.js と同じである
    かつ NOTICE の版の表記は 4.3.3 である

  # test: tests/run.js（"yaml:" で始まる試験と "provenance:" の試験を含む全体）と tests/smoke.js
  @AC-4-2
  シナリオ: YAML の読み方は変わらない
    もし js-yaml を 4.3.3 にする
    ならば 今の単体試験と、公式の nac-aci の例の smoke test がすべて通る

  # test: tests/run.js "yaml: very deep merge chains are rejected instead of hanging"（タスクで加える）
  @AC-4-1
  シナリオ: マージキーの連鎖で止まらない
    前提 マージキーを大量に連ねた YAML がある
    もし その YAML を読む
    ならば 読み込みは、長く止まらずに、誤りとして終わる
