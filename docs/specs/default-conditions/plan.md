Status: In Review

# 条件によって使われない既定値：実装の方針

- `catalog/overrides.yaml`：`default_conditions` と `default_inherited` を足す。L3Out の `pod` を `ignore_attrs` に足す。`default_inherited` の `default_key` で、既定値を別の名前のキーから読む。`since` の版の比べ方は、`src/version.js` の今の比べ方（数字の 3 つ組）を使う。`default_not_applicable` は今のまま残す（形が違うため、まとめるのは 3 つ目が出てから）。
- `src/model.js`：`defaultConditionMet(path, attr, item, userDefaults)`（DOM を使わない）と、`inheritedFrom(path, attr)` を足す。
- `src/sheets.js`：既定値を補うとき、条件に合わなければ補わない。種類 2 の属性のセルには `inh`（先に使われる値の説明）を残す。
- `src/xlsx.js`・`src/app.js`：琥珀色、メモと説明、凡例。色の値は名前の付いた定数と CSS の変数にする。
- 候補の抽出：`scripts/default-condition-candidates.py`（nac-aci の取得した版の `.tf` を読む。標準ライブラリだけ）。出力を `tests/default-condition-candidates.txt` に置く。`.github/workflows/catalog-update.yml` で作り直す。
- 試験の材料：`tests/fixtures/default-conditions/` に、Data Plane Policing・IP SLA・VRF・VMM ドメインの最小の YAML を置く（例の値だけ。実在の値は使わない）。
- 変更の区分：**重要**（`PROJECT.md` 7 節の「値の決め方」）。

## 失敗経路

| 場面 | 扱い |
| --- | --- |
| `default_conditions` に、カタログに無いパス・属性を書いた | 試験で落とす（書き誤りに気づくため） |
| 条件の属性の値が、YAML のタグ（`!env` など）で分からない | 判断できないので、既定値を出したうえで種類 2 と同じ印を付ける |
| 抽出スクリプトが、知らない書き方の行を見つけた | 候補に「未分類」として出し、試験で落とす |
