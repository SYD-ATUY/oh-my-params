#!/usr/bin/env node
/*
 * Tests without dependencies: `node tests/run.js` (or `npm test`).
 * Fixtures under tests/fixtures/ are invented data only (see tests/fixtures/README.md).
 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const yaml = require(path.join(ROOT, "vendor/js-yaml.min.js"));
const N = require(path.join(ROOT, "src/nac.js"));
const { Model } = require(path.join(ROOT, "src/model.js"));
const S = require(path.join(ROOT, "src/sheets.js"));
const C = require(path.join(ROOT, "src/checks.js"));
const X = require(path.join(ROOT, "src/xlsx.js"));
const D = require(path.join(ROOT, "src/diagram.js"));
const G = require(path.join(ROOT, "src/guide.js"));
const Df = require(path.join(ROOT, "src/diff.js"));
const Rf = require(path.join(ROOT, "src/refs.js"));
const Cv = require(path.join(ROOT, "src/childview.js"));
const Vw = require(path.join(ROOT, "src/view.js"));

const overrides = yaml.load(fs.readFileSync(path.join(ROOT, "catalog/overrides.yaml"), "utf8"));
const catalogs = fs.readdirSync(path.join(ROOT, "catalog")).filter((f) => /^nac-aci-.*\.json$/.test(f))
  .map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, "catalog", f), "utf8")));
// overrides.yaml は最新の版に合わせて書く。古い版には無いパスがあってよい（その版では使われないだけ）
const newest = catalogs.map((c) => c.source.version).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message.split("\n").join("\n       ")}`); }
}

function load(dir, model) {
  const docs = [];
  for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x)).sort()) {
    for (const d of N.parseYaml(fs.readFileSync(path.join(dir, f), "utf8"), yaml)) docs.push({ doc: d, source: f });
  }
  const comb = N.combine(docs, (mp, it, i) => model.label(mp, it, i));
  const built = S.buildSheets(comb.apic, model, comb.defaults, {});
  const checks = C.checkAll(comb.apic, model, comb.events, built.unknown, comb.defaults);
  return { comb, sheets: built.sheets, unknown: built.unknown, checks };
}
const sheet = (r, p) => r.sheets.find((s) => s.path === p);
const col = (s, h) => s.columns.findIndex((c) => c.h === h);
const cellAt = (s, row, h) => { const i = col(s, h); assert.ok(i >= 0, `column ${h} not in ${s.title}: ${s.columns.map((c) => c.h)}`); return s.rows[row][i]; };

for (const catalog of catalogs) {
  const model = new Model(catalog, overrides);
  console.log(`catalog nac-aci ${model.version}`);

  // ---------- overrides.yaml がカタログと食い違っていないか（nac-aci の版上げで壊れたら気付けるように） ----------
  test("overrides: keys / ignore_attrs / default_not_applicable refer to existing lists", () => {
    const bad = [];
    for (const sec of ["keys", "ignore_attrs", "default_not_applicable", "builtin_objects", "extra_attrs"]) for (const p of Object.keys(overrides[sec] || {})) if (!model.node(p)) bad.push(`${sec}: ${p}`);
    assert.deepStrictEqual(bad, []);
  });
  test("catalog: attributes nac-aci never reads from YAML are marked unread", () => {
    // AC-11-2・AC-11-3：カタログの抽出が、YAML から読まない属性（defaults.yaml にあるだけ）に unread の印を付ける。
    // 2026-12-09 に .tf で 1 列ずつ確かめた結果（docs/requirements.md 11 節）
    const nodes = catalog.nodes;
    const unread = (p, a) => !!(nodes[p] && nodes[p].attrs[a] && nodes[p].attrs[a].unread);
    for (const full of ["tenants.application_profiles.endpoint_groups.subnets.primary_ip", "tenants.vxlan_l3outs.node_profiles.nodes.router_id_as_loopback",
      "fabric_policies.fabric_bgp_rr.pod_id", "access_policies.physical_domains.allocation", "tenants.l3outs.node_profiles.interface_profiles.interfaces.forged_transmit",
      "tenants.l3outs.nodes.pod", "fabric_policies.span.source_groups.sources.access_paths.module"]) {
      const i = full.lastIndexOf(".");
      assert.ok(unread(full.slice(0, i), full.slice(i + 1)), `${full} is unread (${catalog.source.version})`);
    }
    // 本物の列（抽出が読み落としていたもの）と、モジュールへ丸ごと渡す要素の中身には、印を付けない
    for (const full of ["access_policies.monitoring.policies.fault_severity_policies.initial_severity", "tenants.policies.monitoring.policies.fault_severity_policies.target_severity",
      "tenants.l3outs.nodes.static_routes.next_hops.type", "tenants.l3outs.node_profiles.nodes.static_routes.next_hops.preference",
      "access_policies.aaeps.endpoint_groups.mode", "tenants.bridge_domains.subnets.primary_ip", "tenants.l3outs.node_profiles.nodes.router_id_as_loopback"]) {
      const i = full.lastIndexOf(".");
      assert.ok(!unread(full.slice(0, i), full.slice(i + 1)), `${full} is read (${catalog.source.version})`);
    }
    const n = Object.values(nodes).reduce((k, x) => k + Object.values(x.attrs || {}).filter((a) => a.unread).length, 0);
    assert.ok(n >= 20 && n <= 30, `about 25 unread attributes, got ${n}`);
  });
  test("overrides: references point to existing attributes and lists", () => {
    const bad = [];
    // since の版より古いカタログには、そのリストが無い（model.references() も返さない）
    const inThisCatalog = new Set(model.references().map((r) => r.from));
    // 組の参照（from が並び）は "references: every candidate is in the table or excluded with a reason" で確かめる
    for (const r of overrides.references.filter((x) => !Array.isArray(x.from) && (!x.since || inThisCatalog.has(x.from)))) {
      const i = r.from.lastIndexOf(".");
      const p = r.from.slice(0, i), a = r.from.slice(i + 1);
      if (!model.node(p) || !(a in model.attrs(p) || model.node(r.from))) bad.push(`from ${r.from}`);
      for (const t of [].concat(r.to)) if (!model.isList(t)) bad.push(`to ${t}`);
    }
    assert.deepStrictEqual(bad, []);
  });
  if (model.version === newest) test("overrides: every tab/group prefix exists in the newest catalog", () => {
    const bad = [];
    for (const t of overrides.tabs) for (const g of t.groups) for (const m of g.match) {
      if (m === "") continue;
      const i = m.lastIndexOf(".");
      const exists = model.node(m) || (i > 0 && m.slice(i + 1) in model.attrs(m.slice(0, i)));
      if (!exists) bad.push(m);
    }
    assert.deepStrictEqual(bad, []);
  });
  test("catalog: every defaults path of the module is in the catalog", () => {
    assert.ok(Object.keys(catalog.nodes).length > 400);
    for (const p of ["tenants.bridge_domains", "access_policies.vlan_pools", "fabric_policies.pod_policies.date_time_policies", "interface_policies.nodes.interfaces", "node_policies.nodes", "pod_policies.pods"]) {
      assert.ok(model.isList(p), `${p} should be a list`);
    }
  });

  // ---------- YAML ----------
  test("yaml: values brought in by a merge key point to the anchor's lines", () => {
    // docs/specs/merge-key-origin：マージキー（<<）で取り込んだ値の出どころは、アンカーを付けたマップのそのキーの行。
    // 直接書いたキーが優先。並べたときは先のマップ
    const text = [
      "apic:", "  tenants:", "    - name: T1", "      bridge_domains:",
      "        - &bd_base", "          name: BD-BASE", "          unicast_routing: false", "          arp_flooding: true",
      "        - <<: *bd_base", "          name: BD-2", "          arp_flooding: false",
      "        - &bd_more", "          name: BD-MORE", "          unicast_routing: true", "          mac: 00:22:BD:F8:19:FF",
      "        - <<: [*bd_more, *bd_base]", "          name: BD-3",
    ].join("\n");
    const c = N.combine(N.parseYaml(text, yaml).map((doc) => ({ doc, source: "t.yaml" })));
    const [, bd2, , bd3] = c.apic.tenants[0].bridge_domains;
    const line = (m, k) => N.originOf(m, k).map((o) => `${o.source}:${o.line}`);
    assert.deepStrictEqual(line(bd2, "unicast_routing"), ["t.yaml:7"], "from the anchor");
    assert.deepStrictEqual(line(bd2, "arp_flooding"), ["t.yaml:11"], "written here wins");
    assert.deepStrictEqual(line(bd2, "name"), ["t.yaml:10"]);
    // 並べたときは先のマップ（bd_more）の値と行
    assert.strictEqual(bd3.unicast_routing, true);
    assert.deepStrictEqual(line(bd3, "unicast_routing"), ["t.yaml:14"]);
    assert.deepStrictEqual(line(bd3, "arp_flooding"), ["t.yaml:8"], "only in the later map");
    assert.deepStrictEqual(line(bd3, "mac"), ["t.yaml:15"]);
  });
  test("yaml: !env and !vault are kept as tags, not resolved", () => {
    const [d] = N.parseYaml("a: !env SECRET_VAR\nb: !vault abc\n", yaml);
    assert.ok(N.isTag(d.a) && String(d.a) === "!env SECRET_VAR");
    assert.ok(N.isTag(d.b) && String(d.b) === "!vault abc");
  });
  test("yaml: core schema keeps yes/no and dates as strings", () => {
    const [d] = N.parseYaml("a: yes\nb: 2024-01-01\nc: 0x10\n", yaml);
    assert.strictEqual(d.a, "yes"); assert.strictEqual(d.b, "2024-01-01");
  });
  test("yaml: anchors and merge keys (<<) are resolved like NaC does", () => {
    const [d] = N.parseYaml("b: &b {vrf: V1, unicast_routing: false}\nx:\n  <<: *b\n  name: BD1\n", yaml);
    assert.deepStrictEqual(d.x, { vrf: "V1", unicast_routing: false, name: "BD1" });
  });
  test("yaml: syntax error carries the line", () => {
    assert.throws(() => N.parseYaml("a: [1,\n", yaml), (e) => !!e.where);
  });
  test("yaml: large legitimate merges load", () => {
    // テンプレート（20 キー）を 5000 個の要素が << で取り込む。js-yaml 4.3 の既定の上限（10000 キー）では拒まれる
    let text = "t: &p {" + Array.from({ length: 20 }, (_, i) => `a${i}: ${i}`).join(", ") + "}\nx:\n";
    for (let i = 0; i < 5000; i++) text += `  - {<<: *p, id: ${i}}\n`;
    const [d] = N.parseYaml(text, yaml);
    assert.strictEqual(d.x.length, 5000);
    assert.strictEqual(d.x[4999].a19, 19);
    assert.strictEqual(d.x[4999].id, 4999);
  });
  test("yaml: very deep merge chains are rejected instead of hanging", () => {
    // 各 map が直前の map を取り込む連鎖：取り込むキーは長さの二乗で増える（サービス拒否の形）
    let text = "a0: &a0 {k0: 0}\n";
    for (let i = 1; i < 5000; i++) text += `a${i}: &a${i} {<<: *a${i - 1}, k${i}: ${i}}\n`;
    const start = Date.now();
    assert.throws(() => N.parseYaml(text, yaml), /merge keys/);
    assert.ok(Date.now() - start < 1000, `took ${Date.now() - start} ms`);
  });

  // ---------- 結合（terraform-provider-utils の yaml_merge と同じ規則） ----------
  const merge = (...docs) => N.combine(docs.map((d, i) => ({ doc: d, source: `f${i}` })));
  test("merge: list items merge when shared primitives match (not by name only)", () => {
    const r = merge({ apic: { x: [{ name: "a", v: 1 }] } }, { apic: { x: [{ name: "a", w: 2 }] } });
    assert.deepStrictEqual(r.apic.x, [{ name: "a", v: 1, w: 2 }]);
  });
  test("merge: items with a differing shared primitive are both kept", () => {
    const r = merge({ apic: { x: [{ name: "a", id: 1 }] } }, { apic: { x: [{ name: "a", id: 2 }] } });
    assert.strictEqual(r.apic.x.length, 2);
  });
  test("merge: scalar list items are appended, duplicates reported", () => {
    const r = merge({ apic: { x: ["p"] } }, { apic: { x: ["p"] } });
    assert.deepStrictEqual(r.apic.x, ["p", "p"]);
    assert.strictEqual(r.events.scalarDuplicates.length, 1);
  });
  test("merge: later scalar wins and the conflict is reported", () => {
    const r = merge({ apic: { a: { b: 1 } } }, { apic: { a: { b: 2 } } });
    assert.strictEqual(r.apic.a.b, 2);
    assert.deepStrictEqual(r.events.conflicts.map((c) => [c.path, c.before, c.after]), [["a.b", "1", "2"]]);
  });
  test("merge: a list that already has duplicates is concatenated, not merged", () => {
    const r = merge({ apic: { x: [{ name: "a" }, { name: "a" }] } }, { apic: { x: [{ name: "a", v: 1 }] } });
    assert.strictEqual(r.apic.x.length, 3);
    assert.strictEqual(r.events.duplicates.length, 1);
  });
  test("merge: map vs list is reported as a shape conflict", () => {
    const r = merge({ apic: { a: { b: 1 } } }, { apic: { a: [1] } });
    assert.strictEqual(r.events.shapes.length, 1);
  });
  test("merge: null values are ignored", () => {
    const r = merge({ apic: { a: 1 } }, { apic: { a: null } });
    assert.strictEqual(r.apic.a, 1);
  });

  // ---------- サンプル（固有情報なし） ----------
  const sample = load(path.join(__dirname, "fixtures/sample"), model);
  const issues = load(path.join(__dirname, "fixtures/issues"), model);
  test("sample: no checks are raised", () => {
    assert.deepStrictEqual(sample.checks.map((c) => c.title), []);
  });
  test("sample: Tenant and Fabric data are on their tabs, nothing falls into Other except defaults", () => {
    const tabs = new Set(sample.sheets.map((s) => s.tab));
    assert.ok(tabs.has("tenant") && tabs.has("fabric"));
    assert.deepStrictEqual(sample.sheets.filter((s) => s.tab === "other").map((s) => s.id), []);
  });
  test("sample: every list in the data has its own sheet", () => {
    for (const p of ["tenants.bridge_domains.subnets", "tenants.l3outs.node_profiles.interface_profiles.interfaces.bgp_peers", "access_policies.vlan_pools.ranges",
      "interface_policies.nodes.interfaces", "node_policies.vpc_groups.groups", "fabric_policies.pod_policies.date_time_policies.ntp_servers"]) assert.ok(sheet(sample, p), p);
  });
  test("sample: child sheets carry the parent keys", () => {
    const s = sheet(sample, "tenants.application_profiles.endpoint_groups.static_ports");
    assert.deepStrictEqual(s.columns.slice(0, 3).map((c) => c.h), ["tenant", "application_profile", "endpoint_group"]);
    assert.deepStrictEqual(s.rows[0].slice(0, 3).map((c) => c.v), ["TENANT-A", "AP-1", "EPG-WEB"]);
  });
  test("sample: omitted values show the module default, marked as default", () => {
    const s = sheet(sample, "tenants.bridge_domains");
    const c = cellAt(s, 0, "unknown_unicast");
    assert.strictEqual(c.d, true); assert.strictEqual(c.v, "flood");
    assert.strictEqual(cellAt(s, 1, "unicast_routing").d, false);
  });
  test("sample: defaults.nac.yaml overrides the module default", () => {
    const s = sheet(sample, "tenants.application_profiles.endpoint_groups.static_ports");
    const c = cellAt(s, 0, "deployment_immediacy");
    assert.strictEqual(c.v, "immediate"); assert.strictEqual(c.d, true);
  });
  test("sample: module default is not shown where it does not apply (module with channel)", () => {
    const s = sheet(sample, "tenants.application_profiles.endpoint_groups.static_ports");
    const vpcRow = s.rows.findIndex((r) => r[col(s, "channel")].v === "PG-VPC-HOST1");
    assert.strictEqual(cellAt(s, vpcRow, "module").v, "");
    assert.strictEqual(cellAt(s, 0, "module").v, "1");
  });
  test("sample: secrets are masked, !env tags are shown", () => {
    const bgp = sheet(sample, "tenants.l3outs.node_profiles.interface_profiles.interfaces.bgp_peers");
    assert.strictEqual(cellAt(bgp, 0, "password").v, S.MASK);
    const ip = sheet(sample, "tenants.l3outs.node_profiles.interface_profiles");
    assert.strictEqual(cellAt(ip, 0, "ospf.auth_key").v, S.MASK);
    const snmp = sheet(sample, "fabric_policies.pod_policies.snmp_policies");
    assert.strictEqual(cellAt(snmp, 0, "communities").v, "!env SAMPLE_SNMP_COMMUNITY");
    const all = JSON.stringify(sample.sheets);
    assert.ok(!all.includes("sample-not-a-real"), "secret value leaked into a sheet");
  });
  test("sample: masking can be turned off", () => {
    const built = S.buildSheets(sample.comb.apic, model, sample.comb.defaults, { mask: false });
    assert.ok(JSON.stringify(built.sheets).includes("sample-not-a-real-password"));
  });
  test("sample: settings outside lists go to Settings sheets of their group", () => {
    const sys = sample.sheets.find((s) => s.id === "settings:fabric/system");
    assert.ok(sys.rows.some((r) => r[0].v === "fabric_policies.fabric_bgp_as" && r[1].v === "65001"));
    assert.ok(sys.rows.some((r) => r[0].v === "new_interface_configuration"));
  });
  test("sample: node_policies.nodes and interface_policies.nodes get distinct titles", () => {
    const a = sheet(sample, "node_policies.nodes").title, b = sheet(sample, "interface_policies.nodes").title;
    assert.notStrictEqual(a, b);
  });
  test("sample: numbers stay numbers (for Excel)", () => {
    const s = sheet(sample, "access_policies.vlan_pools.ranges");
    assert.strictEqual(cellAt(s, 0, "from").n, true);
  });
  test("sample: name_suffix adds the APIC name column", () => {
    const d = { apic: { tenants: { bridge_domains: { name_suffix: "_bd" } } } };
    const built = S.buildSheets(sample.comb.apic, model, d, {});
    const s = built.sheets.find((x) => x.path === "tenants.bridge_domains");
    assert.strictEqual(cellAt(s, 0, "name (APIC)").v, "BD-WEB_bd");
  });
  test("sample: workbook sheet names are unique and at most 31 characters", () => {
    const used = new Set(["表紙", "改版履歴", "目次", "確認事項"]);
    const names = sample.sheets.map((s) => X.sheetName(s, used));
    assert.strictEqual(new Set(names.map((n) => n.toLowerCase())).size, names.length);
    for (const n of names) { assert.ok(n.length <= 31, n); assert.ok(!/[\[\]:*?\/\\]/.test(n), n); }
  });

  // ---------- 論理構成図 ----------
  test("diagram: VRF → BD → EPG → Contract → External EPG are laid out in fixed columns", () => {
    const L = D.layoutTenant(sample.comb.apic, "TENANT-A", {});
    const x = (k) => [...new Set(L.nodes.filter((n) => n.kind === k).map((n) => n.x))];
    for (const k of ["vrf", "bd", "epg", "contract", "l3out"]) assert.strictEqual(x(k).length, 1, k);
    assert.ok(x("vrf")[0] < x("bd")[0] && x("bd")[0] < x("epg")[0] && x("epg")[0] < x("contract")[0] && x("contract")[0] < x("l3out")[0]);
    const kinds = L.edges.map((e) => `${e.from}>${e.to}:${e.kind}`);
    assert.ok(kinds.includes("epg:AP-1/EPG-WEB>con:CON-WEB:provider"));
    assert.ok(kinds.includes("epg:AP-1/EPG-DB>con:CON-WEB:consumer"));
    assert.ok(kinds.includes("con:CON-WEB>ext:L3OUT-WAN/EXT-ALL:consumer"));
  });
  test("diagram: the same data always gives the same SVG", () => {
    const a = D.renderSvg(D.layoutTenant(sample.comb.apic, "TENANT-A", {}));
    const b = D.renderSvg(D.layoutTenant(N.clone(sample.comb.apic), "TENANT-A", {}));
    assert.strictEqual(a, b);
    assert.ok(a.startsWith("<svg") && a.includes("EPG-WEB"));
  });
  test("diagram: boxes do not overlap within a column", () => {
    const L = D.layoutTenant(sample.comb.apic, "TENANT-A", {});
    for (const k of ["vrf", "bd", "epg", "contract", "l3out"]) {
      const ns = L.nodes.filter((n) => n.kind === k).sort((a, b) => a.y - b.y);
      for (let i = 1; i < ns.length; i++) assert.ok(ns[i].y >= ns[i - 1].y + ns[i - 1].h, `${k} ${ns[i].title}`);
    }
  });
  test("diagram: a contract used by many EPGs is written in the EPG boxes instead of lines", () => {
    const epgs = Array.from({ length: 12 }, (_, i) => ({ name: `E${i}`, bridge_domain: "B", contracts: { providers: ["ANY"], consumers: ["ANY"] } }));
    const apic = { tenants: [{ name: "T", vrfs: [{ name: "V" }], bridge_domains: [{ name: "B", vrf: "V" }], contracts: [{ name: "ANY" }], application_profiles: [{ name: "AP", endpoint_groups: epgs }] }] };
    const L = D.layoutTenant(apic, "T", {});
    assert.strictEqual(L.edges.filter((e) => e.kind !== "tree").length, 0);
    assert.ok(L.nodes.find((n) => n.id === "epg:AP/E0").lines.includes("P·C: ANY"));
    assert.strictEqual(L.nodes.find((n) => n.kind === "contract").lines[0], "線 24 本を省略（EPG 12・P 12・C 12）");
  });
  test("diagram: lines are omitted when relations (not EPGs) exceed 8", () => {
    const mk = (n, both) => ({ tenants: [{ name: "T", vrfs: [{ name: "V" }], bridge_domains: [{ name: "B", vrf: "V" }], contracts: [{ name: "X" }],
      application_profiles: [{ name: "AP", endpoint_groups: Array.from({ length: n }, (_, i) => ({ name: `E${i}`, bridge_domain: "B", contracts: both ? { providers: ["X"], consumers: ["X"] } : { providers: ["X"] } })) }] }] });
    assert.strictEqual(D.layoutTenant(mk(8, false), "T", {}).edges.filter((e) => e.kind !== "tree").length, 8);   // 8 本：引く
    assert.strictEqual(D.layoutTenant(mk(5, true), "T", {}).edges.filter((e) => e.kind !== "tree").length, 0);    // 10 本：省略
  });
  test("diagram: missing BD and common VRF are drawn as placeholders", () => {
    const L = D.layoutTenant(issues.comb.apic, "T1", {});
    assert.strictEqual(L.nodes.find((n) => n.id === "bd:BD-MISSING").flag, "missing");
    const apic = { tenants: [{ name: "common", vrfs: [{ name: "CV" }] }, { name: "T", bridge_domains: [{ name: "B", vrf: "CV" }] }] };
    assert.strictEqual(D.layoutTenant(apic, "T", {}).nodes.find((n) => n.kind === "vrf").flag, "common");
  });
  test("diagram: VRF filter keeps only that VRF and its L3Outs", () => {
    const apic = { tenants: [{ name: "T", vrfs: [{ name: "V1" }, { name: "V2" }], bridge_domains: [{ name: "B1", vrf: "V1" }, { name: "B2", vrf: "V2" }],
      l3outs: [{ name: "L1", vrf: "V1" }, { name: "L2", vrf: "V2" }] }] };
    const L = D.layoutTenant(apic, "T", { vrf: "V2" });
    assert.deepStrictEqual(L.nodes.filter((n) => ["vrf", "bd", "l3out"].includes(n.kind)).map((n) => n.title), ["B2", "V2", "L2"]);
  });

  // 論理構成図の追加（docs/specs/diagram-more）
  const dgFix = load(path.join(__dirname, "fixtures/diagram"), model);
  const dgNode = (L, id) => { const n = L.nodes.find((x) => x.id === id); assert.ok(n, `${id} not in ${L.nodes.map((x) => x.id)}`); return n; };
  const inside = (a, b) => a.x > b.x && a.x + a.w < b.x + b.w && a.y > b.y && a.y + a.h < b.y + b.h;
  const apart = (ns) => { const s = ns.slice().sort((a, b) => a.y - b.y); for (let i = 1; i < s.length; i++) assert.ok(s[i].y >= s[i - 1].y + s[i - 1].h, `${s[i - 1].id} / ${s[i].id}`); };
  test("diagram: uSeg EPGs and ESGs are drawn in the EPG column", () => {
    const L = D.layoutTenant(dgFix.comb.apic, "TENANT-SG", {});
    const epgX = dgNode(L, "epg:AP-SHOP/EPG-WEB").x;
    const u = dgNode(L, "useg:AP-SHOP/USEG-QUARANTINE");
    assert.strictEqual(u.kind, "useg"); assert.strictEqual(u.x, epgX); assert.ok(u.lines.includes("uSeg EPG"));
    assert.deepStrictEqual(u.ref, { path: "tenants.application_profiles.useg_endpoint_groups", key: "USEG-QUARANTINE" });
    const kinds = L.edges.map((e) => `${e.from}>${e.to}:${e.kind}`);
    assert.ok(kinds.includes("bd:BD-WEB>useg:AP-SHOP/USEG-QUARANTINE:tree"));
    assert.ok(kinds.includes("useg:AP-SHOP/USEG-QUARANTINE>con:CON-MGMT:consumer"));
    const e = dgNode(L, "esg:AP-SHOP/ESG-PCI");
    assert.strictEqual(e.kind, "esg"); assert.strictEqual(e.x, epgX);
    assert.deepStrictEqual(e.lines, ["ESG", "EPG: EPG-APP", "+1 selectors"]);
    assert.deepStrictEqual(e.ref, { path: "tenants.application_profiles.endpoint_security_groups", key: "ESG-PCI" });
    assert.ok(kinds.includes("esg:AP-SHOP/ESG-PCI>con:CON-MGMT:provider"));
    // VRF の枠の中、BD の段の下。BD の列は空ける
    const v = dgNode(L, "vrf:VRF-PROD"), bds = L.nodes.filter((n) => n.kind === "bd" && n.y < v.y + v.h);
    assert.ok(e.y >= v.y && e.y + e.h <= v.y + v.h);
    assert.ok(bds.every((b) => e.y >= b.y + b.h));
    assert.ok(!L.edges.some((x) => x.to === e.id && x.kind === "tree"));
    // このテナントに無い VRF の ESG は仮の VRF の枠
    assert.strictEqual(dgNode(L, "vrf:VRF-SHARED").flag, "missing");
    assert.ok(dgNode(L, "esg:AP-SHOP/ESG-SHARED"));
    apart(L.nodes.filter((n) => n.x === epgX));
    // VRF で絞ると、ほかの VRF の ESG は出ない
    assert.ok(!D.layoutTenant(dgFix.comb.apic, "TENANT-SG", { vrf: "VRF-PROD" }).nodes.some((n) => n.id === "esg:AP-SHOP/ESG-SHARED"));
  });
  test("diagram: subjects with filters and service graphs are nested in the contract box", () => {
    const L = D.layoutTenant(dgFix.comb.apic, "TENANT-SG", {});
    const con = dgNode(L, "con:CON-WEB-APP"), sub = dgNode(L, "sub:CON-WEB-APP/SUB-HTTP");
    assert.ok(!con.lines.some((l) => l.startsWith("filter:")));
    assert.strictEqual(sub.kind, "subject"); assert.strictEqual(sub.title, "Subject: SUB-HTTP"); assert.ok(inside(sub, con));
    assert.deepStrictEqual(sub.ref, { path: "tenants.contracts.subjects", key: "SUB-HTTP" });
    assert.deepStrictEqual(sub.lines, ["両方向 · reverse ports", "▪ FLT-HTTP  tcp dst http, tcp dst https +1"]);
    const sg = dgNode(L, "sg:CON-WEB-APP/SUB-HTTP/SG-FW");
    assert.strictEqual(sg.title, "SG: SG-FW"); assert.ok(inside(sg, sub));
    assert.deepStrictEqual(sg.lines, ["FW_ROUTED", "▸ FW-1  PHYSICAL / FW / GoTo"]);
    assert.deepStrictEqual(sg.ref, { path: "tenants.services.service_graph_templates", key: "SG-FW" });
    // reverse_filter_ports: false は書かない。QoS は書く
    assert.deepStrictEqual(dgNode(L, "sub:CON-MGMT/SUB-SSH").lines, ["両方向 · QoS level2", "▪ FLT-SSH  tcp dst 22"]);
    // 方向別
    assert.deepStrictEqual(dgNode(L, "sub:CON-DB/SUB-SQL").lines, ["方向別 · reverse ports", "C→P  QoS level1", "  ▪ FLT-SQL  tcp dst 1433", "P→C", "  ▪ FLT-ANY  ip"]);
    assert.strictEqual(dgNode(L, "sg:CON-DB/SUB-SQL/C→P/SG-FW").title, "SG (C→P): SG-FW");
    assert.ok(D.renderSvg(L).includes(`style="white-space:pre">  ▪ FLT-SQL  tcp dst 1433</text>`));
    // 定義の無いもの
    assert.ok(dgNode(L, "sub:CON-LEGACY/SUB-OLD").lines.includes("▪ FLT-NONE (missing)"));
    assert.strictEqual(dgNode(L, "sg:CON-LEGACY/SUB-OLD/SG-NONE").flag, "missing");
    assert.ok(dgNode(L, "sg:CON-INTERNET/SUB-ANY/SG-LB").lines.includes("▸ LB-9 (missing)"));
    // 重ならない：Contract の列、Contract の中の Subject、Subject の中のサービスグラフ
    apart(L.nodes.filter((n) => n.kind === "contract"));
    for (const c of L.nodes.filter((n) => n.kind === "contract")) {
      const subs = L.nodes.filter((n) => n.kind === "subject" && n.id.startsWith(`sub:${c.title}/`));
      apart(subs);
      for (const s of subs) { assert.ok(inside(s, c), s.id); const g = L.nodes.filter((n) => n.kind === "sg" && n.id.startsWith(`sg:${s.id.slice(4)}/`)); apart(g); for (const x of g) assert.ok(inside(x, s), x.id); }
    }
    // 多い場合も重ならない（H3）
    const many = { tenants: [{ name: "T", vrfs: [{ name: "V" }], bridge_domains: [{ name: "B", vrf: "V" }],
      application_profiles: [{ name: "AP", endpoint_groups: [{ name: "E1", bridge_domain: "B", contracts: { providers: ["C1", "C2"] } }, { name: "E2", bridge_domain: "B", contracts: { consumers: ["C1"] } }] }],
      contracts: ["C1", "C2"].map((c) => ({ name: c, subjects: Array.from({ length: 6 }, (_, i) => ({ name: `S${i}`, filters: Array.from({ length: 5 }, (_, j) => ({ filter: `F${j}` })), service_graph: "G" })) })),
      services: { service_graph_templates: [{ name: "G", devices: Array.from({ length: 8 }, (_, i) => ({ name: `D${i}` })) }] } }] };
    const M = D.layoutTenant(many, "T", {});
    apart(M.nodes.filter((n) => n.kind === "contract"));
    for (const s of M.nodes.filter((n) => n.kind === "subject")) assert.ok(inside(s, M.nodes.find((c) => c.id === `con:${s.id.split("/")[0].slice(4)}`)), s.id);
    assert.ok(M.height >= Math.max(...M.nodes.map((n) => n.y + n.h)));
  });
  test("diagram: the EPG count shows uSeg EPGs and ESGs only when present", () => {
    assert.strictEqual(D.epgCount(D.layoutTenant(dgFix.comb.apic, "TENANT-SG", {})), "2 (uSeg 1, ESG 2)");
    assert.strictEqual(D.epgCount(D.layoutTenant(dgFix.comb.apic, "TENANT-SG", { vrf: "VRF-PROD" })), "2 (uSeg 1, ESG 1)");
    assert.strictEqual(D.epgCount(D.layoutTenant(sample.comb.apic, "TENANT-A", {})), "2");
  });
  test("diagram: tenants without the new objects are drawn as before", () => {
    const before = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/diagram/sample-layout-before.json"), "utf8"));
    for (const [t, b] of Object.entries(before)) {
      const L = D.layoutTenant(sample.comb.apic, t, {});
      assert.deepStrictEqual(L.nodes.filter((n) => ["vrf", "bd", "epg"].includes(n.kind)).map((n) => [n.id, n.x, n.y, n.w, n.h]), b.nodes, t);
      assert.deepStrictEqual(L.edges.map((e) => [e.from, e.to, e.kind]).sort(), b.edges, t);
      assert.ok(!L.nodes.some((n) => ["useg", "esg"].includes(n.kind)));
    }
  });

  // ---------- ガイド ----------
  test("guide: every chapter resolves on the sample with no missing objects", () => {
    for (const ch of Object.keys(G.CHAPTERS)) for (const st of G.starts(sample.comb.apic, ch)) {
      const r = G.resolve(sample.comb.apic, ch, st.key, { newInterface: true });
      const bad = Object.entries(r).filter(([, x]) => x.status === "missing" || x.status === "ng").map(([k]) => k);
      assert.deepStrictEqual(bad, [], `${ch} ${st.label}`);
    }
  });
  test("guide: chapter boxes and steps are consistent, sheet and YAML paths exist", () => {
    for (const [id, ch] of Object.entries(G.CHAPTERS)) {
      const inSteps = new Set(ch.steps.flatMap((s) => s.show));
      assert.deepStrictEqual([...Object.keys(ch.boxes)].filter((k) => !inSteps.has(k)), [], id);
      for (const [a, b] of ch.edges) assert.ok(ch.boxes[a] && ch.boxes[b], `${id} ${a}-${b}`);
      for (const b of Object.values(ch.boxes)) if (b.sheet) assert.ok(model.node(b.sheet), `${id} sheet ${b.sheet}`);
      const cells = new Set(Object.values(ch.boxes).map((b) => `${b.col},${b.row}`));
      assert.strictEqual(cells.size, Object.keys(ch.boxes).length, `${id} boxes overlap`);
    }
  });
  test("guide: vPC static port finds the vPC group, the PG and the VLAN pool", () => {
    const st = G.starts(sample.comb.apic, "access").find((x) => x.label.includes("PG PG-VPC-HOST1"));
    const r = G.resolve(sample.comb.apic, "access", st.key, { newInterface: true });
    assert.strictEqual(r.vpc.status, "ok"); assert.strictEqual(r.intf.items.length, 2);
    assert.ok(r.pol.items.some((i) => i.label === "port_channel: LACP-ACTIVE"));
    assert.ok(r.pool.items[0].lines.includes("VLAN 100 は範囲内"));
  });
  test("guide: VLAN outside the pool and domain missing from the AAEP are shown as problems", () => {
    const pick = (re) => G.resolve(issues.comb.apic, "access", G.starts(issues.comb.apic, "access").find((x) => re.test(x.label)).key, { newInterface: true });
    assert.strictEqual(pick(/E1：Node 101 eth1\/1 VLAN 300/).pool.status, "ng");
    assert.strictEqual(pick(/E2：Node 101 eth1\/1 VLAN 150/).dom.status, "ng");
  });
  test("guide: SVG shows only the boxes up to the current step", () => {
    const st = G.starts(sample.comb.apic, "fabric")[0];
    const r = G.resolve(sample.comb.apic, "fabric", st.key, {});
    const svg0 = G.renderSvg("fabric", 0, r), svgAll = G.renderSvg("fabric", G.CHAPTERS.fabric.steps.length - 1, r);
    assert.ok(svg0.includes('data-box="pod"') && !svg0.includes('data-box="ntp"'));
    assert.ok(svgAll.includes('data-box="dns"') && svgAll.includes("NTP-POLICY"));
    assert.ok(!svgAll.includes("SAMPLE_SNMP_COMMUNITY"), "SNMP community must not be shown");
  });

  // ---------- 比較（レビュー） ----------
  const v2 = load(path.join(__dirname, "fixtures/sample_v2"), model);
  const dr = Df.diffSheets(sample.sheets, v2.sheets);
  test("diff: added, changed and removed rows are found by key", () => {
    const bd = dr.sheets.find((s) => s.id === "tenants.bridge_domains");
    assert.deepStrictEqual(bd.diff, { add: 1, chg: 1, del: 0 });
    const chg = bd.rows.find((r) => r.ds === "chg");
    const i = bd.columns.findIndex((c) => c.h === "unicast_routing");
    assert.strictEqual(chg[i].prev, "false"); assert.strictEqual(chg[i].v, "true");
    const sp = dr.sheets.find((s) => s.id === "tenants.application_profiles.endpoint_groups.static_ports");
    assert.deepStrictEqual(sp.diff, { add: 0, chg: 1, del: 1 });   // VLAN の変更は「変更」、ポートを外したのは「削除」
  });
  test("diff: unchanged sheets have no changes, and the change list has before/after values", () => {
    assert.deepStrictEqual(dr.sheets.find((s) => s.id === "tenants.vrfs").diff, { add: 0, chg: 0, del: 0 });
    assert.ok(dr.changes.some((c) => c.kind === "chg" && c.col === "vlan" && c.before === "110" && c.after === "210"));
  });
  test("diff: identical data gives no changes", () => {
    const same = Df.diffSheets(sample.sheets, load(path.join(__dirname, "fixtures/sample"), model).sheets);
    assert.strictEqual(same.changes.length, 0);
  });
  test("diff: checks that the change introduced are marked new", () => {
    const cd = Df.diffChecks(sample.checks, v2.checks);
    assert.ok(cd.added >= 1);
    const pool = cd.checks.find((c) => c.id === "sp-pool");
    assert.ok(pool && pool.newDetail.some((d) => d.includes("VLAN 210")));
    assert.strictEqual(Df.diffChecks(v2.checks, sample.checks).removedCount, cd.added);
  });
  test("diff: diagram marks show added and changed boxes, removed objects listed", () => {
    const m = Df.diagramMarks(dr, "TENANT-A");
    assert.strictEqual(m.marks["bd:BD-APP"], "add"); assert.strictEqual(m.marks["bd:BD-DB"], "chg");
    assert.strictEqual(m.marks["epg:AP-1/EPG-WEB"], "chg");   // Static Port を外した
    const back = Df.diagramMarks(Df.diffSheets(v2.sheets, sample.sheets), "TENANT-A");
    assert.ok(back.removed.some((x) => x.includes("BD-APP")));
  });
  test("diff: diagram marks cover uSeg EPGs, ESGs and service graphs", () => {
    const a2 = N.clone(dgFix.comb.apic), t2 = a2.tenants[0], ap = t2.application_profiles[0];
    ap.useg_endpoint_groups[0].description = "changed";
    ap.endpoint_security_groups.push({ name: "ESG-NEW", vrf: "VRF-PROD" });
    t2.contracts.find((c) => c.name === "CON-MGMT").subjects[0].qos_class = "level3";
    t2.contracts.find((c) => c.name === "CON-WEB-APP").subjects[0].filters.push({ filter: "FLT-SSH" });
    t2.services.l4l7_devices.find((d) => d.name === "FW-1").function = "GoThrough";
    t2.services.service_graph_templates.find((g) => g.name === "SG-LB").template_type = "ADC_TWO_ARM";
    const after = S.buildSheets(a2, model, dgFix.comb.defaults, {}).sheets;
    const m = Df.diagramMarks(Df.diffSheets(dgFix.sheets, after), "TENANT-SG");
    const L = D.layoutTenant(a2, "TENANT-SG", {});
    const svg = D.renderSvg(L, null, { marks: m.marks });
    const stroke = (id) => {
      const n = dgNode(L, id), i = L.nodes.indexOf(n), parts = svg.split(`<g class="node `);
      return /stroke="([^"]+)"/.exec(parts[i + 1])[1];
    };
    assert.strictEqual(stroke("useg:AP-SHOP/USEG-QUARANTINE"), "#e8590c");
    assert.strictEqual(stroke("esg:AP-SHOP/ESG-NEW"), "#2b8a3e");
    assert.strictEqual(stroke("sub:CON-MGMT/SUB-SSH"), "#e8590c");
    assert.strictEqual(stroke("sub:CON-WEB-APP/SUB-HTTP"), "#e8590c");   // Subject の Filter だけ変えた
    assert.strictEqual(stroke("con:CON-MGMT"), "#e8590c");               // 今までどおり Contract にも
    assert.strictEqual(stroke("sg:CON-WEB-APP/SUB-HTTP/SG-FW"), "#e8590c");   // 使うデバイスが変わった
    assert.strictEqual(stroke("sg:CON-DB/SUB-SQL/C→P/SG-FW"), "#e8590c");
    assert.strictEqual(stroke("sg:CON-INTERNET/SUB-ANY/SG-LB"), "#e8590c");   // テンプレートが変わった
    assert.notStrictEqual(stroke("sub:CON-DB/SUB-SQL"), "#e8590c");          // 変えていない
    assert.notStrictEqual(stroke("esg:AP-SHOP/ESG-PCI"), "#e8590c");
  });
  test("diff: the workbook gets a change list sheet", () => {
    const ExcelJS = { Workbook: class { constructor() { this.ws = []; } addWorksheet(n) { const w = { name: n, cells: {}, columns: [], getCell: () => ({}), getRow: () => ({ getCell: () => ({}), values: [] }), addImage() {}, mergeCells() {} }; this.ws.push(w); return w; } addImage() { return 0; } } };
    const wb = X.buildWorkbook(ExcelJS, { doc: {}, revisions: [], sheets: v2.sheets, checks: [], changes: dr.changes, meta: {} });
    assert.ok(wb.ws.some((w) => w.name === "変更一覧"));
  });

  test("xlsx: sheets are protected (no password) with the generated-document footer; --no-protect turns it off", async () => {
    const ExcelJS = require(path.join(ROOT, "vendor/exceljs.min.js"));
    const mk = (protect) => X.buildWorkbook(ExcelJS, { doc: {}, revisions: [], sheets: sample.sheets, checks: [], protect, meta: { generated: "2026-01-01 00:00", source: "1 ファイル" } });
    const wb = mk(undefined);
    assert.ok(wb.worksheets.length > 3);
    for (const ws of wb.worksheets) {
      assert.strictEqual(ws.sheetProtection.sheet, true, ws.name);
      assert.ok(!ws.sheetProtection.hashValue, "no password");
      assert.strictEqual(ws.sheetProtection.autoFilter, true);
      assert.ok(ws.headerFooter.oddFooter.includes("編集しないでください"));
    }
    assert.ok(String(wb.getWorksheet("表紙").getCell("B20").value).includes("設定の正は YAML"));
    assert.ok(mk(false).worksheets.every((ws) => !ws.sheetProtection));
  });

  // ---------- 子のリスト：親のセルの要約と、ポインタを乗せたときの表 ----------
  test("child view: a parent row finds its child rows, and few children are summarised", () => {
    const idx = Cv.index(sample.sheets);
    const pools = sample.sheets.find((s) => s.id === "access_policies.vlan_pools");
    const ranges = sample.sheets.find((s) => s.id === "access_policies.vlan_pools.ranges");
    const phys = pools.rows.find((r) => r.rid === "POOL-PHYS");
    const kids = idx.get(ranges.id).get(phys.rid);
    assert.strictEqual(kids.length, 1);
    const sm = Cv.summary(ranges, kids);
    assert.strictEqual(sm.text, "100–199");
    assert.strictEqual(sm.changed, false);
    assert.strictEqual(Cv.label(sm.text, sm.count), "100–199");
  });
  test("child view: more than three children keep the count; names and single values are used", () => {
    const sheet = { columns: [{ h: "tenant", ctx: true }, { h: "name" }, { h: "descr" }], rows: [] };
    const row = (n) => Object.assign([{ v: "T", d: false, k: true }, { v: n, d: false }, { v: "", d: false }], { rid: `T\u001fAP\u001f${n}` });
    const four = ["a", "b", "c", "d"].map(row);
    assert.strictEqual(Cv.summary(sheet, four.slice(0, 3)).text, "a, b, c");
    const sm = Cv.summary(sheet, four);
    assert.strictEqual(sm.text, null);
    assert.strictEqual(Cv.label(sm.text, sm.count), "4");
    const one = { columns: [{ h: "from" }, { h: "to" }], rows: [] };
    assert.strictEqual(Cv.itemText(one, [{ v: "4", d: false }, { v: "4", d: false }], "after"), "4");
    const ports = { columns: [{ h: "node_id" }, { h: "port" }, { h: "vlan" }] };
    assert.strictEqual(Cv.itemText(ports, [{ v: "101", d: false }, { v: "1", d: false }, { v: "100", d: false }], "after"), "node_id=101 port=1");
  });
  test("child view: a planned change shows the summary before and after", () => {
    const idx = Cv.index(dr.sheets);
    const epgs = dr.sheets.find((s) => s.id === "tenants.application_profiles.endpoint_groups");
    const ports = dr.sheets.find((s) => s.id === "tenants.application_profiles.endpoint_groups.static_ports");
    const changedParents = epgs.rows.filter((r) => (idx.get(ports.id).get(r.rid) || []).some((k) => k.ds));
    assert.ok(changedParents.length >= 1);
    for (const r of changedParents) {
      const sm = Cv.summary(ports, idx.get(ports.id).get(r.rid));
      assert.strictEqual(sm.changed, true);
      assert.notStrictEqual(Cv.label(sm.prevText, sm.prevCount), Cv.label(sm.text, sm.count));
    }
    // 変更の無い親は、変更前と変更後が同じ
    const same = epgs.rows.find((r) => (idx.get(ports.id).get(r.rid) || []).length && !(idx.get(ports.id).get(r.rid)).some((k) => k.ds));
    if (same) { const sm = Cv.summary(ports, idx.get(ports.id).get(same.rid)); assert.strictEqual(sm.prevText, sm.text); assert.strictEqual(sm.changed, false); }
  });
  test("child view: the hover table leaves out parent columns, defaults and counts", () => {
    const ranges = sample.sheets.find((s) => s.id === "access_policies.vlan_pools.ranges");
    const pv = Cv.preview(ranges, Cv.index(sample.sheets).get(ranges.id).get("POOL-PHYS"));
    assert.deepStrictEqual(pv.columns, ["from", "to"]);
    assert.strictEqual(pv.rows.length, 1);
    assert.strictEqual(pv.more, 0);
    const many = Array.from({ length: 12 }, (_, i) => Object.assign([{ v: String(i), d: false }], { rid: `P\u001f${i}` }));
    const big = Cv.preview({ columns: [{ h: "id" }] }, many);
    assert.strictEqual(big.rows.length, Cv.MAX_POP_ROWS);
    assert.strictEqual(big.more, 12 - Cv.MAX_POP_ROWS);
  });

  // ---------- 参照：手書きの表と、名前から推定したポリシーの参照 ----------
  test("references: policy attributes of interface policy groups point to their policy lists", () => {
    const refs = model.references();
    const llp = refs.find((r) => r.from === "access_policies.leaf_interface_policy_groups.link_level_policy");
    assert.ok(llp, "link_level_policy is a reference");
    assert.strictEqual(llp.to, "access_policies.interface_policies.link_level_policies");
    assert.strictEqual(llp.inferred, true);
    // 手書きの表にあるものは重ねない
    assert.strictEqual(refs.filter((r) => r.from === "access_policies.leaf_interface_policy_groups.aaep").length, 1);
    // 候補が複数ある名前は推定しない（credential_policy は、要件 10 節で nac-aci のソースから参照先を決めて手で足した）
    assert.ok(!refs.some((r) => r.from === "fabric_policies.vmware_vmm_domains.vcenters.credential_policy" && r.inferred));
    assert.ok(refs.filter((r) => r.inferred).length >= 50);
  });
  test("references: the reference panel lists inferred references, checks do not report them as missing", () => {
    const outs = Rf.referents(sample.comb.apic, model, "access_policies.leaf_interface_policy_groups", "PG-SERVER", "");
    assert.ok(outs.some((x) => x.attr === "cdp_policy" && x.name === "CDP-ON"));
    const users = Rf.referrers(sample.comb.apic, model, "access_policies.interface_policies.cdp_policies", "CDP-ON", "");
    assert.ok(users.some((x) => x.name === "PG-SERVER"));
    // APIC の既定のポリシー名を書いても、参照切れにはしない
    const docs = [{ doc: { apic: { access_policies: { leaf_interface_policy_groups: [{ name: "PG-X", type: "access", link_level_policy: "system-link-level-10G-auto" }] } } }, source: "x.yaml" }];
    const comb = N.combine(docs, (mp, it, i) => model.label(mp, it, i));
    const checks = C.checkAll(comb.apic, model, comb.events, [], comb.defaults);
    assert.ok(!checks.some((c) => (c.detail || []).some((d) => String(d).includes("system-link-level-10G-auto"))));
  });

  // ---------- データモデルの追随 ----------
  test("catalog diff: 2.0.0 → 2.1.0 lists the changed default of fabric_isis_bfd", () => {
    const r = require("child_process").spawnSync("python3", [path.join(ROOT, "catalog/diff.py"), path.join(ROOT, "catalog/nac-aci-2.0.0.json"), path.join(ROOT, "catalog/nac-aci-2.1.0.json")], { encoding: "utf8" });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes("- `fabric_policies.fabric_isis_bfd`: true → false"), r.stdout.slice(0, 500));
    assert.ok(r.stdout.includes("- `fabric_policies.proxy_policy`"));
  });

  test("version: read the nac-aci version from Terraform files and modules.json", () => {
    const V = require(path.join(ROOT, "src/version.js"));
    const tf = `terraform {\n}\n# comment\nmodule "aci" {\n  source  = "netascode/nac-aci/aci"\n  version = "2.1.0"\n  yaml_directories = ["data"]\n}\n`;
    assert.deepStrictEqual(V.fromTerraform(tf), { version: "2.1.0", how: "pinned", constraint: "2.1.0" });
    assert.strictEqual(V.fromTerraform(tf.replace('"2.1.0"', '"~> 2.0.0"')).how, "constraint");
    assert.strictEqual(V.fromTerraform(`module "x" {\n source = "git::https://github.com/netascode/terraform-aci-nac-aci.git?ref=v2.0.0"\n}`).version, "2.0.0");
    assert.strictEqual(V.fromTerraform(`module "x" {\n source = "netascode/nac-ndo/mso"\n version = "1.0.0"\n}`), null);
    const mj = JSON.stringify({ Modules: [{ Key: "", Source: "", Dir: "." }, { Key: "aci", Source: "registry.terraform.io/netascode/nac-aci/aci", Version: "2.0.0", Dir: ".terraform/modules/aci" }] });
    // インストール済みの版（modules.json）を、main.tf の指定より優先する
    assert.deepStrictEqual(V.detect([{ name: "main.tf", text: tf }, { name: ".terraform/modules/modules.json", text: mj }]), { version: "2.0.0", how: "installed", file: ".terraform/modules/modules.json" });
  });
  test("version: pick the matching catalog, else the nearest older one", () => {
    const V = require(path.join(ROOT, "src/version.js"));
    const av = ["2.1.0", "2.0.0"];
    assert.deepStrictEqual(V.pick(av, "2.0.0"), { index: 1, version: "2.0.0", match: "exact" });
    assert.deepStrictEqual(V.pick(av, "2.2.1"), { index: 0, version: "2.1.0", match: "older" });
    assert.deepStrictEqual(V.pick(av, "1.2.0"), { index: 1, version: "2.0.0", match: "newer" });
  });
  test("version: folder loading skips .terraform except modules.json and the module defaults", () => {
    const V = require(path.join(ROOT, "src/version.js"));
    assert.ok(V.wanted("repo/data/tenant.nac.yaml") && V.wanted("repo/main.tf"));
    assert.ok(V.wanted("repo/.terraform/modules/modules.json") && V.wanted("repo/.terraform/modules/aci/defaults/defaults.yaml"));
    assert.ok(!V.wanted("repo/.terraform/modules/aci/examples/full/data.yaml") && !V.wanted("repo/.git/config") && !V.wanted("repo/README.md"));
  });
  test("default conditions: a default is left out when its condition is not met", () => {
    // AC-7-1 (c)：同じ要素の別の属性の値によっては使われない既定値は、条件に合わなければ出さない（overrides の default_conditions）
    const dir = path.join(__dirname, "fixtures/default-conditions");
    const r = load(dir, model);
    const val = (s, name, h) => { const i = s.rows.findIndex((x) => x[col(s, "name")].v === name); assert.ok(i >= 0, name); const j = col(s, h); return j < 0 ? undefined : s.rows[i][j]; };
    const isDefault = (c) => !!(c && c.d && c.v !== "");
    const dpp = sheet(r, "tenants.policies.data_plane_policing_policies");
    assert.ok(!isDefault(val(dpp, "POL-1R2C", "peak_rate")), "type is 1R2C (default): peak_rate is not used");
    assert.ok(!isDefault(val(dpp, "POL-1R2C", "conform_mark_cos")));
    assert.ok(isDefault(val(dpp, "POL-2R3C", "peak_rate")), "type 2R3C: peak_rate default is shown");
    assert.ok(isDefault(val(dpp, "POL-2R3C", "conform_mark_cos")), "conform_action mark");
    assert.ok(!isDefault(val(dpp, "POL-2R3C", "exceed_mark_cos")), "exceed_action is not mark");
    // 条件の値がタグで分からないときは、既定値を出す（印は種類 2 と同じ。タスク 4）
    assert.ok(isDefault(val(dpp, "POL-TAG", "peak_rate")), "a tag cannot be judged: the default stays");
    const sla = sheet(r, "tenants.policies.ip_sla_policies");
    assert.ok(!isDefault(val(sla, "SLA-ICMP", "http_uri")), "sla_type defaults to icmp");
    assert.ok(isDefault(val(sla, "SLA-HTTP", "http_uri")));
    const vrf = sheet(r, "tenants.vrfs");
    assert.ok(!isDefault(val(vrf, "VRF-NDO", "enforcement_direction")), "ndo_managed: the module does not set it");
    assert.ok(isDefault(val(vrf, "VRF-LOCAL", "enforcement_direction")));
    // written_only：defaults.nac.yaml で type を 2R3C にしても、nac-aci は書いた値だけを見るので peak_rate は使われない
    const comb = N.combine(N.parseYaml(fs.readFileSync(path.join(dir, "tenant.nac.yaml"), "utf8"), yaml).map((doc) => ({ doc, source: "t" })), (mp, it, i) => model.label(mp, it, i));
    const ud = { apic: { tenants: { policies: { data_plane_policing_policies: { type: "2R3C" }, ip_sla_policies: { sla_type: "http" } } } } };
    const b = S.buildSheets(comb.apic, model, ud, {});
    assert.strictEqual(val(sheet(b, "tenants.policies.data_plane_policing_policies"), "POL-1R2C", "type").v, "2R3C");
    assert.ok(!isDefault(val(sheet(b, "tenants.policies.data_plane_policing_policies"), "POL-1R2C", "peak_rate")), "written_only");
    // 書いた値か既定値を見るもの：defaults.nac.yaml の sla_type が http なら、http_uri は使われる
    assert.ok(isDefault(val(sheet(b, "tenants.policies.ip_sla_policies"), "SLA-ICMP", "http_uri")));
    // 判断の関数（DOM を使わない）
    const m = new Model(catalog, overrides);
    const P = "tenants.policies.data_plane_policing_policies";
    assert.strictEqual(m.defaultConditionMet(P, "peak_rate", { type: "2R3C" }, null), true);
    assert.strictEqual(m.defaultConditionMet(P, "peak_rate", {}, null), false);
    assert.strictEqual(m.defaultConditionMet(P, "peak_rate", { type: N.parseYaml("a: !env X", yaml)[0].a }, null), null);
    assert.strictEqual(m.defaultConditionMet(P, "name", {}, null), true, "no condition");
    assert.strictEqual(m.defaultConditionMet("tenants.vrfs", "enforcement_direction", { ndo_managed: false }, null), true);
  });
  test("sheets: unread attributes get no default column and are reported when written", () => {
    // AC-11-1・AC-11-4・AC-11-5：読まない属性は既定値の列にしない。書かれていれば、データモデルに無い属性として知らせ、値はシートに出す
    const pd = sheet(sample, "access_policies.physical_domains");
    assert.ok(col(pd, "allocation") < 0, "no allocation column on physical domains");
    const ifs = sheet(sample, "tenants.l3outs.node_profiles.interface_profiles.interfaces");
    assert.ok(col(ifs, "forged_transmit") < 0 && col(ifs, "mac_change") < 0);
    assert.strictEqual(cellAt(ifs, 0, "pod_id").v, "1", "the L3Out pod_id default still comes from pod");
    assert.ok(col(ifs, "pod") < 0);
    const apic = { access_policies: { physical_domains: [{ name: "PD-1", vlan_pool: "P1", allocation: "dynamic" }] } };
    const b = S.buildSheets(apic, model, null, {});
    const s = b.sheets.find((x) => x.path === "access_policies.physical_domains");
    assert.strictEqual(cellAt(s, 0, "allocation").v, "dynamic", "a written value is shown");
    assert.ok(b.unknown.some((u) => u.path === "access_policies.physical_domains" && u.attr === "allocation"), "and reported as unknown");
    const ch = C.checkAll(apic, model, { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [] }, b.unknown, null);
    assert.ok(ch.some((c) => c.id === "unknown-attr"));
  });
  test("defaults: cells keep where a default comes from", () => {
    // AC-7-1：既定値のセルに出どころ（user＝defaults.nac.yaml、modfile＝モジュールの defaults.yaml、module＝同梱のカタログ）を残す
    const sp = sheet(sample, "tenants.application_profiles.endpoint_groups.static_ports");
    const di = col(sp, "deployment_immediacy");
    assert.ok(sp.rows.length > 0);
    for (const r of sp.rows) { assert.ok(r[di].d); assert.strictEqual(r[di].src, "user"); }
    const bd = sheet(sample, "tenants.bridge_domains");
    assert.strictEqual(cellAt(bd, 0, "unicast_routing").src, "module");
    assert.strictEqual(cellAt(bd, 0, "name").src, undefined, "an explicit value has no default source");
    // モジュールの defaults.yaml を読み込んだとき
    const m = new Model(catalog, overrides);
    m.setModuleDefaults({ apic: { tenants: { bridge_domains: { unicast_routing: false } } } });
    const built = S.buildSheets(sample.comb.apic, m, sample.comb.defaults, {}).sheets.find((s) => s.path === "tenants.bridge_domains");
    const c = built.rows[0][built.columns.findIndex((x) => x.h === "unicast_routing")];
    assert.strictEqual(c.v, "false"); assert.strictEqual(c.src, "modfile");
  });
  test("defaults: the version state decides the notice", () => {
    // AC-7-1：版が同じか、モジュールの defaults.yaml があれば matched。版が違えば mismatch。分からなければ unknown
    const V = require(path.join(ROOT, "src/version.js"));
    assert.strictEqual(V.defaultCertainty({ version: "2.1.0" }, "2.1.0", false), "matched");
    assert.strictEqual(V.defaultCertainty({ version: "2.2.0" }, "2.1.0", true), "matched");
    assert.strictEqual(V.defaultCertainty(null, "2.1.0", true), "matched");
    assert.strictEqual(V.defaultCertainty({ version: "2.2.0" }, "2.1.0", false), "mismatch");
    assert.strictEqual(V.defaultCertainty(null, "2.1.0", false), "unknown");
    assert.strictEqual(V.defaultCertainty({}, "2.1.0", false), "unknown");
  });
  test("module defaults: the module's defaults.yaml replaces the built-in defaults; defaults.nac.yaml still wins", () => {
    const m = new Model(catalog, overrides);
    const before = m.defaultOf("fabric_policies", "fabric_isis_bfd", null);
    assert.ok(before && before.src === "module");
    m.setModuleDefaults({ apic: { fabric_policies: { fabric_isis_bfd: "from-file" }, tenants: { bridge_domains: { arp_flooding: "x" } } } });
    assert.deepStrictEqual(m.defaultOf("fabric_policies", "fabric_isis_bfd", null), { v: "from-file", src: "modfile" });
    assert.deepStrictEqual(m.defaultOf("fabric_policies", "fabric_isis_bfd", { apic: { fabric_policies: { fabric_isis_bfd: "mine" } } }), { v: "mine", src: "user" });
    // ファイルにあるパスで、ファイルに無い属性はカタログで補わない
    assert.strictEqual(m.defaultOf("tenants.bridge_domains", "unicast_routing", null), null);
    // ファイルに無いパスはカタログに従う
    assert.ok(m.defaultOf("tenants.vrfs", "enforcement_preference", null) !== undefined);
    const V = require(path.join(ROOT, "src/version.js"));
    assert.ok(V.isModuleDefaults(".terraform/modules/aci/defaults/defaults.yaml", [{ defaults: { apic: {} } }]));
    assert.ok(!V.isModuleDefaults("data/defaults.nac.yaml", [{ defaults: { apic: {} } }]));
    // ファイル選択で 1 つだけ選んだとき（フォルダ名なし）は、値の多さで見分ける
    const big = { defaults: { apic: Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`a${i}`, i])) } };
    assert.ok(V.isModuleDefaults("defaults.yaml", [big]));
    assert.ok(!V.isModuleDefaults("defaults.yaml", [{ defaults: { apic: { tenants: { bridge_domains: { arp_flooding: true } } } } }]));
  });

  // ---------- 言語（English） ----------
  test("i18n: every translated text in src/ has an English entry with the same placeholders", () => {
    const I = require(path.join(ROOT, "src/i18n.js"));
    const missing = [], badPh = [];
    const ph = (x) => [...String(x).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const files = fs.readdirSync(path.join(ROOT, "src")).filter((f) => f.endsWith(".js") && !f.startsWith("i18n")).map((f) => path.join("src", f)).concat(["bin/omp.js"]);
    for (const f of files) {
      const src = fs.readFileSync(path.join(ROOT, f), "utf8");
      for (const m of src.matchAll(/(?<![\w])(?:I\.t|T|t)\("((?:[^"\\]|\\.)*)"/g)) {
        const key = JSON.parse(`"${m[1]}"`);
        if (!/[\u3040-\u30ff\u4e00-\u9fff（）：]/.test(key)) continue;
        if (!(key in I.EN)) missing.push(`${f}: ${key}`);
        else if (ph(key) !== ph(I.EN[key])) badPh.push(`${f}: ${key}`);
      }
    }
    // 画面の静的な文言（app.html）
    const html = fs.readFileSync(path.join(ROOT, "src/app.html"), "utf8");
    const body = html.slice(html.indexOf("<body>")).replace(/<option[^>]*>[^<]*<\/option>/g, "").replace(/<[^>]*data-no-i18n[^>]*>[^<]*</g, "<");
    for (const m of body.matchAll(/<span data-i18n>([\s\S]*?)<\/span>(?=<br>|\s*<input|\s*<\/div>)/g)) if (!(m[1].trim() in I.EN)) missing.push(`app.html: ${m[1].trim()}`);
    const plain = body.replace(/<span data-i18n>[\s\S]*?<\/span>(?=<br>|\s*<input|\s*<\/div>)/g, "");
    for (const m of plain.matchAll(/>([^<>]+)</g)) { const x = m[1].trim(); if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(x) && !(x in I.EN)) missing.push(`app.html: ${x}`); }
    for (const m of plain.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g)) if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(m[1]) && !(m[1] in I.EN)) missing.push(`app.html: ${m[1]}`);
    assert.deepStrictEqual(missing, []);
    assert.deepStrictEqual(badPh, []);
  });
  test("i18n: in English, checks, guide and Excel text contain no Japanese", () => {
    const I = require(path.join(ROOT, "src/i18n.js"));
    const JP = /[\u3040-\u30ff\u4e00-\u9fff]/;
    I.setLang("en");
    try {
      const iss = load(path.join(__dirname, "fixtures/issues"), model);
      const all = iss.checks.concat(sample.checks.length ? [] : []);
      const fresh = C.checkAll(iss.comb.apic, model, iss.comb.events, iss.built ? iss.built.unknown : [], iss.comb.defaults);
      for (const c of fresh) { assert.ok(!JP.test(c.title), c.title); for (const d of c.detail) assert.ok(!JP.test(d.replace(/TENANT|[A-Z0-9-]+/g, "")), d); }
      for (const [id, ch] of Object.entries(G.CHAPTERS)) {
        for (const k of ["label", "start", "intro"]) assert.ok(!JP.test(ch[k]), ch[k]);
        for (const st of ch.steps) assert.ok(!JP.test(st.head + st.text), st.text);
        for (const b of Object.values(ch.boxes)) assert.ok(!JP.test(b.title), b.title);
        for (const s of G.starts(sample.comb.apic, id)) {
          const r = G.resolve(sample.comb.apic, id, s.key, {});
          for (const v of Object.values(r)) if (v && v.items) { for (const it of v.items) for (const l of it.lines) assert.ok(!JP.test(l), l); if (v.note) assert.ok(!JP.test(v.note), v.note); }
          assert.ok(!JP.test(G.renderSvg(id, 99, r).replace(/>[^<]*TENANT[^<]*</g, "><")), id);
        }
      }
      const ExcelJS = require(path.join(ROOT, "vendor/exceljs.min.js"));
      const wb = X.buildWorkbook(ExcelJS, { doc: {}, revisions: [], sheets: sample.sheets, checks: sample.checks, includeChecks: true, meta: { tool: "t", catalog: "c" } });
      for (const ws of wb.worksheets) {
        assert.ok(!JP.test(ws.name), ws.name);
        assert.ok(!JP.test(ws.headerFooter.oddFooter), ws.name);
      }
      assert.strictEqual(wb.worksheets[0].name, "Cover");
    } finally { I.setLang("ja"); }
  });

  // ---------- コマンドライン ----------
  test("cli: diff reports changes and new findings; --fail-on-new sets the exit code", () => {
    const cp = require("child_process");
    const run = (args) => cp.spawnSync(process.execPath, [path.join(ROOT, "bin/omp.js"), ...args], { encoding: "utf8" });
    const r = run(["diff", path.join(ROOT, "tests/fixtures/sample_v2"), "--before", path.join(ROOT, "tests/fixtures/sample"), "--fail-on-new", "error", "--lang", "ja"]);
    assert.strictEqual(r.status, 1, r.stderr);
    assert.ok(r.stdout.includes("| 変更 | Bridge Domain | TENANT-A / BD-DB | unicast_routing | false | true |"));
    assert.ok(r.stdout.includes("| Bridge Domain | 1 | 1 | 0 |"));
    assert.ok(r.stdout.includes("増えた指摘 1 件"));
    const same = run(["diff", path.join(ROOT, "tests/fixtures/sample"), "--before", path.join(ROOT, "tests/fixtures/sample"), "--fail-on-new", "error", "--lang", "ja"]);
    assert.strictEqual(same.status, 0); assert.ok(same.stdout.includes("変更はありません"));
    const en = run(["diff", path.join(ROOT, "tests/fixtures/sample_v2"), "--before", path.join(ROOT, "tests/fixtures/sample"), "--lang", "en"]);
    assert.ok(en.stdout.includes("| Changed | Bridge Domain | TENANT-A / BD-DB | unicast_routing | false | true |"), en.stdout);
    assert.ok(!/[\u3040-\u30ff\u4e00-\u9fff]/.test(en.stdout), "English report has no Japanese");
    const chk = run(["check", path.join(ROOT, "tests/fixtures/issues")]);
    assert.strictEqual(chk.status, 1);
    assert.strictEqual(run(["nonsense"]).status, 2);
  });

  // ---------- APIC クラス ----------
  test("apic classes: catalog maps data-model lists to APIC classes", () => {
    assert.strictEqual(model.apicClasses("tenants.bridge_domains")[0], "fvBD");
    assert.strictEqual(model.apicClasses("tenants.bridge_domains.subnets")[0], "fvSubnet");
    assert.strictEqual(model.apicClasses("access_policies.vlan_pools.ranges")[0], "fvnsEncapBlk");
    assert.strictEqual(model.apicClasses("tenants.application_profiles.endpoint_groups")[0], "fvAEPg");
    assert.strictEqual(model.apicClasses("tenants.application_profiles.endpoint_groups.static_ports")[0], "fvRsPathAtt"); // overrides
    assert.deepStrictEqual(model.apicClasses("no.such.path"), []);
  });

  // ---------- 出どころ（ファイルと行） ----------
  test("provenance: file and line of each value, with the override history", () => {
    const yaml = require(path.join(ROOT, "vendor/js-yaml.min.js"));
    const a = N.parseYaml("apic:\n  fabric_policies:\n    ntp:\n      x: 1\n  tenants:\n    - name: T1\n      bridge_domains:\n        - name: B1\n          unicast_routing: false\n", yaml)[0];
    const b = N.parseYaml("# over\napic:\n  fabric_policies:\n    ntp:\n      x: 2\n  tenants:\n    - name: T1\n      bridge_domains:\n        - name: B1\n          arp_flooding: true\n", yaml)[0];
    const c = N.combine([{ doc: a, source: "a.yaml" }, { doc: b, source: "b.yaml" }]);
    assert.deepStrictEqual(N.originOf(c.apic.fabric_policies.ntp, "x"), [{ source: "a.yaml", line: 4 }, { source: "b.yaml", line: 5 }]);
    const bd = c.apic.tenants[0].bridge_domains[0];
    assert.deepStrictEqual(N.originOf(bd, "unicast_routing"), [{ source: "a.yaml", line: 9 }]);
    assert.deepStrictEqual(N.originOf(bd, "arp_flooding"), [{ source: "b.yaml", line: 10 }]);
    const sh = S.buildSheets(c.apic, model, {}, { defaultColumns: true }).sheets;
    const bds = sh.find((x) => x.path === "tenants.bridge_domains"), col = bds.columns.findIndex((x) => x.h === "arp_flooding");
    assert.deepStrictEqual(S.originOfCell(bds.rows[0], "arp_flooding"), [{ source: "b.yaml", line: 10 }]);
    assert.ok(col > 0);
    const set = sh.find((x) => x.kind === "settings" && x.rows.some((r) => r.rid === "fabric_policies.ntp.x"));
    assert.strictEqual(S.originOfCell(set.rows.find((r) => r.rid === "fabric_policies.ntp.x"), "value").pop().source, "b.yaml");
  });
  test("secrets: key ids and public keys are not masked", () => {
    // AC-5-2：鍵の番号・公開鍵・ハッシュの種類・タグの名前は秘密ではない。認証の鍵とパスワードは秘密
    const notSecret = [
      ["tenants.l3outs.ospf", "auth_key_id"],
      ["fabric_policies.pod_policies.date_time_policies.ntp_servers", "auth_key_id"],
      ["fabric_policies.remote_locations", "ssh_public_key"],
      ["access_policies.interface_policies.port_channel_policies", "hash_key"],
      ["tenants.application_profiles.endpoint_groups.tag_annotations", "key"],
      ["tenants.application_profiles.useg_endpoint_groups.tag_annotations", "key"],
      ["tenants.l3outs.external_endpoint_groups.tag_annotations", "key"],
      ["tenants.application_profiles.endpoint_security_groups.tag_selectors", "key"],
    ];
    const secret = [
      ["access_policies.mcp", "key"], ["fabric_policies.aaa.radius_providers", "key"], ["tenants.policies.hsrp_group_policies", "key"],
      ["tenants.l3outs.ospf", "auth_key"], ["fabric_policies.remote_locations", "ssh_private_key"], ["fabric_policies.remote_locations", "password"],
      ["fabric_policies.pod_policies.snmp_policies.communities", "name"],
    ];
    for (const [p, a] of notSecret) assert.ok(!model.isSecret(p, a), `${p}.${a} should not be secret`);
    for (const [p, a] of secret) assert.ok(model.isSecret(p, a), `${p}.${a} should be secret`);
  });
  test("overrides: secrets.except names and paths exist in the newest catalog", () => {
    if (catalog.source.version !== newest) return;
    const attrs = new Set(), full = new Set();
    for (const [p, n] of Object.entries(model.nodes)) for (const a of Object.keys(n.attrs || {})) { attrs.add(a); full.add(`${p}.${a}`); }
    const except = overrides.secrets.except || [];
    assert.ok(except.length > 0);
    for (const e of except) assert.ok(e.includes(".") ? full.has(e) : attrs.has(e), `secrets.except: ${e} is not in the catalog`);
  });
  // Excel の書き出しと読み戻しは非同期なので、CLI と読み戻しのスクリプトを子のプロセスで動かす
  const cliRun = (args) => require("child_process").spawnSync(process.execPath, [path.join(ROOT, "bin/omp.js"), ...args], { encoding: "utf8" });
  const xlsxCells = (file) => {
    const script = `const E = require(${JSON.stringify(path.join(ROOT, "vendor/exceljs.min.js"))});
      (async () => { const wb = new E.Workbook(); await wb.xlsx.load(require("fs").readFileSync(process.argv[1])); const out = [];
        const noteOf = (n) => (typeof n === "string" ? n : n && n.texts ? n.texts.map((x) => x.text).join("") : null);
        wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((c) => out.push({ sheet: ws.name, at: c.address, type: c.type, formula: c.formula || null, text: String(c.text),
          italic: !!(c.font && c.font.italic), color: (c.font && c.font.color && c.font.color.argb) || null, note: noteOf(c.note) }))));
        process.stdout.write(JSON.stringify(out)); })().catch((e) => { process.stderr.write(String(e)); process.exit(1); });`;
    const r = require("child_process").spawnSync(process.execPath, ["-e", script, file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    assert.strictEqual(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  };
  const tmpDir = (name) => fs.mkdtempSync(path.join(require("os").tmpdir(), `omp-${name}-`));
  test("secrets: sample secrets appear in no output", () => {
    // AC-5-3：見本の秘密の値（sample-not-a-real-...）は、伏せ字を有効にした出力のどこにも出ない
    if (catalog.source.version !== newest) return;
    const SECRET = /sample-not-a-real-/;
    const dir = path.join(ROOT, "tests/fixtures/sample");
    const sources = fs.readdirSync(dir).filter((f) => f.endsWith(".yaml")).map((f) => ({ name: f, text: fs.readFileSync(path.join(dir, f), "utf8") }));
    assert.ok(sources.some((s) => SECRET.test(s.text)), "the sample data has secrets to look for");
    let cells = 0;
    for (const s of sample.sheets) for (const r of s.rows) s.columns.forEach((c, i) => {
      const cell = r[i];
      if (cell && cell.v !== undefined) { cells++; assert.ok(!SECRET.test(String(cell.v)), `sheet ${s.id} ${c.h}`); }
      for (const p of S.provenanceLines(s, r, c.h, sources, model, { mask: true })) assert.ok(!SECRET.test(p.text || ""), `provenance ${s.id} ${c.h}`);
    });
    assert.ok(cells > 100);
    // 変更想定：秘密の値と、同じ行の秘密でない値を変える（秘密の値だけの変更は、伏せた表示では差分に出ないため）
    const tmp = tmpDir("secret");
    try {
      const plan = path.join(tmp, "plan"); fs.mkdirSync(plan);
      for (const s of sources) fs.writeFileSync(path.join(plan, s.name), s.text.replace("remote_as: 65010, password: sample-not-a-real-password", "remote_as: 65011, password: sample-not-a-real-password-changed"));
      assert.ok(fs.readFileSync(path.join(plan, "tenant_a.nac.yaml"), "utf8").includes("password-changed"));
      for (const ext of ["md", "html"]) {
        const out = path.join(tmp, `report.${ext}`);
        const r = cliRun(["diff", plan, "--before", dir, "-o", out, "--lang", "en"]);
        assert.strictEqual(r.status, 0, r.stderr);
        const text = fs.readFileSync(out, "utf8");
        assert.ok(text.includes("remote_as") && text.includes("65011"), `${ext} report lists the changed row`);
        assert.ok(!SECRET.test(text), `${ext} report`);
      }
      const xlsx = path.join(tmp, "params.xlsx");
      const b = cliRun(["build", dir, "-o", xlsx]);
      assert.strictEqual(b.status, 0, b.stderr);
      const xc = xlsxCells(xlsx);
      assert.ok(xc.length > 100);
      for (const c of xc) assert.ok(!SECRET.test(c.text), `Excel ${c.sheet}!${c.at}`);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  test("secrets: a change of a secret value is shown without the value", () => {
    // AC-5-6：伏せ字のときも、秘密の値だけの変更を差分に示す。値は変更前も変更後も伏せたまま
    const SECRET = /sample-not-a-real-/;
    const dir = path.join(ROOT, "tests/fixtures/sample");
    const tmp = tmpDir("secret-change");
    try {
      const plan = path.join(tmp, "plan"); fs.mkdirSync(plan);
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".yaml"))) {
        fs.writeFileSync(path.join(plan, f), fs.readFileSync(path.join(dir, f), "utf8").replace("password: sample-not-a-real-password }", "password: sample-not-a-real-password-changed }"));
      }
      assert.ok(fs.readFileSync(path.join(plan, "tenant_a.nac.yaml"), "utf8").includes("password-changed"));
      const d = Df.diffSheets(sample.sheets, load(plan, model).sheets);
      const pw = d.changes.filter((c) => c.col === "password");
      assert.strictEqual(pw.length, 1, JSON.stringify(d.changes));
      assert.strictEqual(pw[0].before, S.MASK); assert.strictEqual(pw[0].after, S.MASK);
      assert.strictEqual(d.changes.length, 1, "only the password changed");
      assert.ok(!SECRET.test(JSON.stringify(d)), "no secret in the diff result");
      if (catalog.source.version !== newest) return;
      for (const ext of ["md", "html"]) {
        const out = path.join(tmp, `report.${ext}`);
        const r = cliRun(["diff", plan, "--before", dir, "-o", out, "--lang", "en"]);
        assert.strictEqual(r.status, 0, r.stderr);
        const text = fs.readFileSync(out, "utf8");
        assert.ok(text.includes("password"), `${ext} report shows the password change`);
        assert.ok(!SECRET.test(text), `${ext} report`);
      }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  test("xlsx: defaults.nac.yaml values and version notices are marked", () => {
    // AC-7-1〜7-3：見本データには版を読み取る Terraform のファイルが無いので「版が分からない」。
    // defaults.nac.yaml の値は青みの灰色の斜体とメモ、カタログの既定値は今の灰色の斜体、明示した値は斜体にしない
    if (catalog.source.version !== newest) return;
    const V = require(path.join(ROOT, "src/version.js"));
    const notice = V.defaultsNotice("unknown", newest, null);
    assert.ok(notice.length > 0);
    assert.strictEqual(V.defaultsNotice("matched", newest, newest), "");
    const mm = V.defaultsNotice("mismatch", "2.1.0", "2.2.0");
    assert.ok(mm.includes("2.1.0") && mm.includes("2.2.0"), mm);
    const tmp = tmpDir("defaults");
    try {
      const xlsx = path.join(tmp, "p.xlsx");
      const b = cliRun(["build", path.join(ROOT, "tests/fixtures/sample"), "-o", xlsx, "--lang", "ja"]);
      assert.strictEqual(b.status, 0, b.stderr);
      const cells = xlsxCells(xlsx);
      // defaults.nac.yaml そのものを一覧するシート（Defaults）の値は明示した値なので、Static Port のシートで見る
      const user = cells.filter((c) => c.text === "immediate" && c.sheet.includes("Static Port"));
      assert.ok(user.length >= 3, "the Static Port rows");
      for (const c of user) { assert.ok(c.italic); assert.strictEqual(c.color, "FF5B7290"); assert.ok((c.note || "").includes("defaults.nac.yaml"), c.at); }
      assert.ok(cells.some((c) => c.text === "true" && c.italic && c.color === "FF7F7F7F" && !c.note), "a catalog default stays grey");
      const explicit = cells.find((c) => c.text === "BD-WEB");
      assert.ok(explicit && !explicit.italic, "an explicit value is not italic");
      assert.ok(cells.some((c) => c.sheet === "表紙" && c.text.includes(notice)), "the cover has the notice");
      assert.ok(cells.some((c) => c.sheet === "目次" && c.text.includes(notice)), "the legend has the notice");
      assert.ok(cells.some((c) => c.sheet === "目次" && c.text === "青みの灰色斜体の値"), "the legend has two kinds of defaults");
      const dataSheets = [...new Set(cells.filter((c) => c.at === "A2" && c.text.startsWith("apic.")).map((c) => c.sheet))];
      assert.ok(dataSheets.length > 10);
      for (const s of dataSheets) assert.ok(cells.find((c) => c.sheet === s && c.at === "A2").text.includes(notice), `${s} A2`);
      assert.ok(cells.some((c) => c.type === 2 && c.italic), "numeric defaults stay numbers");
      // 差分のレポートの先頭
      const r = cliRun(["diff", path.join(ROOT, "tests/fixtures/sample_v2"), "--before", path.join(ROOT, "tests/fixtures/sample"), "--lang", "ja"]);
      assert.ok(r.stdout.split("\n").slice(0, 6).some((l) => l.includes(notice)), r.stdout.slice(0, 300));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  test("default conditions: inherited defaults are marked", () => {
    // AC-7-1 (c)：別の要素の値が先に使われる既定値（default_inherited）に印を付ける。VMM ドメインは nac-aci 2.1.0 から（since）
    const r = load(path.join(__dirname, "fixtures/references"), model);
    const vmm = sheet(r, "fabric_policies.vmware_vmm_domains");
    const c = cellAt(vmm, 0, "allocation");
    assert.ok(c.d && c.v === "dynamic");
    const since = catalog.source.version.localeCompare("2.1.0", undefined, { numeric: true }) >= 0;
    assert.strictEqual(c.inh, since ? "参照する VLAN プールの allocation" : undefined, `nac-aci ${catalog.source.version}`);
    assert.strictEqual(cellAt(sheet(r, "access_policies.vlan_pools"), 0, "allocation").inh, undefined, "written values are not marked");
    // 条件の値がタグで分からない既定値も、同じ印（cond）
    const dc = load(path.join(__dirname, "fixtures/default-conditions"), model);
    const dpp = sheet(dc, "tenants.policies.data_plane_policing_policies");
    const row = dpp.rows.findIndex((x) => x[col(dpp, "name")].v === "POL-TAG");
    assert.strictEqual(dpp.rows[row][col(dpp, "peak_rate")].cond, true);
    const row2 = dpp.rows.findIndex((x) => x[col(dpp, "name")].v === "POL-2R3C");
    assert.strictEqual(dpp.rows[row2][col(dpp, "peak_rate")].cond, undefined);
    if (!since) return;
    const tmp = tmpDir("inherited");
    try {
      const xlsx = path.join(tmp, "r.xlsx");
      const b = cliRun(["build", path.join(ROOT, "tests/fixtures/references"), "-o", xlsx, "--lang", "ja"]);
      assert.strictEqual(b.status, 0, b.stderr);
      const cells = xlsxCells(xlsx);
      const a = cells.find((x) => x.sheet.includes("VMware") && x.text === "dynamic");
      assert.ok(a, "the VMM domain allocation cell");
      assert.ok(a.italic && a.color === "FF9C7A00", JSON.stringify(a));
      assert.ok((a.note || "").includes("参照する VLAN プールの allocation"), a.note);
      assert.ok(cells.some((x) => x.sheet === "目次" && x.text === "琥珀色斜体の値"), "the legend");
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  test("default conditions: L3Out pod_id replaces the pod column", () => {
    // 前提 H5：nac-aci は pod_id を読み、既定値のキーは pod。pod の列は出さず、pod_id に既定値を印付きで出す
    const doc = yaml.load([
      "apic:", "  tenants:", "    - name: TENANT-L3", "      l3outs:", "        - name: L3OUT-1", "          vrf: VRF-1",
      "          node_profiles:", "            - name: NP-1", "              nodes:",
      "                - { node_id: 101, pod_id: 2, router_id: 192.0.2.1 }", "                - { node_id: 102, router_id: 192.0.2.2 }",
      "              interface_profiles:", "                - name: IFP-1", "                  interfaces:",
      "                    - { node_id: 101, port: 1, ip: 192.0.2.5/30 }",
    ].join("\n"));
    const comb = N.combine([{ doc, source: "t" }], (mp, it, i) => model.label(mp, it, i));
    const b = S.buildSheets(comb.apic, model, null, {});
    for (const p of ["tenants.l3outs.node_profiles.nodes", "tenants.l3outs.node_profiles.interface_profiles.interfaces"]) {
      const s = sheet(b, p);
      assert.ok(col(s, "pod") < 0, `${p}: no pod column`);
      assert.ok(col(s, "pod_id") >= 0, `${p}: pod_id column`);
    }
    const nodes = sheet(b, "tenants.l3outs.node_profiles.nodes");
    assert.deepStrictEqual([cellAt(nodes, 0, "pod_id").v, cellAt(nodes, 0, "pod_id").d, cellAt(nodes, 0, "pod_id").inh], ["2", false, undefined]);
    const d = cellAt(nodes, 1, "pod_id");
    assert.deepStrictEqual([d.v, d.d, d.inh], ["1", true, "同じ ID のノードの pod"]);
    const ifs = cellAt(sheet(b, "tenants.l3outs.node_profiles.interface_profiles.interfaces"), 0, "pod_id");
    assert.deepStrictEqual([ifs.v, ifs.d, ifs.inh], ["1", true, "同じ ID のノードの pod"]);
  });
  test("xlsx: values starting with = + - @ are written as text", () => {
    // AC-5-4：数式のように見える値も、Excel には文字列として書く（開いても計算されない）
    if (catalog.source.version !== newest) return;
    const values = ["=1+1", "+1", "-1", "@SUM(A1)"];
    const tmp = tmpDir("formula");
    try {
      fs.writeFileSync(path.join(tmp, "t.nac.yaml"), "apic:\n  tenants:\n    - name: TENANT-F\n      description: \"=1+1\"\n      bridge_domains:\n" +
        values.slice(1).map((v, i) => `        - { name: BD-${i}, description: "${v}" }\n`).join(""));
      const xlsx = path.join(tmp, "f.xlsx");
      const b = cliRun(["build", tmp, "-o", xlsx]);
      assert.strictEqual(b.status, 0, b.stderr);
      const cells = xlsxCells(xlsx);
      for (const v of values) {
        const hits = cells.filter((c) => c.text === v);
        assert.ok(hits.length > 0, `${v} is in the workbook`);
        for (const c of hits) { assert.strictEqual(c.formula, null, `${v} at ${c.sheet}!${c.at}`); assert.notStrictEqual(c.type, 6, `${v} is not a formula cell`); }
      }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  test("privacy: no network APIs or external resources in the viewer and vendor code", () => {
    // AC-5-5：読み込んだ YAML をブラウザの外へ送らない。人が押して開くリンク（<a href>）は対象外
    const files = [
      ...fs.readdirSync(path.join(ROOT, "src")).filter((f) => /\.(js|html|css)$/.test(f)).map((f) => path.join("src", f)),
      ...fs.readdirSync(path.join(ROOT, "vendor")).filter((f) => f.endsWith(".js")).map((f) => path.join("vendor", f)),
    ];
    const EXT = String.raw`["'\`]?(?:https?:)?\/\/`;
    const rules = [
      ["fetch()", /\bfetch\s*\(/], ["XMLHttpRequest", /XMLHttpRequest/], ["WebSocket", /\bWebSocket\b/], ["EventSource", /\bEventSource\b/],
      ["sendBeacon", /sendBeacon/], ["importScripts()", /importScripts\s*\(/], // ExcelJS の中の !self.importScripts は、Worker の中かを見分けるだけ（呼ばない） ["new Worker()", /new\s+(?:Shared)?Worker\s*\(/],
      ["external src/href on a resource element", new RegExp(String.raw`<(?:script|link|img|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|href|data)\s*=\s*` + EXT, "i")],
      ["external .src / .href assignment", new RegExp(String.raw`\.(?:src|href)\s*=\s*` + EXT)],
      ["CSS url() to an external resource", new RegExp(String.raw`url\(\s*` + EXT, "i")], ["CSS @import", /@import\b/],
    ];
    assert.ok(files.length > 10);
    for (const f of files) {
      const text = fs.readFileSync(path.join(ROOT, f), "utf8");
      for (const [what, re] of rules) assert.ok(!re.test(text), `${f}: ${what}`);
    }
  });
  test("secrets: provenance hides YAML lines that contain a secret", () => {
    // 出どころの欄は、押したセルではなく、示そうとする行の中身で決める（同じ行の秘密でない属性からも漏れないように）
    const dir = path.join(ROOT, "tests/fixtures/sample");
    const sources = fs.readdirSync(dir).filter((f) => f.endsWith(".yaml")).map((f) => ({ name: f, text: fs.readFileSync(path.join(dir, f), "utf8") }));
    const peers = sheet(sample, "tenants.l3outs.node_profiles.interface_profiles.interfaces.bgp_peers");
    const epgs = sheet(sample, "tenants.application_profiles.endpoint_groups");
    const lines = (s, h, opts) => S.provenanceLines(s, s.rows[0], h, sources, model, opts);
    for (const h of ["password", "remote_as"]) {
      const [p] = lines(peers, h, { mask: true });
      assert.strictEqual(p.source, "tenant_a.nac.yaml");
      assert.strictEqual(p.line, 72);
      assert.strictEqual(p.text, undefined, h);
      assert.ok(p.hidden, h);
    }
    const [web] = lines(epgs, "bridge_domain", { mask: true });
    assert.strictEqual(web.text, "bridge_domain: BD-WEB");
    assert.ok(!web.hidden);
    // 伏せ字を無効にしたときは、今のとおり行を示す
    assert.ok(lines(peers, "password", { mask: false })[0].text.includes("password:"));
    // マージキー（<<）で取り込んだ秘密の値：出どころはアンカーの行で、その行は示さない（docs/specs/merge-key-origin）
    const mk = [
      "apic:", "  tenants:", "    - name: T1", "      l3outs:", "        - name: L1", "          vrf: V1", "          node_profiles:", "            - name: NP1",
      "              interface_profiles:", "                - name: IP1", "                  interfaces:", "                    - node_id: 101", "                      port: 1",
      "                      bgp_peers:", "                        - &peer", "                          ip: 192.0.2.9", "                          remote_as: 65001",
      "                          password: sample-not-a-real-secret", "                        - <<: *peer", "                          ip: 192.0.2.10",
    ].join("\n");
    const mkc = N.combine(N.parseYaml(mk, yaml).map((doc) => ({ doc, source: "m.yaml" })), (mp, it, i) => model.label(mp, it, i));
    const mks = S.buildSheets(mkc.apic, model, null, {}).sheets.find((x) => x.path === "tenants.l3outs.node_profiles.interface_profiles.interfaces.bgp_peers");
    const row = mks.rows.find((r) => String(r.rid).endsWith("192.0.2.10"));
    const [pw] = S.provenanceLines(mks, row, "password", [{ name: "m.yaml", text: mk }], model, { mask: true });
    assert.deepStrictEqual([pw.source, pw.line, pw.text, pw.hidden], ["m.yaml", 18, undefined, true]);
    const [ra] = S.provenanceLines(mks, row, "remote_as", [{ name: "m.yaml", text: mk }], model, { mask: true });
    assert.deepStrictEqual([ra.line, ra.text], [17, "remote_as: 65001"], "a line without a secret is shown");
  });

  // ---------- 参照の逆引き（影響範囲） ----------
  test("refs: who uses a contract (EPG providers/consumers and external EPGs)", () => {
    const r = Rf.referrers(sample.comb.apic, model, "tenants.contracts", "CON-WEB", "TENANT-A").map((x) => `${x.path.split(".").pop()}:${x.name}:${x.attr}`).sort();
    assert.deepStrictEqual(r, ["endpoint_groups:EPG-DB:contracts.consumers", "endpoint_groups:EPG-WEB:contracts.providers", "external_endpoint_groups:EXT-ALL:contracts.consumers"]);
  });
  test("refs: what a bridge domain points to", () => {
    const r = Rf.referents(sample.comb.apic, model, "tenants.bridge_domains", "BD-WEB", "TENANT-A").map((x) => `${x.attr}:${x.name}`);
    assert.deepStrictEqual(r, ["vrf:VRF-1", "l3outs:L3OUT-WAN"]);
  });
  test("refs: impact of a VLAN pool reaches domains, AAEPs, policy groups, ports and EPGs", () => {
    const tree = Rf.impact(sample.comb.apic, model, "access_policies.vlan_pools", "POOL-PHYS", "", 4);
    const flat = []; const walk = (ns) => ns.forEach((n) => { flat.push(`${n.path.split(".").pop()}:${n.name}`); walk(n.children); }); walk(tree);
    for (const x of ["physical_domains:PHYS-SERVERS", "aaeps:AAEP-SERVERS", "endpoint_groups:EPG-WEB", "leaf_interface_policy_groups:PG-SERVER", "interfaces:1"]) assert.ok(flat.includes(x), `${x} not in ${flat}`);
  });
  test("refs: objects in tenant common are used from other tenants; other tenants' objects are not", () => {
    const a = { tenants: [{ name: "common", vrfs: [{ name: "SHARED" }] }, { name: "T1", bridge_domains: [{ name: "B1", vrf: "SHARED" }] }, { name: "T2", vrfs: [{ name: "SHARED" }], bridge_domains: [{ name: "B2", vrf: "SHARED" }] }] };
    assert.deepStrictEqual(Rf.referrers(a, model, "tenants.vrfs", "SHARED", "common").map((x) => x.name).sort(), ["B1", "B2"]);
    assert.deepStrictEqual(Rf.referrers(a, model, "tenants.vrfs", "SHARED", "T2").map((x) => x.name), ["B2"]);
  });
  test("default conditions: every candidate from the module is listed", () => {
    // AC-7-1：nac-aci の .tf から抜き出した候補（scripts/default-condition-candidates.py）のうち、シートに既定値が出るものは、
    // overrides の default_conditions・default_inherited か、理由を付けた対象外の一覧のどれかに載っていること
    if (catalog.source.version !== newest) return;
    const text = fs.readFileSync(path.join(__dirname, "default-condition-candidates.txt"), "utf8");
    assert.ok(text.includes(`nac-aci ${newest} `), "the candidates were made from the newest catalog's nac-aci; run the script on it");
    const rows = text.split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => l.split("\t"));
    assert.ok(rows.length > 0 && rows.every((r) => r.length === 3 && ["branch", "inherited"].includes(r[0])), "kind<TAB>path<TAB>place");
    const excluded = yaml.load(fs.readFileSync(path.join(__dirname, "default-condition-excluded.yaml"), "utf8"));
    const m = new Model(catalog, overrides);
    const shown = (p, a) => {
      const meta = (m.attrs(p) || {})[a];
      return !!(meta && !meta.list && a !== "name_suffix" && !m.ignored(p, a) && !m.node(p ? `${p}.${a}` : a) && m.defaultOf(p, a, null));
    };
    const cond = overrides.default_conditions || {}, inh = overrides.default_inherited || {};
    // default_key で別の名前のキーから既定値を読むもの（L3Out の pod_id は pod）も、そのキーの候補を受け持つ
    const listed = (p, a) => !!((cond[p] || {})[a] || (inh[p] || {})[a] || Object.values(inh[p] || {}).some((x) => x && x.default_key === a));
    const missing = [];
    for (const [, full] of rows) {
      const p = full.split(".").slice(0, -1).join("."), a = full.split(".").pop();
      if (shown(p, a) && !listed(p, a) && !excluded[full]) missing.push(full);
    }
    assert.deepStrictEqual([...new Set(missing)], [], "add these to default_conditions / default_inherited, or to tests/default-condition-excluded.yaml with a reason");
    const all = new Set(rows.map((r) => r[1]));
    for (const [k, why] of Object.entries(excluded)) {
      assert.ok(all.has(k), `${k} is excluded but is no longer a candidate`);
      assert.ok(typeof why === "string" && why.length > 10, `${k} needs a reason`);
    }
  });
  test("default conditions: the lists name attributes the catalog has", () => {
    // 書き誤りに気づくため：属性、条件の属性、既定値を読むキーが、どの版のカタログにもあること
    const m = new Model(catalog, overrides);
    for (const [p, attrs] of Object.entries(overrides.default_conditions || {})) {
      for (const [a, c] of Object.entries(attrs)) {
        assert.ok(m.defaultOf(p, a, null), `${p}.${a} has no default`);
        assert.ok(c.when || c.unless, `${p}.${a} needs when or unless`);
        for (const k of Object.keys(Object.assign({}, c.when, c.unless))) assert.ok(k in (m.attrs(p) || {}), `${p}.${k} is not an attribute`);
      }
    }
    for (const [p, attrs] of Object.entries(overrides.default_inherited || {})) {
      for (const [a, x] of Object.entries(attrs)) {
        assert.ok(a in (m.attrs(p) || {}), `${p}.${a} is not an attribute`);
        const from = typeof x === "string" ? x : x.from;
        assert.ok(typeof from === "string" && from.length > 0, `${p}.${a} needs the text of what comes first`);
        // 画面と Excel は T(from) で訳す。src/ に無い文なので、英訳があることをここで確かめる
        assert.ok(from in require(path.join(ROOT, "src/i18n-en.js")), `${from}: add an English entry to src/i18n-en.js`);
        assert.ok(m.defaultOf(p, (x && x.default_key) || a, null), `${p}.${(x && x.default_key) || a} has no default`);
      }
    }
  });
  // docs/specs/ui-logic：画面の判断（src/app.js から src/view.js に移したもの）。移す前の振る舞いを写している
  const vrow = (vals, extra) => Object.assign(vals.map((v) => (typeof v === "object" ? v : { v: String(v), d: false })), extra || {});
  test("typecheck: the checked modules and the shared types are in place", () => {
    // AC-9-1：型の検査の対象（tsconfig.json の include）の src のファイルは、先頭に // @ts-check がある。データの形は types/omp.d.ts の 1 か所
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "tsconfig.json"), "utf8"));
    const srcs = (cfg.include || []).filter((f) => f.startsWith("src/"));
    assert.ok(srcs.length > 0, "some modules are checked");
    // AC-9-1 が挙げる 5 つは、必ず対象にする（外すと落ちる）
    for (const f of ["src/nac.js", "src/model.js", "src/sheets.js", "src/diff.js", "src/view.js"]) assert.ok(srcs.includes(f), `${f} is type checked`);
    for (const f of srcs) assert.ok(/^\/\/ @ts-check\b/m.test(fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").slice(0, 3).join("\n")), `${f} starts with // @ts-check`);
    assert.ok(cfg.include.includes("types/omp.d.ts") && fs.existsSync(path.join(ROOT, "types/omp.d.ts")));
    assert.strictEqual(cfg.compilerOptions.noEmit, true, "the checker writes nothing");
    // データの形を各モジュールで定義し直さない（typedef は types/omp.d.ts を import する形だけ）
    for (const f of srcs) {
      const own = [...fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(/@typedef\s+\{([^}]*)\}/g)].filter((m) => !/import\("\.\.\/types\/omp"\)/.test(m[1]));
      assert.deepStrictEqual(own.map((m) => m[0]), [], `${f} defines shared shapes in types/omp.d.ts`);
    }
  });
  test("typecheck: the tool stays out of the distribution and npm test", () => {
    // AC-9-3・AC-9-4：TypeScript は開発用の依存だけで、版を固定し、ロックファイルがある。配布物と事前チェックには入らない
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    assert.ok(!pkg.dependencies, "no runtime dependencies");
    assert.ok(/^\d+\.\d+\.\d+$/.test(pkg.devDependencies.typescript), "an exact version");
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8"));
    assert.strictEqual(lock.packages["node_modules/typescript"].version, pkg.devDependencies.typescript);
    assert.ok(!/tsc|typecheck/.test(pkg.scripts.test), "npm test does not run the type checker");
    assert.ok(/\btsc\b/.test(pkg.scripts.typecheck));
    const built = fs.readFileSync(path.join(ROOT, "build.py"), "utf8");
    assert.ok(!/types\/|typescript|node_modules/.test(built), "build.py does not read the type files or the tool");
  });
  test("build: every module in src/ is bundled, and app.js comes last", () => {
    // docs/specs/ui-logic の前提 H2：新しいモジュールを build.py に足し忘れると、ブラウザでだけ動かない
    const m = fs.readFileSync(path.join(ROOT, "build.py"), "utf8").match(/^SCRIPTS = \[(.*)\]$/m);
    assert.ok(m, "SCRIPTS in build.py");
    const listed = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    const files = fs.readdirSync(path.join(ROOT, "src")).filter((f) => f.endsWith(".js")).map((f) => `src/${f}`);
    assert.deepStrictEqual(files.filter((f) => !listed.includes(f)), [], "add these to SCRIPTS in build.py");
    assert.strictEqual(listed[listed.length - 1], "src/app.js");
  });
  test("view: rows are filtered by changes and column values", () => {
    const rows = [
      vrow(["TENANT-A", "BD-WEB", "VRF-1"], { ds: "chg" }),
      vrow(["TENANT-A", "BD-DB", "VRF-2\nVRF-3"]),
      vrow(["TENANT-B", "bd-web-2", ""], { ds: "add" }),
      vrow(["TENANT-B", "BD-APP", { v: "VRF-1", d: true }]),
    ];
    const idx = (opts) => Vw.filterRows(rows, opts).map(([, i]) => i);
    assert.deepStrictEqual(idx({}), [0, 1, 2, 3]);
    assert.deepStrictEqual(idx({ changedOnly: true }), [0, 2]);
    // 文字の絞り込みは無くなった（docs/specs/remove-sheet-filter）。text を渡しても絞り込まない
    assert.deepStrictEqual(idx({ text: "bd-web" }), [0, 1, 2, 3]);
    // 列の値：改行で区切った値は別々。空のセルは BLANK。列どうしは「かつ」
    assert.deepStrictEqual(idx({ cols: new Map([[2, new Set(["VRF-3"])]]) }), [1]);
    assert.deepStrictEqual(idx({ cols: new Map([[2, new Set([Vw.BLANK])]]) }), [2]);
    assert.deepStrictEqual(idx({ cols: new Map([[0, new Set(["TENANT-A"])], [2, new Set(["VRF-1"])]]) }), [0]);
    assert.deepStrictEqual(idx({ changedOnly: true, cols: new Map([[1, new Set(["bd-web-2"])]]) }), [2]);
    assert.deepStrictEqual(Vw.filterRows([], {}), []);
  });
  test("view: a link by several names goes to the row they name together", () => {
    // AC-10-3：組の参照の最後の部分の列をリンクにし、組のすべての名前が合う行へ移る（書かれていない部分は行の親から補う）
    const apic = {
      tenants: [{ name: "T1", application_profiles: [
        { name: "AP1", endpoint_groups: [{ name: "E1" }, { name: "E2", contracts: { masters: [{ endpoint_group: "E1" }] } }] },
        { name: "AP2", endpoint_groups: [{ name: "E1" }] },
      ] }],
      access_policies: { aaeps: [{ name: "AAEP-1", endpoint_groups: [{ tenant: "T1", application_profile: "AP2", endpoint_group: "E1", vlan: 10 }] }] },
    };
    const sh = S.buildSheets(apic, model, null, {}).sheets;
    const byId = new Map(sh.map((x) => [x.id, x]));
    const EPG = "tenants.application_profiles.endpoint_groups";
    const at = (p) => byId.get(p);
    // master（テナントと AP を補う）
    const ms = at("tenants.application_profiles.endpoint_groups.contracts.masters");
    const mcols = Vw.compositeColumns(ms, model);
    // 親の EPG の見出しの列も endpoint_group なので、見出しの列でない方
    const attrCol = (sh, h) => sh.columns.findIndex((c) => !c.ctx && c.h === h);
    const j = attrCol(ms, "endpoint_group");
    assert.ok(mcols.has(j), "the last part of the group is the link");
    const where = Vw.compositeWhere(ms, ms.rows[0], mcols.get(j), model);
    assert.strictEqual(where, "T1 / AP1 / E1");
    const hit = Vw.findObjectByWhere(byId, EPG, where);
    assert.ok(hit && hit.sheet.id === EPG && hit.sheet.rows[hit.row].rid === "T1\u001fAP1\u001fE1", JSON.stringify(hit && hit.sheet.rows[hit.row].rid));
    // 同じ名前の EPG が別の AP にあっても、組の値の行へ移る（nac-aci 2.1.0 から。2.0.0 の AAEP の EPG は map で組の属性が無い）
    if (model.references().some((r) => r.at === "access_policies.aaeps.endpoint_groups")) {
      const ae = at("access_policies.aaeps.endpoint_groups");
      const acols = Vw.compositeColumns(ae, model);
      const w = Vw.compositeWhere(ae, ae.rows[0], acols.get(attrCol(ae, "endpoint_group")), model);
      assert.strictEqual(w, "T1 / AP2 / E1");
      assert.strictEqual(Vw.findObjectByWhere(byId, EPG, w).sheet.rows[Vw.findObjectByWhere(byId, EPG, w).row].rid, "T1\u001fAP2\u001fE1");
    }
    assert.strictEqual(Vw.findObjectByWhere(byId, EPG, "T9 / AP1 / E1"), null);
    // 一覧でないシートや、組の参照の無いシートは空
    assert.strictEqual(Vw.compositeColumns(at(EPG), model).size, 0);
    assert.strictEqual(Vw.compositeColumns(null, model).size, 0);
  });
  test("view: a child link filters the child sheet by its parent columns", () => {
    // docs/specs/remove-sheet-filter：子の件数のリンクから、子のシートの見出しの列に親の値で列ごとのフィルタを掛ける（完全一致）
    const bd = sheet(sample, "tenants.bridge_domains"), sub = sheet(sample, "tenants.bridge_domains.subnets");
    const web = bd.rows.find((r) => r.rid.endsWith("\u001fBD-WEB"));
    const f = Vw.childFilter(web, sub);
    assert.deepStrictEqual([...f].map(([j, set]) => [sub.columns[j].h, [...set]]), [["tenant", ["TENANT-A"]], ["bridge_domain", ["BD-WEB"]]]);
    // 前方が同じ別の名前（BD-WEB と BD-WEB2）の子は残らない
    const kids = { columns: sub.columns, rows: [Object.assign(["TENANT-A", "BD-WEB", "x"].map((v) => ({ v })), { rid: "a" }), Object.assign(["TENANT-A", "BD-WEB2", "y"].map((v) => ({ v })), { rid: "b" })] };
    assert.deepStrictEqual(Vw.filterRows(kids.rows, { cols: f }).map(([r]) => r.rid), ["a"]);
    // 前提 H1：見本データと references の、子の件数のセルのすべてで、フィルタで残る行 ＝ 子の行（childview の index）
    for (const data of [sample, load(path.join(__dirname, "fixtures/references"), model)]) {
      const byId = new Map(data.sheets.map((s) => [s.id, s])), idx = Cv.index(data.sheets);
      let checked = 0;
      for (const s of data.sheets) for (const r of s.rows) for (const c of r) {
        if (!c.child || !byId.has(c.child)) continue;
        const child = byId.get(c.child);
        const got = Vw.filterRows(child.rows, { cols: Vw.childFilter(r, child) }).map(([x]) => x.rid);
        const want = ((idx.get(c.child) || new Map()).get(r.rid) || []).map((x) => x.rid);
        assert.deepStrictEqual(got, want, `${s.path} ${r.rid} -> ${c.child}`);
        checked++;
      }
      assert.ok(checked > 5, "child cells were checked");
    }
  });
  test("view: a diagram box filters its sheet by tenant and name", () => {
    const epg = sheet(sample, "tenants.application_profiles.endpoint_groups");
    const f = Vw.nameFilter(epg, "TENANT-A", "EPG-WEB");
    assert.deepStrictEqual([...f].map(([j, set]) => [epg.columns[j].h, [...set]]), [["tenant", ["TENANT-A"]], ["name", ["EPG-WEB"]]]);
    assert.deepStrictEqual(Vw.filterRows(epg.rows, { cols: f }).map(([r]) => r.rid.split("\u001f").pop()), ["EPG-WEB"]);
    // 同じ名前のものはすべて残る（別の Application Profile の同じ名前の EPG）
    const dup = { columns: epg.columns, rows: [epg.rows[0], Object.assign(epg.rows[0].slice(), { rid: "other" })] };
    assert.strictEqual(Vw.filterRows(dup.rows, { cols: Vw.nameFilter(dup, "TENANT-A", epg.rows[0][col(epg, "name")].v) }).length, 2);
    // 前提 H2：図の箱が指すシートは、どれも tenant と name の列を持つ
    const L = D.layoutTenant(sample.comb.apic, "TENANT-A", {});
    const paths = [...new Set(L.nodes.filter((n) => n.ref).map((n) => n.ref.path))];
    assert.ok(paths.length >= 4, paths.join(","));
    for (const p of paths) {
      const s = sheet(sample, p); assert.ok(s, p);
      assert.strictEqual(Vw.nameFilter(s, "TENANT-A", "X").size, 2, `${p} has tenant and name columns`);
    }
  });
  test("build: the sheet filter box is gone", () => {
    const html = fs.readFileSync(path.join(ROOT, "src/app.html"), "utf8"), en = require(path.join(ROOT, "src/i18n-en.js"));
    assert.ok(!/id="filter"/.test(html), "no sheet filter box");
    assert.ok(!("このシートを絞り込み（部分一致）" in en), "its text is gone from the English table");
    assert.ok(!/filterText/.test(fs.readFileSync(path.join(ROOT, "src/app.js"), "utf8")), "no text filter state in app.js");
  });
  test("view: column values are counted and ordered like Excel", () => {
    const rows = [vrow(["10"]), vrow(["9"]), vrow([""]), vrow(["9\n10"]), vrow(["a\na"])];
    // 数字は数として並べ、空白は最後。1 行に同じ値が 2 つあっても 1 と数える
    assert.deepStrictEqual(Vw.columnValues(rows, 0), [["9", 2], ["10", 2], ["a", 1], [Vw.BLANK, 1]]);
    assert.deepStrictEqual(Vw.columnValues([], 0), []);
    assert.deepStrictEqual(Vw.cellValues(undefined), [Vw.BLANK]);
  });
  test("view: the view falls back to the first tab, group and sheet that exist", () => {
    const sh = (id, tab, group, extra) => Object.assign({ id, tab, tabLabel: tab.toUpperCase(), group, groupLabel: group.toUpperCase(), rows: [] }, extra || {});
    const sheets = [sh("bd", "tenant", "net"), sh("vrf", "tenant", "net"), sh("epg", "tenant", "app"), sh("vlan", "access", "pool")];
    const tabs = Vw.tabsOf(sheets);
    assert.deepStrictEqual([...tabs.keys()], ["tenant", "access"]);
    assert.strictEqual(tabs.get("tenant").n, 3);
    assert.deepStrictEqual([...tabs.get("tenant").groups.values()].map((g) => [g.id, g.label, g.n]), [["net", "NET", 2], ["app", "APP", 1]]);
    const order = ["fabric", "access", "tenant", "other"];
    const pick = (view) => { const r = Vw.settleView(view, sheets, order); return [r.tab, r.group, r.sheet, r.visible.map((x) => x.id)]; };
    // 選んでいるものがあれば、そのまま
    assert.deepStrictEqual(pick({ tab: "tenant", group: "net", sheet: "vrf" }), ["tenant", "net", "vrf", ["bd", "vrf"]]);
    // タブが無ければ、順番どおりで最初にあるタブ（fabric は無いので access）
    assert.deepStrictEqual(pick({ tab: "fabric", group: "x", sheet: "y" }), ["access", "", "vlan", ["vlan"]]);
    // グループが無ければ解除、シートが無ければ見えている最初のシート
    assert.deepStrictEqual(pick({ tab: "tenant", group: "gone", sheet: "gone" }), ["tenant", "", "bd", ["bd", "vrf", "epg"]]);
    // シートが 1 つも無いとき：タブは tenant、シートは空（グループは触らない。移す前と同じ）
    const none = Vw.settleView({ tab: "x", group: "g", sheet: "y" }, [], order);
    assert.deepStrictEqual([none.tab, none.group, none.sheet, none.visible], ["tenant", "g", "", []]);
  });
  test("view: a reference goes to the same tenant first, then common", () => {
    const rid = (...p) => p.join("\u001f");
    const row = (...p) => Object.assign([], { rid: rid(...p) });
    const vrfs = { id: "tenants.vrfs", path: "tenants.vrfs", rows: [row("T1", "VRF-X"), row("common", "VRF-S"), row("T2", "VRF-S"), row("T1", "VRF-S")] };
    const tenants = { id: "tenants", path: "tenants", rows: [row("T9")] };
    const pools = { id: "access_policies.vlan_pools", path: "access_policies.vlan_pools", rows: [row("POOL-1")] };
    const byId = new Map([vrfs, tenants, pools].map((s) => [s.id, s]));
    assert.deepStrictEqual(Vw.rowObject(vrfs, vrfs.rows[0]), { path: "tenants.vrfs", name: "VRF-X", tenant: "T1" });
    assert.deepStrictEqual(Vw.rowObject(pools, pools.rows[0]), { path: "access_policies.vlan_pools", name: "POOL-1", tenant: "" });
    const at = (r) => (r ? [r.sheet.id, r.row] : null);
    assert.deepStrictEqual(at(Vw.findObject(byId, "tenants.vrfs", "VRF-S", "T1")), ["tenants.vrfs", 3], "same tenant first");
    assert.deepStrictEqual(at(Vw.findObject(byId, "tenants.vrfs", "VRF-S", "T3")), ["tenants.vrfs", 1], "then common");
    assert.deepStrictEqual(at(Vw.findObject(byId, "tenants.vrfs", "VRF-X", "T5")), ["tenants.vrfs", 0], "then any tenant");
    assert.deepStrictEqual(at(Vw.findObject(byId, "missing|access_policies.vlan_pools", "POOL-1", "")), ["access_policies.vlan_pools", 0], "candidate sheets in order");
    // テナントの一覧のシートは、テナントを問わず名前で探す
    assert.deepStrictEqual(at(Vw.findObject(byId, "tenants", "T9", "T1")), ["tenants", 0]);
    assert.strictEqual(Vw.findObject(byId, "tenants.vrfs", "NONE", "T1"), null);
  });
  test("view: reference columns follow the reference table", () => {
    const m = new Model(catalog, overrides);
    const r = load(path.join(__dirname, "fixtures/sample"), m);
    const bd = sheet(r, "tenants.bridge_domains");
    const cols = Vw.refColumns(bd, m);
    assert.deepStrictEqual(cols.get(col(bd, "vrf")), ["tenants.vrfs"]);
    assert.deepStrictEqual(cols.get(col(bd, "l3outs")), ["tenants.l3outs"]);
    assert.ok(!cols.has(col(bd, "name")) && !cols.has(col(bd, "tenant")), "names and parent columns are not references");
    assert.strictEqual(Vw.refColumns({ kind: "setting", path: "fabric_policies", columns: [{ h: "x" }] }, m).size, 0, "only list sheets");
    assert.strictEqual(Vw.refColumns(null, m).size, 0);
  });
  test("view: search finds row names and values, not defaults", () => {
    const sh = (id, rows) => ({ id, title: id.toUpperCase(), columns: [{ h: "tenant", ctx: true }, { h: "name" }, { h: "vrf" }], rows });
    const sheets = [
      sh("bd", [vrow(["TENANT-A", "BD-WEB", "VRF-WEB"], { rid: "TENANT-A\u001fBD-WEB" }), vrow(["TENANT-A", "BD-DB", { v: "web", d: true }], { rid: "TENANT-A\u001fBD-DB" })]),
      sh("epg", [vrow(["WEB-TENANT", "EPG-1", "x"], { rid: "WEB-TENANT\u001fEPG-1" })]),
    ];
    const r = Vw.searchSheets(sheets, "Web", 200);
    // 行の名前（rid）か値で一致。見出しの列（ctx）と既定値のセルの値は見ないが、行の名前の一致は数える
    assert.strictEqual(r.total, 2);
    assert.deepStrictEqual(r.hits.map((h) => [h.sheet, h.row, h.colName, h.value, h.label]), [
      ["bd", 0, "name", "BD-WEB", "TENANT-A / BD-WEB"],
      ["epg", 0, "", "", "WEB-TENANT / EPG-1"],
    ]);
    const capped = Vw.searchSheets(sheets, "-", 1);
    assert.strictEqual(capped.hits.length, 1); assert.strictEqual(capped.total, 3, "total counts beyond the limit");
    assert.deepStrictEqual(Vw.searchSheets([], "x", 200), { hits: [], total: 0 });
  });
  test("refs: reference-like attributes not in the table match the recorded list", () => {
    // AC-6-2：参照らしいのに、参照の表にも推定にもない属性の一覧を、tests/reference-candidates.txt と比べる。
    // nac-aci の新しい版で増えたり減ったりしたら知らせる（参照の表に加えるか、一覧を更新するかを記録で決める）
    if (catalog.source.version !== newest) return;
    const file = path.join(__dirname, "reference-candidates.txt");
    assert.ok(fs.existsSync(file), `${file} is missing`);
    const recorded = new Set(fs.readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
    const now = Rf.referenceCandidates(model);
    assert.ok(now.every((c) => c.to.length > 0), "every candidate names the lists it may point to");
    // 理由を付けて対象外にした候補（tests/reference-excluded.yaml。要件 10 節）は、分け終えたものとして一覧に入れない
    const excluded = yaml.load(fs.readFileSync(path.join(__dirname, "reference-excluded.yaml"), "utf8")) || {};
    const all = new Set(now.map((c) => c.from));
    for (const [k, why] of Object.entries(excluded)) {
      assert.ok(all.has(k), `${k} is excluded but is no longer a candidate`);
      assert.ok(typeof why === "string" && why.length > 3, `${k} needs a reason`);
    }
    const current = new Set([...all].filter((x) => !(x in excluded)));
    const added = [...current].filter((x) => !recorded.has(x)), removed = [...recorded].filter((x) => !current.has(x));
    assert.ok(!added.length && !removed.length, `reference-like attributes changed. Added: ${added.join(", ") || "none"}. Removed: ${removed.join(", ") || "none"}`);
    // 参照の表と推定にあるものは、候補に入らない
    for (const r of model.references()) assert.ok(!current.has(r.from), `${r.from} is in the table but listed as a candidate`);
  });
  test("references: a reference by several names reaches the row they name together", () => {
    // AC-10-1：組の参照は、組のすべての名前が合う行だけを指す。書かれていない部分は fill で、参照元の親から補う
    const apic = {
      tenants: [{ name: "T1", application_profiles: [
        { name: "AP1", endpoint_groups: [{ name: "E1" }, { name: "E2", contracts: { masters: [{ endpoint_group: "E1" }] } }] },
        { name: "AP2", endpoint_groups: [{ name: "E1" }] },
      ] }],
      access_policies: { aaeps: [{ name: "AAEP-1", endpoint_groups: [{ tenant: "T1", application_profile: "AP2", endpoint_group: "E1", vlan: 10 }] }] },
    };
    const EPG = "tenants.application_profiles.endpoint_groups";
    const who = (where) => Rf.referrers(apic, model, EPG, "E1", "T1", where).map((r) => r.path).sort();
    // AAEP の EPG の組の参照は nac-aci 2.1.0 から（2.0.0 のカタログには、その属性が無い。since: 2.1.0）
    const aaep = model.references().some((r) => r.at === "access_policies.aaeps.endpoint_groups");
    assert.strictEqual(aaep, catalog.source.version.localeCompare("2.1.0", undefined, { numeric: true }) >= 0);
    // AP2 の E1 は AAEP の EPG から、AP1 の E1 は同じ AP の E2 の master（AP とテナントを補う）から
    assert.deepStrictEqual(who("T1 / AP2 / E1"), aaep ? ["access_policies.aaeps.endpoint_groups"] : []);
    assert.deepStrictEqual(who("T1 / AP1 / E1"), ["tenants.application_profiles.endpoint_groups.contracts.masters"]);
    assert.deepStrictEqual(who("T2 / AP2 / E1"), [], "a different tenant is not the same EPG");
    if (!aaep) return;
    const outs = Rf.referents(apic, model, "access_policies.aaeps.endpoint_groups", "T1/AP2/E1", "")
      .concat(Rf.referents(apic, model, "access_policies.aaeps.endpoint_groups", model.label("access_policies.aaeps.endpoint_groups", apic.access_policies.aaeps[0].endpoint_groups[0], 0), ""));
    assert.ok(outs.some((x) => x.where === "T1 / AP2 / E1" && x.to.includes(EPG)), JSON.stringify(outs));
    // 影響範囲：行の名前を渡すと、その行だけをたどる
    assert.strictEqual(Rf.count(Rf.impact(apic, model, EPG, "E1", "T1", 2, "T1 / AP2 / E1")), 1);
    // 名前がタグなら、参照は成り立たない
    const tagged = JSON.parse(JSON.stringify(apic));
    tagged.access_policies.aaeps[0].endpoint_groups[0].endpoint_group = N.parseYaml("a: !env EPG", yaml)[0].a;
    assert.deepStrictEqual(Rf.referrers(tagged, model, EPG, "E1", "T1", "T1 / AP2 / E1"), []);
  });
  test("references: every candidate is in the table or excluded with a reason", () => {
    // AC-10-2：参照らしい属性は、どれも参照の表（名前 1 つ、または組の部分）か、対象外の一覧にある
    const excluded = yaml.load(fs.readFileSync(path.join(__dirname, "reference-excluded.yaml"), "utf8")) || {};
    const left = Rf.referenceCandidates(model).map((c) => c.from).filter((f) => !(f in excluded));
    assert.deepStrictEqual(left, [], "classify these: add them to the reference table, or to tests/reference-excluded.yaml with a reason");
    // 組の参照の書き誤り：at と to はリスト、from の部分は at の属性か fill にある
    for (const r of model.references().filter((x) => Array.isArray(x.from))) {
      // at はリストか map（nac-aci 2.0.0 の AAEP の endpoint_groups は map）。to はリスト
      assert.ok(model.node(r.at) && model.isList(/** @type {string} */ (r.to)), `${r.at} -> ${r.to}`);
      for (const part of r.from) assert.ok(part in model.attrs(r.at) || (r.fill && r.fill[part]), `${r.at}: ${part}`);
      for (const f of Object.values(r.fill || {})) assert.ok(model.isList(f) && r.at.startsWith(f + "."), `${r.at}: fill from ${f}`);
    }
  });
  test("references: added references are not used to report broken references", () => {
    // AC-10-4：要件 10 節で足した参照（check: false）は、参照先が無くても参照切れとして指摘しない。手書きの参照は今までどおり指摘する
    const added = overrides.references.filter((r) => r.check === false);
    assert.ok(added.length >= 60, "the added references are marked");
    const apic = {
      fabric_policies: { remote_locations: [{ name: "RL-1" }], config_exports: [{ name: "EXP-1", remote_location: "RL-NONE" }] },
      tenants: [{ name: "T1", vrfs: [{ name: "V1" }], bridge_domains: [{ name: "BD1", vrf: "V-NONE" }] }],
    };
    const ch = C.checkAll(apic, model, { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [] }, [], null);
    const refIds = ch.filter((c) => c.id.startsWith("ref:")).map((c) => c.id);
    assert.ok(refIds.includes("ref:tenants.bridge_domains.vrf"), "a hand-written reference is still checked");
    assert.ok(!refIds.includes("ref:fabric_policies.config_exports.remote_location"), "an added reference is not checked");
  });
  test("refs: every reference in the table shows up as an impact", () => {
    // AC-6-3：参照の表の各関係について、参照元の行の参照先から影響範囲を引くと、その参照元の行が出る。
    // 見本データで使われていない関係は、tests/fixtures/references の試験データで補う
    const data = [sample, load(path.join(__dirname, "fixtures/references"), model)];
    const lists = Object.keys(model.nodes).filter((p) => model.isList(p));
    const missing = [];
    const inThisCatalog = new Set(model.references().map((r) => r.from));
    // 組の参照（要件 10 節）：参照元の要素の参照先（行の名前）から影響範囲を引くと、その要素が出る
    for (const ref of model.references().filter((x) => Array.isArray(x.from))) {
      let found = false;
      for (const d of data) {
        C.each(d.comb.apic, ref.at, (item, ctx) => {
          if (found || !N.isMap(item)) return;
          const name = model.label(ref.at, item, 0), tenant = ctx.tenant || "";
          for (const r of Rf.referents(d.comb.apic, model, ref.at, name, tenant).filter((x) => x.where && x.to.includes(ref.to))) {
            if (Rf.referrers(d.comb.apic, model, ref.to, r.name, r.tenant, r.where).some((x) => x.path === ref.at && x.name === name)) found = true;
          }
        }, model);
        if (found) break;
      }
      if (!found) missing.push(`${ref.at} [${ref.from.join("+")}]`);
    }
    for (const ref of overrides.references.filter((x) => !Array.isArray(x.from) && inThisCatalog.has(x.from))) {
      // 参照元の属性を持つ行のリスト（属性のパスに含まれる、いちばん長いリスト）
      const listPath = lists.filter((p) => ref.from.startsWith(p + ".")).sort((a, b) => b.length - a.length)[0];
      const attr = ref.from.slice(listPath.length + 1);
      let found = false;
      for (const d of data) {
        C.each(d.comb.apic, listPath, (item, ctx) => {
          if (found || !N.isMap(item)) return;
          const name = model.label(listPath, item, 0), tenant = ctx.tenant || "";
          for (const r of Rf.referents(d.comb.apic, model, listPath, name, tenant).filter((x) => x.attr === attr)) {
            for (const to of r.to) {
              if (Rf.referrers(d.comb.apic, model, to, r.name, tenant).some((x) => x.path === listPath && x.name === name && x.attr === attr)) found = true;
            }
          }
        }, model);
        if (found) break;
      }
      if (!found) missing.push(ref.from);
    }
    assert.deepStrictEqual(missing, [], `references not shown as an impact in the test data: ${missing.join(", ")}`);
  });

  // ---------- 確認事項（意図的に問題を入れたデータ） ----------
  const ids = new Set(issues.checks.map((c) => c.id));
  const expectIds = ["dup-scalar", "dup-key", "ref:tenants.bridge_domains.vrf", "ref:tenants.application_profiles.endpoint_groups.bridge_domain",
    "ref:interface_policies.nodes.interfaces.policy_group", "sp-dup", "sp-path-vlan", "sp-pool", "sp-aaep", "sp-leaf-vlan", "unknown-attr"];
  for (const id of expectIds) test(`issues: ${id} is detected`, () => assert.ok(ids.has(id), [...ids].join(", ")));
  // Access Policy との突き合わせ（VMM・L3Out・Static Endpoint・ポート単位の VLAN スコープ）
  const base = () => ({
    new_interface_configuration: true,
    node_policies: { nodes: [{ id: 101, pod: 1 }, { id: 102, pod: 1 }] },
    access_policies: {
      vlan_pools: [{ name: "P-PHY", ranges: [{ from: 100, to: 199 }] }, { name: "P-VMM", ranges: [{ from: 1000, to: 1099 }] }, { name: "P-L3", ranges: [{ from: 3000, to: 3009 }] }],
      physical_domains: [{ name: "PD", vlan_pool: "P-PHY" }], routed_domains: [{ name: "RD", vlan_pool: "P-L3" }],
      aaeps: [{ name: "A-SRV", physical_domains: ["PD"], vmware_vmm_domains: ["VMM"] }, { name: "A-WAN", routed_domains: ["RD"] }],
      interface_policies: { l2_policies: [{ name: "L2-LOCAL", vlan_scope: "portlocal" }] },
      leaf_interface_policy_groups: [{ name: "PG-SRV", aaep: "A-SRV" }, { name: "PG-WAN", aaep: "A-WAN" }, { name: "PG-LOCAL", aaep: "A-SRV", l2_policy: "L2-LOCAL" }],
    },
    fabric_policies: { vmware_vmm_domains: [{ name: "VMM", vlan_pool: "P-VMM" }] },
    interface_policies: { nodes: [{ id: 101, interfaces: [{ port: 1, policy_group: "PG-SRV" }, { port: 2, policy_group: "PG-LOCAL" }, { port: 3, policy_group: "PG-LOCAL" }, { port: 48, policy_group: "PG-WAN" }] },
      { id: 102, interfaces: [{ port: 1, policy_group: "PG-SRV" }] }] },
    tenants: [{ name: "T", application_profiles: [{ name: "AP", endpoint_groups: [] }], l3outs: [] }],
  });
  const run = (apic) => C.checkAll(apic, model, { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [] }, []);
  const detail = (r, id) => (r.find((c) => c.id === id) || { detail: [] }).detail;
  test("checks: VLAN in the pool of the EPG's VMM domain is accepted", () => {
    const a = base(); a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", vmware_vmm_domains: [{ name: "VMM" }], static_ports: [{ node_id: 101, port: 1, vlan: 1001 }] });
    assert.deepStrictEqual(detail(run(a), "sp-pool"), []);
  });
  test("checks: only domains that are on the port's AAEP make a VLAN valid", () => {
    const a = base(); a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", physical_domains: ["PD"], static_ports: [{ node_id: 101, port: 48, vlan: 3001 }] });
    const r = run(a);
    assert.strictEqual(detail(r, "sp-aaep").length, 1);
  });
  test("checks: L3Out interface VLAN outside the routed domain's pool is reported", () => {
    const a = base(); a.tenants[0].l3outs.push({ name: "L", domain: "RD", node_profiles: [{ name: "NP", interface_profiles: [{ name: "IP", interfaces: [{ node_id: 101, port: 48, vlan: 3050, svi: true }, { node_id: 101, port: 48, vlan: 3005 }] }] }] });
    const d = detail(run(a), "sp-pool");
    assert.strictEqual(d.length, 1); assert.ok(d[0].startsWith("L3Out") && d[0].includes("VLAN 3050"));
  });
  test("checks: L3Out on a port whose AAEP lacks the routed domain is reported", () => {
    const a = base(); a.tenants[0].l3outs.push({ name: "L", domain: "RD", node_profiles: [{ name: "NP", interface_profiles: [{ name: "IP", interfaces: [{ node_id: 101, port: 1, vlan: 3001 }] }] }] });
    assert.ok(detail(run(a), "sp-aaep")[0].startsWith("L3Out"));
  });
  test("checks: static endpoints are checked against the pool", () => {
    const a = base(); a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", physical_domains: ["PD"], static_endpoints: [{ name: "H", mac: "00:00:5E:00:53:01", node_id: 101, port: 1, vlan: 250 }] });
    assert.ok(detail(run(a), "sp-pool")[0].startsWith("Static Endpoint"));
  });
  test("checks: same VLAN on a leaf is not reported for ports with port-local VLAN scope", () => {
    const a = base(); a.tenants[0].application_profiles[0].endpoint_groups.push(
      { name: "E1", physical_domains: ["PD"], static_ports: [{ node_id: 101, port: 2, vlan: 150 }] },
      { name: "E2", physical_domains: ["PD"], static_ports: [{ node_id: 101, port: 3, vlan: 150 }] });
    assert.deepStrictEqual(detail(run(a), "sp-leaf-vlan"), []);
  });
  test("checks: leaf VLAN reuse already explained by one path conflict is not repeated (3 EPGs)", () => {
    const a = base(); const sp = [{ node_id: 101, port: 1, vlan: 150 }];
    a.tenants[0].application_profiles[0].endpoint_groups.push(...["E1", "E2", "E3"].map((n) => ({ name: n, physical_domains: ["PD"], static_ports: sp })));
    const r = run(a);
    assert.strictEqual(detail(r, "sp-path-vlan").length, 1);
    assert.deepStrictEqual(detail(r, "sp-leaf-vlan"), []);
  });
  test("checks: single port PG is found on the second node too", () => {
    const a = base(); a.interface_policies.nodes[0].interfaces = [];
    a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", physical_domains: ["PD"], static_ports: [{ node_id: 102, port: 1, vlan: 150 }] });
    assert.deepStrictEqual(detail(run(a), "sp-aaep"), []);
  });
  test("model: extra_attrs in overrides stop an attribute from being reported as unknown", () => {
    const m2 = new Model(catalog, Object.assign({}, overrides, { extra_attrs: { "tenants.application_profiles.endpoint_groups": ["typo_attribute"] } }));
    const built = S.buildSheets(issues.comb.apic, m2, issues.comb.defaults, {});
    assert.ok(!built.unknown.some((u) => u.attr === "typo_attribute"));
    assert.ok(issues.unknown.some((u) => u.attr === "typo_attribute"));
  });
  // NaC の書き方の違い（インターフェースの書き場所・Pod Profile の自動作成）
  const manual = () => {
    const a = base(); delete a.new_interface_configuration; a.interface_policies = { nodes: [] };
    a.access_policies.leaf_interface_profiles = [{ name: "IFP-101", selectors: [{ name: "SRV", policy_group: "PG-SRV", port_blocks: [{ name: "B1", from_port: 1, to_port: 4 }] }] }];
    a.access_policies.leaf_switch_profiles = [{ name: "SW-101", selectors: [{ name: "S", node_blocks: [{ name: "N", from: 101, to: 101 }] }], interface_profiles: ["IFP-101"] }];
    return a;
  };
  test("access: manual mode reads ports from leaf_switch_profiles / leaf_interface_profiles", () => {
    const A = require(path.join(ROOT, "src/access.js"));
    const a = manual();
    assert.strictEqual(A.interfaceMode(a, model, null), "manual");
    const idx = A.portIndex(a, "manual");
    assert.deepStrictEqual(idx.lookup("101", 1, 3).map((e) => e.pg), ["PG-SRV"]);
    assert.deepStrictEqual(idx.lookup("102", 1, 3), []);
    a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", physical_domains: ["PD"], static_ports: [{ node_id: 101, port: 3, vlan: 150 }] });
    const r = G.resolve(a, "access", G.starts(a, "access")[0].key, { ports: idx });
    assert.strictEqual(r.intf.status, "ok"); assert.strictEqual(r.pg.items[0].label, "PG-SRV"); assert.ok(r.intf_box);
  });
  test("access: auto_generate_switch_pod_profiles uses interface_policies like new_interface_configuration", () => {
    const A = require(path.join(ROOT, "src/access.js"));
    const a = base(); delete a.new_interface_configuration; a.auto_generate_switch_pod_profiles = true;
    assert.strictEqual(A.interfaceMode(a, model, null), "auto");
    assert.deepStrictEqual(A.portIndex(a, "auto").lookup("101", 1, 1).map((e) => e.pg), ["PG-SRV"]);
  });
  test("checks: interface_policies written but not used by NaC (manual mode) is reported", () => {
    const a = base(); delete a.new_interface_configuration;
    assert.ok(detail(run(a), "if-ignored").length === 2);
    assert.deepStrictEqual(detail(run(base()), "if-ignored"), []);
  });
  test("checks: defaults.nac.yaml can switch the interface mode", () => {
    const a = base(); delete a.new_interface_configuration;
    const r = C.checkAll(a, model, { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [] }, [], { apic: { new_interface_configuration: true } });
    assert.deepStrictEqual(detail(r, "if-ignored"), []);
  });
  test("guide: auto pod profiles take the policy group from pods[].policy", () => {
    const a = { auto_generate_pod_profiles: true, pod_policies: { pods: [{ id: 1, policy: "PPG" }] }, fabric_policies: { pod_policy_groups: [{ name: "PPG", date_time_policy: "DT" }], pod_policies: { date_time_policies: [{ name: "DT" }] } } };
    const r = G.resolve(a, "fabric", G.starts(a, "fabric")[0].key, { autoPodProfiles: true });
    assert.strictEqual(r.prof.status, "auto"); assert.strictEqual(r.podpg.status, "ok"); assert.strictEqual(r.ntp.status, "ok");
  });
  test("checks: APIC built-in objects (infra overlay-1, mgmt inb/oob) are not missing references", () => {
    const a = { tenants: [{ name: "infra", vrfs: [], l3outs: [{ name: "IPN", vrf: "overlay-1" }] }, { name: "mgmt", vrfs: [{ name: "x" }], bridge_domains: [{ name: "inb", vrf: "inb" }] }] };
    const r = run(a);
    assert.ok(!r.some((c) => c.id.startsWith("ref:")), JSON.stringify(r.map((c) => c.detail)));
  });
  test("checks: duplicate keys are found when a key attribute is omitted (module defaults to 1)", () => {
    const a = base(); a.interface_policies.nodes[0].interfaces.push({ port: 1, module: 1, policy_group: "PG-WAN" });
    assert.ok(detail(run(a), "dup-key").some((d) => d.includes("interfaces[")), JSON.stringify(detail(run(a), "dup-key")));
    assert.deepStrictEqual(detail(run(base()), "dup-key"), []);
  });
  test("checks: references given as {name: …} objects (vmware_vmm_domains) are checked", () => {
    const a = base(); a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", vmware_vmm_domains: [{ name: "VMM-NONE" }] });
    assert.strictEqual(detail(run(a), "ref:tenants.application_profiles.endpoint_groups.vmware_vmm_domains").length, 1);
  });
  // FEX・Spine・L3Out の章
  test("access: a FEX port is not confused with the leaf port of the same number (new mode)", () => {
    const A = require(path.join(ROOT, "src/access.js"));
    const a = base();
    a.access_policies.leaf_interface_policy_groups.push({ name: "PG-FEX", aaep: "A-SRV" });
    a.interface_policies.nodes[0].interfaces.push({ port: 49, fex_id: 101 }, { port: 5, policy_group: "PG-WAN" });
    a.interface_policies.nodes[0].fexes = [{ id: 101, interfaces: [{ port: 5, policy_group: "PG-FEX" }] }];
    const idx = A.portIndex(a, "new");
    assert.deepStrictEqual(idx.lookup("101", 1, 5, "101").map((e) => e.pg), ["PG-FEX"]);
    assert.deepStrictEqual(idx.lookup("101", 1, 5).map((e) => e.pg), ["PG-WAN"]);
    a.tenants[0].application_profiles[0].endpoint_groups.push({ name: "E", physical_domains: ["PD"], static_ports: [{ node_id: 101, fex_id: 101, port: 5, vlan: 150 }] });
    assert.deepStrictEqual(detail(run(a), "sp-aaep"), []);
    const r = G.resolve(a, "access", G.starts(a, "access")[0].key, { ports: idx });
    assert.strictEqual(r.intf.items[0].label, "Node 101 FEX 101 eth1/5");
    assert.ok(r.intf.items[0].lines.includes("FEX 101 uplink: eth1/49"));
    assert.strictEqual(r.pg.items[0].label, "PG-FEX");
  });
  test("access: FEX ports in manual mode come from fex_interface_profiles via the leaf selector", () => {
    const A = require(path.join(ROOT, "src/access.js"));
    const a = manual();
    a.access_policies.leaf_interface_profiles[0].selectors.push({ name: "TO-FEX", fex_id: 101, fex_profile: "FEXP", port_blocks: [{ name: "U", from_port: 49, to_port: 49 }] });
    a.access_policies.fex_interface_profiles = [{ name: "FEXP", selectors: [{ name: "H", policy_group: "PG-SRV", port_blocks: [{ name: "B", from_port: 1, to_port: 10 }] }] }];
    const idx = A.portIndex(a, "manual");
    assert.deepStrictEqual(idx.lookup("101", 1, 5, "101").map((e) => e.pg), ["PG-SRV"]);
    assert.strictEqual(idx.fexUplinks("101", "101")[0].port, "49");
  });
  test("access: spines follow their own mode (leaf auto, spine manual)", () => {
    const A = require(path.join(ROOT, "src/access.js"));
    const a = base(); delete a.new_interface_configuration; a.auto_generate_access_leaf_switch_interface_profiles = true;
    a.node_policies.nodes.push({ id: 201, pod: 1, role: "spine" });
    a.access_policies.spine_interface_policy_groups = [{ name: "SP-PG", aaep: "A-WAN" }];
    a.access_policies.spine_interface_profiles = [{ name: "SIP", selectors: [{ name: "S", policy_group: "SP-PG", port_blocks: [{ name: "B", from_port: 1, to_port: 2 }] }] }];
    a.access_policies.spine_switch_profiles = [{ name: "SSW", selectors: [{ name: "N", node_blocks: [{ name: "N", from: 201, to: 201 }] }], interface_profiles: ["SIP"] }];
    a.interface_policies.nodes.push({ id: 201, interfaces: [{ port: 1, policy_group: "IGNORED" }] });
    const modes = A.interfaceModes(a, model, null);
    assert.deepStrictEqual(modes, { leaf: "auto", spine: "manual" });
    const idx = A.portIndex(a, modes);
    assert.deepStrictEqual(idx.lookup("201", 1, 1).map((e) => e.pg), ["SP-PG"]);
    assert.deepStrictEqual(idx.lookup("101", 1, 1).map((e) => e.pg), ["PG-SRV"]);
    assert.ok(detail(run(a), "if-ignored").some((d) => d.includes("201")));
  });
  test("guide: L3Out chapter traces a spine SVI to its L3 domain and VLAN pool", () => {
    const a = base();
    a.node_policies.nodes.push({ id: 201, pod: 1, role: "spine" });
    a.access_policies.spine_interface_policy_groups = [{ name: "SP-PG", aaep: "A-WAN" }];
    a.interface_policies.nodes.push({ id: 201, interfaces: [{ port: 1, policy_group: "SP-PG" }] });
    a.tenants[0].l3outs.push({ name: "IPN", domain: "RD", node_profiles: [{ name: "NP", nodes: [{ node_id: 201, router_id: "192.0.2.201" }],
      interface_profiles: [{ name: "IF", interfaces: [{ node_id: 201, port: 1, vlan: 4, ip: "192.0.2.1/30" }, { node_id: 201, port: 1, vlan: 3001, ip: "192.0.2.5/30" }] }] }] });
    const st = G.starts(a, "l3out");
    assert.strictEqual(st.length, 2);
    const r1 = G.resolve(a, "l3out", st[0].key, {}), r2 = G.resolve(a, "l3out", st[1].key, {});
    assert.strictEqual(r1.pg.items[0].label, "SP-PG"); assert.strictEqual(r1.rdom.status, "ok");
    assert.strictEqual(r1.pool.status, "ng"); assert.strictEqual(r2.pool.status, "ok");
    assert.strictEqual(r1.lif.items[0].label, "サブインターフェース 192.0.2.1/30");
  });
  test("guide: L3Out whose port AAEP lacks the L3 domain is shown as a problem", () => {
    const a = base();
    a.tenants[0].l3outs.push({ name: "L", domain: "RD", node_profiles: [{ name: "NP", nodes: [{ node_id: 101 }], interface_profiles: [{ name: "IF", interfaces: [{ node_id: 101, port: 1, ip: "192.0.2.9/30" }] }] }] });
    const r = G.resolve(a, "l3out", G.starts(a, "l3out")[0].key, {});
    assert.strictEqual(r.rdom.status, "ng"); assert.strictEqual(r.pool.status, "na");
  });
  // 見本データを書き換えて使う（テストごとに複製）
  const sampleCopy = () => JSON.parse(JSON.stringify(sample.comb.apic));
  const tenantOf = (a, n) => a.tenants.find((t) => t.name === n);
  test("guide: contract chapter traces providers, consumers, subjects and filter entries", () => {
    const st = G.starts(sample.comb.apic, "contract").find((x) => x.label === "TENANT-A / CON-WEB");
    const r = G.resolve(sample.comb.apic, "contract", st.key, {});
    assert.deepStrictEqual(r.prov.items.map((i) => i.label), ["EPG TENANT-A/AP-1/EPG-WEB"]);
    assert.ok(r.cons.items.some((i) => i.label === "External EPG TENANT-A/L3OUT-WAN/EXT-ALL"));
    assert.deepStrictEqual(r.ent.items[0].lines, ["ip tcp dst 443"]);
    assert.strictEqual(r.vrf.status, "ok");
  });
  test("guide: contract with consumers only, or across VRFs with scope context, is a problem", () => {
    const a = sampleCopy();
    const t = tenantOf(a, "TENANT-A");
    t.application_profiles[0].endpoint_groups[0].contracts = {};
    const key = G.starts(a, "contract").find((x) => x.label === "TENANT-A / CON-WEB").key;
    assert.strictEqual(G.resolve(a, "contract", key, {}).prov.status, "ng");
    const b = sampleCopy(), tb = tenantOf(b, "TENANT-A");
    tb.vrfs.push({ name: "VRF-2" }); tb.bridge_domains.find((x) => x.name === "BD-DB").vrf = "VRF-2"; tb.l3outs[0].external_endpoint_groups[0].contracts = {};
    assert.strictEqual(G.resolve(b, "contract", key, {}).vrf.status, "ng");
  });
  test("guide: a contract in common is used by tenants that have no contract of the same name", () => {
    const a = sampleCopy();
    a.tenants.push({ name: "common", contracts: [{ name: "SHARED", subjects: [{ name: "S", filters: [{ filter: "default" }] }] }] });
    tenantOf(a, "TENANT-A").application_profiles[0].endpoint_groups[0].contracts.providers.push("SHARED");
    tenantOf(a, "TENANT-A").application_profiles[0].endpoint_groups[1].contracts.consumers.push("SHARED");
    const r = G.resolve(a, "contract", G.starts(a, "contract").find((x) => x.label === "common / SHARED").key, {});
    assert.strictEqual(r.prov.status, "ok"); assert.strictEqual(r.cons.status, "ok");
    assert.strictEqual(r.flt.status, "ok"); assert.strictEqual(r.ent.status, "na");
  });
  test("guide: Multi-Pod chapter traces a spine IPN subinterface to VLAN 4", () => {
    const st = G.starts(sample.comb.apic, "mpod");
    assert.strictEqual(st.length, 2);
    assert.ok(!G.starts(sample.comb.apic, "l3out").some((x) => x.label.includes("L3OUT-IPN")));
    const r = G.resolve(sample.comb.apic, "mpod", st[1].key, { newInterface: true });
    assert.strictEqual(r.node.items[0].label, "Node 2201");
    assert.ok(r.pool.items[0].lines.includes("VLAN 4 は範囲内"));
    assert.deepStrictEqual(r.pg.items[0].lines, ["spine", "aaep: AAEP-IPN"]);
  });
  test("guide: Multi-Pod problems (VLAN not 4, missing data plane TEP, RR peering without external RR)", () => {
    const a = sampleCopy();
    tenantOf(a, "infra").l3outs[0].node_profiles[0].interface_profiles[0].interfaces[0].vlan = 5;
    delete a.pod_policies.pods[1].data_plane_tep;
    a.fabric_policies.external_connectivity_policy.peering_type = "route_reflector";
    const r = G.resolve(a, "mpod", G.starts(a, "mpod")[0].key, { newInterface: true });
    assert.strictEqual(r.lif.status, "ng"); assert.strictEqual(r.pod.status, "ng"); assert.strictEqual(r.bgp.status, "ng");
    // multipod: true の無い infra の L3Out も ⑥ に出し、問題として示す（③ には出さない）
    const c = sampleCopy();
    delete tenantOf(c, "infra").l3outs[0].multipod;
    assert.strictEqual(G.starts(c, "mpod").length, 2);
    assert.ok(!G.starts(c, "l3out").some((x) => x.label.includes("L3OUT-IPN")) && !G.starts(c, "route").some((x) => x.label.includes("L3OUT-IPN")));
    assert.strictEqual(G.resolve(c, "mpod", G.starts(c, "mpod")[0].key, { newInterface: true }).l3out.status, "ng");
    // Multi-Pod の L3Out が無いデータでも、Pod と BGP は表示する
    const b = { pod_policies: { pods: [{ id: 1, tep_pool: "10.0.0.0/16" }] } };
    const st = G.starts(b, "mpod");
    assert.strictEqual(st.length, 1);
    const rb = G.resolve(b, "mpod", st[0].key, {});
    assert.strictEqual(rb.pod.status, "ok"); assert.strictEqual(rb.l3out.status, "absent"); assert.strictEqual(rb.ecp.status, "absent");
  });
  test("guide: management chapter follows OOB and in-band from a node", () => {
    const st = G.starts(sample.comb.apic, "mgmt");
    const r = G.resolve(sample.comb.apic, "mgmt", st.find((x) => x.label.startsWith("LEAF101")).key, {});
    assert.strictEqual(r.ext.items[0].label, "EXT-MGMT"); assert.strictEqual(r.bd.items[0].label, "inb");
    assert.strictEqual(G.resolve(sample.comb.apic, "mgmt", st.find((x) => x.label.startsWith("LEAF102")).key, {}).inb.status, "na");
    const a = sampleCopy();
    tenantOf(a, "mgmt").ext_mgmt_instances = [];
    delete tenantOf(a, "mgmt").oob_endpoint_groups;
    const ra = G.resolve(a, "mgmt", st[0].key, {});
    // default の OOB EPG は APIC にあるので、未定義でも問題にしない（Contract が無ければ Consumer も問わない）
    assert.strictEqual(ra.oob.status, "absent"); assert.strictEqual(ra.ext.status, "absent");
    const b = sampleCopy();
    tenantOf(b, "mgmt").ext_mgmt_instances = [];
    assert.strictEqual(G.resolve(b, "mgmt", st[0].key, {}).ext.status, "ng");
  });
  test("guide: route control shows the export route map and flags ineffective settings", () => {
    const st = G.starts(sample.comb.apic, "route");
    assert.deepStrictEqual(st.map((x) => x.label), ["TENANT-A / L3OUT-WAN"]);
    const r = G.resolve(sample.comb.apic, "route", st[0].key, {});
    assert.strictEqual(r.rmap.items[0].label, "default-export");
    assert.deepStrictEqual(r.match.items[0].lines, ["198.51.100.0/24"]);
    assert.deepStrictEqual(r.set.items[0].lines, ["community: no-advertise"]);
    const a = sampleCopy(), t = tenantOf(a, "TENANT-A");
    t.l3outs[0].external_endpoint_groups[0].subnets[0].import_route_control = true;
    delete t.l3outs[0].export_route_map;
    t.bridge_domains[0].l3outs = [];
    const ra = G.resolve(a, "route", st[0].key, {});
    assert.strictEqual(ra.ext.status, "ng"); assert.strictEqual(ra.bd.status, "ng"); assert.strictEqual(ra.rmap.status, "absent");
    t.l3outs[0].external_endpoint_groups[0].route_control_profiles = [{ name: "NOPE", direction: "export" }];
    assert.strictEqual(G.resolve(a, "route", st[0].key, {}).rmap.status, "missing");
  });
  test("issues: vPC with reversed node order is the same path", () => {
    const c = issues.checks.find((x) => x.id === "sp-dup");
    assert.ok(c.detail.some((d) => d.includes("Node101-102")));
  });
  test("issues: pod_id omitted and pod_id: 1 are the same path", () => {
    const c = issues.checks.find((x) => x.id === "sp-path-vlan");
    assert.ok(c.detail.some((d) => d.includes("eth1/5 VLAN 120")));
  });
  test("checks: references to APIC built-in objects (common/default filter) are not reported", () => {
    const apic = { tenants: [{ name: "T", filters: [{ name: "F1" }], contracts: [{ name: "C", subjects: [{ name: "S", filters: [{ filter: "default" }, { filter: "F1" }] }] }] }] };
    const r = C.checkAll(apic, model, { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [] }, []);
    assert.ok(!r.some((c) => c.id === "ref:tenants.contracts.subjects.filters.filter"), JSON.stringify(r));
  });
  test("issues: contracts are not checked when no contract is defined anywhere", () => {
    assert.ok(!ids.has("ref:tenants.application_profiles.endpoint_groups.contracts.providers"));
  });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
