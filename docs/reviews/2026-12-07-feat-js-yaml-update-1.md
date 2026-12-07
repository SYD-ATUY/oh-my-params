Status: In Review

# feat/js-yaml-update-1

- 承認の対象：`aa079de`（`feat/js-yaml-update-1`）
- 変更の区分：重要（理由：YAML の読み込み（値の決め方の土台）と、配布物に同梱するライブラリ。`PROJECT.md` 7 節）

## 承認していただく事項

1. `feat/js-yaml-update-1` を `main` に取り込む

## 報告

1. 変更内容（タスク：`docs/specs/js-yaml-update/tasks.md` の 1）：
   - `vendor/js-yaml.min.js`：4.1.0 から 4.3.3 にした。npm の `dist/js-yaml.min.js` の先頭に `/*! js-yaml 4.3.3 https://github.com/nodeca/js-yaml @license MIT */` を加え、最後の `sourceMappingURL` の行を除いたもの
   - `vendor/js-yaml.LICENSE`：npm のパッケージの `LICENSE` と同じ内容で、変更はない
   - `src/nac.js`：`loadAll` に `maxTotalMergeKeys: MAX_TOTAL_MERGE_KEYS`（1000000）を渡す。理由をコメントに書いた
   - `NOTICE`：版の表記を 4.3.3 にした
   - `tests/run.js`：試験を 2 件加えた（正当な大きい取り込みが読めること、マージキーの連鎖が 1 秒以内に誤りになること）
2. 確認方法と結果：
   - npm のパッケージの tarball の完全性のハッシュ（sha512）が、npm の示す値と一致することを確かめた
   - 同梱したファイルが、先頭の 1 行と除いた最後の 1 行のほかは、npm のファイルと同じであることを `diff` で確かめた
   - 試験を先に書き、次の順に確かめた：
     - 4.1.0 のまま：連鎖の試験が失敗した（誤りにならずに読み込む）
     - 4.3.3 に差し替えた後：正当な大きい取り込みの試験が失敗した（既定の上限）
     - `nac.js` で上限を引き上げた後：両方とも通った
   - `npm test`（終了コード 0）：`tests/run.js` 227 件成功（既存の YAML の試験 4 件と、値の出どころの試験を含む）、`tests/test_check_public.py` 38 件成功、`check_public` 指摘 0 件
   - `python3 build.py`：成功。できた HTML に、js-yaml の版とライセンスの表記が 1 つあり、`sourceMappingURL=js-yaml` がないことを確かめた
   - `node tests/smoke.js`：公式の nac-aci の例 2 つ × カタログ 2 版で、すべて ok
   - `node bin/omp.js check tests/fixtures/sample`：終了コード 0
   - `tests/fixtures/` に、アンダースコアを含む数字（4.2.0 から文字列として読む）がないことを確かめた
3. 動作を検証していない部分：
   - **ビルドした HTML を、ブラウザで開いていない**（前提 D1 のうち、ブラウザで `window.jsyaml` として読めること）。Node.js で読めることは試験で確かめた
   - `docs/specs/js-yaml-update/e2e.feature` のシナリオ：
     - 修正版を同梱する（AC-4-1、AC-4-3）：手動の確認を、上の 2 のとおり行った
     - YAML の読み方は変わらない（AC-4-2）：試験と smoke test で確かめた
     - 正当な大きい取り込みは読める（AC-4-4）、マージキーの連鎖で止まらない（AC-4-1）：試験で確かめた
   - 前提 D4（3 件の脆弱性が直っていること）は、範囲と変更履歴に加えて、マージキーの連鎖については試験で確かめた。`!!omap` の脆弱性（GHSA-5p4m-2wfm-xmqj）は試していない。`nac.js` は CORE スキーマを使い、`!!omap` を読まない
   - `spec.md` の前提の状態の列は、まだ更新していない（取り込んだ後、確かめた結果の記録として更新する）
4. spec・設計判断との差分、上流に戻すべき疑問点：なし
5. Output 文書の再生成：不要（Output 文書はまだない）
