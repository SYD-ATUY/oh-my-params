Status: In Review

# feat/defaults-only-1

- 承認の対象：`f0803ac`（`feat/defaults-only-1`）
- 変更の区分：重要（理由：カタログの抽出と生成物（`catalog/`）、値の決め方（`src/sheets.js` のシートの列）。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/defaults-only-1` を `main` に取り込む
2. 作り直したカタログ（`catalog/nac-aci-2.0.0.json`・`catalog/nac-aci-2.1.0.json`）。生成物で、手では直していない

## 報告

1. 変更内容（タスク：`docs/specs/defaults-only/tasks.md` の 1）：
   - `catalog/extract.py`：spec の判定で、YAML から読まない属性に `unread: true` を付ける（判定の書き方 `READ_FORM_RE` と、モジュールへ丸ごと渡す要素の扱い）
   - `catalog/nac-aci-2.0.0.json`・`catalog/nac-aci-2.1.0.json`：作り直した。どちらも `unread` の印が 25 件
   - `src/sheets.js`：`unread` の属性を既定値の列にしない（2 か所）。書かれていれば「データモデルに無い属性」として扱う
   - `catalog/overrides.yaml`：L3Out の `pod` の `ignore_attrs`（4 件）を消した
   - `types/omp.d.ts`：`CatalogAttr` に `unread`
   - `tests/run.js`：試験 2 件
   - spec の `plan.md` にあった `src/model.js` の `isUnread` は作らなかった。シートはカタログの属性（`meta.unread`）を直接見れば足り、関数を足すと委譲するだけの薄い層になるため（`AGENTS.md` 4 章）
2. 確認方法と結果：
   - **前提 H2**：作り直す前に、今の抽出で 2 つの版を作り直すと、同梱のカタログと同じになることを確かめた。作り直した後のカタログは、`unread` の印を除くと、作り直す前と同じだった（中身、版の情報、生成の情報）
   - 試験を先に書き、落ちることを確かめてから実装した。途中で 1 件、試験の置き場所の誤り（見本データを読む前に使っていた）で落ちたので、置き場所を直した
   - 試験で確かめたこと（カタログ 2 版のそれぞれで）：
     - 偽の列の 7 例に印があり、本物の列の 7 例（Fault Severity、Next Hop、2.0.0 の AAEP の EPG の `mode` を含む）には印が無い
     - 見本データの Physical Domain の `allocation` と、L3Out のインターフェースの `forged_transmit`・`mac_change` の列が無い
     - L3Out の `pod_id` の既定値は今のとおり 1
     - `allocation` を書くと値はシートに出て、データモデルに無い属性として確認事項に出る
   - 公式の nac-aci の例（comprehensive・simple）と見本データで、作り直す前と後を比べた。データモデルに無い属性の指摘は、どれも 0 件のまま（例は読まない属性を書いていない）。列は comprehensive で 434 から 429、見本データで 402 から 395 に減った（偽の列が消えた分）
   - `npm test`（終了コード 0）：`tests/run.js` 297 件成功、`tests/test_check_public.py` 40 件成功、`check_public` 指摘 0 件。型の検査：指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 画面で偽の列が消えたことは見ていない（`docs/specs/defaults-only/e2e.feature` の手動のシナリオ）。ビルドした HTML を作業用の場所に置いた（`oh-my-params-unread.html`）
   - 前提 H3 の残り：読まない属性を、nac-aci のモジュールの側で読んでいないかは、ルートの `.tf` からの判定で、モジュールの中までは見ていない
   - カタログ更新の自動化（`catalog-update.yml`）で、新しい版のカタログに印が付くことは、次の nac-aci の版が出たときに確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：`src/model.js` の `isUnread` を作らなかった（報告の 1 の最後）
5. Output 文書の再生成：不要（Output 文書はまだない）
6. 範囲外で気づいた改善点：`catalog/diff.py`（カタログ更新のプルリクエストの本文）が、`unread` の印の増減を報告しない。新しい版で印が変わったときに気づけるよう、報告に足すとよい
