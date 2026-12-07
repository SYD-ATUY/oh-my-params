#!/usr/bin/env node
/*
 * Oh My Params — command line
 *
 *   omp build  <path...> [-o params.xlsx] [--no-mask] [--no-defaults] [--checks] [--no-protect]
 *   omp check  <path...> [--fail-on error|warn]
 *   omp diff   <path...> (--before <path...> | --before-ref <git-ref>)
 *              [-o report.md|report.html] [--svg-dir <dir>] [--xlsx <file>] [--fail-on-new error|warn]
 *
 * <path> is a YAML file or a folder (YAML files under it, in path order, like NaC's yaml_directories).
 * Nothing leaves the machine; secrets are masked unless --no-mask.
 * Exit codes: 0 ok, 1 findings at or above --fail-on / new findings at or above --fail-on-new, 2 usage or input error.
 */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const yaml = require(path.join(ROOT, "vendor/js-yaml.min.js"));
const N = require(path.join(ROOT, "src/nac.js")), { Model } = require(path.join(ROOT, "src/model.js"));
const S = require(path.join(ROOT, "src/sheets.js")), K = require(path.join(ROOT, "src/checks.js"));
const D = require(path.join(ROOT, "src/diagram.js")), Df = require(path.join(ROOT, "src/diff.js"));
const I = require(path.join(ROOT, "src/i18n.js")), T = I.t;
const V = require(path.join(ROOT, "src/version.js"));
const VERSION = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();

const USAGE = `Oh My Params ${VERSION}

usage:
  omp build  <path...> [-o params.xlsx] [--no-mask] [--no-defaults] [--checks] [--no-protect]
  omp check  <path...> [--fail-on error|warn]
  omp diff   <path...> (--before <path...> | --before-ref <git-ref>)
             [-o report.md|report.html] [--svg-dir <dir>] [--xlsx <file>] [--fail-on-new error|warn]

common options:
  --catalog <version>   nac-aci catalog to use (default: newest bundled)
  --lang ja|en          language of reports, findings and Excel (default: from LANG)
  --module-defaults <f> the nac-aci module's defaults/defaults.yaml (default: found under .terraform/modules)

The nac-aci version is read from *.tf (module "..." { source = "netascode/nac-aci/aci", version = ... })
and .terraform/modules/modules.json next to the data or in its parent folder.
`;

// ---------- 引数 ----------
function parseArgs(argv) {
  const a = { cmd: argv[0], paths: [], before: [], opts: {} };
  const takes = new Set(["-o", "--before-ref", "--svg-dir", "--xlsx", "--fail-on", "--fail-on-new", "--catalog", "--lang", "--module-defaults"]);
  let inBefore = false;
  for (let i = 1; i < argv.length; i++) {
    const x = argv[i];
    if (x === "--before") { inBefore = true; continue; }
    if (takes.has(x)) { if (i + 1 >= argv.length) die(`${x} needs a value`); a.opts[x] = argv[++i]; inBefore = false; continue; }
    if (x.startsWith("--")) { a.opts[x] = true; inBefore = false; continue; }
    (inBefore ? a.before : a.paths).push(x);
  }
  return a;
}
function die(msg) { process.stderr.write(`omp: ${msg}\n\n${USAGE}`); process.exit(2); }

