Status: In Review

# feat/default-certainty-1

- 承認の対象：`14803db`（`feat/default-certainty-1`）
- 変更の区分：重要（理由：`src/sheets.js` の既定値の処理と `src/version.js`。`PROJECT.md` 7 節「値の決め方」）

## 承認していただく事項

1. `feat/default-certainty-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/default-certainty/tasks.md` の 1）：
   - `src/sheets.js`：既定値のセルを作るとき、`model.defaultOf` が返す出どころ（`user` / `modfile` / `module`）を、セルの `src` に残す（伏せたセルにも残す）。明示した値のセルには付けない。表示の値は変えない
   - `src/version.js`：`defaultCertainty(detected, catalogVersion, hasModuleDefaults)` を加えた。モジュールの `defaults.yaml` を読み込んだ、または版が同じなら `matched`、版が違えば `mismatch`、利用者の版が分からなければ `unknown`
   - `tests/run.js`：試験を 2 件加えた
2. 確認方法と結果：
   - 試験を先に書き、2 件とも失敗することを確かめてから実装した
   - 試験で確かめたこと（カタログ 2 版のそれぞれで）：見本データの Static Port の `deployment_immediacy` の全行の出どころが `user`、Bridge Domain の `unicast_routing` が `module`、明示した `name` には出どころがない。モジュールの `defaults.yaml` を読み込んだモデルでは、`unicast_routing` が `modfile`（値 `false`）。版の状態の 6 通り
   - `npm test`（終了コード 0）：`tests/run.js` 249 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件。比較の試験（`diff:`）も通っている（セルに `src` が増えても、比較は表示の値で行うため変わらない）
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 出どころと版の状態は、まだ画面にも Excel にも使っていない（タスク 2、3）。`docs/specs/default-certainty/e2e.feature` で実施したのは、試験の 2 シナリオ。Excel の試験と手動の確認は未実施
   - 前提 H3（利用者の版が読み取れないことと、同梱されていないことを区別できる）は、`defaultCertainty` の試験の範囲で確かめた。画面の `detected` の値との組み合わせは、タスク 3 で確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
