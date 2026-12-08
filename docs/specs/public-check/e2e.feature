# Status: In Review
# language: ja
# 注記の形（PROJECT.md 8 節の案）：@AC-<節>-<番号> のタグと、直前の行の "# test:" または "# manual:"

機能: 公開する内容の検査
  公開する前に、企業や現場に固有の情報がリポジトリ、履歴、配布物に入っていないことを確かめる

  # test: tests/test_check_public.py "test_secret_value_in_nac_yaml"
  @AC-1-1 @AC-1-10
  シナリオ: NaC のデータに書いた秘密の値を見つける
    前提 最上位に apic を持つ YAML に "password: real-looking-value" がある
    もし 検査を実行する
    ならば 属性の名前と行が指摘される
    かつ 出力に "real-looking-value" が含まれない
    かつ 終了コードは 1 である

  # test: tests/test_check_public.py "test_secret_allowed_forms"
  @AC-1-1
  シナリオ: タグと見本の文字列は秘密の値として扱わない
    前提 秘密の属性の値が "!env X"、"!vault X"、"sample-not-a-real-x" のいずれかで、リストの要素にも同じ形がある
    もし 検査を実行する
    ならば 指摘はない

  # test: tests/test_check_public.py "test_secret_paths_from_overrides"
  @AC-1-1
  シナリオ: overrides.yaml の paths で指定した属性も秘密として扱う
    前提 fabric_policies.pod_policies.snmp_policies.communities に、タグでない文字列がある
    もし 検査を実行する
    ならば その行が指摘される

  # test: tests/test_check_public.py "test_unparsable_nac_yaml"
  @AC-1-1
  シナリオ: 読めない YAML は飛ばさずに指摘する
    前提 最上位に apic を持つが、構文の誤りがある YAML がある
    もし 検査を実行する
    ならば そのファイルが指摘される

  # test: tests/test_check_public.py "test_private_key_and_tokens"
  @AC-1-2 @AC-1-10
  シナリオ: 秘密鍵とアクセストークンを見つける
    前提 テキストファイルに、秘密鍵のブロックと、GitHub・AWS・Slack の形のトークンがある
    もし 検査を実行する
    ならば それぞれの行が種類とともに指摘される
    かつ 出力にトークンそのものが含まれない

  # test: tests/test_check_public.py "test_ipv6"
  @AC-1-3
  シナリオ: 公開の IPv6 アドレスを見つける
    前提 2001:db8::1、fd00::1、fe80::1、::1、ff02::1 と、公開のアドレスがある
    もし 検査を実行する
    ならば 公開のアドレスだけが指摘される

  # test: tests/test_check_public.py "test_serial_number"
  @AC-1-4
  シナリオ: 見本でないシリアル番号を見つける
    前提 NaC のデータに "serial_number: SAMPLE0101" と "serial_number: FDO12345678" がある
    もし 検査を実行する
    ならば FDO12345678 の行だけが指摘される

  # test: tests/test_check_public.py "test_png_metadata"
  @AC-1-5
  シナリオ: 画像のメタデータを見つける
    前提 tEXt のチャンクを持つ PNG と、持たない PNG がある
    もし 検査を実行する
    ならば tEXt を持つ PNG だけが指摘される

  # test: tests/test_check_public.py "test_binary_not_checked"
  @AC-1-5
  シナリオ: 検査できないファイルを未検査として示す
    前提 UTF-8 として読めない PNG 以外のファイルがある
    もし 検査を実行する
    ならば そのファイルが「未検査」として示される
    かつ それだけでは終了コードは 0 である

  # test: tests/test_check_public.py "test_history"
  @AC-1-6
  シナリオ: 履歴にだけ残っている情報を見つける
    前提 一時的なリポジトリで、禁止語を含むファイルをコミットし、次のコミットで消した
    かつ 別のコミットのメッセージと作者のメールアドレスに、公開してはならないものがある
    もし 履歴の検査を実行する
    ならば 消したファイルの指摘に、そのコミットが示される
    かつ コミットのメッセージと作者のメールアドレスが指摘される
    かつ 作者のメールアドレスそのものは出力されない

  # test: tests/test_check_public.py "test_history_allowlist"
  @AC-1-11
  シナリオ: 履歴に残った架空の例を、許可リストで許す
    前提 一時的なリポジトリで、公開のアドレスと禁止語を同じ行に含むファイルをコミットし、次のコミットで消した
    かつ 許可リストに、その版のファイルとその行と理由がある
    かつ 許可リストに、履歴にない版のファイルの項目がある
    もし 履歴の検査を実行する
    ならば アドレスの指摘は許可され、件数が示される
    かつ 禁止語の指摘は残る
    かつ 履歴にない項目が指摘される

  # test: tests/test_check_public.py "test_allowlist_format"
  @AC-1-11
  シナリオ: 書式の誤った許可リストでは検査しない
    前提 許可リストに、理由のない項目がある
    もし 履歴の検査を実行する
    ならば 終了コードは 2 である

  # test: tests/test_check_public.py "test_denylist_from_env"
  @AC-1-7 @AC-1-10
  シナリオ: 環境変数の禁止語で検査する
    前提 .public-denylist がなく、OMP_PUBLIC_DENYLIST に 2 語がある
    もし 検査を実行する
    ならば 2 語のどちらを含む行も指摘される
    かつ 出力に禁止語そのものが含まれない

  # test: tests/test_check_public.py "test_require_denylist"
  @AC-1-8
  シナリオ: 禁止語がないまま公開の検査をしない
    前提 .public-denylist も OMP_PUBLIC_DENYLIST もない
    もし 禁止語を必須にして検査を実行する
    ならば 終了コードは 2 である

  # manual: PUBLIC_DENYLIST を設定しない状態と設定した状態で pages.yml を実行し、前者ではデプロイの前に失敗し、後者では公開されることを Actions の画面で確かめる
  # result: 2026-12-07 確認済み（コミット c30a98f）。設定しない状態：実行 47728170558 で検査が終了コード 2、デプロイまで進まなかった。設定した状態：実行 47728476403 で検査を通り公開された（1 回目はデプロイの手順が GitHub 側の成果物の取得で失敗し、再実行で成功）
  @AC-1-9
  シナリオ: 検査を通らなければ公開しない
    前提 GitHub の secret PUBLIC_DENYLIST が設定されていない
    もし main に push する
    ならば pages.yml はデプロイの前に失敗する

  # test: tests/test_check_public.py "test_mail_package_version"
  # 要件 1 節より前からあるメールアドレスの検査の修正なので、受け入れ基準のタグは付けない
  シナリオ: パッケージ名と版をメールアドレスとみなさない
    前提 "js-yaml＠4.3.3" と "exceljs＠4.4.0" と "user＠corp.example.co.jp" を書いたファイル
    もし 公開の検査をする
    ならば "user＠corp.example.co.jp" だけをメールアドレスとして指摘する
