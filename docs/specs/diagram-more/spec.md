Status: Approved

# 論理構成図に、uSeg EPG・ESG・サービスグラフ・L4-L7 デバイスを描く

要件：`docs/requirements.md` の 12 節（AC-12-1〜AC-12-7）

## 試作で決めたこと（2026-12-09）

試作のブランチ `proto/diagram-mock` で、3 つの描き方を作って比べた（触れるモック。作業用の場所に PNG を置いて、人間が見た）。

- A（`c8e9dfa`）：Contract の列の右にサービスグラフの列を足す。Contract から External EPG への線が、サービスグラフの箱の裏を通り、「L4-L7 デバイスが External EPG につながっている」ように見えた
- B（`94c665e`）：サービスグラフを、Contract の箱の中に入れ子で描く。交差しない
- C（`62fd174`）：Contract の箱の中に Subject の箱を入れ子で描き、その中に Filter・QoS・サービスグラフを描く（APIC の構造どおり、サービスグラフは Subject に付く）。人間が、APIC の Contract の構造の図を示して、この形を選んだ

要件 12 節の AC-12-3・AC-12-4・AC-12-5・AC-12-7 を、C に合わせて直した（この spec と同じ記録で承認を求める）。

## 振る舞い

### uSeg EPG（AC-12-1）

- EPG の列に、BD の下に、アプリケーション EPG と並べて描く。箱の色を変え、箱の中に「uSeg EPG」と書く。
- BD への線、Contract（提供・利用・取り込んだ Contract の利用）への線は、EPG と同じ。

### ESG（AC-12-2）

- EPG の列に、その VRF（ESG の `vrf`）の枠の中の、BD の段の下に描く。BD の列は空ける（ESG は BD を持たない）。箱の色を変え、「ESG」と書く。
- 選ぶ EPG（EPG セレクタ）は、箱の中に「EPG: 名前, 名前」と書く。タグと IP サブネットのセレクタは、数だけ「+N selectors」と書く。
- Contract への線は、EPG と同じ。
- ESG の `vrf` が、このテナントに無い VRF なら、今の BD と同じく仮の VRF の枠を作る（common・未定義の印）。

### Contract の中の Subject・Filter・サービスグラフ（AC-12-3、AC-12-4）

Contract の箱の中に、Subject ごとの箱を入れ子で描く。

```text
CON-WEB-APP
 └ Subject: SUB-HTTP
     両方向 · reverse ports · QoS level1 / DSCP AF11   ← 方向の設定、逆向きのポート、QoS（あれば）
     ▪ FLT-HTTP  tcp dst http                           ← Filter と、エントリーのプロトコル・宛先ポート（2 つまで。あとは +N）
     └ SG: SG-FW                                        ← サービスグラフ
         FW_ROUTED                                       ← テンプレートの種類
         ▸ FW-1  PHYSICAL / FW / GoTo                    ← 使う L4-L7 デバイス：名前、種類、サービスの種類、機能
```

- 方向の設定：Subject が `consumer_to_provider`・`provider_to_consumer` を持てば「方向別」、持たなければ「両方向」。逆向きのポート（`reverse_filter_ports`）は、`false` のときだけ書かない。
- 方向別の Subject は、「C→P」「P→C」の行の下に、それぞれの Filter と QoS を書き、サービスグラフの箱には「SG (C→P): 名前」のように方向を付ける。
- Filter・サービスグラフ・L4-L7 デバイスが、このテナントに定義されていなければ「missing」の印（今の箱と同じ）。
- Contract の箱の今の「filter: 名前」の要約の行は、Subject の中に移るので出さない。scope の行は残す。
- 多くの EPG が使う Contract（線を省略するもの）も、Subject を描く。

### 変えないもの（AC-12-5）

- 列（VRF・Bridge Domain・EPG・Contract・L3Out / External EPG）は変えない。
- uSeg EPG・ESG・サービスグラフを使わないテナントの図は、今と同じ（見本データの図が変わらないことを試験で確かめる）。

### 比較の印（AC-12-6）と、シートへの移動（AC-12-7）

- `src/diff.js` の `diagramMarks` に、uSeg EPG・ESG・Contract の Subject・サービスグラフのテンプレート・L4-L7 デバイスのシートを足す。Subject が変わったら Subject の箱に、サービスグラフのテンプレートか、それが使う L4-L7 デバイスが変わったら、そのサービスグラフの箱に印を付ける。
- 足した箱は、今の箱と同じく、押すとシートの該当の行へ移る（uSeg EPG・ESG・Subject・サービスグラフのテンプレートのシート）。

形は `mock.md` と、試作のブランチを参照。

## 前提と確かめ方

| # | 前提 | 確かめ方 | 状態 |
| --- | --- | --- | --- |
| H1 | サービスグラフの名前は、同じテナントのテンプレート（`tenants.services.service_graph_templates`）を指す | nac-aci の `.tf`（`${subject.service_graph}` にテンプレートの `name_suffix` を付けている。2026-12-08 の参照の調査） | 確認済み（2026-12-08） |
| H2 | 見本データの図は、Contract の箱の中に Subject が入ることのほかは変わらない（箱の並び、線） | 試験（見本データの図の、Contract の外の箱と線が、今と同じ） | 確認済み（2026-12-09。試験。コミット 7a945c1） |
| H3 | Subject・Filter・デバイスが多くても、Contract の箱が伸びるだけで、ほかの箱と重ならない | 試験（多く持つ例で、箱が重ならない） | 確認済み（2026-12-09。試験。コミット 7a945c1） |
