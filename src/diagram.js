/*
 * テナントの論理構成図（VRF → BD → EPG と Contract → External EPG）を SVG で描く。
 * uSeg EPG と ESG は EPG の列に、Subject（Filter・QoS・サービスグラフ）は Contract の箱の中に入れ子で描く
 * （サービスグラフに列を足すと、Contract から External EPG への線がその列の箱の裏を通るため。docs/specs/diagram-more）。
 * DOM を使わない（Node で単体テストできる。Excel 用の PNG もこの SVG から作る）。
 *
 * 配置は自動レイアウトにせず、列を固定する（同じ YAML からは毎回同じ図になり、版どうしを比べられるように）：
 *   VRF | Bridge Domain | EPG | Contract | L3Out / External EPG
 * 線は隣り合う列の間にしか引かない。L3Out と VRF・BD の関係は線ではなく箱の中の文字で示す
 * （線を引くと列をまたいで交差だらけになるため）。
 * BD は担当する EPG の数だけ縦に伸び、VRF はその BD をまとめて囲む。Contract と External EPG は、
 * つながる相手の位置の平均（重心）に置いて、線の交差を減らす。
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const I = typeof require !== "undefined" && typeof module !== "undefined" ? require("./i18n.js") : root.OMP.i18n;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const str = (v) => (v === undefined || v === null ? "" : String(v));

  const UNIT = 44;          // 1 行の高さ
  const BOX_GAP = 8;        // 箱の上下の余白
  const COL_GAP = 84;       // 列の間（線を引く場所）
  const TOP = 86;           // 見出しと凡例の高さ
  const PAD = 16;
  const MAX_W = 300, MIN_W = 120;
  const FONT = 12, SUB = 10.5, LINE = 14;

  // 文字幅の見積もり（DOM で測らない。半角 0.58em・全角 1em）
  const textW = (s, size) => [...str(s)].reduce((w, ch) => w + (ch.charCodeAt(0) > 0xff ? size : size * 0.6), 0);
  const fit = (s, size, w) => {
    s = str(s);
    if (textW(s, size) <= w) return s;
    let out = "";
    for (const ch of s) { if (textW(out + ch + "…", size) > w) break; out += ch; }
    return out + "…";
  };
  const esc = (s) => str(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /**
   * Contract の箱の中に描く Subject の一覧（配置は呼び出し側）。サービスグラフは APIC の構造どおり Subject に付く。
   * 返り値：[{ name, lines, sgs: [{ name, dir, title, lines, flag }] }]
   */
  function contractSubjects(def, t) {
    const filterDefs = new Map(arr(t.filters).filter(isMap).map((f) => [str(f.name), f]));
    const services = isMap(t.services) ? t.services : {};
    const sgDefs = new Map(arr(services.service_graph_templates).filter(isMap).map((g) => [str(g.name), g]));
    const devDefs = new Map(arr(services.l4l7_devices).filter(isMap).map((d) => [str(d.name), d]));
    const DIRS = [["consumer_to_provider", "C→P"], ["provider_to_consumer", "P→C"]];
    const qos = (o) => [o.qos_class ? `QoS ${str(o.qos_class)}` : "", o.target_dscp ? `DSCP ${str(o.target_dscp)}` : ""].filter(Boolean).join(" / ");
    const filterLine = (f) => {
      const name = isMap(f) ? str(f.filter) : str(f);
      const fd = filterDefs.get(name);
      if (!fd) return `▪ ${name} (missing)`;
      const ents = arr(fd.entries).filter(isMap).map(entryText);
      // エントリーは 2 つまで（箱の幅に収めるため）。あとは件数
      return `▪ ${name}${ents.length ? "  " + ents.slice(0, 2).join(", ") + (ents.length > 2 ? ` +${ents.length - 2}` : "") : ""}`;
    };
    const graph = (name, dir) => {
      const sd = sgDefs.get(name);
      const devs = sd ? arr(sd.devices).filter(isMap).map((d) => {
        const dd = devDefs.get(str(d.name));
        return `▸ ${str(d.name)}${dd ? "  " + [dd.type, dd.service_type, dd.function].filter((v) => v !== undefined && v !== null).map(str).join(" / ") : " (missing)"}`;
      }) : [];
      return { name, dir, title: dir ? `SG (${dir}): ${name}` : `SG: ${name}`, lines: (sd && sd.template_type ? [str(sd.template_type)] : []).concat(devs),
        devices: sd ? arr(sd.devices).filter(isMap).map((d) => str(d.name)) : [], flag: sd ? "" : "missing" };
    };
    return (def ? arr(def.subjects).filter(isMap) : []).map((sub) => {
      const dirs = DIRS.filter(([k]) => isMap(sub[k]));
      // 「両方向」を表す属性は無い。方向ごとの設定を持つかで判断する
      const lines = [[dirs.length ? I.t("方向別") : I.t("両方向"), sub.reverse_filter_ports === false ? "" : "reverse ports", qos(sub)].filter(Boolean).join(" · ")];
      const sgs = [];
      for (const f of arr(sub.filters)) lines.push(filterLine(f));
      if (sub.service_graph) sgs.push(graph(str(sub.service_graph), ""));
      for (const [k, d] of dirs) {
        const o = sub[k];
        lines.push(qos(o) ? `${d}  ${qos(o)}` : d);
        for (const f of arr(o.filters)) lines.push("  " + filterLine(f));
        if (o.service_graph) sgs.push(graph(str(o.service_graph), d));
      }
      return { name: str(sub.name), lines, sgs };
    });
  }
  function entryText(e) {
    const port = (a, b) => (a === undefined || a === null ? "" : b === undefined || b === null || str(a) === str(b) ? str(a) : `${str(a)}-${str(b)}`);
    const dst = port(e.destination_from_port, e.destination_to_port);
    return [str(e.protocol || e.ethertype || "any")].concat(dst ? [`dst ${dst}`] : []).join(" ");
  }
  // 入れ子の箱の高さ：見出し + 行 + 中の箱
  const nestH = (lines, inner) => 24 + lines * LINE + inner.reduce((a, h) => a + h + NEST_GAP, 0);
  const NEST = 8, NEST_GAP = 6;

  // 重心の順に並べ、重ならないよう下へずらす
  function spread(items, top, gap) {
    items.sort((a, b) => a.want - b.want || a.order - b.order);
    let y = top;
    for (const it of items) { it.y = Math.max(y, it.want - it.h / 2); y = it.y + it.h + gap; }
    return y;
  }

  /**
   * 配置を計算する。opts: { vrf: VRF 名で絞る }
   * 返り値：{ tenant, nodes: [{id, kind, x, y, w, h, title, lines, flags, ref}], edges: [{from, to, kind}], width, height, vrfs }
   */
  function layoutTenant(apic, tenantName, opts) {
    opts = opts || {};
    const tenants = arr(apic && apic.tenants).filter(isMap);
    const t = tenants.find((x) => str(x.name) === tenantName);
    if (!t) return null;
    const common = tenants.find((x) => x.name === "common") || {};
    const names = (obj, key) => new Set(arr(obj[key]).filter(isMap).map((x) => str(x.name)));
    const vrfDefs = arr(t.vrfs).filter(isMap), bdDefs = arr(t.bridge_domains).filter(isMap);
    const commonVrfs = names(common, "vrfs"), commonBds = names(common, "bridge_domains"), commonCons = names(common, "contracts");
    const localCons = new Map(arr(t.contracts).filter(isMap).map((c) => [str(c.name), c]));
    const imported = new Map(arr(t.imported_contracts).filter(isMap).map((c) => [str(c.name), c]));

    // EPG（AP の順 → EPG の順）。uSeg EPG は BD を持つので EPG と同じ木に入れ、ESG は VRF ごとに BD の段の下に置く
    const epgs = [], esgs = [];
    for (const ap of arr(t.application_profiles).filter(isMap)) {
      for (const e of arr(ap.endpoint_groups).filter(isMap)) epgs.push({ ap: str(ap.name), e, kind: "epg" });
      for (const e of arr(ap.useg_endpoint_groups).filter(isMap)) epgs.push({ ap: str(ap.name), e, kind: "useg" });
      for (const e of arr(ap.endpoint_security_groups).filter(isMap)) esgs.push({ ap: str(ap.name), e, kind: "esg" });
    }
    const EPG_PATH = { epg: "tenants.application_profiles.endpoint_groups", useg: "tenants.application_profiles.useg_endpoint_groups", esg: "tenants.application_profiles.endpoint_security_groups" };

    // VRF → BD → EPG の木。参照先が無いものは仮の箱で補う
    const bdIndex = new Map(bdDefs.map((b) => [str(b.name), b]));
    const vrfGroups = new Map(vrfDefs.map((v) => [str(v.name), { name: str(v.name), def: v, bds: [] }]));
    const bdGroups = new Map();
    const bdGroup = (name) => {
      if (bdGroups.has(name)) return bdGroups.get(name);
      const def = bdIndex.get(name);
      const g = { name, def, epgs: [], flag: def ? "" : commonBds.has(name) ? "common" : "missing" };
      bdGroups.set(name, g);
      const vname = def ? str(def.vrf) : "";
      const vkey = vname || (def ? I.t("(VRF 未指定)") : I.t("(BD の定義なし)"));
      if (!vrfGroups.has(vkey)) vrfGroups.set(vkey, { name: vkey, def: null, bds: [], flag: !vname ? "none" : commonVrfs.has(vname) ? "common" : "missing" });
      vrfGroups.get(vkey).bds.push(g);
      return g;
    };
    for (const b of bdDefs) bdGroup(str(b.name));
    for (const x of epgs) bdGroup(str(x.e.bridge_domain) || I.t("(BD 未指定)")).epgs.push(x);
    for (const x of esgs) {
      const vname = str(x.e.vrf);
      const vkey = vname || I.t("(VRF 未指定)");
      if (!vrfGroups.has(vkey)) vrfGroups.set(vkey, { name: vkey, def: null, bds: [], flag: !vname ? "none" : commonVrfs.has(vname) ? "common" : "missing" });
      const g = vrfGroups.get(vkey);
      (g.esgs = g.esgs || []).push(x);
    }

    let vrfList = [...vrfGroups.values()];
    if (opts.vrf) vrfList = vrfList.filter((v) => v.name === opts.vrf);

    const nodes = [], edges = [];
    const add = (n) => { nodes.push(n); return n; };

    // 列の幅（中身の文字幅から。上限あり）
    const colW = (items) => Math.min(MAX_W, Math.max(MIN_W, ...items.map((s) => textW(s, FONT) + 22)));
    const shownBds = vrfList.flatMap((v) => v.bds);
    const shownEpgs = shownBds.flatMap((b) => b.epgs).concat(vrfList.flatMap((v) => v.esgs || []));
    const subnets = (b) => (b.def ? arr(b.def.subnets).filter(isMap).map((s) => str(s.ip)) : []);

    // EPG の Contract。多くの EPG が使う Contract（Permit_ALL など）は線を引かない：線が束になって図が読めなくなるため、
    // EPG の箱の中に「P: 名前」と書き、Contract の箱には件数を書く
    const KIND = { providers: "provider", consumers: "consumer", imported_consumers: "imported" };
    const rels = []; // { owner: nodeId, contract, kind }
    for (const x of shownEpgs) {
      x.id = `${x.kind}:${x.ap}/${x.e.name}`;
      const c = isMap(x.e.contracts) ? x.e.contracts : {};
      for (const k of Object.keys(KIND)) for (const name of arr(c[k])) rels.push({ owner: x.id, contract: str(name), kind: KIND[k] });
    }
    const HUB = opts.hub || 8;
    const relCount = new Map();
    for (const r of rels) relCount.set(r.contract, (relCount.get(r.contract) || 0) + 1);
    const hub = new Set([...relCount].filter(([, n]) => n > HUB).map(([k]) => k));
    // AP が 1 つだけなら EPG ごとに書かない（図の高さを抑えるため）
    const allEpgs = epgs.concat(esgs);
    const oneAp = new Set(allEpgs.map((x) => x.ap)).size <= 1;
    const SHORT = { provider: "P", consumer: "C", imported: "IC" };
    for (const x of shownEpgs) {
      x.lines = (x.kind === "useg" ? ["uSeg EPG"] : x.kind === "esg" ? ["ESG"] : []).concat(oneAp ? [] : [`AP: ${x.ap}`], x.e.description ? [str(x.e.description)] : []);
      if (x.kind === "esg") {
        const sel = arr(x.e.epg_selectors).filter(isMap).map((s) => str(s.endpoint_group));
        if (sel.length) x.lines.push(`EPG: ${sel.join(", ")}`);
        const others = arr(x.e.tag_selectors).length + arr(x.e.ip_subnet_selectors).length;
        if (others) x.lines.push(`+${others} selectors`);
      }
      const mine = new Map();
      for (const r of rels) if (r.owner === x.id && hub.has(r.contract)) mine.set(r.contract, (mine.get(r.contract) || []).concat(SHORT[r.kind]));
      for (const [name, ks] of mine) x.lines.push(`${[...new Set(ks)].join("·")}: ${name}`);
      x.rows = Math.max(1, Math.ceil((22 + x.lines.length * LINE + BOX_GAP) / UNIT));
    }
    const wV = colW(vrfList.map((v) => v.name));
    const wB = colW(shownBds.flatMap((b) => [b.name].concat(subnets(b))));
    const wE = colW(shownEpgs.flatMap((x) => [str(x.e.name)].concat(x.lines)));
    const x0 = PAD, x1 = x0 + wV + COL_GAP, x2 = x1 + wB + COL_GAP;

    // ---- VRF・BD・EPG：行単位で積む ----
    let y = TOP;
    for (const v of vrfList) {
      const vTop = y;
      for (const b of v.bds) {
        const sn = subnets(b);
        const bLines = Math.min(sn.length, 3) + (sn.length > 3 ? 1 : 0) + (b.def && b.def.l3outs ? 1 : 0);
        const needH = 22 + bLines * LINE;
        const epgRows = b.epgs.reduce((a, x) => a + x.rows, 0);
        const rows = Math.max(1, epgRows, Math.ceil((needH + BOX_GAP) / UNIT));
        const bTop = y, bH = rows * UNIT - BOX_GAP;
        const lines = sn.slice(0, 3).concat(sn.length > 3 ? [`+${sn.length - 3} subnets`] : []);
        if (b.def && b.def.l3outs) lines.push(`L3Out: ${arr(b.def.l3outs).map(str).join(", ")}`);
        const bn = add({ id: `bd:${b.name}`, kind: "bd", x: x1, y: bTop, w: wB, h: bH, title: b.name, lines, flag: b.flag, ref: { path: "tenants.bridge_domains", key: b.name } });
        // EPG は必要な行数ずつ積み、余りは最後の EPG に回す
        let ey = bTop;
        b.epgs.forEach((x, i) => {
          const r = i === b.epgs.length - 1 ? rows - (epgRows - x.rows) : x.rows;
          add({ id: x.id, kind: x.kind, x: x2, y: ey, w: wE, h: r * UNIT - BOX_GAP, title: str(x.e.name), lines: x.lines, ref: { path: EPG_PATH[x.kind], key: str(x.e.name) } });
          edges.push({ from: bn.id, to: x.id, kind: "tree" });
          ey += r * UNIT;
        });
        y += rows * UNIT;
      }
      // ESG は BD を持たないので、BD の列を空けて EPG の列に置く
      for (const x of v.esgs || []) {
        add({ id: x.id, kind: "esg", x: x2, y, w: wE, h: x.rows * UNIT - BOX_GAP, title: str(x.e.name), lines: x.lines, ref: { path: EPG_PATH.esg, key: str(x.e.name) } });
        y += x.rows * UNIT;
      }
      if (!v.bds.length && !(v.esgs || []).length) y += UNIT;
      const vn = add({ id: `vrf:${v.name}`, kind: "vrf", x: x0, y: vTop, w: wV, h: Math.max(UNIT - BOX_GAP, y - vTop - BOX_GAP), title: v.name, lines: vzAny(v.def), flag: v.flag || "", ref: { path: "tenants.vrfs", key: v.name } });
      for (const b of v.bds) edges.push({ from: vn.id, to: `bd:${b.name}`, kind: "tree" });
      y += BOX_GAP * 2;
    }
    const treeBottom = y;
    const center = (n) => n.y + n.h / 2;
    const byId = new Map(nodes.map((n) => [n.id, n]));

    // ---- Contract：つながる EPG の重心に置く ----
    // External EPG の Contract（VRF で絞るときは、その VRF の L3Out だけ）
    const l3outs = arr(t.l3outs).filter(isMap).filter((l) => !opts.vrf || str(l.vrf) === opts.vrf);
    const extRels = [];
    for (const l of l3outs) for (const x of arr(l.external_endpoint_groups).filter(isMap)) {
      const c = isMap(x.contracts) ? x.contracts : {};
      for (const k of ["providers", "consumers", "imported_consumers"]) for (const name of arr(c[k])) extRels.push({ l3out: str(l.name), ext: str(x.name), contract: str(name), kind: k === "providers" ? "provider" : k === "consumers" ? "consumer" : "imported" });
    }
    const conNames = [...new Set(rels.map((r) => r.contract).concat(extRels.map((r) => r.contract)))];
    const x3 = x2 + wE + COL_GAP;
    const conItems = conNames.map((name, order) => {
      const ys = hub.has(name) ? [TOP - 1e6 + order] : rels.filter((r) => r.contract === name).map((r) => center(byId.get(r.owner)));
      const def = localCons.get(name) || imported.get(name);
      const flag = localCons.has(name) ? "" : imported.has(name) ? "imported" : commonCons.has(name) ? "common" : "missing";
      const lines = [];
      if (hub.has(name)) {
        const mine = rels.filter((r) => r.contract === name);
        // 判定は関係の数（＝引くはずだった線の本数）。EPG の数とは別に示す（P と C の両方を使う EPG があるため）
        lines.push(I.t("線 {n} 本を省略（EPG {e}・P {p}・C {c}）", { n: mine.length, e: new Set(mine.map((r) => r.owner)).size, p: mine.filter((r) => r.kind === "provider").length, c: mine.filter((r) => r.kind !== "provider").length }));
      }
      if (def && def.scope) lines.push(`scope: ${def.scope}`);
      // Filter は Subject の箱の中に書く（Contract の箱の要約の行は出さない）
      const subjects = contractSubjects(def, t).map((sb) => {
        const sgs = sb.sgs.map((g) => Object.assign(g, { h: nestH(g.lines.length, []) - 4 }));
        return Object.assign(sb, { h: nestH(sb.lines.length, sgs.map((g) => g.h)) });
      });
      const head = 22 + lines.length * LINE;
      const h = subjects.length ? head + subjects.reduce((a, sb) => a + sb.h + NEST_GAP, 0) + 2 : Math.max(UNIT - BOX_GAP, head);
      return { name, order, want: ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Infinity, h, head, lines, flag, def, subjects };
    });
    // 入れ子の分だけ、中の文字に余白を足して幅を決める（上限も入れ子の分だけ広げる）
    const wC = Math.min(MAX_W + NEST * 4, Math.max(colW(conItems.flatMap((c) => [c.name].concat(c.lines))),
      ...conItems.flatMap((c) => c.subjects.flatMap((sb) => [`Subject: ${sb.name}`].concat(sb.lines).map((l) => textW(l, FONT) + 22 + NEST * 2)
        .concat(sb.sgs.flatMap((g) => [g.title].concat(g.lines).map((l) => textW(l, FONT) + 22 + NEST * 4)))))));
    // EPG とつながらない Contract（External EPG だけ）は最後に
    const fin = conItems.filter((c) => isFinite(c.want)), inf = conItems.filter((c) => !isFinite(c.want));
    let conBottom = spread(fin, TOP, BOX_GAP);
    for (const c of inf) { c.y = conBottom; conBottom += c.h + BOX_GAP; }
    for (const c of conItems) {
      add({ id: `con:${c.name}`, kind: "contract", x: x3, y: c.y, w: wC, h: c.h, title: c.name, lines: c.lines, flag: c.flag, ref: { path: "tenants.contracts", key: c.name } });
      let sy = c.y + c.head;
      for (const sb of c.subjects) {
        add({ id: `sub:${c.name}/${sb.name}`, kind: "subject", x: x3 + NEST, y: sy, w: wC - NEST * 2, h: sb.h, title: `Subject: ${sb.name}`, lines: sb.lines, ref: { path: "tenants.contracts.subjects", key: sb.name } });
        let gy = sy + 24 + sb.lines.length * LINE;
        for (const g of sb.sgs) {
          // 比較の印：テンプレートの行（sgt:）か、使うデバイスの行（dev:）が変わったら、この箱に付ける
          add({ id: `sg:${c.name}/${sb.name}/${g.dir ? g.dir + "/" : ""}${g.name}`, kind: "sg", x: x3 + NEST * 2, y: gy, w: wC - NEST * 4, h: g.h, title: g.title, lines: g.lines, flag: g.flag,
            ref: { path: "tenants.services.service_graph_templates", key: g.name }, markIds: [`sgt:${g.name}`].concat(g.devices.map((d) => `dev:${d}`)) });
          gy += g.h + NEST_GAP;
        }
        sy += sb.h + NEST_GAP;
      }
    }
    for (const r of rels) if (!hub.has(r.contract)) edges.push({ from: r.owner, to: `con:${r.contract}`, kind: r.kind });

    // ---- L3Out / External EPG：つながる Contract の重心に、L3Out ごとにまとめて置く ----
    const x4 = x3 + wC + COL_GAP;
    const wL = colW(l3outs.flatMap((l) => [str(l.name)].concat(arr(l.external_endpoint_groups).filter(isMap).map((x) => str(x.name)))));
    const conCenter = new Map(nodes.filter((n) => n.kind === "contract").map((n) => [n.title, center(n)]));
    const groups = l3outs.map((l, order) => {
      const exts = arr(l.external_endpoint_groups).filter(isMap).map((x) => {
        const subs = arr(x.subnets).filter(isMap).map((s) => str(s.prefix));
        const lines = subs.slice(0, 2).concat(subs.length > 2 ? [`+${subs.length - 2} subnets`] : []);
        return { name: str(x.name), lines, h: Math.max(UNIT - BOX_GAP - 6, 20 + lines.length * LINE) };
      });
      const ys = extRels.filter((r) => r.l3out === str(l.name)).map((r) => conCenter.get(r.contract)).filter((v) => v !== undefined);
      const head = 22 + LINE;
      const h = head + exts.reduce((a, e) => a + e.h + 6, 0) + 6;
      return { l, exts, head, h, order, want: ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Infinity };
    });
    const gfin = groups.filter((g) => isFinite(g.want)), ginf = groups.filter((g) => !isFinite(g.want));
    let lBottom = spread(gfin, TOP, BOX_GAP * 2);
    for (const g of ginf) { g.y = lBottom; lBottom += g.h + BOX_GAP * 2; }
    for (const g of groups) {
      const name = str(g.l.name);
      add({ id: `l3out:${name}`, kind: "l3out", x: x4, y: g.y, w: wL + 16, h: g.h, title: name, lines: [`VRF: ${str(g.l.vrf)}${g.l.domain ? ` / ${g.l.domain}` : ""}`], ref: { path: "tenants.l3outs", key: name } });
      let yy = g.y + g.head + 4;
      for (const e of g.exts) {
        add({ id: `ext:${name}/${e.name}`, kind: "ext", x: x4 + 8, y: yy, w: wL, h: e.h, title: e.name, lines: e.lines, ref: { path: "tenants.l3outs.external_endpoint_groups", key: e.name } });
        yy += e.h + 6;
      }
    }
    for (const r of extRels) edges.push({ from: `con:${r.contract}`, to: `ext:${r.l3out}/${r.ext}`, kind: r.kind, rev: true });

    const width = (groups.length ? x4 + wL + 16 : conItems.length ? x3 + wC : x2 + wE) + PAD;
    const height = Math.max(treeBottom, conBottom, lBottom) + PAD;
    return {
      tenant: tenantName, vrf: opts.vrf || "", singleAp: oneAp && epgs.length ? epgs[0].ap : "", nodes, edges, width, height, columns: [
        { x: x0, w: wV, label: "VRF" }, { x: x1, w: wB, label: "Bridge Domain" }, { x: x2, w: wE, label: "EPG" },
        { x: x3, w: wC, label: "Contract", hide: !conItems.length }, { x: x4, w: wL + 16, label: "L3Out / External EPG", hide: !groups.length },
      ],
      vrfs: [...vrfGroups.keys()],
    };

    function vzAny(def) {
      if (!def || !isMap(def.contracts)) return [];
      const c = def.contracts, out = [];
      if (arr(c.providers).length) out.push(`vzAny P: ${arr(c.providers).join(", ")}`);
      if (arr(c.consumers).length) out.push(`vzAny C: ${arr(c.consumers).join(", ")}`);
      return out;
    }
  }

  // 配色は呼び出し側から渡す（画面はテーマの色、Excel 用は白地の色）
  const LIGHT = {
    bg: "#ffffff", ink: "#1f2933", sub: "#5f6b7a", line: "#9aa5b1", head: "#52606d",
    vrf: "#eef2f7", bd: "#f4f7fb", epg: "#ffffff", contract: "#fff8e6", l3out: "#f3f0fa", ext: "#ffffff",
    useg: "#f3faf4", esg: "#fdf2f8", subject: "#fffdf7", sg: "#eaf6f6",
    border: "#7b8794", provider: "#1f6feb", consumer: "#d9480f", imported: "#7b8794", missing: "#c92a2a",
  };

  function renderSvg(L, pal, opts) {
    pal = Object.assign({}, LIGHT, pal || {});
    opts = opts || {};
    const font = opts.font || "'Segoe UI', 'Meiryo UI', 'Hiragino Sans', sans-serif";
    const byId = new Map(L.nodes.map((n) => [n.id, n]));
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(L.width)}" height="${Math.ceil(L.height)}" viewBox="0 0 ${Math.ceil(L.width)} ${Math.ceil(L.height)}" font-family="${esc(font)}" role="img" aria-label="${esc(I.t("Tenant {t} の論理構成図", { t: L.tenant }))}">`);
    out.push(`<rect width="100%" height="100%" fill="${pal.bg}"/>`);
    out.push(`<text x="${PAD}" y="24" font-size="15" font-weight="700" fill="${pal.ink}">Tenant: ${esc(L.tenant)}${L.vrf ? `  /  VRF: ${esc(L.vrf)}` : ""}${L.singleAp ? `  /  AP: ${esc(L.singleAp)}` : ""}</text>`);
    // 凡例
    const lg = [["provider", "Provider", ""], ["consumer", "Consumer", "6 4"], ["imported", "Imported consumer", "2 3"]];
    let lx = PAD;
    for (const [k, label, dash] of lg) {
      out.push(`<line x1="${lx}" y1="44" x2="${lx + 26}" y2="44" stroke="${pal[k]}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
      out.push(`<text x="${lx + 32}" y="48" font-size="${SUB}" fill="${pal.sub}">${label}</text>`);
      lx += 40 + textW(label, SUB) + 18;
    }
    out.push(`<text x="${lx}" y="48" font-size="${SUB}" fill="${pal.sub}">${esc(I.t("点線の箱：このテナントに定義が無い（common / imported / 未定義）"))}</text>`);
    for (const c of L.columns) if (!c.hide) out.push(`<text x="${c.x}" y="${TOP - 12}" font-size="${SUB}" font-weight="700" fill="${pal.head}" letter-spacing=".04em">${esc(c.label.toUpperCase())}</text>`);

    // 線（箱の下に描く）
    for (const e of L.edges) {
      const a = byId.get(e.from), b = byId.get(e.to);
      if (!a || !b) continue;
      const x1 = a.x + a.w, y1 = e.kind === "tree" && a.kind === "vrf" ? b.y + b.h / 2 : a.y + a.h / 2;
      const x2 = b.x, y2 = b.y + b.h / 2;
      if (e.kind === "tree") {
        out.push(a.kind === "vrf"
          ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pal.line}" stroke-width="1.2"/>`
          : `<path d="M${x1},${y1} C${x1 + COL_GAP / 2},${y1} ${x2 - COL_GAP / 2},${y2} ${x2},${y2}" fill="none" stroke="${pal.line}" stroke-width="1.2"/>`);
        continue;
      }
      const dash = e.kind === "consumer" ? ` stroke-dasharray="6 4"` : e.kind === "imported" ? ` stroke-dasharray="2 3"` : "";
      out.push(`<path d="M${x1},${y1} C${x1 + COL_GAP / 2},${y1} ${x2 - COL_GAP / 2},${y2} ${x2},${y2}" fill="none" stroke="${pal[e.kind]}" stroke-width="1.6"${dash} opacity=".9"/>`);
      // EPG / External EPG 側の端に P・C を付ける
      const [lxp, lyp, anchor] = e.rev ? [x2 - 12, y2 - 4, "end"] : [x1 + 6, y1 - 4, "start"];
      out.push(`<text x="${lxp}" y="${lyp}" font-size="9.5" font-weight="700" fill="${pal[e.kind]}" text-anchor="${anchor}">${e.kind === "provider" ? "P" : e.kind === "consumer" ? "C" : "IC"}</text>`);
    }
    // 箱
    const marks = opts.marks || {};
    for (const n of L.nodes) {
      const dashed = n.flag ? ` stroke-dasharray="4 3"` : "";
      // 比較の印：追加は緑、変更は橙の太枠
      const mark = markOf(n, marks);
      const stroke = mark === "add" ? "#2b8a3e" : mark === "chg" ? "#e8590c" : n.flag === "missing" ? pal.missing : pal.border;
      const ref = n.ref ? ` data-path="${esc(n.ref.path)}" data-key="${esc(n.ref.key)}"` : "";
      out.push(`<g class="node ${n.kind}"${ref}><title>${esc(n.title)}${n.lines.length ? "\n" + n.lines.map(esc).join("\n") : ""}${n.flag ? `\n(${n.flag})` : ""}</title>`);
      out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="4" fill="${pal[n.kind]}" stroke="${stroke}" stroke-width="${mark ? 2.6 : 1}"${dashed}/>`);
      const tx = n.x + 9;
      let ty = n.y + 17;
      out.push(`<text x="${tx}" y="${ty}" font-size="${FONT}" font-weight="600" fill="${n.flag === "missing" ? pal.missing : pal.ink}">${esc(fit(n.title + (n.flag && n.flag !== "none" ? ` (${n.flag})` : ""), FONT, n.w - 16))}</text>`);
      for (const l of n.lines) {
        ty += LINE;
        if (ty > n.y + n.h - 3) break;
        // 字下げと区切りの空白（方向別の Filter の行など）を詰めない
        const keep = /\s\s/.test(l) ? ` xml:space="preserve" style="white-space:pre"` : "";
        out.push(`<text x="${tx}" y="${ty}" font-size="${SUB}" fill="${pal.sub}"${keep}>${esc(fit(l, SUB, n.w - 16))}</text>`);
      }
      out.push(`</g>`);
    }
    out.push(`</svg>`);
    return out.join("\n");
  }

  // 箱の比較の印。markIds（サービスグラフ）は、先頭が箱そのもの、残りは中で使うもの（変わったら「変更」）
  function markOf(n, marks) {
    if (marks[n.id]) return marks[n.id];
    if (!n.markIds) return undefined;
    return marks[n.markIds[0]] || (n.markIds.slice(1).some((id) => marks[id]) ? "chg" : undefined);
  }

  // 画面の状況の行に出す EPG の数。uSeg EPG と ESG は、あるときだけ内訳を添える（使わないテナントの表示を変えないため）
  function epgCount(L) {
    const n = (k) => L.nodes.filter((x) => x.kind === k).length;
    const more = [["uSeg", n("useg")], ["ESG", n("esg")]].filter(([, c]) => c).map(([k, c]) => `${k} ${c}`);
    return `${n("epg")}${more.length ? ` (${more.join(", ")})` : ""}`;
  }

  const api = { layoutTenant, renderSvg, epgCount, LIGHT };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).diagram = api;
})(typeof window !== "undefined" ? window : globalThis);
