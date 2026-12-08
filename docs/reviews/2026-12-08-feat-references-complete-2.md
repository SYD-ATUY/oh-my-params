Status: In Review

# feat/references-complete-2

- 承認の対象：`add7bab`（`feat/references-complete-2`）
- 変更の区分：重要（理由：参照の表（`catalog/overrides.yaml`）と、影響範囲の判断（`src/refs.js`）に触れる。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/references-complete-2` を `main` に取り込む
2. `fill`（書かれていない部分を補う）を付けた要素と、その根拠（nac-aci 2.1.0 の `.tf` で確かめたもの）：
   - EPG・uSeg EPG・ESG の Contract の master、ESG の EPG セレクタ：テナントと AP（`try(master.application_profile, ap.name)` など）
   - テナントの NetFlow Exporter、SPAN の送信元：テナント（`tenant = tenant.name`）
   - テナントの DHCP Relay の Provider、サービスグラフのテンプレートのデバイス：テナント（`try(provider.tenant, tenant.name)`、`try(device.tenant, tenant.name)`）
   - L4-L7 デバイスの Concrete Interface の `device`：テナントと L4-L7 デバイス（同じデバイスの Concrete Device を指す）
   - **External EPG の Contract の master の `l3out`：今の L3Out で補った**。nac-aci は書かれていないと `null` にしていて、モジュールの中で今の L3Out になるかは確かめていない（EPG の master の AP にならった）
   - 補わないもの：テナントの SPAN の宛先グループ（書かれていないと空になる）、VRF の経路の漏らし先・PIM の Inter-VRF（`dest.tenant` などで必須）、`access_policies`・`fabric_policies` の下のもの
3. **spec に無かったこと**：AAEP の EPG の組の参照に `since: 2.1.0` を付けた。nac-aci 2.0.0 では、AAEP の `endpoint_groups` は map で、カタログに `tenant`・`application_profile`・`endpoint_group` の属性が無いため（2.0.0 は `try(each.value.endpoint_groups, [])` でそのまま渡している）
4. `catalog/diff.py`（カタログ更新のプルリクエストの本文を作るもの）も、組の参照の `at` を読むようにした

## 報告

1. 変更内容（タスク：`docs/specs/references-complete/tasks.md` の 2）：
   - `catalog/overrides.yaml`：組の参照 33 件を、付表から写して足した（`at`・`from`・`to`・`check: false`、必要なものに `fill`）
   - `src/refs.js`：
     - 組の参照の参照先の名前を作る関数 `compositeTarget`
     - `referrers`・`referents`・`impact` に、組の参照を足した。`referrers` と `impact` は、行の名前（`where`）を受け取り、組の参照をその行に絞る
     - 候補の一覧で、組の参照の部分を表にあるものとして扱う
   - `src/app.js`：参照先の欄で、組の参照は行の名前（`TENANT / AP / EPG`）を出す。影響範囲に、選んだ行の名前を渡す
   - `types/omp.d.ts`：`Reference` の `from` を、文字列か並びにした。`at`・`fill` を足した
   - `tests/reference-candidates.txt`：まだ分けていない候補は 0 件
   - `tests/fixtures/references/added.nac.yaml`：組の参照のそれぞれに、参照元と参照先を足した（名前はすべて例の値）
   - `tests/run.js`：試験 2 件（組の参照が当たる行、候補がすべて分かれていること）と、影響範囲の試験に組の参照を足した
2. 確認方法と結果：
   - 試験を先に書き、落ちることを確かめてから実装した
   - 試験で確かめたこと：
     - 組の参照は、別の AP の同じ名前の EPG に当たらない。別のテナントにも当たらない
     - master は、書かれていないテナントと AP を補って当たる
     - 名前がタグなら当たらない
     - 影響範囲は、渡した行だけをたどる
     - 候補はすべて、表か対象外の一覧にある（AC-10-2）
     - 表の組の参照のすべてが、試験データで影響範囲に出る（AC-10-5）
     - 組の参照の `at`・`to`・`from`・`fill` に書き誤りが無い
   - 前提 H2（参照先の行の名前は、組の順）：上の試験で確かめた
   - 実装の途中の失敗：nac-aci 2.0.0 のカタログで AAEP の EPG の属性が無く、試験が落ちた（承認していただく事項 3 で扱った）
   - `npm test`（終了コード 0）：`tests/run.js` 291 件成功、`tests/test_check_public.py` 40 件成功、`check_public` 指摘 0 件。型の検査：指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok。`python3 catalog/diff.py`（2.0.0 → 2.1.0）：成功
3. 動作を検証していない部分：
   - **画面で、参照先の欄と影響範囲に組の参照が出ることは見ていない**（試験では判断を確かめた）。手動のシナリオはタスク 3 の後
   - 承認していただく事項 2 の、External EPG の master の `l3out` の補い方は、nac-aci のモジュールで確かめていない（前提 H3 の残り）
   - 参照先の欄の、組の参照のリンクは、名前とテナントで移る（同じテナントに同じ名前の EPG が別の AP にあると、最初の行へ移る）。組の値で移るのはタスク 3
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 2（l3out）・3
5. Output 文書の再生成：不要（Output 文書はまだない）
