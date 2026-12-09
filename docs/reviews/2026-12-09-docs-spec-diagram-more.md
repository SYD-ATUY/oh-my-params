Status: In Review

# docs/spec-diagram-more

- 承認の対象：`be81587`（`docs/spec-diagram-more`）
- 変更の区分：重要（理由：実装で `src/diff.js` の比較の印に触れる。`PROJECT.md` 7 節「変更前後の比較」）

## 承認していただく事項

1. **要件の変更**：`docs/requirements.md` の 12 節の AC-12-3・AC-12-4・AC-12-5・AC-12-7 を、試作 C（Contract の中に Subject を入れ子で描き、その中に Filter・QoS・サービスグラフ）に合わせて直した。ファイルの `Status:` を `In Review` に戻したので、人間が改めて `Approved` に書き換える
2. **spec 一式** `docs/specs/diagram-more/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）。1 を保留にするなら、2 も取り込まない
3. 試作のブランチ `proto/diagram-mock`（A・B・C）は、この記録の承認の後に消す（分かったことは spec の「試作で決めたこと」に残した）
4. 確かめた結果の記録（`AGENTS.md` 2.3）：`docs/specs/merge-key-origin/e2e.feature` の手動のシナリオに、2026-12-09 に人間が画面で確かめた結果を書いた

## 報告

1. 変更内容：上の 1〜4（タスク：なし。実装は `docs/specs/diagram-more/tasks.md` の 1）
2. 確認方法と結果：
   - 試作 3 つ（`c8e9dfa`・`94c665e`・`62fd174`）で、例の YAML（名前はすべて架空）から図を描いて PNG にし、人間が見た。A は Contract から External EPG への線がサービスグラフの箱の裏を通った。B・C は交差しない。人間は、APIC の Contract の構造（Contract の中に Subject、その中に Filter・サービスグラフ・QoS）の図を示して、C を選んだ
   - カタログで、Subject の属性（`reverse_filter_ports`、`qos_class`、`target_dscp`、`service_graph`、方向ごとの `consumer_to_provider`・`provider_to_consumer`）と、Filter のエントリーの属性を確かめた。「両方向」は、方向ごとのものが無いことで判断する（それを表す属性は無い）
   - 試作の PNG の日本語が文字化けしたのは、作業の環境に日本語のフォントが無いため（画面と Excel は、利用者の環境のフォントで描く）
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - 方向別の Subject の見え方は、試作の例の YAML に無く、図にしていない（実装の試験データに入れて確かめる）
   - 実装はまだないので、`e2e.feature` の 5 シナリオは未実施。前提 H2・H3 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：承認済みの要件 12 節を、この記録で変える（試作 A を見て B の下書きを作り、人間の示した図を受けて C にした。B の下書きはコミットしていない）
5. Output 文書の再生成：不要
