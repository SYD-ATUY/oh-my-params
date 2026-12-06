Status: In Review

# 出力の文字のモック

`tests/check_public.py` の出力の形です。パスと値は架空のものです。

## 指摘があるとき（終了コード 1）

```text
$ python3 tests/check_public.py
tests/fixtures/sample/tenant_a.nac.yaml:72: secret value in password (use !env, !vault or sample-not-a-real-...)
tests/fixtures/sample/node_policies.nac.yaml:7: serial number not starting with SAMPLE
docs/notes.md:12: private key block
docs/notes.md:30: access token (GitHub)
docs/notes.md:41: public IPv6 address <address> (use 2001:db8::/32)
docs/images/sheets.png: image metadata (tEXt)
README.md:88: denylisted word
not checked (binary): 1 file
  docs/manual.pdf
check_public: 7 finding(s)
```

## 履歴の検査（終了コード 1）

```text
$ python3 tests/check_public.py --history --require-denylist
3f2a9c1 tests/fixtures/sample/tenant_a.nac.yaml:72: secret value in password (use !env, !vault or sample-not-a-real-...)
a16bed3 commit author e-mail
a16bed3 commit message:3: denylisted word
check_public: 3 finding(s) in history (128 files in 36 commits; allowed: 2)
```

## 禁止語がないとき（`--require-denylist`、終了コード 2）

```text
$ python3 tests/check_public.py --history --require-denylist
check_public: no denylisted words (.public-denylist or OMP_PUBLIC_DENYLIST); refusing to check for publishing
```

## 指摘がないとき（終了コード 0）

```text
$ python3 tests/check_public.py
check_public: 0 finding(s) (no .public-denylist; only generic checks ran)
```

- 「commit author e-mail」は、そのアドレスを出しません。作者のメールアドレスは個人の情報のためです。
- 1 行目の `password` は属性の名前で、値ではありません。
- `allowed: 2` は、許可リスト（`tests/public-allowlist.txt`）で許可した指摘の件数です。許可リストのない手元の検査では出しません。
