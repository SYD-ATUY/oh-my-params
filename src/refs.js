/*
 * 参照の向きを両方から引く（影響範囲の確認用）。
 *   referrers：このオブジェクトを参照しているもの（「これを変えたら何に影響するか」）
 *   referents ：このオブジェクトが参照しているもの
 * 参照の関係は model.references()：overrides.yaml の references に、名前から推定したポリシーの参照を足したもの。
 * テナント内の参照は、同じテナントか common のものを指す（APIC と同じ解決のしかた）。
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const C = typeof require !== "undefined" && typeof module !== "undefined" ? require("./checks.js") : root.OMP.checks;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const split = (from) => [from.slice(0, from.lastIndexOf(".")), from.slice(from.lastIndexOf(".") + 1)];
  const valuesOf = (x, attr) => arr(x[attr]).map((v) => (isMap(v) ? v.name : v)).filter((v) => v !== undefined && v !== null && !isMap(v)).map(String);

  // 参照元のパスが map の中（endpoint_groups.contracts.providers など）なら、いちばん近いリストの要素を参照元とする
  function anchorOf(model, srcPath) {
    const segs = srcPath.split(".");
    for (let i = segs.length; i > 0; i--) {
      const p = segs.slice(0, i).join(".");
      if (model.isList(p)) return { list: p, rest: segs.slice(i) };
    }
    return { list: srcPath, rest: [] };
  }
  const dig = (x, rest) => rest.reduce((c, k) => (isMap(c) ? c[k] : undefined), x);

  // 要素の見出し（シートの行の rid の最後と同じもの）と、属するテナント
  function itemInfo(model, srcPath, x, ctx) {
    return { path: srcPath, name: model.label(srcPath, x, 0), tenant: ctx.tenant || "", where: ctx.where };
  }

  /** path（例 tenants.bridge_domains）の name を参照しているもの */
  function referrers(apic, model, path, name, tenant) {
    const out = [];
    for (const ref of model.references()) {
      if (!arr(ref.to).includes(path)) continue;
      const [srcPath, attr] = split(ref.from);
      const an = anchorOf(model, srcPath);
      C.each(apic, an.list, (item, ctx) => {
        const x = dig(item, an.rest);
        if (!isMap(item) || !isMap(x) || !valuesOf(x, attr).includes(String(name))) return;
        if (ref.scope === "tenant") {
          const t = ctx.tenant || "";
          // 参照元と同じテナント、または参照先が common のもの
          if (!(t === tenant || tenant === "common")) return;
        }
        out.push(Object.assign(itemInfo(model, an.list, item, ctx), { attr: an.rest.concat([attr]).join(".") }));
      }, model);
    }
    return out;
  }

  /** path の name（テナント tenant）が参照しているもの */
  function referents(apic, model, path, name, tenant) {
    const out = [];
    let self = null;
    C.each(apic, path, (x, ctx) => { if (!self && isMap(x) && model.label(path, x, 0) === String(name) && (ctx.tenant || "") === (tenant || "")) self = x; }, model);
    if (!self) return out;
    for (const ref of model.references()) {
      const [srcPath, attr] = split(ref.from);
      const an = anchorOf(model, srcPath);
      if (an.list !== path) continue;
      const x = dig(self, an.rest);
      if (isMap(x)) for (const v of valuesOf(x, attr)) out.push({ attr: an.rest.concat([attr]).join("."), name: v, to: arr(ref.to), scope: ref.scope });
    }
    return out;
  }

  /** 影響範囲：referrers を depth 段までたどった木（循環は打ち切り） */
  function impact(apic, model, path, name, tenant, depth) {
    depth = depth === undefined ? 4 : depth;
    const seen = new Set([`${path}|${tenant}|${name}`]);
    const walk = (p, n, t, d) => referrers(apic, model, p, n, t).map((r) => {
      const k = `${r.path}|${r.tenant}|${r.name}`;
      const node = Object.assign({}, r, { children: [] });
      if (d > 1 && !seen.has(k)) { seen.add(k); node.children = walk(r.path, r.name, r.tenant, d - 1); }
      return node;
    });
    return walk(path, name, tenant || "", depth);
  }

  const count = (tree) => tree.reduce((n, x) => n + 1 + count(x.children), 0);

  /**
   * 参照らしいのに、参照の表（overrides.yaml）にも推定（model.references()）にもない属性：[{ from, to: [リストのパス] }]。
   * 「参照らしい」は、属性の名前の複数形（s / es / y→ies）が、どこかのリストの最後の名前と一致すること。
   * 多くは、テナント名・AP 名・EPG 名の組で 1 つのものを指す複合の参照で、今の参照の表では表せない。
   * 影響範囲に出ない関係を知らせるための一覧（tests/reference-candidates.txt と比べる）。
   */
  function referenceCandidates(model) {
    const known = new Set(model.references().map((r) => r.from));
    const lists = Object.keys(model.nodes).filter((p) => model.isList(p));
    const byLast = new Map();
    for (const p of lists) { const k = p.slice(p.lastIndexOf(".") + 1); if (!byLast.has(k)) byLast.set(k, []); byLast.get(k).push(p); }
    const out = [];
    for (const p of lists) {
      for (const a of Object.keys(model.nodes[p].attrs || {})) {
        const from = `${p}.${a}`;
        if (known.has(from) || model.nodes[from]) continue; // 表か推定にある、または入れ子のリスト・マップ
        const to = [...new Set([`${a}s`, `${a}es`, a.replace(/y$/, "ies")].flatMap((k) => byLast.get(k) || []))].filter((t) => t !== p);
        if (to.length) out.push({ from, to });
      }
    }
    return out.sort((x, y) => (x.from < y.from ? -1 : x.from > y.from ? 1 : 0));
  }

  const api = { referrers, referents, impact, count, referenceCandidates };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).refs = api;
})(typeof window !== "undefined" ? window : globalThis);
