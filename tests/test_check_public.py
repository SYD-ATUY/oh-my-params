#!/usr/bin/env python3
"""Tests for tests/check_public.py: `python3 tests/test_check_public.py` (part of `npm test`).

公開してはならない値（公開のアドレス、メールアドレス、禁止語）は、このファイル自体が検査に
引っかからないよう、実行時に組み立てる。
"""
import importlib.util
import os
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "check_public.py"

spec = importlib.util.spec_from_file_location("check_public", SCRIPT)
cp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cp)

PUBLIC_IP = "8.8." + "4.4"
MAIL = "someone" + "@" + "corp.test"


def png(*chunks):
    """チャンク（種類, 中身）を並べた PNG。IHDR と IEND は付ける。"""
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 0, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + b"".join(chunk(k, b) for k, b in chunks) + chunk(b"IEND", b"")


def run(*args, env=None):
    """スクリプトを実行する。env で環境変数を足す（OMP_PUBLIC_DENYLIST は、渡さなければ消す）。"""
    e = {k: v for k, v in os.environ.items() if k != "OMP_PUBLIC_DENYLIST"}
    e.update(env or {})
    r = subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], capture_output=True, text=True, env=e)
    return r.returncode, r.stdout


class CommandLine(unittest.TestCase):
    """スクリプトとしての振る舞い（ファイルを指定したとき）。"""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, name, text):
        p = self.dir / name
        p.write_text(text, encoding="utf-8")
        return p

    def test_clean_file_passes(self):
        p = self.write("ok.yaml", "address: 192.0.2.1/24\nmail: noreply@example.com\n")
        code, out = run(p)
        self.assertEqual(code, 0)
        self.assertIn("check_public: 0 finding(s)", out)

    def test_findings_fail_with_path_and_line(self):
        p = self.write("bad.md", f"line one\nserver {PUBLIC_IP}\ncontact {MAIL}\n")
        code, out = run(p)
        self.assertEqual(code, 1)
        self.assertIn(f"{p}:2: public IPv4 address {PUBLIC_IP}", out)
        self.assertIn(f"{p}:3: e-mail address {MAIL}", out)
        self.assertIn("check_public: 2 finding(s)", out)

    def test_binary_file_is_skipped(self):
        p = self.dir / "image.bin"
        p.write_bytes(b"\xff\xfe\x00" + PUBLIC_IP.encode())
        self.assertEqual(run(p)[0], 0)

    def test_png_metadata(self):
        # AC-1-5
        bad = self.dir / "bad.png"
        bad.write_bytes(png((b"tEXt", b"Author\x00someone"), (b"eXIf", b"MM\x00*"), (b"tEXt", b"Software\x00x")))
        clean = self.dir / "clean.png"
        clean.write_bytes(png((b"IDAT", zlib.compress(b"\x00\x00"))))
        self.assertEqual(cp.check_file(bad.name, bad.read_bytes(), [], None), ([(None, "image metadata (tEXt)"), (None, "image metadata (eXIf)")], True))
        self.assertEqual(cp.check_file(clean.name, clean.read_bytes(), [], None), ([], True))
        code, out = run(bad, clean)
        self.assertEqual(code, 1)
        self.assertIn(f"{bad}: image metadata (tEXt)\n{bad}: image metadata (eXIf)\n", out)
        self.assertNotIn("someone", out)

    def test_binary_not_checked(self):
        # AC-1-5。検査できないファイルは指摘とは別に示し、それだけでは失敗しない
        a, b = self.dir / "manual.pdf", self.dir / "broken.png"
        a.write_bytes(b"%PDF-1.7\n\xff\xfe")
        b.write_bytes(png()[:20])  # 途中で切れた PNG
        code, out = run(a, b)
        self.assertEqual(code, 0)
        self.assertIn(f"not checked (binary): 2 files\n  {a}\n  {b}\n", out)
        self.assertIn("check_public: 0 finding(s)", out)

    def test_repository_images_have_no_metadata(self):
        for p in sorted((HERE.parent / "docs/images").rglob("*.png")):
            with self.subTest(p.name):
                self.assertEqual(cp.check_file(p.name, p.read_bytes(), [], None), ([], True))


