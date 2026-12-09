#!/usr/bin/env python3
"""Build a data-model catalog from the nac-aci Terraform module.

The public NaC schema is not published in machine-readable form, so the
catalog is derived from the two places that define what the module reads:

  * defaults/defaults.yaml  - object hierarchy and default values
  * aci_*.tf                - every attribute the module reads, and which
                              attributes are lists (``for x in ...``)

Usage:
    python3 catalog/extract.py <path-to-nac-aci-checkout> [-o catalog/nac-aci-<ver>.json]

The output is a generated file. Do not edit it by hand; put manual
adjustments in catalog/overrides.yaml.

Why regex instead of a real HCL parser: the module is written in a regular
style (``for v in try(parent.child, [])`` and ``try(v.attr, local.defaults...)``),
and a dependency-free script is easier to run in CI. Anything the scan misses
is still shown by the viewer, which falls back to the data itself.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import yaml

IDENT = r"[a-z_][a-z0-9_]*"
CHAIN_RE = re.compile(rf"\b({IDENT})((?:\.{IDENT})+)")
FOR_RE = re.compile(rf"\bfor\s+({IDENT})(?:\s*,\s*({IDENT}))?\s+in\s+")
FOREACH_RE = re.compile(rf"for_each\s*=\s*\{{\s*for\s+({IDENT})(?:\s*,\s*({IDENT}))?\s+in\s+")
KEY_LINE_RE = re.compile(r"^\s*key\s*=\s*(.+)$", re.M)
READ_FORM_RE = re.compile(r"try\(\s*[\w.\[\]]+\.(\w+)\s*,\s*local\.defaults\.apic\.([\w.]+)\.\1\b")


def strip_comments(text):
    out = []
    for line in text.splitlines():
        s = line.lstrip()
        if s.startswith("#") or s.startswith("//"):
            out.append("")
        else:
            out.append(line)
    return "\n".join(out)


def bracket_pairs(text):
    """Return list of (open, close) for (), [] and {} (strings included: they are balanced in practice)."""
    pairs, stack = [], []
    match = {")": "(", "]": "[", "}": "{"}
    for i, ch in enumerate(text):
        if ch in "([{":
            stack.append((ch, i))
        elif ch in ")]}":
            if stack and stack[-1][0] == match[ch]:
                _, o = stack.pop()
                pairs.append((o, i))
    return pairs


def enclosing(pairs, pos):
    """Innermost bracket pair containing pos."""
    best = None
    for o, c in pairs:
        if o < pos < c and (best is None or o > best[0]):
            best = (o, c)
    return best


def expr_chain(text, pos):
    """The collection a for-loop iterates: first chain after optional try(/lookup(."""
    m = re.match(rf"\s*(?:try\(|lookup\(|coalesce\()?\s*({IDENT}(?:\.{IDENT})+)", text[pos:])
    return m.group(1) if m else None


class Scanner:
    def __init__(self, roots):
        self.roots = roots            # "local.tenants" -> "tenants"
        self.lists = {}               # path -> "object" | "scalar"
        self.attrs = {}               # path -> {attr: set(kinds)}
        self.maps = set()             # nested map paths
        self.keys = {}                # list path -> [attr...]

    def resolve(self, chain, scopes, pos):
        """chain 'tenant.vrfs' -> data path 'tenants.vrfs' (or None)."""
        segs = chain.split(".")
        for n in range(len(segs), 0, -1):
            head = ".".join(segs[:n])
            if head in self.roots:
                base = self.roots[head]
                rest = segs[n:]
                return ".".join([p for p in [base] + rest if p != ""]) if (base or rest) else ""
        var = segs[0]
        best = None
        for (v, o, c, path) in scopes:
            if v == var and o <= pos <= c and (best is None or o > best[0]):
                best = (o, path)
        if best is None:
            return None
        return ".".join([p for p in [best[1]] + segs[1:] if p])

    def scan_file(self, text):
        text = strip_comments(text)
        pairs = bracket_pairs(text)
        scopes = []  # (var, open, close, item_path)

        # for_each = { for v in X : ... => v } binds each.value inside the enclosing block
        for m in FOREACH_RE.finditer(text):
            var = m.group(2) or m.group(1)
            chain = expr_chain(text, m.end())
            if not chain:
                continue
            body = enclosing(pairs, m.start())  # the module/resource block
            path = self.resolve(chain, scopes, m.start())
            if path is None or body is None:
                continue
            self.lists.setdefault(path, "scalar")
            # the map key expression "v.name =>" tells which attribute identifies an item
            tail = text[m.end(): m.end() + 400]
            km = re.search(rf":\s*({re.escape(var)}\.({IDENT}))\s*=>", tail)
            if km:
                self.keys.setdefault(path, [km.group(2)])
            scopes.append(("each", body[0], body[1], path))  # each.value -> handled via "each" + ".value"

        # loops in textual order (outer loops come first, so inner loops can resolve)
        for m in FOR_RE.finditer(text):
            var = m.group(2) or m.group(1)
            chain = expr_chain(text, m.end())
            if not chain:
                continue
            chain = chain.replace("each.value", "each")
            path = self.resolve(chain, scopes, m.start())
            if path is None:
                continue
            enc = enclosing(pairs, m.start())
            if enc is None:
                continue
            self.lists.setdefault(path, "scalar")
            scopes.append((var, enc[0], enc[1], path))

        # key = format("%s/%s", tenant.name, vrf.name): innermost loop var's attrs identify the item
        for m in KEY_LINE_RE.finditer(text):
            pos = m.start(1)
            inner = None
            for (v, o, c, path) in scopes:
                if v != "each" and o <= pos <= c and (inner is None or o > inner[1]):
                    inner = (v, o, path)
            if not inner:
                continue
            ks = re.findall(rf"\b{re.escape(inner[0])}\.({IDENT})\b", m.group(1))
            if ks:
                self.keys.setdefault(inner[2], ks)

        # attribute references
        for m in CHAIN_RE.finditer(text):
            head = m.group(1)
            segs = m.group(2)[1:].split(".")
            if head == "each":
                if segs[0] != "value":
                    continue
                base, rest_segs = self.resolve("each", scopes, m.start()), segs[1:]
            elif head == "local":
                base = None
                for n in range(len(segs), 0, -1):
                    h = "local." + ".".join(segs[:n])
                    if h in self.roots:
                        base, rest_segs = self.roots[h], segs[n:]
                        break
            elif head in ("var", "module", "data", "path", "count"):
                continue
            else:
                base, rest_segs = self.resolve(head, scopes, m.start()), segs
            if base is None:
                continue
            path = base
            for i, s in enumerate(rest_segs):
                child = f"{path}.{s}" if path else s
                if child in self.lists:
                    path = child
                    if i < len(rest_segs) - 1:
                        continue
                    break
                if i == len(rest_segs) - 1:
                    self.attrs.setdefault(path, set()).add(s)
                else:
                    self.maps.add(child)
                    self.attrs.setdefault(path, set())
                    path = child
            # an attribute read on a loop item means the list holds objects
        for (v, o, c, path) in scopes:
            seg = text[o:c]
            name = "each.value" if v == "each" else v
            if re.search(rf"\b{re.escape(name)}\.{IDENT}", seg):
                self.lists[path] = "object"


# ---- APIC classes: which APIC object class each data-model path becomes ----
# module "aci_x" { source = "./modules/terraform-aci-x"  for_each = { for v in local.LIST : ... } }
# local.LIST = flatten([ for tenant in local.tenants : [ for bd in try(tenant.bridge_domains, []) : { ...
# The module's first class_name is the object itself (later ones are its children / relations).
MODULE_RE = re.compile(rf'^module\s+"({IDENT})"\s*\{{', re.M)
LOCAL_DEF_RE = re.compile(rf"^  ({IDENT})\s*=\s*", re.M)
LOOP_RE = re.compile(rf"\bfor\s+({IDENT})(?:\s*,\s*({IDENT}))?\s+in\s+(?:try\(\s*)?((?:local|{IDENT})(?:\.{IDENT})+|{IDENT})")


def resolve_chain(chain, roots, loopvars):
    segs = chain.split(".")
    for n in range(len(segs), 0, -1):
        h = ".".join(segs[:n])
        if h in roots:
            return ".".join(p for p in [roots[h]] + segs[n:] if p)
    if segs[0] in loopvars:
        return ".".join(p for p in [loopvars[segs[0]]] + segs[1:] if p)
    return None


def local_list_paths(text, roots):
    """local name -> data path of the items it holds (the loop right before the item object)."""
    text = strip_comments(text)
    pairs = bracket_pairs(text)
    out = {}
    for m in LOCAL_DEF_RE.finditer(text):
        name = m.group(1)
        start = m.end()
        # the value runs to the matching bracket of its first opener
        opener = re.match(r"(?:flatten|merge|concat)?\s*\(?\s*\[", text[start:start + 30])
        if not opener:
            continue
        o = start + opener.end() - 1
        close = next((c for (a, c) in pairs if a == o), None)
        if close is None:
            continue
        body = text[o:close]
        first_obj = body.find(": {")
        head = body if first_obj < 0 else body[:first_obj]
        loopvars, last = {}, None
        for lm in LOOP_RE.finditer(head):
            var = lm.group(2) or lm.group(1)
            path = resolve_chain(lm.group(3), roots, loopvars)
            if path is None:
                continue
            loopvars[var] = path
            last = path
        if last is not None:
            out[f"local.{name}"] = last
    return out


def module_classes(repo, roots):
    """data path -> [APIC class...] (first class of each module that iterates that path)."""
    tf = {f: strip_comments(f.read_text()) for f in sorted(repo.glob("aci_*.tf"))}
    lists = dict(roots)
    for _ in range(2):
        for text in tf.values():
            for k, v in local_list_paths(text, lists).items():
                lists.setdefault(k, v)
    out = {}
    for text in tf.values():
        pairs = bracket_pairs(text)
        for m in MODULE_RE.finditer(text):
            o = m.end() - 1
            close = next((c for (a, c) in pairs if a == o), None)
            block = text[o:close] if close else ""
            src = re.search(r'source\s*=\s*"\./(modules/[^"]+)"', block)
            if not src:
                continue
            main = repo / src.group(1) / "main.tf"
            if not main.exists():
                continue
            cls = re.search(r'class_name\s*=\s*"([A-Za-z0-9]+)"', main.read_text())
            if not cls:
                continue
            main_text = strip_comments(main.read_text())
            path = None
            fe = re.search(rf"for_each\s*=\s*\{{\s*for\s+{IDENT}(?:\s*,\s*{IDENT})?\s+in\s+(?:try\(\s*)?((?:local)(?:\.{IDENT})+)", block)
            if fe:
                path = resolve_chain(fe.group(1), lists, {})
            if path is None:
                # a single object (count = ...): the data-model map its arguments read most
                prefixes = {}
                for cm in re.finditer(rf"local\.apic((?:\.{IDENT})+)", block):
                    segs = cm.group(1)[1:].split(".")[:-1]
                    if segs:
                        k = ".".join(segs)
                        prefixes[k] = prefixes.get(k, 0) + 1
                if prefixes:
                    path = max(prefixes.items(), key=lambda kv: (kv[1], -len(kv[0])))[0]
            if path is None:
                continue
            lst = out.setdefault(path, [])
            if cls.group(1) not in lst:
                lst.append(cls.group(1))
            # child lists inside the module: for_each = { for x in var.subnets : ... }  class_name = "fvSubnet"
            # (the module variable is usually named like the data-model attribute)
            for rm in re.finditer(rf"for_each\s*=\s*\{{\s*for\s+{IDENT}\s+in\s+var\.({IDENT})\b[^}}]*\}}\s*\n(?:[^\n]*\n){{0,3}}?\s*class_name\s*=\s*\"([A-Za-z0-9]+)\"", main_text):
                sub = out.setdefault(f"{path}.{rm.group(1)}", [])
                if rm.group(2) not in sub:
                    sub.append(rm.group(2))
    return out


def defaults_walk(node, path, out):
    for k, v in node.items():
        p = f"{path}.{k}" if path else k
        if isinstance(v, dict):
            out["objects"].setdefault(p, {})
            defaults_walk(v, p, out)
        else:
            out["objects"].setdefault(path, {})[k] = v


def module_version(repo):
    try:
        return subprocess.check_output(["git", "-C", str(repo), "describe", "--tags", "--always"], text=True).strip().lstrip("v")
    except Exception:
        return "unknown"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("repo", help="nac-aci checkout")
    ap.add_argument("-o", "--output")
    ap.add_argument("--report", action="store_true", help="print coverage report to stderr")
    a = ap.parse_args()
    repo = Path(a.repo)

    defaults = yaml.safe_load((repo / "defaults/defaults.yaml").read_text())["defaults"]["apic"]
    d = {"objects": {"": {}}}
    defaults_walk(defaults, "", d)

    roots = {"local.apic": "", "local.model.apic": ""}

    # Top-level locals that re-shape a data-model list keep its items' attributes
    # (e.g. local.nodes = [for node in try(local.apic.interface_policies.nodes, []) : {...}]).
    # Treat them as aliases of that list; good enough to find which attributes are read.
    tf_files = [repo / "main.tf"] + sorted(repo.glob("aci_*.tf"))
    alias_re = re.compile(rf"^  ({IDENT})\s*=\s*(?:\[for\s+{IDENT}\s+in\s+)?(?:try\()?\s*(local(?:\.{IDENT})+)", re.M)
    for _ in range(3):
        for f in tf_files:
            for m in alias_re.finditer(f.read_text()):
                name, chain = f"local.{m.group(1)}", m.group(2)
                if name in roots:
                    continue
                segs = chain.split(".")
                for n in range(len(segs), 0, -1):
                    h = ".".join(segs[:n])
                    if h in roots:
                        roots[name] = ".".join(p for p in [roots[h]] + segs[n:] if p)
                        break

    sc = Scanner(roots)
    for f in sorted(repo.glob("aci_*.tf")):
        sc.scan_file(f.read_text())

    nodes = {}

    def node(p):
        if p not in nodes:
            nodes[p] = {"kind": "map", "attrs": {}}
        return nodes[p]

    node("")["kind"] = "root"
    for p, kind in sc.lists.items():
        if kind == "object":
            node(p)["kind"] = "list"
    # lists of plain values (e.g. contracts.consumers) are attributes of their parent
    for p, kind in sc.lists.items():
        if kind == "scalar" and "." in p:
            parent, attr = p.rsplit(".", 1)
            if parent in sc.lists and sc.lists[parent] == "scalar":
                continue
            node(parent)["attrs"].setdefault(attr, {})["list"] = True
    for p in sc.maps:
        if p not in sc.lists:
            node(p)
    for p, attrs in sc.attrs.items():
        n = node(p)
        for a_ in attrs:
            child = f"{p}.{a_}" if p else a_
            if child in sc.lists and sc.lists[child] == "object":
                continue
            if child in sc.maps:
                continue
            n["attrs"].setdefault(a_, {})
            if child in sc.lists:
                n["attrs"][a_]["list"] = True
    # Defaults the module never reads from the YAML get "unread" (requirement 11): the sheets show no column for
    # them. Evidence of a read, besides the scan: the module's usual form try(<value>.<attr>, local.defaults.apic.<path>.<attr>),
    # which also covers loop variables the scan cannot follow. An item the module passes whole to a submodule
    # (its parent reads it by name and nothing inside it) is not judged: the submodule reads its contents.
    text_all = "\n".join(strip_comments(f.read_text()) for f in sorted(repo.glob("aci_*.tf")))
    read_by_form = {m.group(2) + "." + m.group(1) for m in READ_FORM_RE.finditer(text_all)}
    for p, vals in d["objects"].items():
        n = node(p)
        parent, _, last = p.rpartition(".")
        passed_whole = last in sc.attrs.get(parent, set())
        judged = bool(sc.attrs.get(p)) or sc.lists.get(p) == "scalar" or not passed_whole
        for k, v in vals.items():
            child = f"{p}.{k}" if p else k
            if child in nodes and nodes[child]["kind"] == "list":
                continue
            n["attrs"].setdefault(k, {})["default"] = v
            if (judged and k != "name_suffix" and not isinstance(v, dict) and k not in sc.attrs.get(p, set())
                    and f"{p}.{k}" not in read_by_form):
                n["attrs"][k]["unread"] = True
    for p, ks in sc.keys.items():
        if p in nodes and nodes[p]["kind"] == "list":
            nodes[p]["key"] = ks
    # APIC classes (only for paths the catalog knows)
    for p, classes in module_classes(repo, roots).items():
        if p in nodes:
            nodes[p]["apic"] = classes
    # parents must exist so the tree is connected
    for p in list(nodes):
        parts = p.split(".") if p else []
        for i in range(1, len(parts)):
            node(".".join(parts[:i]))

    for p, n in nodes.items():
        if n["kind"] == "list" and "key" not in n:
            for cand in ("name", "id", "node_id", "ip", "prefix", "filter"):
                if cand in n["attrs"]:
                    n["key"] = [cand]
                    n["key_guessed"] = True
                    break

    out = {
        "generator": "catalog/extract.py",
        "source": {"module": "netascode/nac-aci", "version": module_version(repo), "license": "Apache-2.0"},
        "nodes": {p: {k: (dict(sorted(v.items())) if k == "attrs" else v) for k, v in n.items()} for p, n in sorted(nodes.items())},
    }
    text = json.dumps(out, ensure_ascii=False, indent=1, sort_keys=False, default=str)
    if a.output:
        Path(a.output).write_text(text + "\n")
    else:
        print(text)

    if a.report:
        lists = [p for p, n in nodes.items() if n["kind"] == "list"]
        nattrs = sum(len(n["attrs"]) for n in nodes.values())
        dflt_paths = set(d["objects"])
        missing = sorted(p for p in dflt_paths if p not in nodes)
        no_tf = sorted(p for p in dflt_paths if p and p not in sc.lists and p not in sc.maps and p not in sc.attrs)
        guessed = sorted(p for p, n in nodes.items() if n.get("key_guessed"))
        nokey = sorted(p for p, n in nodes.items() if n["kind"] == "list" and "key" not in n)
        print(f"nodes={len(nodes)} lists={len(lists)} attrs={nattrs}", file=sys.stderr)
        print(f"defaults object paths={len(dflt_paths)} missing_in_catalog={len(missing)} not_seen_in_tf={len(no_tf)}", file=sys.stderr)
        print(f"lists with guessed key={len(guessed)} without key={len(nokey)}", file=sys.stderr)
        for p in no_tf[:40]:
            print("  defaults-only:", p, file=sys.stderr)
        for p in nokey[:40]:
            print("  no-key:", p, file=sys.stderr)


if __name__ == "__main__":
    main()
