#!/usr/bin/env node
/*
 * Smoke test on real NaC data from other people (not the invented fixtures):
 *   node tests/smoke.js <data-dir> [<data-dir> ...]
 * CI runs it on netascode/nac-aci-comprehensive-example and nac-aci-simple-example.
 * Fails on: an exception anywhere, data shown only in the "Other" tab, attributes unknown to the catalog.
 * Checks findings are printed but do not fail (example data may be inconsistent on purpose).
 */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const yaml = require(path.join(ROOT, "vendor/js-yaml.min.js"));
const N = require(path.join(ROOT, "src/nac.js")), { Model } = require(path.join(ROOT, "src/model.js"));
const S = require(path.join(ROOT, "src/sheets.js")), C = require(path.join(ROOT, "src/checks.js"));
const D = require(path.join(ROOT, "src/diagram.js")), G = require(path.join(ROOT, "src/guide.js")), A = require(path.join(ROOT, "src/access.js"));
const X = require(path.join(ROOT, "src/xlsx.js"));
const overrides = yaml.load(fs.readFileSync(path.join(ROOT, "catalog/overrides.yaml"), "utf8"));
const catalogs = fs.readdirSync(path.join(ROOT, "catalog")).filter((f) => /^nac-aci-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, "catalog", f), "utf8")));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.ya?ml$/.test(e.name) ? [path.join(d, e.name)] : [])).sort();
let failed = 0;
for (const dir of process.argv.slice(2)) for (const catalog of catalogs) {
  const model = new Model(catalog, overrides);
  try {
    const docs = walk(dir).flatMap((f) => N.parseYaml(fs.readFileSync(f, "utf8"), yaml).map((doc) => ({ doc, source: path.relative(dir, f) })));
    const c = N.combine(docs, (mp, it, i) => model.label(mp, it, i));
    const b = S.buildSheets(c.apic, model, c.defaults, {});
    const checks = C.checkAll(c.apic, model, c.events, b.unknown, c.defaults);
    for (const t of (c.apic.tenants || []).filter(N.isMap)) D.renderSvg(D.layoutTenant(c.apic, String(t.name), {}));
    const ctx = { ports: A.portIndex(c.apic, A.interfaceModes(c.apic, model, c.defaults)), autoPodProfiles: A.podProfilesAuto(c.apic, model, c.defaults) };
    for (const ch of Object.keys(G.CHAPTERS)) for (const s of G.starts(c.apic, ch)) G.renderSvg(ch, 99, G.resolve(c.apic, ch, s.key, ctx));
    const used = new Set(); b.sheets.forEach((s) => X.sheetName(s, used));
    const other = b.sheets.filter((s) => s.tab === "other").map((s) => s.id);
    const problems = [];
    if (other.length) problems.push(`shown only in Other: ${other.join(", ")}`);
    if (b.unknown.length) problems.push(`unknown attributes: ${b.unknown.map((u) => `${u.path}.${u.attr}`).join(", ")}`);
    console.log(`${problems.length ? "FAIL" : "ok  "} ${dir} (nac-aci ${model.version}): ${docs.length} documents, ${b.sheets.length} sheets, modes ${JSON.stringify(ctx.ports.modes)}`);
    for (const p of problems) console.log(`     ${p}`);
    for (const k of checks) console.log(`     [${k.level}] ${k.title}${k.detail.length ? "：" + k.detail.slice(0, 3).join(" ／ ") : ""}`);
    if (problems.length) failed++;
  } catch (e) { failed++; console.log(`FAIL ${dir}: ${e.stack}`); }
}
process.exit(failed ? 1 : 0);
