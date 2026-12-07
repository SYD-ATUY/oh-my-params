Status: In Review

# 行の詳細の欄の文字のモック

見本データ（`tests/fixtures/sample`）の、Bridge Domain `BD-WEB`（テナント `TENANT-A`）の行を押したとき。中身は 2026-12-07 に `src/refs.js` で見本データから引いたもの。

## 今（2.0.1）

```text
参照先（この行が指しているもの）
  vrf: VRF-1
  l3outs: L3OUT-WAN
影響範囲（この行を参照しているもの・1 件）
  EPG  TENANT-A / AP-1 / EPG-WEB（bridge_domain）
```

## 変更後

```text
参照先（この行が指しているもの）
  vrf: VRF-1
  l3outs: L3OUT-WAN
影響範囲（この行を参照しているもの・1 件）
  EPG  TENANT-A / AP-1 / EPG-WEB（bridge_domain）
参照の表（catalog/overrides.yaml）にある関係と、名前から推定したポリシーの関係だけを示しています。ほかにも参照しているものがある場合があります。
```

- 見出し、件数、一覧の中身は今のまま。最後の注意書きだけが加わる。英語の画面では英語で示す。
- 影響範囲が 0 件のときの「なし（参照の表にある関係の範囲）」の表示は、今のまま残す。
