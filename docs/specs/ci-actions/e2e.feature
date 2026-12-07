# Status: Approved
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: CI のアクションの更新
  ワークフローの振る舞いを変えずに、アクションを Node.js 24 で動く版にする

  # manual: main に push し、Actions の画面で ci の実行が成功し、注記に Node.js 20 の廃止の注意がないことを確かめる
  # result: 2026-12-07 確認済み（コミット 80f7053）。実行 47730350228 で npm test、smoke test、ビルド、成果物のアップロードが成功し、注記は出なかった
  @AC-2-1 @AC-2-2
  シナリオ: 試験とビルド
    もし main に push する
    ならば ci の npm test、smoke test、ビルド、成果物のアップロードが成功する
    かつ Node.js 20 の廃止の注意が出ない

  # manual: main に push し、Actions の画面で pages の実行が成功し、デモのページが開けることを確かめる
  # result: 2026-12-07 確認済み（コミット 80f7053）。実行 47730350265 で公開前の検査を通り、デモが公開された（HTTP 200）。注記は出なかった
  @AC-2-1 @AC-2-2
  シナリオ: デモの公開
    前提 secret PUBLIC_DENYLIST が設定されている
    もし main に push する
    ならば pages の公開前の検査を通り、デモが公開される
    かつ Node.js 20 の廃止の注意が出ない

  # manual: 次のリリースで、人間がタグ v<版> を push し、リリースに HTML が添付されることを確かめる
  # result: 2026-12-07 確認済み（コミット 0f9c2d2、タグ v2.0.0）。実行 47759583414 で、公開前の検査を通り、リリースに oh-my-params.html が添付された
  @AC-2-2
  シナリオ: リリース
    もし タグ v<版> を push する
    ならば ci の公開前の検査を通り、リリースに dist/oh-my-params.html が添付される

  # manual: nac-aci の新しい版が出て catalog-update が動いたときに、プルリクエストが作られることを確かめる
  @AC-2-2
  シナリオ: カタログの更新
    前提 nac-aci に、カタログのない新しい版がある
    もし catalog-update が動く
    ならば 新しいカタログのプルリクエストが作られる
