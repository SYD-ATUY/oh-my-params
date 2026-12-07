Status: In Review

# 行の詳細の欄の文字のモック

見本データの、Bridge Domain `BD-WEB` の行を押したとき。

## 今（2.0.1）

```text
Bridge Domain：BD-WEB
参照先（この行が参照しているもの・1 件）
  VRF  TENANT-A / VRF-PROD
影響範囲（この行を参照しているもの・2 件）
  EPG  TENANT-A / AP-SHOP / EPG-WEB
    Static Port ...
```

## 変更後

```text
Bridge Domain：BD-WEB
参照先（この行が参照しているもの・1 件）
  VRF  TENANT-A / VRF-PROD
影響範囲（この行を参照しているもの・2 件）
  EPG  TENANT-A / AP-SHOP / EPG-WEB
    Static Port ...
参照の表（catalog/overrides.yaml）にある関係と、名前から推定したポリシーの関係だけを示しています。ほかにも参照しているものがある場合があります。
```

- 件数や木の中身は今のまま。最後の注意書きだけが加わる。英語の画面では英語で示す。
