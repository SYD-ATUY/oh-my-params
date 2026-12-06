#!/usr/bin/env python3
"""Check that files to be published contain no site- or customer-specific data.

    python3 tests/check_public.py            # files tracked or staged in git
    python3 tests/check_public.py PATH...    # given files
    --require-denylist                       # fail (exit 2) when there are no denylisted words

What it checks:
  * IPv4 addresses outside documentation (RFC 5737), private (RFC 1918),
    loopback, link-local, multicast and 0.0.0.0/255.x ranges
  * IPv6 addresses outside documentation (2001:db8::/32), unique local, link-local,
    loopback, multicast and unspecified
  * e-mail addresses (except noreply / example domains)
  * words listed in .public-denylist (one per line, case-insensitive). That file
    is git-ignored: put customer names, site codes, host names, tenant names there.
    Words in the environment variable OMP_PUBLIC_DENYLIST (same format) are added;
    CI passes them from a secret.
  * in NaC data (YAML with apic: or defaults: at the top): secret attributes
    (catalog/overrides.yaml secrets, as the viewer masks them) whose value is not
    !env, !vault or sample-not-a-real-..., and serial numbers not starting with SAMPLE.
  * private key blocks (PEM) and access tokens of a known shape (GitHub, AWS
    access key IDs, Slack) in any text file.
    Secret values and tokens are never printed.
  * text metadata in PNG images (tEXt, zTXt, iTXt, eXIf). Other binary files are
    listed as not checked; that alone does not fail.

Exit code 1 when something is found, 2 when the check cannot run (PyYAML or
catalog/overrides.yaml missing, unknown option, or no denylisted words with
--require-denylist). Used by CI and by scripts/pre-commit.
"""
import ipaddress
import os
import re
import struct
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
ALLOWED_NETS6 = [ipaddress.ip_network(n) for n in (
    "2001:db8::/32",                                         # RFC 3849 documentation
    "fc00::/7", "fe80::/10", "::1/128", "ff00::/8", "::/128",
)]
# 候補を広めに拾い、ipaddress で確かめる。値の入ったグループが 1 つ以下のもの（::、::2）は、
# コードの x[::2] などと区別できないため見ない
IP6_RE = re.compile(r"(?<![\w:.])((?:[0-9A-Fa-f]{0,4}:){2,7}[0-9A-Fa-f]{0,4})(?:/\d{1,3})?(?![\w:.])")
IP_RE = re.compile(r"(?<![\d.])((?:\d{1,3}\.){3}\d{1,3})(?:/\d{1,2})?(?![\d.])")
MAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
MAIL_OK = re.compile(r"(noreply|no-reply|example\.(com|org|net))", re.I)
# 形の決まったものだけを探す。エントロピーで推定する検出は誤検出が多く、見本の値を書きにくくするため採らない
PRIVATE_KEY_RE = re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----")
TOKEN_RES = [
    ("GitHub", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})")),
    ("AWS", re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b")),
    ("Slack", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}")),
]
NAC_ROOT_RE = re.compile(r"^(apic|defaults):", re.M)
SECRET_TAGS = ("!env", "!vault")
SAMPLE_SECRET = "sample-not-a-real-"
SAMPLE_SERIAL = "SAMPLE"
NULL_TAG = "tag:yaml.org,2002:null"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
# 作成ソフト、作者、元のパス、Exif（機器や位置）が入りうるチャンク
PNG_TEXT_CHUNKS = (b"tEXt", b"zTXt", b"iTXt", b"eXIf")


class SetupError(Exception):
    """検査を始められない。秘密の判定なしに「指摘 0 件」と出さないよう、止める。"""


def files(args):
    if args:
        return [Path(a) for a in args]
    out = subprocess.check_output(["git", "-C", str(ROOT), "ls-files", "--cached", "--others", "--exclude-standard"], text=True)
    return [ROOT / f for f in out.splitlines()]


