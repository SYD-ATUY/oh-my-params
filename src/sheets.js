// @ts-check
/*
 * 結合済みのデータから、カタログに沿ってシートを組み立てる。
 *
 * 方針：
 *  - オブジェクトのリスト 1 つにつき 1 シート。親のキーを先頭の列に置く。
 *  - 入れ子の map は ospf.area のように列に平らにする。入れ子のリストは子シートにする。
 *  - リストの外にある設定値（fabric_policies.fabric_bgp_as など）は、グループごとの Settings シートに Path / Value で出す。
 *  - YAML で省略された属性は既定値で埋め、既定値由来であることをセルに残す。
 *  - カタログに無い属性もデータにあれば必ず出す（値が黙って消えないように）。
 */
(function (root) {
  "use strict";
  /** @typedef {import("../types/omp").Cell} Cell */
  /** @typedef {import("../types/omp").Row} Row */
  /** @typedef {import("../types/omp").Column} Column */
  /** @typedef {import("../types/omp").Sheet} Sheet */
  /** @typedef {import("../types/omp").SheetDraft} SheetDraft */
  /** @typedef {import("../types/omp").UnknownAttr} UnknownAttr */
  /** @typedef {import("../types/omp").DefaultValue} DefaultValue */
  /** @typedef {import("../types/omp").DefaultSource} DefaultSource */
  /** @typedef {import("../types/omp").YamlMap} YamlMap */
  /** @typedef {import("../types/omp").Origin} Origin */
  // ほかのモジュールの読み込みには型を付けない（model.js と同じ。受け渡すデータの形は types/omp.d.ts）
  /** @type {any} */
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : (root.OMP || {}).nac;
  /** @type {(v: unknown) => v is YamlMap} */
  const isMap = N.isMap;
  /** @type {(v: unknown) => boolean} */
  const isTag = N.isTag;

  const MASK = "********";
  // 伏せたセルに、比べるための元の値を持たせる（AC-5-6：秘密の値だけの変更も差分に出すため）。
  // 列挙されない属性なので、Object.assign・スプレッド・JSON・Excel の書き出し（v を使う）には乗らない
  /** @type {(v: unknown, isDefault: boolean) => Cell} */
  const masked = (v, isDefault) => Object.defineProperty({ v: Array.isArray(v) ? v.map((x) => (isTag(x) ? String(x) : MASK)).join("\n") : MASK, d: !!isDefault, s: true }, "cmp", { value: JSON.stringify(v), enumerable: false });
  /** @type {Record<string, string>} */
  const ACRONYMS = {
    l3out: "L3Out", l3outs: "L3Outs", epg: "EPG", epgs: "EPGs", bd: "BD", vrf: "VRF", vrfs: "VRFs", aaep: "AAEP", aaeps: "AAEPs", bgp: "BGP", ospf: "OSPF",
    eigrp: "EIGRP", ip: "IP", ipv4: "IPv4", ipv6: "IPv6", vpc: "vPC", snmp: "SNMP", ntp: "NTP", dns: "DNS", ptp: "PTP", mcp: "MCP", cdp: "CDP", lldp: "LLDP",
    stp: "STP", vlan: "VLAN", vlans: "VLANs", vmm: "VMM", vmware: "VMware", qos: "QoS", dhcp: "DHCP", igmp: "IGMP", pim: "PIM", nd: "ND", ra: "RA", bfd: "BFD", hsrp: "HSRP", sla: "SLA",
    mpls: "MPLS", sr: "SR", vxlan: "VXLAN", span: "SPAN", vspan: "VSPAN", aaa: "AAA", ldap: "LDAP", tacacs: "TACACS+", radius: "RADIUS", oob: "OOB", inb: "INB",
    mgmt: "Mgmt", fex: "FEX", tep: "TEP", isis: "IS-IS", macsec: "MACsec", ep: "EP", l4l7: "L4-L7", l2: "L2", l3: "L3", mtu: "MTU", rr: "RR", ext: "Ext",
    id: "ID", apic: "APIC", coop: "COOP", gipo: "GIPo", dscp: "DSCP", esg: "ESG", useg: "uSeg", tcp: "TCP", udp: "UDP", mac: "MAC", rp: "RP", rps: "RPs",
  };
  /** @type {(s: string) => string} */
  const singular = (s) => (/ies$/.test(s) ? s.slice(0, -3) + "y" : /(ss|us)$/.test(s) ? s : /s$/.test(s) ? s.slice(0, -1) : s);
  /** @type {(seg: string) => string} */
  const human = (seg) => seg.split("_").map((w) => ACRONYMS[w] || (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
  /** @type {(path: string) => string} */
  const titleOf = (path) => {
    const segs = path.split(".");
    const rel = segs.length > 1 ? segs.slice(1) : segs;
    return rel.map((s) => human(singular(s))).join(" / ");
  };
  const ctxHeader = (path) => singular(path.split(".").pop());

  /**
   * 値を表示用の文字列にする。値は YAML の表記のまま（true/false などを言い換えない）
   * @param {unknown} v
   * @returns {string}
   */
  function show(v) {
    if (v === undefined || v === null) return "";
    if (isTag(v)) return String(v);
    if (Array.isArray(v)) return v.map(show).join("\n");
    if (isMap(v)) return "{" + Object.entries(v).map(([k, x]) => `${k}: ${show(x)}`).join(", ") + "}";
    return String(v);
  }
  const isNum = (v) => typeof v === "number" && isFinite(v);

  /**
   * @param {unknown} apic 結合済みの apic:
   * @param {any} model src/model.js の Model
   * @param {unknown} userDefaults defaults.nac.yaml の defaults:
   * @param {{ mask?: boolean, defaultColumns?: boolean }} [options]
   * @returns {{ sheets: Sheet[], unknown: UnknownAttr[] }}
   */
  function buildSheets(apic, model, userDefaults, options) {
    const opts = Object.assign({ mask: true, defaultColumns: true }, options || {});
    /** @type {Map<string, SheetDraft>} */
    const sheets = new Map();
    /** @type {UnknownAttr[]} */
    const unknown = []; // カタログに無い属性 { path, attr, where }
    const unknownSeen = new Set();

    // Settings の行は、属性のパスで置き場所が決まらなければ親の map のパスで決める
    const placeOf = (path, parent) => { const p = model.place(path); return p.tab === "other" && parent !== undefined ? model.place(parent) : p; };
    /** @param {string} path @param {string} [kind] @param {string} [parent] @returns {SheetDraft} */
    function sheetFor(path, kind, parent) {
      const pl = kind === "settings" ? placeOf(path, parent) : model.place(path);
      const id = kind === "settings" ? `settings:${pl.tab}/${pl.group}` : path;
      const had = sheets.get(id);
      if (had) return had;
      /** @type {SheetDraft} */
      const s = {
        id, path: kind === "settings" ? "" : path, kind: kind || "list",
        tab: pl.tab, tabLabel: pl.tabLabel, group: pl.group, groupLabel: pl.groupLabel,
        title: kind === "settings" ? (/Settings$/.test(pl.groupLabel) ? pl.groupLabel : `${pl.groupLabel} Settings`) : titleOf(path),
        ctx: [], explicit: [], dflt: [], rows: [],
      };
      sheets.set(id, s);
      return s;
    }

    const noteUnknown = (path, attr, where) => {
      if (model.node(path) === undefined) return; // カタログに無い親：親の側で報告済み
      const k = `${path}|${attr}`;
      if (unknownSeen.has(k)) return;
      unknownSeen.add(k);
      unknown.push({ path, attr, where });
    };
    const known = (path, attr) => {
      const n = model.node(path);
      if (!n) return true;
      const child = path ? `${path}.${attr}` : attr;
      // nac-aci が YAML から読まない属性（カタログの unread。要件 11 節）は、書いてあっても使われないので「無い属性」として扱う
      return (attr in n.attrs && !n.attrs[attr].unread) || model.node(child) !== undefined;
    };

    /**
     * src：既定値の出どころ（model.defaultOf の src。user＝defaults.nac.yaml、modfile＝モジュールの defaults.yaml、module＝同梱のカタログ）
     * @param {string} path @param {string} attr @param {unknown} v @param {boolean} isDefault @param {DefaultSource} [src]
     * @returns {Cell}
     */
    function cellOf(path, attr, v, isDefault, src) {
      /** @type {Cell} */
      let c;
      if (opts.mask && model.isSecret(path, attr) && v !== undefined && v !== null && v !== "" && !isTag(v)) {
        // タグ（!env など）は値ではなく参照なので伏せない
        c = masked(v, isDefault);
      } else {
        c = { v: show(v), d: !!isDefault };
        if (isNum(v)) c.n = true;
        if (isTag(v)) c.t = true;
      }
      if (isDefault && src) c.src = src;
      return c;
    }
    /**
     * 既定値のセル。inh：別の要素の値が先に使われる（先に使われる値の説明）、cond：使われるかが条件の値（タグ）で分からない
     * @param {string} path @param {string} attr @param {DefaultValue} d @param {boolean | null} met
     * @returns {Cell}
     */
    function defaultCell(path, attr, d, met) {
      const c = cellOf(path, attr, d.v, true, d.src);
      const inh = model.inheritedFrom(path, attr);
      if (inh) c.inh = inh;
      if (met === null) c.cond = true;
      return c;
    }

    /**
     * 入れ子の map を列に平らにする。mapPath はその map のデータモデル上のパス
     * @param {YamlMap} obj @param {string} mapPath @param {string} prefix @param {Map<string, Cell>} row @param {SheetDraft} s
     * @param {Array<{ h: string, v: string }>} ctx @param {string} where @param {YamlMap} [itemForDefaults]
     */
    function flatten(obj, mapPath, prefix, row, s, ctx, where, itemForDefaults) {
      for (const [k, v] of Object.entries(obj)) {
        if (v === null || v === undefined) continue;
        const col = prefix + k, child = mapPath ? `${mapPath}.${k}` : k;
        if (!known(mapPath, k)) noteUnknown(mapPath, k, where);
        if (Array.isArray(v) && v.some(isMap)) {
          walkList(child, v, ctx, `${where}.${k}`);
          put(s, row, `${col} (#)`, { v: String(v.length), n: true, d: false, child });
        } else if (isMap(v)) {
          flatten(v, child, col + ".", row, s, ctx, `${where}.${k}`, v);
        } else {
          put(s, row, col, cellOf(mapPath, k, v, false));
        }
      }
      // 省略された属性の既定値（map が書かれているときだけ）
      for (const [a, meta] of Object.entries(model.attrs(mapPath))) {
        if (a === "name_suffix" || obj[a] !== undefined || meta.list || meta.unread || model.ignored(mapPath, a)) continue;
        if (model.node(mapPath ? `${mapPath}.${a}` : a)) continue;
        if (model.defaultNotApplicable(mapPath, a, itemForDefaults || obj)) continue;
        // 同じ要素のほかの値によって使われない既定値は出さない（判断できない null のときは出す）
        const met = model.defaultConditionMet(mapPath, a, itemForDefaults || obj, userDefaults);
        if (met === false) continue;
        const d = model.defaultOf(mapPath, a, userDefaults);
        if (d && opts.defaultColumns) put(s, row, prefix + a, defaultCell(mapPath, a, d, met), true);
      }
    }

    /** @param {SheetDraft} s @param {Map<string, Cell>} row @param {string} col @param {Cell} cell @param {boolean} [isDefault] */
    function put(s, row, col, cell, isDefault) {
      if (!row.has(col)) {
        if (isDefault) { if (!s.dflt.includes(col) && !s.explicit.includes(col)) s.dflt.push(col); }
        else if (!s.explicit.includes(col)) { s.explicit.push(col); const i = s.dflt.indexOf(col); if (i >= 0) s.dflt.splice(i, 1); }
      }
      row.set(col, cell);
    }

    /** @param {string} path @param {unknown[]} list @param {Array<{ h: string, v: string }>} ctx @param {string} where */
    function walkList(path, list, ctx, where) {
      const s = sheetFor(path);
      if (!s.ctx.length && ctx.length) s.ctx = ctx.map((c) => c.h);
      const suffix = model.nameSuffix(path, userDefaults);
      list.forEach((item, i) => {
        /** @type {Map<string, Cell>} */
        const row = new Map();
        // rid：行の識別子（親のキー＋要素のキー）。変更前後の比較で行を対応付けるのに使う
        if (!isMap(item)) { put(s, row, "value", cellOf(path, "value", item, false)); s.rows.push({ ctx: ctx.map((c) => c.v), row, rid: ctx.map((c) => c.v).concat([String(item)]).join("\u001f") }); return; }
        /** @type {string} */
        const label = model.label(path, item, i);
        const here = `${where}[${label}]`;
        const childCtx = ctx.concat([{ h: ctxHeader(path), v: label }]);
        // 先にキー列を作る（列の並びをキー → name → YAML の順にするため）
        for (const k of (model.keyOf(path) || []).concat(["name"])) if (item[k] !== undefined && item[k] !== null) put(s, row, k, cellOf(path, k, item[k], false));
        if (suffix && item.name !== undefined) put(s, row, "name (APIC)", { v: String(item.name) + suffix, d: false });
        flattenItem(item, path, row, s, childCtx, here);
        s.rows.push({ ctx: ctx.map((c) => c.v), row, rid: ctx.map((c) => c.v).concat([label]).join("\u001f"), src: item });
      });
    }
    /** @type {(item: YamlMap, path: string, row: Map<string, Cell>, s: SheetDraft, ctx: Array<{ h: string, v: string }>, where: string) => void} */
    const flattenItem = (item, path, row, s, ctx, where) => flatten(item, path, "", row, s, ctx, where, item);

    /**
     * リストの外の map：設定値は Settings シートへ、リストは各シートへ
     * @param {YamlMap} obj @param {string} path @param {string} where @param {boolean} showDefaults
     */
    function walkMap(obj, path, where, showDefaults) {
      for (const [k, v] of Object.entries(obj)) {
        if (v === null || v === undefined) continue;
        const child = path ? `${path}.${k}` : k;
        if (!known(path, k)) noteUnknown(path, k, where || "apic");
        if (Array.isArray(v) && v.some(isMap)) walkList(child, v, [], `${where ? where + "." : ""}${k}`);
        // 既定値は 2 階層目以降の map だけ補う（fabric_policies 直下などは、書いていない領域の既定値まで並んでしまうため）
        else if (isMap(v)) walkMap(v, child, `${where ? where + "." : ""}${k}`, path !== "");
        else settingRow(path, k, cellOf(path, k, v, false), obj);
      }
      if (!showDefaults) return;
      for (const [a, meta] of Object.entries(model.attrs(path))) {
        if (a === "name_suffix" || obj[a] !== undefined || meta.list || meta.unread || model.node(path ? `${path}.${a}` : a)) continue;
        const met = model.defaultConditionMet(path, a, obj, userDefaults);
        if (met === false) continue;
        const d = model.defaultOf(path, a, userDefaults);
        if (d && opts.defaultColumns) settingRow(path, a, defaultCell(path, a, d, met));
      }
    }
    /** @param {string} path @param {string} attr @param {Cell} cell @param {YamlMap} [obj] */
    function settingRow(path, attr, cell, obj) {
      const full = path ? `${path}.${attr}` : attr;
      const s = sheetFor(full, "settings", path);
      s.ctx = ["path"];
      const row = new Map([["value", cell]]);
      if (!s.explicit.includes("value")) s.explicit.push("value");
      s.rows.push({ ctx: [full], row, rid: full, src: obj, srcKey: attr });
    }

    walkMap(isMap(apic) ? apic : {}, "", "", false);

    // 仕上げ：列を確定して 2 次元の表にする。組み立て中の形（SheetDraft）を、その場で Sheet に作り替える
    /** @type {Sheet[]} */
    const out = [];
    for (const draft of sheets.values()) {
      const s = /** @type {any} */ (draft);
      const cols = s.explicit.concat(opts.defaultColumns ? s.dflt : []);
      s.columns = s.ctx.map((h) => ({ h, ctx: true })).concat(cols.map((h) => ({ h })));
      s.rows = s.rows.map((r) => {
        /** @type {Row} */
        const a = r.ctx.map((v) => ({ v: String(v), d: false, k: true })).concat(cols.map((c) => r.row.get(c) || { v: "", d: false }));
        a.rid = r.rid;
        // 出どころを引くための元の map（列挙されないプロパティにして、表の中身や比較には影響させない）
        if (r.src) Object.defineProperty(a, "src", { value: { obj: r.src, key: r.srcKey }, enumerable: false });
        return a;
      });
      delete s.explicit; delete s.dflt;
      if (s.kind === "list") s.apic = model.apicClasses(s.path);
      out.push(s);
    }
    // 同じタブで、別の最上位区分の下に同じ見出しが現れるときは、最上位の区分名を前に付ける
    // （node_policies.nodes と interface_policies.nodes は、どちらも Node になってしまうため。子のシートにも付ける）
    /** @type {Map<string, Set<string>>} */
    const roots = new Map(); // tab|最初の見出し -> Set(最上位区分)
    /** @type {(s: Sheet) => string[]} */
    const rel = (s) => s.path.split(".");
    for (const s of out) if (s.kind === "list" && s.path.includes(".")) {
      const k = `${s.tab}|${rel(s)[1]}`;
      const set = roots.get(k) || new Set();
      set.add(rel(s)[0]);
      roots.set(k, set);
    }
    for (const s of out) if (s.kind === "list" && s.path.includes(".") && (roots.get(`${s.tab}|${rel(s)[1]}`) || new Set()).size > 1) s.title = `${human(singular(rel(s)[0]))} / ${s.title}`;
    // 並び：overrides の tabs / groups の順 → 生成順
    /** @type {string[]} */
    const order = [];
    for (const t of model.ov.tabs || []) for (const g of t.groups || []) order.push(`${t.id}/${g.id}`);
    /** @type {(s: Sheet) => number} */
    const pos = (s) => { const i = order.indexOf(`${s.tab}/${s.group}`); return i < 0 ? order.length : i; };
    // グループ内は Settings → overrides の match の順 → 生成順（YAML の階層順）
    // 並べ替えのための一時的な番号（_i・_o）は、並べ替えの後に消す
    const tmp = /** @type {Array<Sheet & { _i: number, _o: number }>} */ (out);
    tmp.forEach((s, i) => { s._i = i; s._o = s.kind === "settings" ? -1 : model.place(s.path).order; });
    tmp.sort((a, b) => pos(a) - pos(b) || a._o - b._o || a._i - b._i);
    tmp.forEach((s) => { delete (/** @type {any} */ (s))._i; delete (/** @type {any} */ (s))._o; });
    return { sheets: out, unknown };
  }

  // 補助シート：利用者の defaults.nac.yaml と、apic 以外の最上位キー
  /**
   * 表の行と列から、その値の出どころ（[{source, line}]）を返す。既定値・件数の列は []
   * @param {Row | undefined} row
   * @param {string} col
   * @returns {Origin[]}
   */
  function originOfCell(row, col) {
    if (!row || !row.src) return [];
    if (row.src.key) return N.originOf(row.src.obj, row.src.key);
    const segs = String(col).replace(/ \(#\)$/, "").split(".");
    /** @type {unknown} */
    let m = row.src.obj;
    for (const k of segs.slice(0, -1)) { m = isMap(m) ? m[k] : undefined; }
    return N.originOf(m, segs[segs.length - 1]);
  }

  // 行の中の「名前:」（ブロックの書き方の 1 つ、フローの書き方 { a: 1, b: 2 } の各属性）
  const LINE_KEY_RE = /(?:^|[\s{,-])([A-Za-z0-9_]+)\s*:(?=\s|$)/g;

  /**
   * 値の出どころの各行：[{ source, line, text }]。行を示さないときは text の代わりに hidden: true。
   * 伏せ字のときは、押したセルではなく、示そうとする行の中身で決める。{ ip: …, remote_as: …, password: … } の
   * remote_as を押しても password が見えないように。属性名を読み取れない行（リストの値だけの行など）は、
   * 秘密が無いと言い切れないので示さない。
   * @param {Sheet} sheet
   * @param {Row} row
   * @param {string} col
   * @param {Array<{ name: string, text: string }>} sources
   * @param {any} model
   * @param {{ mask?: boolean }} [opts]
   * @returns {Array<{ source: string | undefined, line: number | undefined, text?: string, hidden?: boolean }>}
   */
  function provenanceLines(sheet, row, col, sources, model, opts) {
    const mask = !opts || opts.mask !== false;
    const ci = sheet.columns.findIndex((c) => c.h === col);
    const cellSecret = ci >= 0 && row[ci] && row[ci].s;
    // 行の属性が属する map のパス。設定のシートは行の rid（fabric_policies.ntp.x）から
    const segs = String(col).replace(/ \(#\)$/, "").split(".");
    const mapPath = sheet.kind === "settings" ? String(row.rid || "").split(".").slice(0, -1).join(".") : [sheet.path, ...segs.slice(0, -1)].filter(Boolean).join(".");
    // overrides の paths で秘密にした属性（communities など）は、パスの最後の名前でも秘密とみなす。
    // name だけは多くのリストのキーなので、パスで判定する（SNMP のコミュニティ名など）
    /** @type {Set<string>} */
    const tails = new Set([...model.secretPaths].map((p) => p.split(".").pop()).filter((k) => k !== "name"));
    /** @type {(k: string) => boolean} */
    const secretKey = (k) => model.isSecret(mapPath, k) || tails.has(k);
    return originOfCell(row, col).map((o) => {
      const f = sources.find((x) => x.name === o.source);
      const text = f && o.line ? String(f.text).split(/\r?\n/)[o.line - 1] : undefined;
      if (text === undefined) return { source: o.source, line: o.line };
      const keys = [...text.matchAll(LINE_KEY_RE)].map((m) => m[1]);
      if (mask && (cellSecret || !keys.length || keys.some(secretKey))) return { source: o.source, line: o.line, hidden: true };
      return { source: o.source, line: o.line, text: text.trim().slice(0, 120) };
    });
  }

  /**
   * 補助シート：利用者の defaults.nac.yaml と、apic 以外の最上位キー
   * @param {unknown} userDefaults @param {unknown} other @param {{ mask?: boolean }} [opts] @param {any} [model]
   * @returns {Sheet[]}
   */
  function auxSheets(userDefaults, other, opts, model) {
    /** @type {Sheet[]} */
    const out = [];
    /** @type {(v: unknown, path: string, push: (p: string, v: unknown) => void) => void} */
    const leafRows = (v, path, push) => {
      if (Array.isArray(v)) { if (!v.length) push(path, "[]"); v.forEach((x, i) => leafRows(x, `${path}[${isMap(x) && x.name !== undefined ? x.name : i}]`, push)); }
      else if (isMap(v)) { const ks = Object.keys(v); if (!ks.length) push(path, "{}"); ks.forEach((k) => leafRows(v[k], path ? `${path}.${k}` : k, push)); }
      else push(path, v);
    };
    /** @type {(id: string, title: string, obj: YamlMap, prefix: string) => void} */
    const mk = (id, title, obj, prefix) => {
      /** @type {Row[]} */
      const rows = [];
      leafRows(obj, prefix, (p, v) => {
        const attr = /** @type {string} */ (p.split(".").pop());
        const secret = opts && opts.mask && model && model.isSecret("", attr.replace(/\[.*$/, "")) && v !== "" && !isTag(v);
        /** @type {Row} */
        const r = [{ v: p, d: false, k: true }, secret ? masked(v, false) : { v: show(v), d: false, n: isNum(v) }];
        r.rid = p;
        rows.push(r);
      });
      if (rows.length) out.push({ id, path: "", kind: "aux", tab: "other", tabLabel: "Other", group: id, groupLabel: title, title, columns: [{ h: "path", ctx: true }, { h: "value" }], rows });
    };
    if (isMap(userDefaults) && Object.keys(userDefaults).length) mk("defaults", "Defaults (defaults.nac.yaml)", userDefaults, "defaults");
    if (isMap(other) && Object.keys(other).length) mk("other", "Other top-level keys", other, "");
    return out;
  }

  /**
   * TSV（Excel に貼り付けられる形式）
   * @param {Sheet} sheet
   * @returns {string}
   */
  function toTsv(sheet) {
    /** @type {(s: string) => string} */
    const q = (s) => (/[\t"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
    return [sheet.columns.map((c) => q(c.h)).join("\t")].concat(sheet.rows.map((r) => r.map((c) => q(c.v)).join("\t"))).join("\r\n");
  }

  const api = { buildSheets, auxSheets, toTsv, titleOf, human, show, MASK, originOfCell, provenanceLines };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).sheets = api;
})(typeof window !== "undefined" ? window : globalThis);
