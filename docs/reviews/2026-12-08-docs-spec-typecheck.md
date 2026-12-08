Status: In Review

# docs/spec-typecheck

- 承認の対象：`99e12c8`（`docs/spec-typecheck`）
- 変更の区分：重要（理由：実装で `.github/workflows/ci.yml` と開発の道具の依存を変える。`PROJECT.md` 7 節）

## 承認していただく事項

1. spec 一式 `docs/specs/typecheck/`（`spec.md`、`e2e.feature`、`plan.md`、`tasks.md`、`mock.md`）。5 ファイルの `Status:` を人間が `Approved` に書き換える（`e2e.feature` は `# Status: Approved`）
2. 道具と設定：TypeScript 7.0.2 を `devDependencies` に固定し、`package-lock.json` をコミットする。`strict` を有効にし、`noImplicitAny` だけ外す
3. データの形と、ブラウザ・Node の最小の宣言を `types/omp.d.ts` の 1 か所に置く（`@types/node` は足さない）
4. Dependabot：版の更新の設定（`dependabot.yml`）は足さず、今の脆弱性の更新に任せる（前提 H4 は人間が確かめる）
5. 型の検査の job は、リリースの job の前提にしない
6. 画面と出力が変わらないので、モックは作らない（`mock.md` に理由を書いた）

## 報告

1. 変更内容：要件 9 節の spec 一式（タスク：なし。実装は `tasks.md` の 1〜3）
2. 確認方法と結果（試作。リポジトリの外の作業用の場所で）：
   - TypeScript 5.9.3 と 7.0.2 を入れ、対象の 5 つのモジュールに、型の注記なしで型の検査を掛けた（`spec.md` の表）。指摘にコードの誤りは無かった
   - TypeScript 7.0.2 のロックファイルを、リポジトリの中に置いて `tests/check_public.py` に掛けた：指摘 0 件（前提 H2。最初はリポジトリの外のパスで試したので、中に置いて試し直した）
   - Dependabot の版の更新の設定（`.github/dependabot.yml`）は無いことを確かめた
   - spec を書いたあと読み直して、設定の説明の誤り（`allowJs` が要ることを書いていなかった）を直した
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：実装はまだないので、`e2e.feature` の 4 シナリオは未実施。前提 H1・H3・H4 は未確認
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
