Status: In Review

# 論理構成図の追加：モック

触れるモックは、試作のブランチ `proto/diagram-mock`（コミット `62fd174` が C）。例の YAML（名前はすべて架空）から描いた図を、人間が見て C を選んだ（2026-12-09）。文字で形を示す。

```text
VRF          BRIDGE DOMAIN    EPG                    CONTRACT                                 L3OUT / EXTERNAL EPG
┌────────┐   ┌──────────┐     ┌──────────────────┐   ┌─────────────────────────────────────┐
│VRF-PROD│───│ BD-WEB   │─────│ EPG-WEB          │C─ │ CON-WEB-APP                         │
│        │   │          │─────│ USEG-QUARANTINE  │   │ ┌ Subject: SUB-HTTP ──────────────┐ │
│        │   └──────────┘     │ uSeg EPG         │   │ │ 両方向 · reverse ports          │ │
│        │   ┌──────────┐     ├──────────────────┤ P─│ │ ▪ FLT-HTTP  tcp dst http        │ │
│        │───│ BD-APP   │─────│ EPG-APP          │   │ │ ┌ SG: SG-FW ──────────────────┐ │ │
│        │   └──────────┘     ├──────────────────┤   │ │ │ FW_ROUTED                   │ │ │
│        │                    │ ESG-PCI          │P─ │ │ │ ▸ FW-1 PHYSICAL / FW / GoTo │ │ │
│        │                    │ ESG              │   │ │ └─────────────────────────────┘ │ │
│        │                    │ EPG: EPG-APP     │   │ └─────────────────────────────────┘ │
│        │                    │ +1 selectors     │   └─────────────────────────────────────┘
└────────┘                    └──────────────────┘   ┌─────────────────────────────────────┐   ┌──────────────┐
                                                     │ CON-INTERNET                        │ ─C│ L3OUT-WAN    │
                                                     │ ┌ Subject: SUB-ANY ───────────────┐ │   │ ┌ EXT-ANY ─┐ │
                                                     │ │ 両方向 · reverse ports          │ │   │ └──────────┘ │
                                                     │ │ ┌ SG: SG-LB ──────────────────┐ │ │   └──────────────┘
                                                     │ │ │ ADC_ONE_ARM                 │ │ │
                                                     │ │ │ ▸ LB-1 VIRTUAL / ADC / GoTo │ │ │
                                                     │ │ └─────────────────────────────┘ │ │
                                                     │ └─────────────────────────────────┘ │
                                                     └─────────────────────────────────────┘
```

- uSeg EPG は薄い緑、ESG は薄い桃、Subject は白に近い黄、サービスグラフは薄い青緑の箱（試作の色）。
- 方向別の Subject の例：

```text
 └ Subject: SUB-DB
     方向別 · reverse ports
     C→P  QoS level2
       ▪ FLT-SQL  tcp dst 1433
     P→C
       ▪ FLT-ANY  ip
     └ SG (C→P): SG-FW
```
