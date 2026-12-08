#!/usr/bin/env python3
"""Compare two catalogs and write what changed in the data model, as Markdown.

    python3 catalog/diff.py catalog/nac-aci-2.0.0.json catalog/nac-aci-2.1.0.json [--overrides catalog/overrides.yaml]

Used in the catalog-update pull request so a reviewer can see what to check:
- paths (objects) added or removed,
- attributes added or removed,
- default values that changed (sheets show defaults, so these change what users see),
- APIC class changes,
- paths named in overrides.yaml that no longer exist (they need fixing; the tests fail too).
"""
import argparse
import json
import sys
from pathlib import Path

MAX_LIST = 200  # keep the pull request body readable


def load(p):
    c = json.loads(Path(p).read_text(encoding="utf-8"))
    return c.get("source", {}).get("version", Path(p).stem), c["nodes"]


def fmt(v):
    return "(none)" if v is None else json.dumps(v, ensure_ascii=False)


def overrides_paths(path):
    """Every data-model path overrides.yaml mentions (keys, references, groups...)."""
    try:
        import yaml
    except ImportError:  # pragma: no cover
        return set()
    ov = yaml.safe_load(Path(path).read_text(encoding="utf-8")) or {}
    out = set()
    for sec in ("keys", "extra_attrs", "ignore_attrs", "default_not_applicable", "apic_classes"):
        out.update((ov.get(sec) or {}).keys())
    for ref in ov.get("references") or []:
        # references by several names (requirement 10) name the referring item in "at"
        out.add(ref["at"] if isinstance(ref["from"], list) else ref["from"].rsplit(".", 1)[0])
        out.update([ref["to"]] if isinstance(ref["to"], str) else ref["to"])
    for g in (ov.get("groups") or []):
        out.update(g.get("paths") or [])
    return out


def diff(old, new):
    (ov, on), (nv, nn) = old, new
    added = sorted(set(nn) - set(on))
    removed = sorted(set(on) - set(nn))
    attr_add, attr_del, dflt, cls = [], [], [], []
    for p in sorted(set(on) & set(nn)):
        a, b = on[p].get("attrs", {}), nn[p].get("attrs", {})
        attr_add += [f"{p}.{k}" for k in sorted(set(b) - set(a))]
        attr_del += [f"{p}.{k}" for k in sorted(set(a) - set(b))]
        for k in sorted(set(a) & set(b)):
            if a[k].get("default") != b[k].get("default"):
                dflt.append((f"{p}.{k}", a[k].get("default"), b[k].get("default")))
        if on[p].get("apic") != nn[p].get("apic") and (on[p].get("apic") or nn[p].get("apic")):
            cls.append((p, on[p].get("apic"), nn[p].get("apic")))
    return ov, nv, added, removed, attr_add, attr_del, dflt, cls


def section(lines, title, items, render):
    lines.append(f"### {title} ({len(items)})")
    lines.append("")
    if not items:
        lines.append("None.")
    for x in items[:MAX_LIST]:
        lines.append(render(x))
    if len(items) > MAX_LIST:
        lines.append(f"- ... and {len(items) - MAX_LIST} more")
    lines.append("")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("old")
    ap.add_argument("new")
    ap.add_argument("--overrides", default=str(Path(__file__).with_name("overrides.yaml")))
    a = ap.parse_args()
    ov, nv, added, removed, attr_add, attr_del, dflt, cls = diff(load(a.old), load(a.new))
    lines = [f"## Data model changes: nac-aci {ov} → {nv}", ""]
    lines.append(f"{len(added)} paths added, {len(removed)} removed; {len(attr_add)} attributes added, "
                 f"{len(attr_del)} removed; {len(dflt)} defaults changed; {len(cls)} APIC class changes.")
    lines.append("")
    stale = sorted(p for p in overrides_paths(a.overrides) if p in removed)
    if stale:
        lines.append("> **overrides.yaml names paths that no longer exist** — fix these before merging:")
        lines += [f"> - `{p}`" for p in stale]
        lines.append("")
    section(lines, "Default values changed", dflt, lambda x: f"- `{x[0]}`: {fmt(x[1])} → {fmt(x[2])}")
    section(lines, "Paths added", added, lambda p: f"- `{p}`")
    section(lines, "Paths removed", removed, lambda p: f"- `{p}`")
    section(lines, "Attributes added", attr_add, lambda p: f"- `{p}`")
    section(lines, "Attributes removed", attr_del, lambda p: f"- `{p}`")
    section(lines, "APIC class changes", cls, lambda x: f"- `{x[0]}`: {fmt(x[1])} → {fmt(x[2])}")
    lines.append("Check: new paths may need a tab/group, keys or references in `catalog/overrides.yaml`; "
                 "changed defaults change what the sheets show for values left out of the YAML.")
    sys.stdout.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
