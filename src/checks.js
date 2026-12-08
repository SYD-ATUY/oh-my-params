/*
 * 読み込んだデータの範囲での整合性の確認。
 * 返り値：[{ level: "error"|"warn"|"info", id, title, detail: [string] }]
 * 参照先がデータに 1 件も無いときは、その参照は確認しない（別ファイルで管理している場合があるため）。
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const A = typeof require !== "undefined" && typeof module !== "undefined" ? require("./access.js") : root.OMP.access;
  const I = typeof require !== "undefined" && typeof module !== "undefined" ? require("./i18n.js") : root.OMP.i18n;
  const { t } = I;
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

  function checkAll(apic, model, events, unknown, userDefaults) {
    const out = [];
    // name：件数を付ける前の見出し（変更前後の比較で使う）
    const add = (level, id, title, detail) => { if (detail === null || detail.length) out.push({ level, id, name: title, title: detail && detail.length ? I.count(title, detail.length) : title, detail: detail || [] }); };

    // ---------- 結合 ----------
    add("error", "shape", t("同じ項目が map とリストなど異なる形で書かれています（NaC の結合でエラーになります）"),
      events.shapes.map((x) => t("{path}：{before} → {after}（{source}）", x)));
    add("warn", "conflict", t("複数のファイルで同じ項目に異なる値があり、後から読んだファイルの値を採用しました"),
      events.conflicts.map((x) => t("{path}：{before} → {after}（{source}）", x)));
    add("warn", "dup-list", t("重複した要素を含むリストがあり、NaC は結合せずに連結します"),
      events.duplicates.map((x) => t("{path}（{source}）", x)));
    add("warn", "dup-scalar", t("リストの中で同じ値が重複しています"),
      events.scalarDuplicates.map((x) => t("{path}：{value}（{source}）", x)));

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
            // 省いたキー属性は既定値（無ければ「未指定」）として比べる。
            // 例：interfaces のキー [module, port] で module を省くと 1 として扱う（NaC と同じ）
            const dflt = keys.map((kk) => { const d = model.defaultOf(p, kk, null); return d ? String(d.v) : "\u0000"; });
            v.forEach((x, i) => {
              if (!isMap(x) || keys.every((kk) => x[kk] === undefined)) return;
              const id = keys.map((kk, j) => (x[kk] === undefined || x[kk] === null ? dflt[j] : String(x[kk]))).join("/");
              if (seen.has(id)) dupKeys.push(`${where ? where + "." : ""}${k}[${model.label(p, x, i)}]`);
              else seen.set(id, i);
            });
          }
          v.forEach((x, i) => walk(x, p, `${where ? where + "." : ""}${k}[${model.label(p, x, i)}]`));
        } else if (isMap(v)) walk(v, p, `${where ? where + "." : ""}${k}`);
      }
    };
    walk(apic, "", "");
    add("error", "dup-key", t("同じキー（名前・ID など）の要素が複数あります"), dupKeys);

    // ---------- 参照切れ ----------
    // 手書きの表だけを使う。名前から推定した参照（model.references() の inferred）は、APIC の既定のポリシー名を書くことがあり、参照切れと誤って出るため
    // check: false は、要件 10 節で足した参照（実データで誤った指摘が出ないかを確かめるまで、参照切れの確認に使わない。AC-10-4）
    for (const ref of (model.ov.references || []).filter((r) => r.check !== false)) {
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
        for (const raw of arr(x[attr])) {
          // 参照が { name: … } の形のもの（vmware_vmm_domains など）は name で比べる
          const v = isMap(raw) ? raw.name : raw;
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
      add("warn", `ref:${ref.from}`, t("{src} が参照する {target} がデータ内に見つかりません", { src: `${srcPath.split(".").pop()}.${attr}`, target: tLabel }), missing);
    }

    // ---------- Static Port など ----------
    const modes = A.interfaceModes(apic, model, userDefaults);
    const ports = A.portIndex(apic, modes);
    out.push(...checkStaticPorts(apic, model, ports));
    // interface_policies.nodes は、new_interface_configuration か auto_generate_* が true のときだけ NaC が使う（Leaf・Spine 別）
    const ignored = [];
    each(apic, "interface_policies.nodes", (n) => {
      if (!isMap(n)) return;
      const role = ports.roleOf(n.id);
      const cnt = arr(n.interfaces).length + arr(n.fexes).filter(isMap).reduce((a, f) => a + arr(f.interfaces).length, 0);
      if (cnt && modes[role] === "manual") ignored.push(t("Node {id}（{role}）：{n} ポート", { id: n.id, role, n: cnt }));
    });
    add("warn", "if-ignored", t("interface_policies.nodes にポートの設定がありますが、new_interface_configuration も auto_generate_switch_pod_profiles（auto_generate_access_leaf/spine_switch_interface_profiles）も false のため、NaC はこの設定を使いません"), ignored);

    // ---------- カタログに無い属性 ----------
    add("info", "unknown-attr", t("nac-aci {v} のモデル一覧に無い属性です（タイプミスの可能性があります。一覧の抽出漏れの場合もあります）", { v: model.version }),
      unknown.map((u) => t("{where}：{attr}", u)));
    return out;
  }

  /*
   * EPG の Static Port・Static Endpoint と、L3Out のインターフェースを、Access Policy と突き合わせる。
   * VLAN が使えるのは「EPG（L3Out）のドメイン」かつ「ポートの AAEP にあるドメイン」の VLAN Pool の範囲。
   * データに無い部分（ドメイン・Pool・PG・AAEP）がある組は判定しない（別ファイルの可能性があるため）。
   */
  function checkStaticPorts(apic, model, ports) {
    const out = [];
    const add = (level, id, title, detail) => { if (detail.length) out.push({ level, id, name: title, title: I.count(title, detail.length), detail }); };
    // node_id → pod（node_policies から。pod_id を省くと NaC はここから補う）
    const podOf = new Map();
    each(apic, "node_policies.nodes", (n) => { if (isMap(n) && n.id !== undefined) podOf.set(String(n.id), n.pod !== undefined ? String(n.pod) : "1"); });
    const pools = new Map();
    // 数値にできない範囲がある Pool は判定に使わない（誤って「範囲外」と出さないため）
    each(apic, "access_policies.vlan_pools", (p) => {
      if (!isMap(p)) return;
      const rs = arr(p.ranges).filter(isMap).map((r) => [Number(r.from), Number(r.to !== undefined ? r.to : r.from)]);
      if (rs.every(([a, b]) => isFinite(a) && isFinite(b))) pools.set(String(p.name), rs);
    });
    // ドメイン名 → VLAN Pool（物理・L3・VMware VMM）
    const domPool = new Map();
    for (const t of ["access_policies.physical_domains", "access_policies.routed_domains", "fabric_policies.vmware_vmm_domains"]) {
      each(apic, t, (d) => { if (isMap(d)) domPool.set(String(d.name), d.vlan_pool !== undefined ? String(d.vlan_pool) : null); });
    }
    const aaepDoms = new Map();
    each(apic, "access_policies.aaeps", (a) => {
      if (isMap(a)) aaepDoms.set(String(a.name), new Set(arr(a.physical_domains).concat(arr(a.routed_domains), arr(a.vmware_vmm_domains).map((x) => (isMap(x) ? x.name : x))).map(String)));
    });
    const pgDef = new Map();
    for (const t of ["leaf_interface_policy_groups", "spine_interface_policy_groups"]) each(apic, `access_policies.${t}`, (g) => { if (isMap(g)) pgDef.set(String(g.name), g); });
    // VLAN スコープがポート単位（portlocal）の L2 ポリシー
    const portLocal = new Set();
    each(apic, "access_policies.interface_policies.l2_policies", (l) => { if (isMap(l) && String(l.vlan_scope) === "portlocal") portLocal.add(String(l.name)); });
    const inPool = (vlan, pool) => (pools.get(pool) || []).some(([a, b]) => vlan >= a && vlan <= b);

    const pathOf = (p) => A.pathOf(p, ports, podOf);

    // VLAN と AAEP の判定（Static Port・Static Endpoint・L3Out インターフェースで共通）
    const outOfPool = [], aaepMiss = [];
    function checkBinding(where, kind, path, vlanRaw, doms) {
      doms = [...new Set(doms.map(String))];
      if (!doms.length) return;
      const aaeps = path.pgs.map((g) => pgDef.get(g)).filter((g) => g && g.aaep !== undefined).map((g) => String(g.aaep)).filter((a) => aaepDoms.has(a));
      if (aaeps.length && !doms.some((d) => aaeps.some((a) => aaepDoms.get(a).has(d)))) {
        aaepMiss.push(t("{kind} {where}：{port}（PG {pgs} → AAEP {aaeps} に {doms} がありません）", { kind, where, port: path.label, pgs: I.list(path.pgs), aaeps: I.list(aaeps), doms: I.list(doms) }));
      }
      if (vlanRaw === undefined || vlanRaw === null) return;
      // 使えるドメイン：AAEP が分かっていれば AAEP にあるものだけ
      const usable = aaeps.length ? doms.filter((d) => aaeps.some((a) => aaepDoms.get(a).has(d))) : doms;
      if (!usable.length || !usable.every((d) => pools.has(domPool.get(d)))) return;
      const vlan = Number(vlanRaw);
      if (!isFinite(vlan)) return;
      const ps = [...new Set(usable.map((d) => domPool.get(d)))];
      if (!ps.some((pl) => inPool(vlan, pl))) outOfPool.push(t("{kind} {where}：{port} VLAN {vlan}（{doms} → {pools}）", { kind, where, port: path.label, vlan: vlanRaw, doms: I.list(usable), pools: I.list(ps) }));
    }

    const dupInEpg = [], pathVlan = new Map(), leafVlan = new Map();
    each(apic, "tenants.application_profiles.endpoint_groups", (e, ctx) => {
      if (!isMap(e)) return;
      const doms = arr(e.physical_domains).concat(arr(e.vmware_vmm_domains).map((x) => (isMap(x) ? x.name : x)));
      const seen = new Map();
      for (const p of arr(e.static_ports).filter(isMap)) {
        const path = pathOf(p);
        // APIC では 1 つの EPG に同じパスを 1 回しか結び付けられない（fvRsPathAtt はパス単位）
        if (seen.has(path.key)) dupInEpg.push(t("{where}：{port}（VLAN {a} と {b}）", { where: ctx.where, port: path.label, a: seen.get(path.key), b: p.vlan }));
        else seen.set(path.key, p.vlan);
        const kv = `${path.key}|${p.vlan}`;
        if (!pathVlan.has(kv)) pathVlan.set(kv, { label: `${path.label} VLAN ${p.vlan}`, epgs: new Set() });
        pathVlan.get(kv).epgs.add(ctx.where);
        // ポート単位の VLAN スコープのポートは、リーフ全体での重複の対象外
        const local = path.pgs.some((g) => pgDef.has(g) && portLocal.has(String(pgDef.get(g).l2_policy)));
        if (!local) for (const n of path.nodes) {
          const lk = `${path.pod}|${n}|${p.vlan}`;
          if (!leafVlan.has(lk)) leafVlan.set(lk, { label: `Pod${path.pod} Node${n} VLAN ${p.vlan}`, epgs: new Set(), pathSets: [] });
          leafVlan.get(lk).epgs.add(ctx.where);
        }
        checkBinding(ctx.where, "Static Port", path, p.vlan, doms);
      }
      for (const p of arr(e.static_endpoints).filter(isMap)) {
        if (p.node_id === undefined) continue;
        checkBinding(`${ctx.where}${p.mac ? ` (${p.mac})` : ""}`, "Static Endpoint", pathOf(p), p.vlan, doms);
      }
    }, model);
    // L3Out のインターフェース（SVI・サブインターフェースの VLAN と、ポートの AAEP）
    each(apic, "tenants.l3outs", (l, ctx) => {
      if (!isMap(l) || l.domain === undefined) return;
      for (const np of arr(l.node_profiles).filter(isMap)) for (const ip of arr(np.interface_profiles).filter(isMap)) for (const i of arr(ip.interfaces).filter(isMap)) {
        if (i.node_id === undefined) continue;
        checkBinding(`${ctx.where} / ${np.name} / ${ip.name}`, "L3Out", pathOf(i), i.vlan, [l.domain]);
      }
    }, model);

    const multi = (m) => [...m.values()].filter((x) => x.epgs.size > 1).map((x) => t("{where}：{attr}", { where: x.label, attr: I.list(x.epgs) }));
    add("error", "sp-dup", t("同一 EPG 内で同じパスが複数回定義されています"), dupInEpg);
    add("error", "sp-path-vlan", t("同じパス・同じ VLAN が複数の EPG で使われています"), multi(pathVlan));
    add("error", "sp-pool", t("VLAN が、使えるドメイン（EPG・L3Out のドメインのうちポートの AAEP にあるもの）の VLAN Pool の範囲外です"), outOfPool);
    add("warn", "sp-aaep", t("ポートの AAEP に、EPG・L3Out のドメインが含まれていません"), aaepMiss);
    // パス単位の重複（sp-path-vlan）で説明が付くものは除く：
    // そのリーフ・VLAN を使う EPG がすべて、同じパスの重複のどれか 1 つに収まる場合
    const pathGroups = new Map(); // pod|node|vlan -> [Set(epg)]
    for (const [kv, x] of pathVlan) {
      if (x.epgs.size < 2) continue;
      const parts = kv.split("|"), vlan = parts[parts.length - 1];
      for (const n of parts[1].split("-")) { const k = `${parts[0]}|${n}|${vlan}`; if (!pathGroups.has(k)) pathGroups.set(k, []); pathGroups.get(k).push(x.epgs); }
    }
    for (const [k, x] of leafVlan) {
      const groups = pathGroups.get(k) || [];
      if (groups.some((g) => [...x.epgs].every((e) => g.has(e)))) leafVlan.delete(k);
    }
    add("warn", "sp-leaf-vlan", t("同じリーフの同じ VLAN を複数の EPG で使っています（ポート単位の VLAN スコープでない場合は競合します）"), multi(leafVlan));
    return out;
  }

  const api = { checkAll, each };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).checks = api;
})(typeof window !== "undefined" ? window : globalThis);