// ---------- 読み込み ----------
const isYaml = (n) => /\.ya?ml$/i.test(n);
// フォルダの中の YAML（と版の情報）。.terraform は modules.json とモジュールの既定値だけ、.git は読まない
function walk(p, base) {
  const st = fs.statSync(p);
  if (st.isFile()) return [p];
  base = base || p;
  return fs.readdirSync(p, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))
    .flatMap((e) => {
      const q = path.join(p, e.name), rel = path.relative(base, q).split(path.sep).join("/");
      if (e.isDirectory()) return e.name === ".git" || e.name === "node_modules" ? [] : walk(q, base);
      return V.wanted(rel) ? [q] : [];
    });
}
// 版の情報を、渡したパスとその親・カレントディレクトリから探す（データは data/、main.tf はその親、という置き方が多いため）
function versionHints(paths) {
  const dirs = new Set([process.cwd()]);
  for (const p of paths) {
    const d = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.resolve(p) : path.dirname(path.resolve(p));
    dirs.add(d); dirs.add(path.dirname(d));
  }
  const out = [];
  for (const d of dirs) {
    let names = [];
    try { names = fs.readdirSync(d); } catch (e) { continue; }
    for (const n of names.filter((n) => /\.tf$/.test(n)).sort()) out.push(path.join(d, n));
    const mj = path.join(d, ".terraform/modules/modules.json");
    if (fs.existsSync(mj)) out.push(mj);
    const mods = path.join(d, ".terraform/modules");
    try { for (const m of fs.readdirSync(mods)) { const f = path.join(mods, m, "defaults/defaults.yaml"); if (fs.existsSync(f)) out.push(f); } } catch (e) { /* なし */ }
  }
  return [...new Set(out)].map((f) => ({ name: f.split(path.sep).join("/"), text: fs.readFileSync(f, "utf8") }));
}
function filesFromPaths(paths) {
  const out = [];
  for (const p of paths) {
    if (!fs.existsSync(p)) die(`not found: ${p}`);
    const base = fs.statSync(p).isDirectory() ? p : path.dirname(p);
    for (const f of walk(p)) out.push({ name: path.relative(base, f) || path.basename(f), text: fs.readFileSync(f, "utf8") });
  }
  return out;
}
// git の別の版（例 main）にある同じパスの YAML
function filesFromGit(ref, paths) {
  const git = (args) => cp.execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 << 20 });
  try { git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]); } catch (e) { die(`git ref not found: ${ref}`); }
  const out = [];
  for (const p of paths) {
    const isDir = fs.existsSync(p) ? fs.statSync(p).isDirectory() : true;
    const base = isDir ? p : path.dirname(p);
    const listed = git(["ls-tree", "-r", "--name-only", ref, "--", p]).split("\n").filter((x) => x && isYaml(x)).sort();
    for (const f of listed) out.push({ name: path.relative(base, f) || path.basename(f), text: git(["show", `${ref}:./${f}`]) });
  }
  return out;
}

function load(files, model) {
  const docs = [], errors = [];
  for (const f of files.filter((f) => isYaml(f.name))) {
    if (/(^|\/)defaults\/defaults\.ya?ml$/.test(f.name)) continue; // モジュールの既定値は model に渡す（データとしては読まない）
    try { for (const doc of N.parseYaml(f.text, yaml)) docs.push({ doc, source: f.name }); }
    catch (e) { errors.push(`${f.name}: ${e.message}${e.where ? ` (line ${e.where.line}, column ${e.where.column})` : ""}`); }
  }
  const comb = N.combine(docs, (mp, item, i) => model.label(mp, item, i));
  return { comb, errors, files };
}
function build(loaded, model, o) {
  const { comb } = loaded;
  const built = S.buildSheets(comb.apic, model, comb.defaults, { mask: !o["--no-mask"], defaultColumns: !o["--no-defaults"] });
  const sheets = built.sheets.concat(S.auxSheets(comb.defaults, comb.other, { mask: !o["--no-mask"] }, model));
  const checks = K.checkAll(comb.apic, model, comb.events, built.unknown, comb.defaults);
  return { sheets, checks, apic: comb.apic, files: loaded.files, opts: o };
}

