Status: In Review

# feat/default-conditions-3

- 承認の対象：`5d776d6`（`feat/default-conditions-3`）
- 変更の区分：重要（理由：`src/model.js`・`src/sheets.js` の既定値の決め方。`PROJECT.md` 7 節「値の決め方」）

## 承認していただく事項

1. `feat/default-conditions-3` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/default-conditions/tasks.md` の 3）：
   - `src/model.js`：`defaultConditionMet(path, attr, item, userDefaults)` を足した（DOM を使わない）。`overrides.yaml` の `default_conditions` を読み、使われる（true）・使われない（false）・判断できない（null。条件の値がタグなど）を返す。`written_only` の項目は YAML に書いた値だけを、ほかは書いた値か既定値を見る
   - `src/sheets.js`：既定値を補う 2 か所（一覧の要素と、1 つだけの設定の行）で、使われない（false）ときは補わない。判断できないときは今までどおり出す
   - `tests/fixtures/default-conditions/`：Data Plane Policing・IP SLA・VRF の例の YAML（値はすべて例の値）。`tests/fixtures/README.md` に説明を足した
   - `tests/run.js`：試験を 1 件足した
2. 確認方法と結果：
   - 試験を先に書き、カタログ 2 版の両方で失敗することを確かめてから実装した
   - 試験で確かめたこと（カタログ 2 版のそれぞれで）：
     - `type` を書かない Data Plane Policing は `peak_rate`・`conform_mark_cos` の既定値を出さない
     - `type: 2R3C`・`conform_action: mark` のものは出す。`exceed_mark_cos` は出さない
     - `type` がタグのものは出す
     - `sla_type` を書かない IP SLA は `http_uri` を出さず、`http` のものは出す
     - `ndo_managed: true` の VRF は `enforcement_direction` を出さず、書かないものは出す
     - `defaults.nac.yaml` で `type` を `2R3C` にしても、`peak_rate` は出さない（`written_only`）。`sla_type` を `http` にすると `http_uri` を出す
   - 例のデータ 2 つと見本データで、既定値のセルの数は変わらない（439、99、320。どれも対象の要素を含まない）
   - `npm test`（終了コード 0）：`tests/run.js` 257 件成功、`tests/test_check_public.py` 39 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 画面と Excel での見え方（既定値が出ないセルは空になる。表示の処理は変えていない）
   - 条件の値がタグのときの印は、タスク 4 で付ける。今は普通の既定値として出る
   - `e2e.feature` のうち実施したのは「条件に合わないときは既定値を出さない」と「候補の一覧に漏れがない」。ほかの 3 シナリオは未実施。前提 H4 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
