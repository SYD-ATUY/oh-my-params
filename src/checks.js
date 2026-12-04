/*
 * 読み込んだデータの範囲での整合性の確認。
 * 返り値：[{ level: "error"|"warn"|"info", id, title, detail: [string] }]
 * 参照先がデータに 1 件も無いときは、その参照は確認しない（別ファイルで管理している場合があるため）。
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

  // データモデルのパスに沿って要素を列挙する。visit(item, ctx) の ctx は { tenant, where }
  function each(apic, path, visit, model) {
    const segs = path.split(".");
    const rec = (cur, i, ctx) => {
      if (i === segs.length) return visit(cur, ctx);
      const v = isMap(cur) ? cur[segs[i]] : undefined;
      if (v === undefined || v === null) return;
      const lp = segs.slice(0, i + 1).join(".");
      const label = (x, j) => (model ? model.label(lp, x, j) : isMap(x) ? (x.name !== undefined ? x.name : x.id !== undefined ? x.id : j) : j);
      if (Array.isArray(v)) {
        v.forEach((x, j) => {
          const c = { ...ctx, where: `${ctx.where ? ctx.where + " / " : ""}${label(x, j)}` };
          if (i === 0 && segs[0] === "tenants") c.tenant = isMap(x) ? x.name : undefined;
          rec(x, i + 1, c);
        });
      } else rec(v, i + 1, ctx);
    };
    rec(apic, 0, { where: "" });
  }

  function checkAll(apic, model, events, unknown) {
    const out = [];
    const add = (level, id, title, detail) => { if (detail === null || detail.length) out.push({ level, id, title: detail && detail.length ? `${title}（${detail.length} 件）` : title, detail: detail || [] }); };

    // ---------- 結合 ----------
    add("error", "shape", "同じ項目が map とリストなど異なる形で書かれています（NaC の結合でエラーになります）",
      events.shapes.map((x) => `${x.path}：${x.before} → ${x.after}（${x.source}）`));
    add("warn", "conflict", "複数のファイルで同じ項目に異なる値があり、後から読んだファイルの値を採用しました",
      events.conflicts.map((x) => `${x.path}：${x.before} → ${x.after}（${x.source}）`));
    add("warn", "dup-list", "重複した要素を含むリストがあり、NaC は結合せずに連結します",
      events.duplicates.map((x) => `${x.path}（${x.source}）`));
    add("warn", "dup-scalar", "リストの中で同じ値が重複しています",
      events.scalarDuplicates.map((x) => `${x.path}：${x.value}（${x.source}）`));

    // ---------- キーの重複（同じ名前の BD が 2 つ など） ----------
    const dupKeys = [];
    const walk = (node, path, where) => {
      if (!isMap(node)) return;
      for (const [k, v] of Object.entries(node)) {
        const p = path ? `${path}.${k}` : k;
        if (Array.isArray(v) && v.some(isMap)) {
          const n = model.node(p);
          const keys = (model.ov.keys && model.ov.keys[p]) || (n && !n.key_guessed && n.key) || null;
          if (keys && p !== "tenants.application_profiles.endpoint_groups.static_ports") {
            const seen = new Map();
            v.forEach((x, i) => {
              if (!isMap(x) || keys.some((kk) => x[kk] === undefined)) return;
              const id = keys.map((kk) => String(x[kk])).join("/");
              if (seen.has(id)) dupKeys.push(`${where ? where + "." : ""}${k}[${id}]`);
              else seen.set(id, i);
            });
          }
          v.forEach((x, i) => walk(x, p, `${where ? where + "." : ""}${k}[${model.label(p, x, i)}]`));
        } else if (isMap(v)) walk(v, p, `${where ? where + "." : ""}${k}`);
      }
    };
    walk(apic, "", "");
    add("error", "dup-key", "同じキー（名前・ID など）の要素が複数あります", dupKeys);

    // ---------- 参照切れ ----------
    for (const ref of (model.ov.references || [])) {
      const [srcPath, attr] = [ref.from.slice(0, ref.from.lastIndexOf(".")), ref.from.slice(ref.from.lastIndexOf(".") + 1)];
      const targets = arr(ref.to);
      const names = new Map(); // tenant|"" -> Set
      let any = false;
      for (const t of targets) {
        each(apic, t, (x, ctx) => {
          if (!isMap(x) || x.name === undefined) return;
          any = true;
          const key = ref.scope === "tenant" ? ctx.tenant || "" : "";
          if (!names.has(key)) names.set(key, new Set());
          names.get(key).add(String(x.name));
        }, model);
      }
      if (!any) continue;
      const missing = [];
      each(apic, srcPath, (x, ctx) => {
        if (!isMap(x)) return;
        for (const v of arr(x[attr])) {
          if (v === undefined || v === null || isMap(v)) continue;
          const name = String(v);
          const ok = ref.scope === "tenant"
            ? (names.get(ctx.tenant || "") || new Set()).has(name) || (names.get("common") || new Set()).has(name)
            : (names.get("") || new Set()).has(name);
          if (!ok) missing.push(`${ctx.where} → ${attr}: ${name}`);
        }
      }, model);
      // APIC が自分で作るオブジェクト（common の default フィルタなど）は、データに無くても存在する
      const builtin = new Set(targets.flatMap((t) => ((model.ov.builtin_objects || {})[t] || []).map(String)));
      for (let i = missing.length - 1; i >= 0; i--) if (builtin.has(missing[i].slice(missing[i].lastIndexOf(": ") + 2))) missing.splice(i, 1);
      const tLabel = targets.map((t) => t.split(".").pop()).join(" / ");
      add("warn", `ref:${ref.from}`, `${srcPath.split(".").pop()}.${attr} が参照する ${tLabel} がデータ内に見つかりません`, missing);
    }

    // ---------- Static Port ----------
    out.push(...checkStaticPorts(apic, model));

    // ---------- カタログに無い属性 ----------
    add("info", "unknown-attr", `nac-aci ${model.version} のモデル一覧に無い属性です（タイプミスの可能性があります。一覧の抽出漏れの場合もあります）`,
      unknown.map((u) => `${u.where}：${u.attr}`));
    return out;
  }

  function checkStaticPorts(apic, model) {
    const out = [];
    const add = (level, id, title, detail) => { if (detail.length) out.push({ level, id, title: `${title}（${detail.length} 件）`, detail }); };
    // node_id → pod（node_policies から。static_port で pod_id を省くと NaC はここから補う）
    const podOf = new Map();
    each(apic, "node_policies.nodes", (n) => { if (isMap(n) && n.id !== undefined) podOf.set(String(n.id), n.pod !== undefined ? String(n.pod) : "1"); });
    // VLAN Pool・ドメイン・AAEP・PG・インターフェース
    const pools = new Map();
    each(apic, "access_policies.vlan_pools", (p) => { if (isMap(p)) pools.set(String(p.name), arr(p.ranges).filter(isMap).map((r) => [Number(r.from), Number(r.to !== undefined ? r.to : r.from)])); });
    const domPool = new Map();
    for (const t of ["physical_domains", "routed_domains"]) each(apic, `access_policies.${t}`, (d) => { if (isMap(d)) domPool.set(String(d.name), d.vlan_pool !== undefined ? String(d.vlan_pool) : null); });
    const aaepDoms = new Map();
    each(apic, "access_policies.aaeps", (a) => { if (isMap(a)) aaepDoms.set(String(a.name), new Set(arr(a.physical_domains).concat(arr(a.routed_domains)).map(String))); });
    const pgAaep = new Map();
    for (const t of ["leaf_interface_policy_groups", "spine_interface_policy_groups"]) each(apic, `access_policies.${t}`, (g) => { if (isMap(g)) pgAaep.set(String(g.name), g.aaep !== undefined ? String(g.aaep) : null); });
    const portPg = new Map();
    each(apic, "interface_policies.nodes", (n) => {
      if (!isMap(n)) return;
      for (const i of arr(n.interfaces).filter(isMap)) if (i.policy_group !== undefined) portPg.set(`${n.id}|${i.module !== undefined ? i.module : 1}|${i.port}`, String(i.policy_group));
    });
    const inPool = (vlan, pool) => (pools.get(pool) || []).some(([a, b]) => vlan >= a && vlan <= b);

    const dupInEpg = [], pathVlan = new Map(), leafVlan = new Map(), outOfPool = [], aaepMiss = [];
    each(apic, "tenants.application_profiles.endpoint_groups", (e, ctx) => {
      if (!isMap(e)) return;
      const doms = [...new Set(arr(e.physical_domains).map(String))];
      const seen = new Map();
      for (const p of arr(e.static_ports).filter(isMap)) {
        const nodes = [p.node_id, p.node2_id].filter((x) => x !== undefined).map(String).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const pod = p.pod_id !== undefined ? String(p.pod_id) : podOf.get(nodes[0]) || "1";
        const fex = [p.fex_id, p.fex2_id].filter((x) => x !== undefined).join("-");
        const intf = p.channel !== undefined ? `PG ${p.channel}` : `eth${p.module !== undefined ? p.module : 1}/${p.port}${p.sub_port !== undefined ? "/" + p.sub_port : ""}`;
        const key = [pod, nodes.join("-"), fex, intf].join("|");
        const label = `Pod${pod} Node${nodes.join("-")}${fex ? " FEX" + fex : ""} ${intf}`;
        // APIC では 1 つの EPG に同じパスを 1 回しか結び付けられない（fvRsPathAtt はパス単位）
        if (seen.has(key)) dupInEpg.push(`${ctx.where}：${label}（VLAN ${seen.get(key)} と ${p.vlan}）`);
        else seen.set(key, p.vlan);
        const kv = `${key}|${p.vlan}`;
        if (!pathVlan.has(kv)) pathVlan.set(kv, { label: `${label} VLAN ${p.vlan}`, epgs: new Set() });
        pathVlan.get(kv).epgs.add(ctx.where);
        for (const n of nodes) {
          const lk = `${pod}|${n}|${p.vlan}`;
          if (!leafVlan.has(lk)) leafVlan.set(lk, { label: `Pod${pod} Node${n} VLAN ${p.vlan}`, epgs: new Set() });
          leafVlan.get(lk).epgs.add(ctx.where);
        }
        // VLAN が EPG のドメインの VLAN Pool に入っているか（ドメインと Pool がデータにあるときだけ）
        const vlan = Number(p.vlan);
        const poolsOfEpg = [...new Set(doms.map((d) => domPool.get(d)).filter((x) => x && pools.has(x)))];
        if (p.vlan !== undefined && poolsOfEpg.length && doms.every((d) => pools.has(domPool.get(d))) && !poolsOfEpg.some((pl) => inPool(vlan, pl))) {
          outOfPool.push(`${ctx.where}：${label} VLAN ${p.vlan}（${doms.join("、")} → ${poolsOfEpg.join("、")}）`);
        }
        // ポートの PG の AAEP に、EPG のドメインが含まれているか
        const pg = p.channel !== undefined ? String(p.channel) : portPg.get(`${nodes[0]}|${p.module !== undefined ? p.module : 1}|${p.port}`);
        const aaep = pg !== undefined ? pgAaep.get(pg) : undefined;
        if (aaep && aaepDoms.has(aaep) && doms.length && !doms.some((d) => aaepDoms.get(aaep).has(d))) {
          aaepMiss.push(`${ctx.where}：${label}（PG ${pg} → AAEP ${aaep} に ${doms.join("、")} がありません）`);
        }
      }
    }, model);
    const multi = (m) => [...m.values()].filter((x) => x.epgs.size > 1).map((x) => `${x.label}：${[...x.epgs].join("、")}`);
    add("error", "sp-dup", "同一 EPG 内で同じパスが複数回定義されています", dupInEpg);
    add("error", "sp-path-vlan", "同じパス・同じ VLAN が複数の EPG で使われています", multi(pathVlan));
    add("error", "sp-pool", "Static Port の VLAN が、EPG のドメインの VLAN Pool の範囲外です", outOfPool);
    add("warn", "sp-aaep", "Static Port のポートの AAEP に、EPG のドメインが含まれていません", aaepMiss);
    // パス単位の重複として既に出したものは除く
    const reported = new Set();
    for (const [kv, x] of pathVlan) if (x.epgs.size > 1) { const [pod, nodes, , , vlan] = kv.split("|"); for (const n of nodes.split("-")) reported.add(`${pod}|${n}|${vlan}`); }
    for (const k of reported) if (leafVlan.has(k) && leafVlan.get(k).epgs.size <= 2) leafVlan.delete(k);
    add("warn", "sp-leaf-vlan", "同じリーフの同じ VLAN を複数の EPG で使っています（ポート単位の VLAN スコープでない場合は競合します）", multi(leafVlan));
    return out;
  }

  const api = { checkAll, each };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).checks = api;
})(typeof window !== "undefined" ? window : globalThis);