def load_denylist(root, environ):
    """禁止語：root/.public-denylist と環境変数 OMP_PUBLIC_DENYLIST（どちらも 1 行 1 語、空行と # で始まる行を除く）。重複は 1 つ。"""
    deny_file = root / ".public-denylist"
    text = (deny_file.read_text(encoding="utf-8") if deny_file.exists() else "") + "\n" + environ.get("OMP_PUBLIC_DENYLIST", "")
    words = [w.strip() for w in text.splitlines() if w.strip() and not w.startswith("#")]
    return list(dict.fromkeys(words))


def load_secrets(root):
    """秘密の属性の判定：(属性名のパターン, パス)。画面の伏せ字（src/model.js の isSecret）と同じ一覧を使う。"""
    try:
        import yaml
    except ImportError:
        raise SetupError("PyYAML is required (pip install pyyaml)")
    try:
        s = yaml.safe_load((root / "catalog/overrides.yaml").read_text(encoding="utf-8"))["secrets"]
        return [re.compile(x) for x in s["attr_patterns"]], set(s["paths"])
    except (OSError, KeyError, TypeError, yaml.YAMLError) as e:
        raise SetupError(f"cannot read secrets from catalog/overrides.yaml ({e.__class__.__name__})")


def check_file(name, data, deny, secrets):
    """ファイル 1 つ（名前とバイト列）：(指摘, 検査できたか)。PNG はメタデータだけを見る。行の無い指摘は行番号が None。"""
    if data.startswith(PNG_SIGNATURE):
        kinds = png_text_chunks(data)
        return ([(None, f"image metadata ({k})") for k in kinds], True) if kinds is not None else ([], False)
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return [], False
    return check_content(name, text, deny, secrets), True


def png_text_chunks(data):
    """PNG のテキストのメタデータのチャンクの種類（出てきた順、重複なし）。途中で切れた PNG は None。"""
    kinds, i = [], len(PNG_SIGNATURE)
    while i + 8 <= len(data):
        length, kind = struct.unpack(">I4s", data[i:i + 8])
        if i + 12 + length > len(data):
            return None
        if kind in PNG_TEXT_CHUNKS and kind.decode() not in kinds:
            kinds.append(kind.decode())
        if kind == b"IEND":
            return kinds
        i += 12 + length
    return None


def check_content(name, text, deny, secrets):
    """ファイル 1 つ（名前と内容）の指摘：[(行番号, 内容)]。NaC のデータなら秘密の値とシリアル番号も見る。"""
    found = check_text(text, deny)
    if name.endswith((".yaml", ".yml")) and NAC_ROOT_RE.search(text):
        found += check_nac_data(text, secrets)
    return sorted(found, key=lambda f: f[0])


def check_nac_data(text, secrets):
    """NaC のデータの秘密の値とシリアル番号。行の正規表現ではフローの書き方（{ password: x }）を取りこぼすため、ノードの木で見る。"""
    import yaml
    from yaml.nodes import MappingNode, ScalarNode, SequenceNode
    attr_res, paths = secrets
    try:
        docs = list(yaml.compose_all(text, Loader=yaml.SafeLoader))
    except yaml.YAMLError as e:
        mark = getattr(e, "problem_mark", None)
        return [(mark.line + 1 if mark else 1, "NaC data that cannot be read as YAML")]
    found = set()  # マージキー（<<）で同じノードを何度もたどるため、重複を除く

    def allowed_secret(node):
        return node.tag in SECRET_TAGS or node.tag == NULL_TAG or node.value == "" or str(node.value).startswith(SAMPLE_SECRET)

    def walk(node, path):
        # path はデータモデル上のパス（apic: の下から。リストの要素は数えない。src/model.js と同じ）
        if isinstance(node, SequenceNode):
            for item in node.value:
                walk(item, path)
            return
        if not isinstance(node, MappingNode):
            return
        for k, v in node.value:
            attr = str(k.value)
            if attr == "<<":
                walk(v, path)
                continue
            full = f"{path}.{attr}" if path else attr
            if full in paths or path in paths or any(r.search(attr) for r in attr_res):
                values = [v] if isinstance(v, ScalarNode) else [x for x in v.value if isinstance(x, ScalarNode)] if isinstance(v, SequenceNode) else []
                for x in values:
                    if not allowed_secret(x):
                        found.add((x.start_mark.line + 1, f"secret value in {attr} (use !env, !vault or {SAMPLE_SECRET}...)"))
            if attr == "serial_number" and isinstance(v, ScalarNode) and not str(v.value).startswith(SAMPLE_SERIAL):
                found.add((v.start_mark.line + 1, f"serial number not starting with {SAMPLE_SERIAL}"))
            walk(v, full)

    for doc in docs:
        if not isinstance(doc, MappingNode):
            continue
        for k, v in doc.value:
            if k.value == "apic":
                walk(v, "")
            elif k.value == "defaults" and isinstance(v, MappingNode):
                for k2, v2 in v.value:
                    if k2.value == "apic":
                        walk(v2, "")
    return sorted(found)


