#!/usr/bin/env python3
"""Tests for tests/check_public.py: `python3 tests/test_check_public.py` (part of `npm test`).

公開してはならない値（公開のアドレス、メールアドレス、禁止語）は、このファイル自体が検査に
引っかからないよう、実行時に組み立てる。
"""
import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "check_public.py"

spec = importlib.util.spec_from_file_location("check_public", SCRIPT)
cp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cp)

PUBLIC_IP = "8.8." + "4.4"
MAIL = "someone" + "@" + "corp.test"


def run(*paths):
    r = subprocess.run([sys.executable, str(SCRIPT), *map(str, paths)], capture_output=True, text=True)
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


class Denylist(unittest.TestCase):
    def test_reads_words_ignoring_blank_and_comment_lines(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / ".public-denylist").write_text("# comment\n\n  word-a  \nword-b\n", encoding="utf-8")
            self.assertEqual(cp.load_denylist(Path(d)), ["word-a", "word-b"])

    def test_missing_file_is_empty(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(cp.load_denylist(Path(d)), [])


if __name__ == "__main__":
    unittest.main()
