# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: CI の権限を最小にする

  # manual: ci.yml を読み、全体が contents: read で、contents: write が release の job にだけあることを確かめる。main への push の実行で、test の job の権限（Set up job のログの GITHUB_TOKEN Permissions）が Contents: read であることを確かめる
  # result: 2026-12-07 確認済み（コミット 52f2f4d ほか）。実行 47743711540 の test の job の権限は Contents: read と Metadata: read。release の job はタグのときだけ動き、main への push ではスキップされた
  @AC-3-1
  シナリオ: 書き込みの権限はリリースの job だけ
    もし main に push する
    ならば test の job は書き込みの権限を持たない

  # manual: 次のリリースで、人間がタグ v<版> を push し、release の job が公開前の検査を通ってから HTML を添付することを確かめる
  # result: 2026-12-07 確認済み（コミット 0f9c2d2、タグ v2.0.0）。実行 47759583414 で、release の job（権限は Contents: write、persist-credentials: false）が公開前の検査を通ってから、test の job の成果物（SHA-256 が一致）をリリースに添付した
  @AC-3-2 @AC-3-3
  シナリオ: リリース
    もし タグ v<版> を push する
    ならば release の job が公開前の検査を通り、test の job で作った HTML をリリースに添付する