class CheckText(unittest.TestCase):
    """テキスト 1 つの検査。"""

    def lines(self, text, deny=()):
        return cp.check_text(text, list(deny))

    def test_public_ipv4(self):
        self.assertEqual(self.lines(f"a\nip {PUBLIC_IP}/32\n"), [(2, f"public IPv4 address {PUBLIC_IP} (use 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24)")])

    def test_allowed_ipv4_ranges(self):
        text = "\n".join(["192.0.2.1", "198.51.100.1", "203.0.113.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "127.0.0.1", "169.254.1.1", "239.1.1.1", "0.0.0.0", "255.255.255.0"])
        self.assertEqual(self.lines(text), [])

    def test_not_an_address(self):
        self.assertEqual(self.lines("version 1.2.3.4.5\nvalue 999.1.1.1\n"), [])

    def test_email(self):
        self.assertEqual(self.lines(f"x {MAIL}\n"), [(1, f"e-mail address {MAIL}")])

    def test_allowed_email(self):
        self.assertEqual(self.lines("noreply@github.com\nuser@example.org\nno-reply@x.test\n"), [])

    def test_denylisted_word_is_not_printed(self):
        word = "Acme" + "Corp"
        found = self.lines(f"one\nhost {word.upper()}-01\n", [word])
        self.assertEqual(found, [(2, "denylisted word")])

    def test_private_key_and_tokens(self):
        # AC-1-2、AC-1-10。本物と同じ形の文字列は、このファイルが検査に引っかからないよう組み立てる
        dash = "-" * 5
        tokens = {
            "github": "gh" + "p_" + "A1b2" * 9,
            "github_pat": "github" + "_pat_" + "A1b2_" * 6,
            "aws": "AK" + "IA" + "ABCDEFGH23456789",
            "slack": "xo" + "xb-" + "1234567890-abcdefghij",
        }
        text = "\n".join([
            f"{dash}BEGIN RSA PRIVATE KEY{dash}",
            "MIIEpAIBAAKCAQEA",
            f"{dash}END RSA PRIVATE KEY{dash}",
            f"{dash}BEGIN OPENSSH PRIVATE KEY{dash}",
            f"token: {tokens['github']}",
            f"GH_TOKEN={tokens['github_pat']}",
            f"aws_access_key_id = {tokens['aws']}",
            f"SLACK={tokens['slack']}",
        ])
        found = self.lines(text)
        self.assertEqual(found, [
            (1, "private key block"),
            (4, "private key block"),
            (5, "access token (GitHub)"),
            (6, "access token (GitHub)"),
            (7, "access token (AWS)"),
            (8, "access token (Slack)"),
        ])
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "notes.md"
            p.write_text(text, encoding="utf-8")
            code, out = run(p)
        self.assertEqual(code, 1)
        for t in tokens.values():
            self.assertNotIn(t, out)

    def test_not_tokens(self):
        dash = "-" * 5
        text = "\n".join([
            f"{dash}BEGIN PUBLIC KEY{dash}",
            f"{dash}BEGIN CERTIFICATE{dash}",
            "ghp_example",
            "AKIA_EXAMPLE",
            "xoxb-short",
            "privacy_key: sample-not-a-real-key",
        ])
        self.assertEqual(self.lines(text), [])

    def test_ipv6(self):
        # AC-1-3。文書用・ユニークローカル・リンクローカル・ループバック・マルチキャスト・未指定は許す
        public = "2400:cb" + "00::1"
        text = "\n".join([
            "a 2001:db8::1", "b 2001:DB8:0:1::/64", "c fd00::1", "d fe80::1%eth0", "e ::1", "f ff02::1", "g ::",
            f"server {public}",
            f"prefix [{public}]:443",
        ])
        self.assertEqual(self.lines(text), [
            (8, f"public IPv6 address {public} (use 2001:db8::/32)"),
            (9, f"public IPv6 address {public} (use 2001:db8::/32)"),
        ])

    def test_not_ipv6(self):
        # 2 つ以上の値の入ったグループを持たないもの、時刻、MAC、コードの :: は IPv6 として扱わない
        self.assertEqual(self.lines("std::vector\n12:30:45\naa:bb:cc:dd:ee:ff\nx[::2]\nNote::\n"), [])


SECRETS = cp.load_secrets(HERE.parent)


class NacData(unittest.TestCase):
    """NaC のデータの YAML の秘密の値とシリアル番号（AC-1-1、AC-1-4、AC-1-10）。"""

    def lines(self, text, name="data.nac.yaml"):
        return cp.check_content(name, text, [], SECRETS)

    def test_secret_value_in_nac_yaml(self):
        value = "real-looking-" + "value"
        text = f"apic:\n  tenants:\n    - name: T\n      password: {value}\n      bgp_peers:\n        - {{ ip: 192.0.2.1, auth_key: {value} }}\n"
        self.assertEqual(self.lines(text), [
            (4, "secret value in password (use !env, !vault or sample-not-a-real-...)"),
            (6, "secret value in auth_key (use !env, !vault or sample-not-a-real-...)"),
        ])
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "t.nac.yaml"
            p.write_text(text, encoding="utf-8")
            code, out = run(p)
        self.assertEqual(code, 1)
        self.assertNotIn(value, out)

    def test_secret_allowed_forms(self):
        text = (
            "apic:\n  fabric_policies:\n    config_passphrase: !env PASS\n"
            "    pod_policies:\n      snmp_policies:\n        - name: S\n"
            "          communities: [!vault secret/x, sample-not-a-real-community, !env C]\n"
            "  tenants:\n    - name: T\n      password: sample-not-a-real-password\n      token: \"\"\n      private_key:\n"
        )
        self.assertEqual(self.lines(text), [])

    def test_secret_paths_from_overrides(self):
        # communities は名前のパターンに当たらず、overrides.yaml の paths でだけ秘密になる
        text = (
            "apic:\n  fabric_policies:\n    pod_policies:\n      snmp_policies:\n        - name: S\n"
            "          communities:\n            - site-community\n            - name: other-community\n"
        )
        self.assertEqual([n for n, _ in self.lines(text)], [7, 8])

    def test_secret_under_defaults(self):
        text = "defaults:\n  apic:\n    fabric_policies:\n      config_passphrase: plain\n"
        self.assertEqual([n for n, _ in self.lines(text)], [4])

    def test_secret_through_merge_key(self):
        text = "x: &peer { password: plain }\napic:\n  tenants:\n    - name: T\n      <<: *peer\n"
        self.assertEqual([n for n, _ in self.lines(text)], [1])

    def test_unparsable_nac_yaml(self):
        self.assertEqual(self.lines("apic:\n  tenants: [\n"), [(3, "NaC data that cannot be read as YAML")])

    def test_serial_number(self):
        serial = "FDO" + "12345678"
        text = f"apic:\n  node_policies:\n    nodes:\n      - {{ id: 101, serial_number: SAMPLE0101 }}\n      - {{ id: 102, serial_number: {serial} }}\n"
        self.assertEqual(self.lines(text), [(5, "serial number not starting with SAMPLE")])

    def test_other_yaml_is_not_nac_data(self):
        self.assertEqual(self.lines("jobs:\n  x:\n    key: plain\n    password: plain\n", "ci.yml"), [])

    def test_text_checks_also_apply(self):
        self.assertEqual(self.lines(f"apic:\n  x: {PUBLIC_IP}\n"), [(2, f"public IPv4 address {PUBLIC_IP} (use 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24)")])

    def test_fixtures_have_no_findings(self):
        for p in sorted((HERE / "fixtures").rglob("*.yaml")):
            with self.subTest(p.name):
                self.assertEqual(self.lines(p.read_text(encoding="utf-8"), p.name), [])

    def test_missing_overrides_stops(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(cp.SetupError):
                cp.load_secrets(Path(d))


class Denylist(unittest.TestCase):
    def test_reads_words_ignoring_blank_and_comment_lines(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / ".public-denylist").write_text("# comment\n\n  word-a  \nword-b\n", encoding="utf-8")
            self.assertEqual(cp.load_denylist(Path(d), {}), ["word-a", "word-b"])

    def test_missing_file_is_empty(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(cp.load_denylist(Path(d), {}), [])

    def test_words_from_file_and_environment(self):
        # AC-1-7。同じ規則で読み、重複は 1 つにする
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / ".public-denylist").write_text("word-a\nword-b\n", encoding="utf-8")
            env = {"OMP_PUBLIC_DENYLIST": "# from a secret\nword-b\n\n  word-c \n"}
            self.assertEqual(cp.load_denylist(Path(d), env), ["word-a", "word-b", "word-c"])

    def test_denylist_from_env(self):
        # AC-1-7、AC-1-10
        w1, w2 = "Acme" + "Corp", "site" + "-xyz"
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "notes.md"
            p.write_text(f"one {w1.lower()}\ntwo\nthree {w2.upper()}\n", encoding="utf-8")
            code, out = run(p, env={"OMP_PUBLIC_DENYLIST": f"{w1}\n{w2}\n"})
        self.assertEqual(code, 1)
        self.assertIn(f"{p}:1: denylisted word\n{p}:3: denylisted word\n", out)
        self.assertNotIn(w1.lower(), out.lower())
        self.assertNotIn(w2.lower(), out.lower())

    def test_require_denylist(self):
        # AC-1-8
        if (HERE.parent / ".public-denylist").exists():
            self.skipTest(".public-denylist exists in this working tree")
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "notes.md"
            p.write_text("nothing here\n", encoding="utf-8")
            code, out = run("--require-denylist", p)
            self.assertEqual(code, 2)
            self.assertIn("no denylisted words", out)
            code, out = run("--require-denylist", p, env={"OMP_PUBLIC_DENYLIST": "word"})
            self.assertEqual(code, 0)

    def test_unknown_option(self):
        code, out = run("--no-such-option")
        self.assertEqual(code, 2)
        self.assertIn("unknown option --no-such-option", out)


if __name__ == "__main__":
    unittest.main()
