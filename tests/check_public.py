#!/usr/bin/env python3
"""Check that files to be published contain no site- or customer-specific data.

    python3 tests/check_public.py            # files tracked or staged in git
    python3 tests/check_public.py PATH...    # given files

What it checks:
  * IPv4 addresses outside documentation (RFC 5737), private (RFC 1918),
    loopback, link-local, multicast and 0.0.0.0/255.x ranges
  * e-mail addresses (except noreply / example domains)
  * words listed in .public-denylist (one per line, case-insensitive). That file
    is git-ignored: put customer names, site codes, host names, tenant names there.

Exit code 1 when something is found. Used by CI and by scripts/pre-commit.
"""
import ipaddress
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = ("vendor/", "dist/", ".git/")
SKIP_FILES = {"tests/check_public.py", "THIRD_PARTY_NOTICES.txt", "LICENSE"}  # LICENSE and notices: third-party texts
ALLOWED_NETS = [ipaddress.ip_network(n) for n in (
    "192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24",      # RFC 5737 documentation
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",         # RFC 1918
    "127.0.0.0/8", "169.254.0.0/16", "224.0.0.0/4", "0.0.0.0/8", "255.0.0.0/8",
)]
IP_RE = re.compile(r"(?<![\d.])((?:\d{1,3}\.){3}\d{1,3})(?:/\d{1,2})?(?![\d.])")
MAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
MAIL_OK = re.compile(r"(noreply|no-reply|example\.(com|org|net))", re.I)


def files(args):
    if args:
        return [Path(a) for a in args]
    out = subprocess.check_output(["git", "-C", str(ROOT), "ls-files", "--cached", "--others", "--exclude-standard"], text=True)
    return [ROOT / f for f in out.splitlines()]


def main():
    deny_file = ROOT / ".public-denylist"
    deny = [w.strip() for w in deny_file.read_text(encoding="utf-8").splitlines() if w.strip() and not w.startswith("#")] if deny_file.exists() else []
    deny_re = [re.compile(re.escape(w), re.I) for w in deny]
    found = []
    for f in files(sys.argv[1:]):
        rel = f.resolve().relative_to(ROOT).as_posix() if f.resolve().is_relative_to(ROOT) else str(f)
        if rel.startswith(SKIP_DIRS) or rel in SKIP_FILES or not f.is_file():
            continue
        try:
            text = f.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        for n, line in enumerate(text.splitlines(), 1):
            for m in IP_RE.finditer(line):
                try:
                    ip = ipaddress.ip_address(m.group(1))
                except ValueError:
                    continue
                if not any(ip in net for net in ALLOWED_NETS):
                    found.append(f"{rel}:{n}: public IPv4 address {m.group(1)} (use 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24)")
            for m in MAIL_RE.finditer(line):
                if not MAIL_OK.search(m.group(0)):
                    found.append(f"{rel}:{n}: e-mail address {m.group(0)}")
            for w, r in zip(deny, deny_re):
                if r.search(line):
                    found.append(f"{rel}:{n}: denylisted word")
    for x in found:
        print(x)
    print(f"check_public: {len(found)} finding(s){'' if deny else ' (no .public-denylist; only generic checks ran)'}")
    sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
