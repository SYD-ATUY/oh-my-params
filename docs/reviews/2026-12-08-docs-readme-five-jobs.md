Status: In Review

# docs/readme-five-jobs

- 承認の対象：`eb2a2e0`（`docs/readme-five-jobs`）
- 変更の区分：軽微（理由：README と画像だけの変更で、ソフトの振る舞いを変えない）

## 承認していただく事項

1. `docs/readme-five-jobs` を `main` に取り込む
2. README の文のうち、渡していただいた版に無い、こちらで書いた部分：
   - 主な特徴の既定値の色（灰色・青みの灰色・琥珀色）と、制限事項の条件付きの既定値の文。今のコードの振る舞いに合わせた（`docs/specs/default-certainty/`、`docs/specs/default-conditions/`）
   - 5 つの役割の図の代替テキストと、図の下の 1 行（表にあったリンク：`examples/pr-review.yml` と `nac-test`）

## 報告

1. 変更内容（タスク：なし）：
   - `README.md`、`README.ja.md`：2026-12-08 に人間から渡していただいた版の文を取り込んだ。5 つの役割の表を図に置き換えた
   - `docs/images/five-jobs.png`、`docs/images/ja/five-jobs.png`：渡していただいた図（1600×760）。埋め込まれていた EXIF（書き出したソフトの名前と画像の ID）を取り除いた。画素のデータは変えていない（取り除く前と後で同じことを確かめた）
   - 渡していただいた版で壊れていたものは、今の README の形に戻した：
     - リンク（`https://www.google.com/search?q=…` になっていたもの）
     - 画面写真 6 枚（両方の版で消えていた）
     - 日本語版のオプションの表の 3 行
     - 日本語版のコードの言語指定と箇条書きの形
     - 冒頭のバッジの名残の 3 行は入れなかった（2026-12-08 の人間の決定）
2. 確認方法と結果：
   - 両方の README のすべてのリンクを確かめた：リポジトリの中のファイルは実在し、`#` のリンクは見出しに対応する。外部のリンクは元の宛先
   - 今の README と比べて消えたリンクは、`../../releases`（Releases の完全な URL になった）と、デモのページ（`?lang=` が付いた）だけ
   - 見出しの違いは、足した「Key Highlights」「Prerequisites」（日本語版は「主な特徴」「動作要件」）と、英語版の「And」が「Additional capabilities」になったことだけ
   - `tests/check_public.py`：画像のメタデータを取り除いた後、指摘 0 件
   - `npm test`（終了コード 0）、`python3 build.py`：成功
3. 動作を検証していない部分：
   - GitHub の画面での README の見え方（図の大きさ、代替テキスト）は見ていない。push の後に人間が確かめる
