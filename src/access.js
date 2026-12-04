/*
 * ポートと Interface Policy Group の対応を、NaC の書き方の違いを吸収して引く。
 *
 * NaC では、ポートの PG を書く場所が設定で変わる（nac-aci の aci_interface_policies.tf / aci_access_policies.tf）：
 *   new  : new_interface_configuration: true                         → interface_policies.nodes[].interfaces[]
 *   auto : auto_generate_switch_pod_profiles または
 *          auto_generate_access_leaf_switch_interface_profiles: true  → interface_policies.nodes[].interfaces[]
 *          （NaC がノードごとのスイッチ／インターフェースプロファイルを作る）
 *   manual: どちらも false                                           → access_policies.leaf_switch_profiles と
 *          leaf_interface_profiles（セレクタとポートブロック）を自分で書く。interface_policies.nodes は使われない
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const list = (o, path) => arr(path.split(".").reduce((c, k) => (isMap(c) ? c[k] : undefined), o)).filter(isMap);
  const num = (v, d) => (v === undefined || v === null || v === "" || !isFinite(Number(v)) ? d : Number(v));

  // apic 直下のフラグ：YAML → defaults.nac.yaml → モジュールの既定値
  function flag(apic, name, model, userDefaults) {
    if (isMap(apic) && apic[name] !== undefined && apic[name] !== null) return apic[name] === true;
    const d = model ? model.defaultOf("", name, userDefaults) : null;
    return !!(d && d.v === true);
  }

  function interfaceMode(apic, model, userDefaults) {
    if (flag(apic, "new_interface_configuration", model, userDefaults)) return "new";
    if (flag(apic, "auto_generate_switch_pod_profiles", model, userDefaults) || flag(apic, "auto_generate_access_leaf_switch_interface_profiles", model, userDefaults)) return "auto";
    return "manual";
  }
  function podProfilesAuto(apic, model, userDefaults) {
    return flag(apic, "auto_generate_switch_pod_profiles", model, userDefaults) || flag(apic, "auto_generate_pod_profiles", model, userDefaults);
  }

  /**
   * ポート → PG の索引。lookup(node, module, port) が [{ pg, where }] を返す。
   * where は表示用（どこに書かれているか）。
   */
  function portIndex(apic, mode) {
    const idx = new Map(), all = [];
    const put = (node, mod, port, pg, where) => {
      const k = `${node}|${mod}|${port}`;
      const e = { node: String(node), module: mod, port: String(port), pg: String(pg), where };
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(e);
      all.push(e);
    };
    if (mode === "new" || mode === "auto") {
      for (const n of list(apic, "interface_policies.nodes")) for (const i of arr(n.interfaces).filter(isMap)) {
        if (i.policy_group !== undefined) put(String(n.id), num(i.module, 1), String(i.port), i.policy_group, `interface_policies.nodes[${n.id}].interfaces[${num(i.module, 1)}/${i.port}]`);
      }
    } else {
      const ifProfiles = new Map(list(apic, "access_policies.leaf_interface_profiles").map((p) => [String(p.name), p]));
      for (const sp of list(apic, "access_policies.leaf_switch_profiles")) {
        const nodes = new Set();
        for (const sel of arr(sp.selectors).filter(isMap)) for (const b of arr(sel.node_blocks).filter(isMap)) {
          const from = num(b.from, NaN), to = num(b.to, from);
          // 範囲が異常に広いときは展開しない（入力の誤りで止まらないように）
          if (isFinite(from) && isFinite(to) && to >= from && to - from <= 4000) for (let n = from; n <= to; n++) nodes.add(String(n));
        }
        for (const name of arr(sp.interface_profiles).map(String)) {
          const ip = ifProfiles.get(name);
          if (!ip) continue;
          for (const s of arr(ip.selectors).filter(isMap)) {
            if (s.policy_group === undefined) continue;
            for (const b of arr(s.port_blocks).filter(isMap)) {
              const fm = num(b.from_module, 1), tm = num(b.to_module, fm), fp = num(b.from_port, NaN), tp = num(b.to_port, fp);
              if (!isFinite(fp) || !isFinite(tp) || tp < fp || tp - fp > 512 || tm < fm || tm - fm > 32) continue;
              for (const n of nodes) for (let m = fm; m <= tm; m++) for (let p = fp; p <= tp; p++) {
                put(n, m, String(p), s.policy_group, `leaf_switch_profiles[${sp.name}] → leaf_interface_profiles[${name}].selectors[${s.name}]`);
              }
            }
          }
        }
      }
    }
    return {
      mode, size: idx.size,
      lookup: (node, mod, port) => idx.get(`${node}|${num(mod, 1)}|${port}`) || [],
      // PG を使うポート（vPC・PC の Static Port は PG 名で指すため）
      byPg: (pg, nodes) => all.filter((e) => e.pg === String(pg) && (!nodes || nodes.includes(e.node))),
    };
  }

  const api = { interfaceMode, podProfilesAuto, portIndex, flag };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).access = api;
})(typeof window !== "undefined" ? window : globalThis);
