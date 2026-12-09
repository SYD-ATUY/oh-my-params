Status: In Review

# feat/merge-key-origin-1

- 承認の対象：`c1d151b`（`feat/merge-key-origin-1`）
- 変更の区分：重要（理由：`src/nac.js` の読み込み。`PROJECT.md` 7 節。値そのものは変えない）

## 承認していただく事項

1. `feat/merge-key-origin-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/merge-key-origin/tasks.md` の 1）：
   - `src/nac.js` の `lineListener`：マップを閉じるとき、キー `<<` の値（マップ、またはマップの並び）の行の記録から、このマップに直接書かれていないキーの行を引き継ぐ。並びは先のマップを優先。`<<` のキーそのものの行は記録から外した（値ではないため）
   - `src/app.js`・`src/i18n-en.js`：出どころの欄の「出どころを特定できませんでした（件数の列・マージキー（<<）で入った値など）」から、マージキーを外した
   - `README.md`・`README.ja.md`：制限事項の、マージキーの行を消した
   - `tests/run.js`：試験 1 件と、秘密の値の試験にマージキーの場合を足した
2. 確認方法と結果：
   - 試験を先に書き、2 件とも落ちることを確かめてから実装した
   - 試験で確かめたこと：
     - 取り込んだ値はアンカーの行（7 行目）、直接書いた値は書いた行（11 行目）
     - `<<: [*bd_more, *bd_base]` では、値も行も先のマップ（14 行目）。後のマップにだけあるキーは後のマップの行（8 行目）
     - マージキーで取り込んだ秘密の値は、出どころがアンカーの行（18 行目）で、行の中身を示さない。秘密でない行（`remote_as`）は示す
   - 前提 H1（js-yaml は、`<<` の値として、アンカーのマップと同じオブジェクトを渡す）：上の試験で確かめた
   - `npm test`（終了コード 0）：`tests/run.js` 299 件成功、`tests/test_check_public.py` 40 件成功、`check_public` 指摘 0 件。型の検査：指摘 0 件
   - `python3 build.py`：成功。smoke test：4 通りすべて ok
3. 動作を検証していない部分：
   - 画面での見え方（`docs/specs/merge-key-origin/e2e.feature` の手動のシナリオ）。ビルドした HTML と、マージキーを使った例の YAML を作業用の場所に置いた（`oh-my-params-mergekey.html`、`mergekey-example/tenant.nac.yaml`）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要
