Status: In Review

# docs/project-author

- 承認の対象：`815cc66`（`docs/project-author`）
- 変更の区分：重要（理由：開発上の取り決め `PROJECT.md` の変更。`PROJECT.md` 7 節）

## 承認していただく事項

1. `PROJECT.md` 3 節の初回セットアップの作者の設定を、自分の GitHub の noreply アドレスにする変更。`PROJECT.md` の `Status:` を人間が `Approved` に書き換える

## 報告

1. 変更内容（タスク：なし）：
   - 初回セットアップのコマンドを、`<GitHub のユーザー名>` と `<ID>+<GitHub のユーザー名>@users.noreply.github.com` にした
   - `noreply@example.com` のような、だれのものでもないつもりのアドレスを使わないこと、その理由（2026-12-07 の出来事）を書いた
2. 確認方法と結果：
   - 2026-12-07、GitHub の API で、push した 119 個のコミットの作者とコミッターが、`noreply@example.com` を登録している無関係のアカウント（PyGuy2）になっていることを確かめた。このアドレスは、2026-12-06 の履歴の書き換えのときに、エージェントが確かめずに勧めたもの
   - 人間が、144 個のコミットの作者とコミッターを `SYD-ATUY <218013994+SYD-ATUY@users.noreply.github.com>` に書き換え、ルールセットを一時的に止めて force push し、ルールセットを戻した
   - その後、手元と GitHub の全コミットの作者が新しいアドレスであること、ルールセットが `active` であること、`ci`（`test` の job の権限は `Contents: read`、`release` はスキップ）と `pages` が成功したこと、`--history --require-denylist` が 0 件であることを確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
   - このコミットは、新しい作者の設定で作った
3. 動作を検証していない部分：
   - GitHub の Contributors の集計は、2026-12-07 の確認の時点で、まだ PyGuy2 を示していた（集計の作り直しを待っている）
   - 履歴の書き換えで、これまでのレビューの記録の「承認の対象」に書いたコミットのハッシュは、どれも履歴の中のコミットを指さなくなった。ファイルの中身、許可リスト（blob のハッシュ）、マージのコミットに書いた記録のパスは変わらない
6. 範囲外で気づいた改善点：
   - `PROJECT.md` 9 節の取り込みの手順で、記録の「承認の対象」をコミットのハッシュで書いているが、履歴を書き換えると指せなくなる。マージのコミットのメッセージに記録のパスを書いているので、取り込みの追跡はできる

## 差分の全文

```diff
diff --git a/PROJECT.md b/PROJECT.md
index 7c70a05..4f1c7c1 100644
--- a/PROJECT.md
+++ b/PROJECT.md
@@ -1,4 +1,4 @@
-Status: Approved
+Status: In Review
 
 # PROJECT.md
 
@@ -67,7 +67,7 @@ Status: Approved
 
 | 場面 | コマンド | 条件・備考 |
 | --- | --- | --- |
-| 初回セットアップ | `pip install pyyaml`、`ln -s ../../scripts/pre-commit .git/hooks/pre-commit`、`git config user.name "Oh My Params"`、`git config user.email noreply@example.com` | Node.js 18 以上（CI は 22）と Python 3（CI は 3.12）。PyYAML は `build.py`、`catalog/`、`tests/check_public.py` に要る。作者の設定は、このリポジトリだけに対して行い、個人の名前とメールアドレスを履歴に入れない（公開前の検査が、コミットの作者とコミッターのアドレスを指摘する）。worktree ごとにフックが要るかは未確認（フックは共通の `.git/hooks` にあるため、1 回でよいと見込む） |
+| 初回セットアップ | `pip install pyyaml`、`ln -s ../../scripts/pre-commit .git/hooks/pre-commit`、`git config user.name "<GitHub のユーザー名>"`、`git config user.email "<ID>+<GitHub のユーザー名>@users.noreply.github.com"` | Node.js 18 以上（CI は 22）と Python 3（CI は 3.12）。PyYAML は `build.py`、`catalog/`、`tests/check_public.py` に要る。作者の設定は、このリポジトリだけに対して行い、個人のメールアドレスを履歴に入れない（公開前の検査が、コミットの作者とコミッターのアドレスを指摘する）。メールアドレスは、自分の GitHub の noreply アドレス（Settings → Emails に表示される）にする。`noreply@example.com` のような、だれのものでもないつもりのアドレスは使わない。2026-12-07 に、`noreply@example.com` が無関係の GitHub アカウントに登録されていて、コミットがすべてそのアカウントの作として表示されていたため、履歴を書き換えた。worktree ごとにフックが要るかは未確認（フックは共通の `.git/hooks` にあるため、1 回でよいと見込む） |
 | レビュー前の確認（事前チェック。全区分で必須） | `npm test && python3 build.py` | `npm test` は `node tests/run.js`、`python3 tests/test_check_public.py`、`python3 tests/check_public.py`。ビルドで、同梱できない文字（`</script`）や読み込みの誤りを検出する |
 | `src/nac.js`・`model.js`・`sheets.js`・`checks.js`・`access.js`・`diagram.js`・`guide.js`・`xlsx.js`、またはカタログの変更 | `node tests/smoke.js <nac-aci-comprehensive-example>/data <nac-aci-simple-example>/data` | 公式の例の取得（`git clone`）にネットワークが要る。CI でも実行する。エージェントが実行できないときは未実施と報告し、CI の結果を記録に書く |
 | nac-aci の新しい版に追随する | `python3 catalog/extract.py <nac-aci のチェックアウト> -o catalog/nac-aci-<版>.json --report`、`python3 catalog/diff.py <前の版の json> <新しい版の json>` | 通常は `catalog-update.yml` がプルリクエストを作る。手で実行するときはネットワークが要る |
```
