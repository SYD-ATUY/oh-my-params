Status: In Review

# docs/spec-secret-safety

- 承認の対象：`7f5e460`（`docs/spec-secret-safety`）
- 変更の区分：重要（理由：秘密の値の扱いと、外部との通信。`PROJECT.md` 7 節）

## 承認していただく事項

1. spec 一式 `docs/specs/secret-safety/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。値の出どころの欄の表示は、文字のモック `mock.md` で確かめていただく（画面の操作の流れは変わらない）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 要件にない次の判断：
   - 出どころの YAML の行を示すかは、押したセルが秘密かではなく、**その行に秘密の属性が含まれるか**で決める（同じ行の秘密でない属性を押しても漏れないため）。属性名を読み取れない行は、示さない側に倒す
   - 秘密の判定から外すのは `auth_key_id` と `ssh_public_key` だけ。`hash_key` と `key` は、使い道を確かめきれないので伏せたままにする（前提 E3）
   - 3 つのタスクを取り込んだら、2.0.1 として配布物を作る

## 報告

1. 変更内容：要件 5 節の spec 一式（タスク：なし。実装は `tasks.md` の 1〜3）
2. 確認方法と結果：
   - nac-aci 2.1.0 のカタログで、今の判定が伏せている属性の一覧を、`Model.isSecret` で数え上げた（spec に記載）。`auth_key_id` と `ssh_public_key` が、秘密ではないのに伏せられていた
   - `src/`（`*.js`、`app.html`、`style.css`）に、外部の資源を読み込む `src=`、`href=`、`url(`、`@import` の `http` の指定はなかった
   - 出どころの欄で YAML の行を出す所が 1 か所（`lineText`、変更前と変更後の両方の一覧で使う）であることを確かめた
   - モックの行番号を、見本データ（`tests/fixtures/sample/tenant_a.nac.yaml` の 19 行目と 72 行目）と突き合わせた
   - 今の試験に、Excel を読み戻すものはないことを確かめた（plan に書いた。前提 E5）
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 実装はまだないので、`e2e.feature` の 7 シナリオはすべて未実施
   - 前提 E1〜E5 はすべて未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2
5. Output 文書の再生成：不要（Output 文書はまだない）
