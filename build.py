#!/usr/bin/env python3
"""Assemble dist/oh-my-params.html (one self-contained file).

    python3 build.py            # -> dist/oh-my-params.html

Inputs: src/*, vendor/*, catalog/nac-aci-*.json, catalog/overrides.yaml, VERSION.
Requires PyYAML (only to turn overrides.yaml into JSON).
"""
import json
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent
SCRIPTS = ["src/i18n-en.js", "src/i18n.js", "src/nac.js", "src/model.js", "src/sheets.js", "src/access.js", "src/checks.js", "src/version.js", "src/refs.js", "src/diagram.js", "src/guide.js", "src/diff.js", "src/childview.js", "src/view.js", "src/xlsx.js", "src/app.js"]
VENDOR = ["vendor/js-yaml.min.js", "vendor/exceljs.min.js"]


def version_key(p):
    m = re.search(r"nac-aci-(\d+(?:\.\d+)*)", p.name)
    return tuple(int(x) for x in m.group(1).split(".")) if m else ()


def script(code):
    # </script> inside a string would end the element early
    return "<script>\n" + code.replace("</script", "<\\/script") + "\n</script>"


def main():
    html = (ROOT / "src/app.html").read_text(encoding="utf-8")
    css = (ROOT / "src/style.css").read_text(encoding="utf-8")
    version = (ROOT / "VERSION").read_text().strip()
    # newest catalog first: it is the default in the viewer
    catalogs = [json.loads(p.read_text()) for p in sorted((ROOT / "catalog").glob("nac-aci-*.json"), key=version_key, reverse=True)]
    overrides = yaml.safe_load((ROOT / "catalog/overrides.yaml").read_text(encoding="utf-8"))
    # ガイドの見本（YAML を読み込んでいないときに使う架空のデータ）
    sample = [{"name": p.name, "text": p.read_text(encoding="utf-8")} for p in sorted((ROOT / "tests/fixtures/sample").glob("*.yaml"))]
    # 見本の変更後データ（比較のデモ用）
    sample_plan = [{"name": p.name, "text": p.read_text(encoding="utf-8")} for p in sorted((ROOT / "tests/fixtures/sample_v2").glob("*.yaml"))]
    data = (
        f"window.OMP_SAMPLE = {json.dumps(sample, ensure_ascii=False)};\n"
        f"window.OMP_SAMPLE_PLAN = {json.dumps(sample_plan, ensure_ascii=False)};\n"
        f"window.OMP_VERSION = {json.dumps(version)};\n"
        f"window.OMP_OVERRIDES = {json.dumps(overrides, ensure_ascii=False, separators=(',', ':'))};\n"
        f"window.OMP_CATALOGS = {json.dumps(catalogs, ensure_ascii=False, separators=(',', ':'), default=str)};"
    )
    parts = [script((ROOT / v).read_text(encoding="utf-8")) for v in VENDOR]
    parts.append(script(data))
    parts += [script((ROOT / s).read_text(encoding="utf-8")) for s in SCRIPTS]
    out = html.replace("/*@STYLE@*/", css).replace("<!--@SCRIPTS@-->", "\n".join(parts))
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    target = dist / "oh-my-params.html"
    target.write_text(out, encoding="utf-8")
    print(f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KiB  version {version}  catalogs {[c['source']['version'] for c in catalogs]}")


if __name__ == "__main__":
    main()
