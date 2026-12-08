Status: In Review

# 参照の表に無い関係を足す：実装の方針

- `catalog/overrides.yaml`：`references` に名前 1 つの参照（67 件）と組の参照（33 件）を足す。どれにも `check: false`。
- `src/model.js`：`references()` が組の参照も返す。組の参照の形は `types/omp.d.ts` の `Reference` に足す（`at`・`from` の配列・`fill`・`check`）。
- `src/refs.js`：参照元の行から参照先の行の名前（`rid`）を作るところを、組と名前 1 つの両方で使える 1 つの関数にする（判断は DOM を使わない）。影響範囲・参照先は、その関数を使う。
- `src/checks.js`：`check: false` の参照を使わない。
- `src/view.js`・`src/app.js`：組の参照の列をリンクにし、`findObject` に組の名前で探す形を足す。
- `tests/reference-excluded.yaml`（新規）と、候補の試験の書き換え。`tests/reference-candidates.js` は「まだ分けていない候補」を書き出す。
- 試験データ：`tests/fixtures/references/` に、足した参照を使う例を足す（例の値だけ）。
- 変更の区分：**重要**（参照の表は `catalog/` の値。影響範囲と確認事項の判断に触れる。`PROJECT.md` 7 節）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| 組の部分が足りない（補っても） | その組の参照は成り立たない（参照先なし。参照切れとしても出さない） |
| 組の値が、タグ（`!env` など）で書かれている | 参照は成り立たない（値が分からないため） |
| 同じ組で当たる行が複数ある | すべてを参照先にする（今の名前 1 つの参照と同じ） |
| 参照の表の `at`・`from`・`to` が、カタログに無い | 試験で落とす（書き誤りに気づくため） |
