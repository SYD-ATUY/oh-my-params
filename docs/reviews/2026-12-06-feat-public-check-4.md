Status: In Review

# feat/public-check-4

- 承認の対象：`5a1e2ae`（`feat/public-check-4`。`212caf1` と `5a1e2ae` の 2 コミット）
- 変更の区分：重要（理由：公開の検査 `tests/check_public.py` の振る舞いを変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/public-check-4` を `main` に取り込む
2. 承認済みの `docs/specs/public-check/mock.md` の、意味を変えない修正（`AGENTS.md` 2.5。文書の再承認なしに、この記録の承認で直す）。モックに例として書いた公開の IPv6 アドレスを、新しい検査が指摘するため、置き字にした：

   ```diff
   -docs/notes.md:41: public IPv6 address <例の公開アドレス。この記録が検査に引っかかるため書かない> (use 2001:db8::/32)
   +docs/notes.md:41: public IPv6 address <address> (use 2001:db8::/32)
   ```

3. spec に書いていなかった次の扱いを、spec の解釈として認める（認めない場合は spec の変更として扱う）：
   - 値の入ったグループが 1 つ以下のもの（`::`、`::2`）は、IPv6 のアドレスとして扱わない。コードの `x[::2]` などと区別できないため。この形の公開のアドレス（`2400::` のような、グループが 1 つだけのもの）は見逃す。許す範囲の `::` と `::1` は、もともと指摘しない

## 報告

1. 変更内容（タスク：`docs/specs/public-check/tasks.md` の 4）：
   - `tests/check_public.py`：すべてのテキストファイルで、IPv6 のアドレスを検査する
     - 許す範囲は、文書用（`2001:db8::/32`）、ユニークローカル（`fc00::/7`）、リンクローカル（`fe80::/10`）、ループバック、マルチキャスト（`ff00::/8`）、未指定
     - 候補を正規表現で広めに拾い、Python の `ipaddress` で確かめる
     - IPv4 と同じく、指摘にはアドレスを出す（spec のとおり。取り違えの検出のためで、秘密ではない）
   - `tests/test_check_public.py`：2 件を加えた（26 件）。そのうち 1 件は、`std::vector`、時刻、MAC アドレス、`x[::2]` を指摘しないことを確かめる
   - `docs/specs/public-check/mock.md`：承認していただく事項の 2
2. 確認方法と結果：
   - 試験を先に書き、`test_ipv6` が失敗することを確かめてから実装した
   - 実装した直後のリポジトリ全体の検査で、2 件の指摘が出た。どちらも直してある：
     - `mock.md` の例のアドレス（事項 2）
     - 試験のコードの中で組み立てた文字列の断片（アドレスの後半だけを引用符で囲んだもの）。分け方を変えた
   - `npm test`：`tests/run.js` 197 件成功、`tests/test_check_public.py` 26 件成功、リポジトリ全体の `check_public` 指摘 0 件
   - `python3 build.py`：成功（PyYAML は scratchpad の仮想環境のもの）
3. 動作を検証していない部分：
   - このタスクで実施したシナリオ：`test_ipv6`（AC-1-3）
   - 未実施のシナリオ：
     - `test_png_metadata`、`test_binary_not_checked`（AC-1-5）
     - `test_history`（AC-1-6）
     - `test_denylist_from_env`（AC-1-7）
     - `test_require_denylist`（AC-1-8）
     - 手動：検査を通らなければ公開しない（AC-1-9）
   - 前提 A1〜A5 は未確認（A6 は `feat/public-check-2` で試験により確かめた）
   - IPv4 を埋め込んだ IPv6 の書き方（`::ffff:192.0.2.1` など）は、候補として拾わない。IPv4 の部分は、IPv4 の検査が見る
   - CI で `tests/test_check_public.py` は、まだ実行されない（タスク 8）
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2 と 3
5. Output 文書の再生成：不要（Output 文書はまだない）
