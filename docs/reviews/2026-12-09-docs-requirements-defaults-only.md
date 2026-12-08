Status: In Review

# docs/requirements-defaults-only

- 承認の対象：`c984dde`（`docs/requirements-defaults-only`）
- 変更の区分：重要（理由：要件の追加。実装でカタログの抽出（`catalog/`）と、値の決め方（シートの列）を変える）

## 承認していただく事項

1. `docs/requirements.md` に 11 節「nac-aci が YAML から読まない属性を、シートの列にしない」を足した。ファイルの `Status:` を `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. 要件にした判断：
   - 判定は、手で一覧を作らず、カタログの抽出で機械的に行う（AC-11-2）
   - 読まない属性を利用者が書いていたら、「データモデルに無い属性」と同じく確認事項で知らせる（AC-11-4）

## 報告

1. 変更内容：要件 11 節の追加（タスク：なし。spec 一式は承認の後に作る）
2. 確認方法と結果（調査。作業用の場所で、nac-aci 2.1.0）：
   - 2026-12-07 の候補 32 列（`docs/reviews/2026-12-07-docs-spec-default-conditions-pod.md` に一覧）を、`.tf` で 1 列ずつ確かめた。手がかりは、nac-aci が YAML の値を読む行の形 `try(<値>.<属性>, local.defaults.apic.<パス>.<属性>)`
   - 8 列は、その形の行があり、YAML から読まれている（Fault Severity の 4 列、Static Route の Next Hop の `type`・`preference` の 4 列）
   - 6 列は、既定値としてだけ使われる（BGP Route Reflector の `pod_id` 2 列、L3Out の `pod` 4 列）
   - 18 列は、既定値のキーそのものが、ルートの `.tf` で使われていない。属性名で探すと、別の段（L3Out のインターフェースの下の `paths` など）や、別の種類の L3Out（普通の L3Out）で読まれているもの、どこでも読まれていないものだった。SR-MPLS の `as_propagate` は、`evpn_connectivity` の方だけが読まれていることを、その行を読んで確かめた
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：要件だけの変更で、実装は無い。nac-aci 2.0.0 の候補は、まだ確かめていない（spec を作るときに確かめる）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
