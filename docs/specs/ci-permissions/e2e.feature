# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: CI の権限を最小にする

  # manual: ci.yml を読み、全体が contents: read で、contents: write が release の job にだけあることを確かめる。main への push の実行で、test の job の権限（Set up job のログの GITHUB_TOKEN Permissions）が Contents: read であることを確かめる
  @AC-3-1
  シナリオ: 書き込みの権限はリリースの job だけ
    もし main に push する
    ならば test の job は書き込みの権限を持たない

  # manual: 次のリリースで、人間がタグ v<版> を push し、release の job が公開前の検査を通ってから HTML を添付することを確かめる
  @AC-3-2 @AC-3-3
  シナリオ: リリース
    もし タグ v<版> を push する
    ならば release の job が公開前の検査を通り、test の job で作った HTML をリリースに添付する