// カタログ：--catalog があればそれ、無ければ見つけた版の情報から選ぶ（合う版が無ければ近い旧版）、それも無ければ最新
function makeModel(o, hints) {
  const overrides = yaml.load(fs.readFileSync(path.join(ROOT, "catalog/overrides.yaml"), "utf8"));
  const cats = fs.readdirSync(path.join(ROOT, "catalog")).filter((f) => /^nac-aci-.*\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, "catalog", f), "utf8")))
    .sort((x, y) => String(y.source.version).localeCompare(String(x.source.version), undefined, { numeric: true }));
  let cat = cats[0];
  if (o["--catalog"]) {
    cat = cats.find((c) => c.source.version === o["--catalog"]);
    if (!cat) die(`catalog not found: ${o["--catalog"]} (bundled: ${cats.map((c) => c.source.version).join(", ")})`);
  } else {
    const d = V.detect(hints);
    const p = d && V.pick(cats.map((c) => c.source.version), d.version);
    if (p) {
      cat = cats[p.index];
      process.stderr.write(p.match === "exact" ? `nac-aci ${d.version} (${d.file}): using its data model\n`
        : `nac-aci ${d.version} (${d.file}) is not built in; using nac-aci ${p.version}. Defaults may differ; pass the module's defaults/defaults.yaml with --module-defaults.\n`);
    }
  }
  const model = new Model(cat, overrides);
  const detected = V.detect(hints);
  // モジュール本体の既定値：--module-defaults、無ければ見つけた .terraform/modules/*/defaults/defaults.yaml
  const mdFile = o["--module-defaults"] ? { name: o["--module-defaults"], text: fs.readFileSync(o["--module-defaults"], "utf8") } : hints.find((h) => /(^|\/)defaults\/defaults\.ya?ml$/.test(h.name));
  if (mdFile) {
    const doc = N.parseYaml(mdFile.text, yaml).find((d) => d && d.defaults);
    if (doc) { model.setModuleDefaults(doc.defaults); process.stderr.write(`defaults: ${mdFile.name}\n`); }
  }
  // 既定値の版についての注意（AC-7-1 (d)）。Excel と差分のレポートに書く
  const notice = V.defaultsNotice(V.defaultCertainty(detected, model.version, !!model.moduleDefaults), model.version, detected && detected.version);
  return { model, notice };
}

// ---------- Excel ----------
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
// 元データの識別子（結合順のファイル名と内容の SHA-256 先頭 12 桁。ファイル名は読み込んだパスからの相対なので、画面版と一致するとは限らない）
function digest(files) {
  const h = require("crypto").createHash("sha256");
  for (const f of files) h.update(`${f.name}\u0000${f.text}\u0000`);
  return T("{n} ファイル", { n: files.length }) + ` / SHA-256 ${h.digest("hex").slice(0, 12)}`;
}
async function writeXlsx(file, r, model, notice, extra) {
  const ExcelJS = require(path.join(ROOT, "vendor/exceljs.min.js"));
  const X = require(path.join(ROOT, "src/xlsx.js"));
  const today = new Date().toISOString().slice(0, 10);
  const wb = X.buildWorkbook(ExcelJS, Object.assign({
    doc: { font: "Meiryo UI", version: "1.0" }, revisions: [["1.0", today, T("初版作成"), ""]],
    sheets: r.sheets.filter((s) => s.rows.length), checks: r.checks, includeChecks: true,
    legend: T("YAML で省略された項目。nac-aci モジュールの既定値を表示しています。"), legendUser: T("YAML で省略された項目。defaults.nac.yaml の値を表示しています。"), legendInherited: T("YAML で省略された項目。別の要素の値（VLAN プールやノードの値など）が先に使われることがあります。"), diagrams: [],
    protect: !r.opts["--no-protect"],
    meta: { tool: `Oh My Params ${VERSION}`, catalog: model.version, defaultsNotice: notice, generated: stamp(), source: digest(r.files) },
  }, extra || {}));
  fs.writeFileSync(file, Buffer.from(await wb.xlsx.writeBuffer()));
}

