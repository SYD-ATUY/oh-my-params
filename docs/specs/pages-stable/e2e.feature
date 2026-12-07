# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: デモの公開を安定させる

  # manual: main に push し、Actions の画面で build と deploy の 2 つの job が動き、build の job の権限（Set up job のログの GITHUB_TOKEN Permissions）に Pages と IdToken がないことを確かめる
  # result: 2026-12-07 確認済み（コミット 01ebb4d）。実行 47786620919 で build と deploy の job が成功し、build の job の権限は Contents: read、Metadata: read、Pages: read だけ。configure-pages は Pages: read で動いた
  @AC-8-1 @AC-8-3
  シナリオ: 公開の権限はデプロイの job だけ
    もし main に push する
    ならば build の job が試験・公開前の検査・ビルドを行い、deploy の job が公開する
    かつ build の job は公開の権限を持たない

  # manual: デプロイの失敗が起きたときに、Actions の画面で、やり直しの手順が動いて公開されたか、3 回とも失敗してワークフローが失敗になったかを確かめる
  @AC-8-2
  シナリオ: デプロイが失敗したら、時間を置いてやり直す
    前提 デプロイの 1 回目が失敗する
    もし 待ってからやり直す
    ならば 2 回目か 3 回目で公開される
    かつ 3 回とも失敗したときは、ワークフローが失敗になる
