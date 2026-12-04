/*
 * ポート（Leaf・Spine・FEX）と Interface Policy Group の対応を、NaC の書き方の違いを吸収して引く。
 *
 * NaC では、ポートの PG を書く場所が設定で変わる（nac-aci の aci_interface_policies.tf / aci_access_policies.tf）。
 * Leaf と Spine で別々に決まる：
 *   new   : new_interface_configuration: true
 *           → interface_policies.nodes[].interfaces[]（FEX のポートは nodes[].fexes[].interfaces[]）
 *   auto  : auto_generate_switch_pod_profiles、または auto_generate_access_leaf_switch_interface_profiles
 *           （Spine は auto_generate_access_spine_switch_interface_profiles）が true
 *           → new と同じ場所。NaC がノードごとのプロファイルを作る
 *   manual: どれも false
 *           → access_policies.leaf_switch_profiles / leaf_interface_profiles（Spine は spine_*）を自分で書く。
 *             FEX は leaf_interface_profiles のセレクタの fex_id・fex_profile と、fex_interface_profiles に書く。
 *             interface_policies.nodes は使われない
 * ノードの role は node_policies.nodes（無ければ interface_policies.nodes の role、さらに無ければ leaf）。
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const list = (o, path) => arr(path.split(".").reduce((c, k) => (isMap(c) ? c[k] : undefined), o)).filter(isMap);
  const num = (v, d) => (v === undefined || v === null || v === "" || !isFinite(Number(v)) ? d : Number(v));
  const MAX_NODES = 4000, MAX_PORTS = 512, MAX_MODULES = 32;

  // apic 直下のフラグ：YAML → defaults.nac.yaml → モジュールの既定値
  function flag(apic, name, model, userDefaults) {
    if (isMap(apic) && apic[name] !== undefined && apic[name] !== null) return apic[name] === true;
    const d = model ? model.defaultOf("", name, userDefaults) : null;
    return !!(d && d.v === true);
  }
  // { leaf, spine }：それぞれ "new" | "auto" | "manual"
  function interfaceModes(apic, model, userDefaults) {
    const f = (n) => flag(apic, n, model, userDefaults);
    if (f("new_interface_configuration")) return { leaf: "new", spine: "new" };
    const sw = f("auto_generate_switch_pod_profiles");
    return {
      leaf: sw || f("auto_generate_access_leaf_switch_interface_profiles") ? "auto" : "manual",
      spine: sw || f("auto_generate_access_spine_switch_interface_profiles") ? "auto" : "manual",
    };
  }
  // 互換用：Leaf のモード
  const interfaceMode = (apic, model, userDefaults) => interfaceModes(apic, model, userDefaults).leaf;
  function podProfilesAuto(apic, model, userDefaults) {
    return flag(apic, "auto_generate_switch_pod_profiles", model, userDefaults) || flag(apic, "auto_generate_pod_profiles", model, userDefaults);
  }

  function nodeRoles(apic) {
    const roles = new Map();
    for (const n of list(apic, "interface_policies.nodes")) if (n.role !== undefined) roles.set(String(n.id), String(n.role));
    for (const n of list(apic, "node_policies.nodes")) if (n.role !== undefined) roles.set(String(n.id), String(n.role));
    return roles;
  }

  // ノード範囲（node_blocks）を展開する。範囲が異常に広いときは展開しない（入力の誤りで止まらないように）
  function blockNodes(selectors) {
    const nodes = new Set();
    for (const sel of arr(selectors).filter(isMap)) for (const b of arr(sel.node_blocks).filter(isMap)) {
      const from = num(b.from, NaN), to = num(b.to, from);
      if (isFinite(from) && isFinite(to) && to >= from && to - from <= MAX_NODES) for (let n = from; n <= to; n++) nodes.add(String(n));
    }
    return nodes;
  }
  function eachPort(b, fn) {
    const fm = num(b.from_module, 1), tm = num(b.to_module, fm), fp = num(b.from_port, NaN), tp = num(b.to_port, fp);
    if (!isFinite(fp) || !isFinite(tp) || tp < fp || tp - fp > MAX_PORTS || tm < fm || tm - fm > MAX_MODULES) return;
    for (let m = fm; m <= tm; m++) for (let p = fp; p <= tp; p++) fn(m, p);
  }

  /**
   * ポート → PG の索引。
   *   lookup(node, module, port, fex) → [{ node, fex, module, port, pg, where }]（fex は FEX のポートのときだけ）
   *   byPg(pg, nodes)               → その PG を使うポート
   *   fexUplinks(node)              → FEX をつなぐ Leaf のポート
   * modes は interfaceModes() の結果か、"new" などの文字列（Leaf・Spine 共通）。
   */
  function portIndex(apic, modes) {
    if (typeof modes === "string") modes = { leaf: modes, spine: modes };
    const roles = nodeRoles(apic);
    const roleOf = (id) => roles.get(String(id)) || "leaf";
    const idx = new Map(), all = [], uplinks = [];
    const key = (node, fex, mod, port) => `${node}|${fex === undefined || fex === null || fex === "" ? "" : fex}|${num(mod, 1)}|${port}`;
    const put = (node, fex, mod, port, pg, where) => {
      const e = { node: String(node), fex: fex === undefined || fex === null ? "" : String(fex), module: num(mod, 1), port: String(port), pg: String(pg), where };
      const k = key(e.node, e.fex, e.module, e.port);
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(e);
      all.push(e);
    };

    // new / auto：interface_policies.nodes
    for (const n of list(apic, "interface_policies.nodes")) {
      if (modes[roleOf(n.id)] === "manual") continue;
      for (const i of arr(n.interfaces).filter(isMap)) {
        const mod = num(i.module, 1);
        if (i.fex_id !== undefined) uplinks.push({ node: String(n.id), fex: String(i.fex_id), module: mod, port: String(i.port), where: `interface_policies.nodes[${n.id}].interfaces[${mod}/${i.port}]` });
        else if (i.policy_group !== undefined) put(n.id, "", mod, i.port, i.policy_group, `interface_policies.nodes[${n.id}].interfaces[${mod}/${i.port}]`);
      }
      for (const f of arr(n.fexes).filter(isMap)) for (const i of arr(f.interfaces).filter(isMap)) {
        if (i.policy_group !== undefined) put(n.id, f.id, i.module, i.port, i.policy_group, `interface_policies.nodes[${n.id}].fexes[${f.id}].interfaces[${num(i.module, 1)}/${i.port}]`);
      }
    }

    // manual：スイッチプロファイル → インターフェースプロファイル → セレクタ → ポートブロック
    for (const role of ["leaf", "spine"]) {
      if (modes[role] !== "manual") continue;
      const ifProfiles = new Map(list(apic, `access_policies.${role}_interface_profiles`).map((p) => [String(p.name), p]));
      const fexProfiles = new Map(list(apic, "access_policies.fex_interface_profiles").map((p) => [String(p.name), p]));
      for (const sp of list(apic, `access_policies.${role}_switch_profiles`)) {
        const nodes = blockNodes(sp.selectors);
        for (const name of arr(sp.interface_profiles).map(String)) {
          const ip = ifProfiles.get(name);
          if (!ip) continue;
          for (const s of arr(ip.selectors).filter(isMap)) {
            const where = `${role}_switch_profiles[${sp.name}] → ${role}_interface_profiles[${name}].selectors[${s.name}]`;
            for (const b of arr(s.port_blocks).filter(isMap)) {
              // FEX をつなぐセレクタ：その FEX のポートは fex_interface_profiles 側に書く
              if (role === "leaf" && s.fex_id !== undefined) {
                eachPort(b, (m, p) => { for (const n of nodes) uplinks.push({ node: n, fex: String(s.fex_id), module: m, port: String(p), where }); });
                continue;
              }
              if (s.policy_group === undefined) continue;
              eachPort(b, (m, p) => { for (const n of nodes) put(n, "", m, p, s.policy_group, where); });
            }
            if (role === "leaf" && s.fex_id !== undefined && s.fex_profile !== undefined) {
              const fp = fexProfiles.get(String(s.fex_profile));
              if (!fp) continue;
              for (const fs of arr(fp.selectors).filter(isMap)) {
                if (fs.policy_group === undefined) continue;
                for (const b of arr(fs.port_blocks).filter(isMap)) eachPort(b, (m, p) => {
                  for (const n of nodes) put(n, s.fex_id, m, p, fs.policy_group, `${where} → fex_interface_profiles[${fp.name}].selectors[${fs.name}]`);
                });
              }
            }
          }
        }
      }
    }
    return {
      modes, size: idx.size,
      lookup: (node, mod, port, fex) => idx.get(key(String(node), fex, mod, port)) || [],
      // PG を使うポート（vPC・PC の Static Port は PG 名で指すため）
      byPg: (pg, nodes) => all.filter((e) => e.pg === String(pg) && (!nodes || nodes.includes(e.node))),
      fexUplinks: (node, fex) => uplinks.filter((u) => u.node === String(node) && (fex === undefined || u.fex === String(fex))),
      roleOf,
    };
  }

  /**
   * Static Port・L3Out インターフェースなどの「パス」を正規化し、ポートの PG を引く。
   * p: { pod_id, node_id, node2_id, fex_id, fex2_id, module, port, sub_port, channel }
   */
  function pathOf(p, ports, podOf) {
    const pairs = [[p.node_id, p.fex_id], [p.node2_id, p.fex2_id]].filter(([n]) => n !== undefined).map(([n, f]) => [String(n), f === undefined ? "" : String(f)]);
    // vPC のノード順をそろえる（101-102 と 102-101 を同じパスとして扱う）
    pairs.sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
    const nodes = pairs.map((x) => x[0]);
    const pod = p.pod_id !== undefined ? String(p.pod_id) : (podOf && podOf.get(nodes[0])) || "1";
    const fex = pairs.map((x) => x[1]).filter(Boolean).join("-");
    const mod = num(p.module, 1);
    const intf = p.channel !== undefined ? `PG ${p.channel}` : `eth${mod}/${p.port}${p.sub_port !== undefined ? "/" + p.sub_port : ""}`;
    // ポートの PG：vPC・PC は channel がそのまま PG 名。単ポートは各ノード（FEX ならその FEX）の索引から
    const hits = p.channel !== undefined ? [] : pairs.flatMap(([n, f]) => (ports ? ports.lookup(n, mod, p.port, f) : []));
    const pgs = p.channel !== undefined ? [String(p.channel)] : [...new Set(hits.map((e) => e.pg))];
    return { nodes, pairs, pod, fex, key: [pod, nodes.join("-"), fex, intf].join("|"), label: `Pod${pod} Node${nodes.join("-")}${fex ? " FEX" + fex : ""} ${intf}`, pgs, hits };
  }

  const api = { interfaceMode, interfaceModes, podProfilesAuto, portIndex, pathOf, flag, nodeRoles };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).access = api;
})(typeof window !== "undefined" ? window : globalThis);
