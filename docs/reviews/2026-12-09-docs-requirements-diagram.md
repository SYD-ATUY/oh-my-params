Status: In Review

# docs/requirements-diagram

- 承認の対象：`777cb8d`（`docs/requirements-diagram`）
- 変更の区分：通常（理由：要件の追加。実装は論理構成図の表示で、`PROJECT.md` 7 節の重要の対象（値の決め方、確認事項、比較、秘密、出力の保護、CLI、公開の仕組み）には触れない見込み。比較の印（AC-12-6）は `src/diff.js` を読むだけの予定で、比較の判断を変えるなら重要にする）

## 承認していただく事項

1. `docs/requirements.md` に 12 節「論理構成図に、uSeg EPG・ESG・サービスグラフ・L4-L7 デバイスを描く」を足した。ファイルの `Status:` を `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 2026-12-09 の人間の決定の反映：
   - uSeg EPG と ESG は、EPG の列に印を付けて並べる（列を増やさない）
   - サービスグラフと L4-L7 デバイスは、Contract の列の右に列を足して、箱として描く
3. APIC クラス名の対応付け（#3）は後回しにし、課題として残す（2026-12-09 に人間が決定）

## 報告

1. 変更内容：要件 12 節の追加（タスク：なし。spec 一式は承認の後に作る）
2. 確認方法と結果：
   - `src/diagram.js` を読み、今の列（VRF・Bridge Domain・EPG・Contract・L3Out / External EPG）と、列を固定する方針を確かめた
   - カタログで関係を確かめた：Contract の Subject の `service_graph`（2.1.0 は方向ごとのものもある）がサービスグラフのテンプレートを指し、テンプレートの `devices`（名前とテナント）が L4-L7 デバイスを指す。ESG は `vrf` を、uSeg EPG は `bridge_domain` を持つ
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：要件だけの変更で、実装は無い。図の配置（箱の高さ、線の交差）は spec の試作で確かめる
4. spec・設計判断との差分、上流に戻すべき疑問点：区分を「通常」にした（上の理由）。重いほうがよければ、承認のときに「重要」に変えていただく
5. Output 文書の再生成：不要