def check_text(text, deny):
    """テキスト 1 つの指摘：[(行番号, 内容)]。ファイルにも履歴の版にも同じものを使う。"""
    deny_re = [re.compile(re.escape(w), re.I) for w in deny]
    found = []
    for n, line in enumerate(text.splitlines(), 1):
        for m in IP_RE.finditer(line):
            try:
                ip = ipaddress.ip_address(m.group(1))
            except ValueError:
                continue
            if not any(ip in net for net in ALLOWED_NETS):
                found.append((n, f"public IPv4 address {m.group(1)} (use 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24)"))
        for m in IP6_RE.finditer(line):
            if sum(1 for g in m.group(1).split(":") if g) < 2:
                continue
            try:
                ip = ipaddress.IPv6Address(m.group(1))
            except ValueError:
                continue
            if not any(ip in net for net in ALLOWED_NETS6):
                found.append((n, f"public IPv6 address {m.group(1)} (use 2001:db8::/32)"))
        for m in MAIL_RE.finditer(line):
            if not MAIL_OK.search(m.group(0)):
                found.append((n, f"e-mail address {m.group(0)}"))
        if PRIVATE_KEY_RE.search(line):
            found.append((n, "private key block"))
        for kind, r in TOKEN_RES:
            if r.search(line):
                found.append((n, f"access token ({kind})"))
        for r in deny_re:
            if r.search(line):
                found.append((n, "denylisted word"))
    return found


def main():
    options = [a for a in sys.argv[1:] if a.startswith("--")]
    paths = [a for a in sys.argv[1:] if not a.startswith("--")]
    for o in options:
        if o != "--require-denylist":
            print(f"check_public: unknown option {o}")
            sys.exit(2)
    deny = load_denylist(ROOT, os.environ)
    if "--require-denylist" in options and not deny:
        # 公開の前の検査で、禁止語を渡し忘れたまま「指摘 0 件」と出さないため
        print("check_public: no denylisted words (.public-denylist or OMP_PUBLIC_DENYLIST); refusing to check for publishing")
        sys.exit(2)
    try:
        secrets = load_secrets(ROOT)
    except SetupError as e:
        print(f"check_public: {e}")
        sys.exit(2)
    found, unchecked = [], []
    for f in files(paths):
        rel = f.resolve().relative_to(ROOT).as_posix() if f.resolve().is_relative_to(ROOT) else str(f)
        if rel.startswith(SKIP_DIRS) or rel in SKIP_FILES or not f.is_file():
            continue
        findings, checked = check_file(rel, f.read_bytes(), deny, secrets)
        if not checked:
            unchecked.append(rel)
        found += [f"{rel}: {msg}" if n is None else f"{rel}:{n}: {msg}" for n, msg in findings]
    for x in found:
        print(x)
    if unchecked:
        print(f"not checked (binary): {len(unchecked)} file{'' if len(unchecked) == 1 else 's'}")
        for x in unchecked:
            print(f"  {x}")
    print(f"check_public: {len(found)} finding(s){'' if deny else ' (no .public-denylist; only generic checks ran)'}")
    sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
