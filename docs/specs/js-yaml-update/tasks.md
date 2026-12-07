Status: In Review

# 同梱の js-yaml の既知の脆弱性を直す：タスク

| # | タスク | 受け入れ基準 | 依存 |
| --- | --- | --- | --- |
| 1 | マージキーの連鎖と正当な大きい取り込みの試験を先に書き、`vendor/js-yaml.min.js`（表記を加え、source map の行を除く）と `vendor/js-yaml.LICENSE` を 4.3.3 にし、`src/nac.js` で `maxTotalMergeKeys` を引き上げ、`NOTICE` の版を直す | AC-4-1〜AC-4-4 | なし |
