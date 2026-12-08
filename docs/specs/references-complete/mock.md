Status: In Review

# 参照の表に無い関係を足す：文字のモック

画面の形は変えない。出る関係が増える。

## 参照先の欄（AAEP の EPG の行を押したとき）

今（2.0.1）：

```text
この行が参照しているもの
  （参照の表にある関係はありません）
```

変更後：

```text
この行が参照しているもの
  Endpoint Group：TENANT-A / AP-1 / EPG-WEB
```

## 影響範囲（EPG の行を押したとき）

変更後は、AAEP の EPG、DHCP Relay の Provider、SPAN の宛先、NetFlow のように、組の名前で EPG を指すものも出る。

```text
この EPG を参照しているもの
  AAEP / Endpoint Group：AAEP-VMM / TENANT-A / AP-1 / EPG-WEB
  DHCP Relay Policy / Provider：DHCP-1 / TENANT-A / AP-1 / EPG-WEB
```

## シートのリンク（AAEP / Endpoint Group のシート）

```text
aaep     | tenant   | application_profile | endpoint_group
AAEP-VMM | TENANT-A | AP-1                | EPG-WEB      ← EPG-WEB がリンク。押すと TENANT-A / AP-1 / EPG-WEB の行へ
```