// ---------- レポート ----------
const LEVEL = { error: "error", warn: "warn", info: "info" };
const rank = { info: 0, warn: 1, error: 2 };
const mdCell = (s) => String(s === undefined ? "" : s).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
const rid = (x) => String(x || "").split("\u001f").join(" / ");
const htmlEsc = (s) => String(s === undefined ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const KIND = () => ({ add: T("追加"), chg: T("変更"), del: T("削除") });
const MAX_ROWS = 1000;

function diffReport(before, after, model) {
  const d = Df.diffSheets(before.sheets, after.sheets);
  const c = Df.diffChecks(before.checks, after.checks);
  const tenants = new Set([...(after.apic.tenants || []), ...(before.apic.tenants || [])].filter(N.isMap).map((t) => String(t.name)));
  const diagrams = [];
  for (const t of tenants) {
    const m = Df.diagramMarks(d, t);
    if (!Object.keys(m.marks).length && !m.removed.length) continue;
    const L = D.layoutTenant(after.apic, t, {});
    diagrams.push({ tenant: t, svg: L && L.nodes.length ? D.renderSvg(L, D.LIGHT, { marks: m.marks }) : "", removed: m.removed });
  }
  const titles = new Map(before.sheets.concat(after.sheets).map((s) => [s.id, s.title]));
  for (const [id, x] of Object.entries(d.summary)) if (!x.title) x.title = titles.get(id) || id;
  return { d, c, diagrams };
}
function toMarkdown(rep, meta) {
  const { d, c, diagrams } = rep;
  const sum = Object.entries(d.summary).filter(([, x]) => x.add || x.chg || x.del);
  const L = [`# ${T("パラメータの変更（{a} → {b}）", { a: meta.before, b: meta.after })}`, "", `nac-aci ${meta.catalog} / Oh My Params ${VERSION}`, ""].concat(meta.notice ? [meta.notice, ""] : []);
  if (!sum.length) L.push(T("変更はありません。"), "");
  else {
    L.push(`## ${T("シートごとの変更")}`, "", `| ${T("シート")} | ${T("追加")} | ${T("変更")} | ${T("削除")} |`, "|---|--:|--:|--:|");
    for (const [, x] of sum) L.push(`| ${mdCell(x.title)} | ${x.add} | ${x.chg} | ${x.del} |`);
    L.push("", `## ${T("変更の一覧")}`, "", `| ${T("種別")} | ${T("シート")} | ${T("行")} | ${T("列")} | ${T("変更前")} | ${T("変更後")} |`, "|---|---|---|---|---|---|");
    for (const x of d.changes.slice(0, MAX_ROWS)) L.push(`| ${KIND()[x.kind]} | ${mdCell(x.title)} | ${mdCell(rid(x.rid))} | ${mdCell(x.col)} | ${mdCell(x.before)} | ${mdCell(x.after)} |`);
    if (d.changes.length > MAX_ROWS) L.push("", T("（ほか {n} 件。Excel の変更一覧に全件あります）", { n: d.changes.length - MAX_ROWS }));
    L.push("");
  }
  const added = c.checks.filter((x) => x.isNew);
  L.push(`## ${T("確認事項")}`, "", T("この変更で増えた指摘 {a} 件・解消した指摘 {r} 件", { a: added.length, r: c.resolved.length }), "");
  for (const x of added) L.push(`- **[${LEVEL[x.level]}] ${mdCell(x.title)}**${(x.newDetail && x.newDetail.length ? x.newDetail : x.detail).slice(0, 10).map((t) => `<br>&nbsp;&nbsp;${mdCell(t)}`).join("")}`);
  for (const x of c.resolved) L.push(`- ~~[${LEVEL[x.level]}] ${mdCell(x.title)}~~ ${T("（解消）")}`);
  if (diagrams.length) {
    L.push("", `## ${T("論理構成図で変わる箇所")}`, "");
    for (const g of diagrams) L.push(`- Tenant ${mdCell(g.tenant)}${g.file ? `: ${g.file}` : ""}${g.removed.length ? T("（削除：{list}）", { list: I.list(g.removed.map(mdCell)) }) : ""}`);
  }
  return L.join("\n") + "\n";
}
function toHtml(rep, meta) {
  const { d, c, diagrams } = rep;
  const sum = Object.entries(d.summary).filter(([, x]) => x.add || x.chg || x.del);
  const added = c.checks.filter((x) => x.isNew);
  const K = KIND();
  const row = (x) => `<tr class="${x.kind}"><td>${K[x.kind]}</td><td>${htmlEsc(x.title)}</td><td>${htmlEsc(rid(x.rid))}</td><td>${htmlEsc(x.col)}</td><td>${htmlEsc(x.before)}</td><td>${htmlEsc(x.after)}</td></tr>`;
  const th = (...h) => `<tr>${h.map((x) => `<th>${htmlEsc(x)}</th>`).join("")}</tr>`;
  return `<!DOCTYPE html><html lang="${I.getLang()}"><head><meta charset="utf-8"><title>${htmlEsc(T("パラメータの変更"))}</title><style>
body{font-family:system-ui,"Meiryo UI",sans-serif;margin:24px;color:#222;max-width:1400px}
table{border-collapse:collapse;font-size:13px;margin:8px 0 20px}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left;vertical-align:top}
th{background:#f3f3f3}tr.add td:first-child{color:#2b8a3e;font-weight:600}tr.chg td:first-child{color:#e8590c;font-weight:600}tr.del td:first-child{color:#c92a2a;font-weight:600}
.meta{color:#666;font-size:12px}.new{color:#c92a2a}.res{color:#888;text-decoration:line-through}svg{max-width:100%;height:auto;border:1px solid #ddd}
</style></head><body>
<h1>${htmlEsc(T("パラメータの変更（{a} → {b}）", { a: meta.before, b: meta.after }))}</h1><div class="meta">nac-aci ${htmlEsc(meta.catalog)} / Oh My Params ${htmlEsc(VERSION)}</div>${meta.notice ? `<p class="notice">${htmlEsc(meta.notice)}</p>` : ""}
<h2>${htmlEsc(T("シートごとの変更"))}</h2>${sum.length ? `<table>${th(T("シート"), T("追加"), T("変更"), T("削除"))}${sum.map(([, x]) => `<tr><td>${htmlEsc(x.title)}</td><td>${x.add}</td><td>${x.chg}</td><td>${x.del}</td></tr>`).join("")}</table>` : `<p>${htmlEsc(T("変更はありません。"))}</p>`}
${d.changes.length ? `<h2>${htmlEsc(T("変更の一覧"))}</h2><table>${th(T("種別"), T("シート"), T("行"), T("列"), T("変更前"), T("変更後"))}${d.changes.slice(0, MAX_ROWS).map(row).join("")}</table>${d.changes.length > MAX_ROWS ? `<p>${htmlEsc(T("ほか {n} 件", { n: d.changes.length - MAX_ROWS }))}</p>` : ""}` : ""}
<h2>${htmlEsc(T("確認事項"))}</h2><p>${htmlEsc(T("この変更で増えた指摘 {a} 件・解消した指摘 {r} 件", { a: added.length, r: c.resolved.length }))}</p><ul>
${added.map((x) => `<li class="new">[${LEVEL[x.level]}] ${htmlEsc(x.title)}${(x.newDetail && x.newDetail.length ? x.newDetail : x.detail).slice(0, 10).map((t) => `<br>&nbsp;&nbsp;${htmlEsc(t)}`).join("")}</li>`).join("")}
${c.resolved.map((x) => `<li class="res">[${LEVEL[x.level]}] ${htmlEsc(x.title)}</li>`).join("")}</ul>
${diagrams.length ? `<h2>${htmlEsc(T("論理構成図（緑の枠＝追加、橙の枠＝変更）"))}</h2>${diagrams.map((g) => `<h3>Tenant ${htmlEsc(g.tenant)}</h3>${g.removed.length ? `<p>${htmlEsc(T("削除：{list}", { list: I.list(g.removed) }))}</p>` : ""}${g.svg}`).join("")}` : ""}
</body></html>
`;
}

// ---------- コマンド ----------
async function main() {
  const a = parseArgs(process.argv.slice(2));
  const o = a.opts;
  if (!a.cmd || a.cmd === "help" || o["--help"] || a.cmd === "-h" || a.cmd === "--help") { process.stdout.write(USAGE); return 0; }
  if (a.cmd === "--version" || a.cmd === "version") { process.stdout.write(VERSION + "\n"); return 0; }
  if (!["build", "check", "diff"].includes(a.cmd)) die(`unknown command: ${a.cmd}`);
  if (!a.paths.length) die("give at least one YAML file or folder");
  // 言語：--lang、無ければ環境変数 LANG（ja で始まれば日本語、それ以外は英語）
  I.setLang(o["--lang"] || I.detect(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || ""));
  const afterFiles = filesFromPaths(a.paths);
  const { model, notice } = makeModel(o, afterFiles.filter((f) => !isYaml(f.name) || /(^|\/)defaults\/defaults\.ya?ml$/.test(f.name)).concat(versionHints(a.paths)));
  const after = load(afterFiles, model);
  if (after.errors.length) { process.stderr.write(after.errors.map((e) => `YAML error: ${e}\n`).join("")); return 2; }
  if (!after.files.length) die("no YAML files found");
  const r = build(after, model, o);

  if (a.cmd === "build") {
    const out = o["-o"] || "params.xlsx";
    await writeXlsx(out, r, model, notice, { includeChecks: !!o["--checks"] });
    process.stdout.write(`wrote ${out}: ${r.sheets.filter((s) => s.rows.length).length} sheets, ${r.sheets.reduce((n, s) => n + s.rows.length, 0)} rows\n`);
    return 0;
  }
  if (a.cmd === "check") {
    for (const k of r.checks) process.stdout.write(`[${k.level}] ${k.title}\n${k.detail.map((t) => `    ${t}\n`).join("")}`);
    const lim = rank[o["--fail-on"] || "error"];
    if (lim === undefined) die("--fail-on must be error or warn");
    const bad = r.checks.filter((k) => rank[k.level] >= lim).length;
    process.stdout.write(`${r.checks.length} finding(s), ${bad} at or above ${o["--fail-on"] || "error"}\n`);
    return bad ? 1 : 0;
  }
  // diff
  if (!a.before.length && !o["--before-ref"]) die("diff needs --before <path...> or --before-ref <git-ref>");
  const bfiles = o["--before-ref"] ? filesFromGit(o["--before-ref"], a.paths) : filesFromPaths(a.before);
  const before = load(bfiles, model);
  if (before.errors.length) { process.stderr.write(before.errors.map((e) => `YAML error (before): ${e}\n`).join("")); return 2; }
  const rb = build(before, model, o);
  const rep = diffReport(rb, r, model);
  const meta = { before: o["--before-ref"] || a.before.join(" "), after: a.paths.join(" "), catalog: model.version, notice };
  if (o["--svg-dir"]) {
    fs.mkdirSync(o["--svg-dir"], { recursive: true });
    for (const g of rep.diagrams) if (g.svg) { g.file = path.join(o["--svg-dir"], `tenant-${g.tenant.replace(/[^A-Za-z0-9_.-]/g, "_")}.svg`); fs.writeFileSync(g.file, g.svg); }
  }
  const outFile = o["-o"];
  const text = outFile && /\.html?$/i.test(outFile) ? toHtml(rep, meta) : toMarkdown(rep, meta);
  if (outFile) fs.writeFileSync(outFile, text); else process.stdout.write(text);
  if (o["--xlsx"]) await writeXlsx(o["--xlsx"], r, model, notice, { changes: rep.d.changes });
  if (o["--fail-on-new"]) {
    const lim = rank[o["--fail-on-new"]];
    if (lim === undefined) die("--fail-on-new must be error or warn");
    if (rep.c.checks.some((k) => k.isNew && rank[k.level] >= lim)) return 1;
  }
  return 0;
}

main().then((code) => process.exit(code || 0), (e) => { process.stderr.write(`omp: ${e.stack || e}\n`); process.exit(2); });
