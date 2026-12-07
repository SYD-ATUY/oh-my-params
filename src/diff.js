/*
 * 変更前と変更後のシート・確認事項を比べる（レビュー用）。
 * 行は rid（親のキー＋要素のキー）で対応付ける。キーの無いリストでは、変更が「削除＋追加」に見えることがある。
 * 値の比較は表示上の値で行う。既定値を明示値に書き換えただけ（値が同じ）は変更として扱わない。
 */
(function (root) {
  "use strict";

  const cellKey = (c) => (c ? c.v : "");
  // 比べる値：伏せたセルは、表示（********）ではなく元の値で比べる（AC-5-6）。表示には使わない。
  // 印を付けた配列にして、ふつうのセルの値（文字列）と取り違えないようにする
  const cmpKey = (c) => (c && c.s && c.cmp !== undefined ? JSON.stringify(["secret", c.cmp]) : cellKey(c));

  /**
   * before / after：buildSheets()（＋auxSheets）の結果のシート配列
   * 返り値：{ sheets, summary: { [sheetId]: { add, chg, del } }, changes: [{ sheet, title, rid, kind, col, before, after }] }
   *   sheets：表示用。変更後のシートに、変更の印（row.ds = "add" | "chg" | "del"、セルの c.prev）を付け、
   *           削除された行と、変更後に無いシートを加えたもの
   */
  function diffSheets(before, after) {
    const bMap = new Map(before.map((s) => [s.id, s]));
    const aIds = new Set(after.map((s) => s.id));
    const sheets = [], summary = {}, changes = [];
    const rowLabel = (s, r) => r.rid ? String(r.rid).split("\u001f").join(" / ") : "";

    const one = (a, b) => {
      const cols = a ? a.columns.slice() : b.columns.slice();
      if (a && b) for (const c of b.columns) if (!cols.some((x) => x.h === c.h)) cols.push({ h: c.h, ctx: c.ctx, gone: true });
      const ai = (s) => new Map(s.columns.map((c, i) => [c.h, i]));
      const aIdx = a ? ai(a) : new Map(), bIdx = b ? ai(b) : new Map();
      const pick = (row, idx, h) => (idx.has(h) ? row[idx.get(h)] : undefined);
      // rid ごとに対応付ける（同じ rid が複数ある場合は出現順に）
      const pool = new Map();
      if (b) for (const r of b.rows) { const k = r.rid || JSON.stringify(r.map(cellKey)); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(r); }
      const sum = { add: 0, chg: 0, del: 0 };
      const rows = [];
      const base = a || b;
      if (a) for (const r of a.rows) {
        const k = r.rid || JSON.stringify(r.map(cellKey));
        const q = pool.get(k);
        const br = q && q.length ? q.shift() : null;
        const out = cols.map((c) => Object.assign({}, pick(r, aIdx, c.h) || { v: "", d: false }));
        out.rid = r.rid;
        if (!br) {
          out.ds = "add"; sum.add++;
          changes.push({ sheet: base.id, title: base.title, rid: rowLabel(a, r), kind: "add", col: "", before: "", after: "" });
        } else {
          let changed = false;
          cols.forEach((c, j) => {
            // 子の件数の列（"subnets (#)" など）は比べない：子のシート側で追加・削除として出るため
            if (/ \(#\)$/.test(c.h)) return;
            const bc = pick(br, bIdx, c.h), ac = pick(r, aIdx, c.h);
            const bv = cellKey(bc), av = cellKey(ac);
            if (cmpKey(bc) !== cmpKey(ac)) {
              changed = true;
              out[j].prev = bv;
              changes.push({ sheet: base.id, title: base.title, rid: rowLabel(a, r), kind: "chg", col: c.h, before: bv, after: av });
            }
          });
          out.ds = changed ? "chg" : "";
          if (changed) sum.chg++;
        }
        rows.push(out);
      }
      // 変更後に無い行（削除）
      for (const q of pool.values()) for (const r of q) {
        const out = cols.map((c) => Object.assign({}, pick(r, bIdx, c.h) || { v: "", d: false }));
        out.rid = r.rid; out.ds = "del"; sum.del++;
        rows.push(out);
        changes.push({ sheet: base.id, title: base.title, rid: rowLabel(b, r), kind: "del", col: "", before: "", after: "" });
      }
      summary[base.id] = sum;
      sheets.push(Object.assign({}, base, { columns: cols, rows, diff: sum, onlyBefore: !a }));
    };
    for (const a of after) one(a, bMap.get(a.id));
    for (const b of before) if (!aIds.has(b.id)) one(null, b);
    return { sheets, summary, changes };
  }

  /**
   * 確認事項の比較。変更後の各指摘の明細に、変更前に無かったものの印を付ける。
   * 返り値：{ checks（変更後。c.isNew・c.newDetail[]）, resolved: [{ title, detail }], added: n, removedCount: n }
   */
  function diffChecks(before, after) {
    const bSet = new Map(before.map((c) => [c.id, new Set(c.detail)]));
    let added = 0;
    const checks = after.map((c) => {
      const prev = bSet.get(c.id) || new Set();
      const newDetail = c.detail.filter((d) => !prev.has(d));
      added += newDetail.length;
      return Object.assign({}, c, { isNew: !bSet.has(c.id), newDetail });
    });
    const aSet = new Map(after.map((c) => [c.id, new Set(c.detail)]));
    const resolved = [];
    for (const c of before) {
      const now = aSet.get(c.id) || new Set();
      const gone = c.detail.filter((d) => !now.has(d));
      if (gone.length) resolved.push({ level: c.level, title: c.name || c.title, detail: gone });
    }
    return { checks, resolved, added, removedCount: resolved.reduce((n, r) => n + r.detail.length, 0) };
  }

  /**
   * 構成図の箱に付ける印。diff の結果から、テナント内の BD・EPG・VRF・Contract・L3Out・External EPG の
   * 追加・変更を、diagram.js の箱 ID（bd:名前 など）で返す。削除されたものは名前の一覧で返す。
   */
  function diagramMarks(diffResult, tenant) {
    const map = {
      "tenants.vrfs": (k) => `vrf:${k[1]}`, "tenants.bridge_domains": (k) => `bd:${k[1]}`,
      "tenants.application_profiles.endpoint_groups": (k) => `epg:${k[1]}/${k[2]}`, "tenants.contracts": (k) => `con:${k[1]}`,
      "tenants.l3outs": (k) => `l3out:${k[1]}`, "tenants.l3outs.external_endpoint_groups": (k) => `ext:${k[1]}/${k[2]}`,
    };
    const marks = {}, removed = [];
    for (const s of diffResult.sheets) {
      const f = map[s.id];
      if (!f) continue;
      for (const r of s.rows) {
        if (!r.ds || !r.rid) continue;
        const k = String(r.rid).split("\u001f");
        if (k[0] !== tenant) continue;
        const id = f(k);
        if (r.ds === "del") removed.push(`${s.title}: ${k.slice(1).join(" / ")}`);
        else if (!marks[id] || r.ds === "add") marks[id] = r.ds;
      }
    }
    // 子のシート（サブネット・Static Port など）だけが変わった場合も、親の箱を「変更」にする
    const parents = {
      "tenants.bridge_domains.subnets": (k) => `bd:${k[1]}`,
      "tenants.application_profiles.endpoint_groups.static_ports": (k) => `epg:${k[1]}/${k[2]}`,
      "tenants.contracts.subjects": (k) => `con:${k[1]}`, "tenants.contracts.subjects.filters": (k) => `con:${k[1]}`,
      "tenants.l3outs.external_endpoint_groups.subnets": (k) => `ext:${k[1]}/${k[2]}`,
    };
    for (const s of diffResult.sheets) {
      const f = parents[s.id];
      if (!f) continue;
      for (const r of s.rows) {
        if (!r.ds || !r.rid) continue;
        const k = String(r.rid).split("\u001f");
        if (k[0] === tenant && !marks[f(k)]) marks[f(k)] = "chg";
      }
    }
    return { marks, removed };
  }

  const api = { diffSheets, diffChecks, diagramMarks };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).diff = api;
})(typeof window !== "undefined" ? window : globalThis);
