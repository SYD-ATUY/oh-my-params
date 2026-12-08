Status: In Review

# docs/requirements-references

- 承認の対象：`af87a3a`（`docs/requirements-references`）
- 変更の区分：重要（理由：要件の追加。実装で `catalog/overrides.yaml` の参照の表の形を変える）

## 承認していただく事項

1. `docs/requirements.md` に 10 節「参照の表に無い関係を、すべて分けて足す」を足した。ファイルの `Status:` を `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 2026-12-08 の人間の決定の反映：190 件を、すべて参照の表に足すか、理由を付けて対象外にする（AC-10-2）
3. **人間の答えが無かった判断**：足した参照は、参照切れの確認（確認事項）には使わない（AC-10-4。推奨として書いた）。使うことにするなら、承認の前に知らせていただく。理由は、利用者のデータで新しい指摘が急に増え、誤った指摘が混ざるおそれがあるため

## 報告

1. 変更内容：要件 10 節の追加（タスク：なし。spec 一式は承認の後に作る）
2. 確認方法と結果：
   - `tests/reference-candidates.txt` の 190 件を、要素ごとにまとめた（114 の要素）。属性名は `tenant`（18）・`application_profile`（16）・`endpoint_group`（15）・`vrf`（11）が多く、同じ要素の中で組になって 1 つのものを指す形だった
   - 参照の表（`catalog/overrides.yaml` の `references`、手書き 27 件）を使う所を確かめた：影響範囲と参照先（`src/refs.js`）、参照のリンク（`src/view.js` の `refColumns`）、参照切れの確認（`src/checks.js`。手書きのものだけ）
   - 候補を探す規則（`src/refs.js` の `referenceCandidates`）は、属性名の複数形のリストがあれば候補にするので、`pod`・`prefix` のような参照でないものも拾う
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：要件だけの変更で、実装は無い。190 件の分け方（参照か、対象外か）は、spec を作るときに 1 件ずつ nac-aci の `.tf` で確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：承認していただく事項の 3
5. Output 文書の再生成：不要（Output 文書はまだない）
