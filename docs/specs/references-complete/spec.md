Status: In Review

# 参照の表に無い関係を、すべて分けて足す

要件：`docs/requirements.md` の 10 節（AC-10-1〜AC-10-5）

## 分け方（2026-12-08 に調べた結果）

`tests/reference-candidates.txt`（nac-aci 2.1.0）の 190 件を、nac-aci 2.1.0 の `.tf` で、その属性がどう使われているかを見て分けた。全件は `classification.md`。

| 分類 | 件数 | 決め方 |
| --- | --- | --- |
| 名前 1 つ（または名前の一覧）の参照 | 67（参照先 35 のリスト） | 84 件は、nac-aci が値に参照先の `name_suffix` を付けている書き方（`"${x.attr}${local.defaults.apic.<参照先>.name_suffix}"` など）から、参照先を機械的に決めた。残りは `.tf` を読んで決めた |
| 組の参照の一部 | 70（33 の組の参照） | 同じ要素の中の `tenant`・`application_profile`・`endpoint_group` などが組になって、1 つのものを指す |
| 対象外 | 53 | 番号（Pod、ポート、ノード）、アドレス（プレフィックス、サブネット、経路）、決まった値（QoS のクラス、enabled / disabled など）、入れ子のリスト、参照先をデータの中で特定できないもの（1 件）。理由はそれぞれに書く |

調べる途中で、名前だけで「対象外」にした 3 件（Contract の Subject の Filter の `filter`）が、実際には Filter（`tenants.filters`）への参照だと、nac-aci の書き方から分かったので直した。

## 振る舞い

### 組の参照の書き方（AC-10-1）

参照の表（`catalog/overrides.yaml` の `references`）に、`from` が属性の並びのものを足す。

```yaml
- { at: access_policies.aaeps.endpoint_groups, from: [tenant, application_profile, endpoint_group], to: tenants.application_profiles.endpoint_groups }
- { at: tenants.application_profiles.endpoint_groups.contracts.masters, from: [application_profile, endpoint_group], to: tenants.application_profiles.endpoint_groups,
    fill: { tenant: tenant, application_profile: application_profile } }
```

- `at`：参照元の要素のパス。`from`：組になる属性（参照先の行の名前 `rid` の順。テナント → 上位 → 名前）。
- `fill`：データに書かれていない部分を、参照元の行の見出しの列から補う（`tenant` は今のテナント、`application_profile` は今の AP）。nac-aci が `try(master.application_profile, ap.name)` のように補うものだけに書く。
- 組の参照は、組のすべての部分の値が（補った後に）そろったときだけ成り立つ。DHCP Relay の Provider のように、EPG の組と External EPG の組を両方持つ要素では、そろった方だけが成り立つ。
- 参照先の行は、組の値を順に `\u001f` でつないだものが `rid` と一致する行。

### 名前 1 つの参照

- 今の参照の表と同じ形（`from: <パス>.<属性>`）で足す。範囲（`scope`）は、参照元と参照先がどちらも `tenants` の下なら `tenant`（同じテナントか common）、それ以外は `global`（名前からの推定と同じ決め方）。

### 参照切れの確認には使わない（AC-10-4）

- この spec で足す参照（名前 1 つ・組の両方）には `check: false` を付け、`src/checks.js` の参照切れの確認では使わない。今の手書きの 27 件は変えない。

### 対象外の一覧と、試験（AC-10-2）

- 対象外は `tests/reference-excluded.yaml`（属性のパス: 理由）に置く。
- 試験で、候補（`src/refs.js` の `referenceCandidates` が返すもの）が、どれも参照の表（名前 1 つの `from`、または組の `at` と `from` の部分）か、対象外の一覧のどれかにあることを確かめる。`tests/reference-candidates.txt` は、まだ分けていない候補の一覧になり、0 件になる。nac-aci の新しい版で増えたら、試験が落ちる。
- 対象外の一覧にあるのに候補でなくなったもの、理由の無いものも、試験で落とす（既定値の条件の一覧と同じ）。

### 画面と出力（AC-10-3）

- 影響範囲・参照先の欄：組の参照も、名前 1 つの参照と同じ形で出す（参照元の要素と、参照先の名前）。
- シートの参照のリンク：組の参照は、組の最後の部分の列（`endpoint_group` など）をリンクにし、押すと組のすべての値が合う行へ移る。名前 1 つの参照は、今のリンクと同じ。
- 確認事項は変えない（AC-10-4）。

形は `mock.md` を参照。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| H1 | 190 件の分け方は、nac-aci 2.1.0 の `.tf` の書き方どおり | 調査（2026-12-08。84 件は `name_suffix` の書き方から機械的に、残りは `.tf` を読んで） | 確認済み（2026-12-08） |
| H2 | 参照先の行の `rid` は、組の部分の順（テナント → 上位 → 名前）でできている | 試験（試験データで、組の参照が参照先の行に当たる） | 未確認 |
| H3 | `fill` を書いた要素では、nac-aci も書かれていない部分を同じように補う（Contract の master の AP は今の AP） | 調査（`try(master.application_profile, ap.name)` を読んだ）。ほかの要素は実装のときに `.tf` を読む | 一部確認済み（2026-12-08） |
| H4 | nac-aci 2.0.0 でも、候補と分け方は同じ | 2.0.0 のカタログで候補を出し、分けていないものが無いことを試験で確かめる | 未確認 |
