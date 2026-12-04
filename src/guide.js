/*
 * ガイド：「どこに何の設定があるか」を、読み込んだ YAML で 1 段ずつたどって見せる。
 * 章ごとに、起点（Static Port・EPG・Pod）から参照をたどり、各オブジェクトについて
 *   APIC GUI での場所 / YAML のパス / ツールのシート
 * を並べる。図は 1 段ずつ箱を足していく（Cisco のアクセスポリシー解説と同じ見せ方。図そのものは自前）。
 * DOM を使わない（Node で単体テストできる）。
 *
 * 箱の状態：unloaded（参照先の一覧ごと読み込んでいない）/ ok（データにある）/ missing（参照しているのにデータに無い）/ ng（あるが条件を満たさない：VLAN が範囲外など）/ absent（設定していない）/ na（この起点では関係しない）/ auto（NaC が自動で作る）
 */
(function (root) {
  "use strict";
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : root.OMP.nac;
  const { isMap } = N;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const str = (v) => (v === undefined || v === null ? "" : String(v));
  const at = (o, path) => path.split(".").reduce((c, k) => (isMap(c) ? c[k] : undefined), o);
  const list = (o, path) => arr(at(o, path)).filter(isMap);
  const byName = (o, path, name) => list(o, path).find((x) => str(x.name) === str(name));

  // ---------- 章の定義（箱の位置・色・説明・GUI の場所・YAML・シート） ----------
  // GUI の場所は APIC 6.0 を想定。画面で確かめていない箇所があるため、UI に注記を出す。
  const CHAPTERS = {
    access: {
      label: "① Access Policy",
      start: "Static Port",
      intro: "ポートに VLAN を通すまでの設定",
      boxes: {
        node: { col: 0, row: 0, layer: "node", title: "Leaf", gui: "Fabric > Inventory > Fabric Membership", yaml: "node_policies.nodes", sheet: "node_policies.nodes" },
        vpc: { col: 0, row: 1, layer: "node", title: "vPC 保護グループ", gui: "Fabric > Access Policies > Policies > Switch > Virtual Port Channel default", yaml: "node_policies.vpc_groups.groups", sheet: "node_policies.vpc_groups.groups" },
        intf: { col: 1, row: 0, layer: "intf", title: "Interface", gui: "Fabric > Access Policies > Interface Configuration", yaml: "interface_policies.nodes[].interfaces[]", sheet: "interface_policies.nodes.interfaces" },
        pg: { col: 2, row: 0, layer: "pg", title: "Interface Policy Group", gui: "Fabric > Access Policies > Interfaces > Leaf Interfaces > Policy Groups", yaml: "access_policies.leaf_interface_policy_groups", sheet: "access_policies.leaf_interface_policy_groups" },
        pol: { col: 3, row: 0, layer: "pg", title: "Interface Policy", gui: "Fabric > Access Policies > Policies > Interface", yaml: "access_policies.interface_policies.*", sheet: "" },
        aaep: { col: 2, row: 1, layer: "pg", title: "AAEP", gui: "Fabric > Access Policies > Policies > Global > Attachable Access Entity Profiles", yaml: "access_policies.aaeps", sheet: "access_policies.aaeps" },
        dom: { col: 2, row: 2, layer: "dom", title: "Physical Domain", gui: "Fabric > Access Policies > Physical and External Domains > Physical Domains", yaml: "access_policies.physical_domains", sheet: "access_policies.physical_domains" },
        pool: { col: 2, row: 3, layer: "dom", title: "VLAN Pool", gui: "Fabric > Access Policies > Pools > VLAN", yaml: "access_policies.vlan_pools", sheet: "access_policies.vlan_pools.ranges" },
        epg: { col: 0, row: 2, layer: "tenant", title: "EPG", gui: "Tenants > (Tenant) > Application Profiles > (AP) > Application EPGs", yaml: "tenants[].application_profiles[].endpoint_groups[]", sheet: "tenants.application_profiles.endpoint_groups" },
        sp: { col: 1, row: 3, layer: "tenant", title: "Static Port", gui: "Tenants > (Tenant) > … > (EPG) > Static Ports", yaml: "…endpoint_groups[].static_ports[]", sheet: "tenants.application_profiles.endpoint_groups.static_ports" },
      },
      edges: [["node", "intf"], ["intf", "pg"], ["pg", "pol"], ["vpc", "node"], ["pg", "aaep"], ["aaep", "dom"], ["dom", "pool"], ["epg", "dom"], ["epg", "sp"], ["sp", "intf", "ref"]],
      steps: [
        { show: ["node"], head: "Leaf", yaml: "node_policies.nodes", text: "ID・名前・Pod を書きます。" },
        { show: ["intf"], head: "インターフェース", yaml: "interface_policies.nodes[].interfaces[]", text: "ポート番号と Policy Group を書きます。new_interface_configuration か auto_generate_* が false なら、leaf_switch_profiles と leaf_interface_profiles に書きます。" },
        { show: ["pg", "pol"], head: "Policy Group", yaml: "access_policies.leaf_interface_policy_groups", text: "LLDP・CDP・LACP などのポート設定を束ねます。vPC は type: vpc。" },
        { show: ["vpc"], head: "vPC 保護グループ", yaml: "node_policies.vpc_groups", text: "vPC を組む 2 台の Leaf。vPC の Static Port に必須です。" },
        { show: ["pool"], head: "VLAN Pool", yaml: "access_policies.vlan_pools", text: "使ってよい VLAN の範囲です。" },
        { show: ["dom"], head: "Domain", yaml: "access_policies.physical_domains", text: "VLAN Pool を EPG に使わせる単位です。" },
        { show: ["aaep"], head: "AAEP", yaml: "access_policies.aaeps", text: "Policy Group と Domain を結びます。" },
        { show: ["epg"], head: "EPG", yaml: "endpoint_groups[].physical_domains", text: "Domain を指定します。ポートの AAEP に含まれる Domain が必要です。" },
        { show: ["sp"], head: "Static Port", yaml: "endpoint_groups[].static_ports", text: "ポート（vPC は PG 名）と VLAN を指定します。VLAN は VLAN Pool の範囲内に。" },
      ],
      resolve: resolveAccess,
    },
    tenant: {
      label: "② Tenant",
      start: "EPG",
      intro: "EPG から BD・VRF・Contract・L3Out へ",
      boxes: {
        tenant: { col: 0, row: 0, layer: "tenant", title: "Tenant / AP", gui: "Tenants > ALL TENANTS ／ Tenants > (Tenant) > Application Profiles", yaml: "tenants[].application_profiles[]", sheet: "tenants.application_profiles" },
        epg: { col: 0, row: 1, layer: "tenant", title: "EPG", gui: "Tenants > (Tenant) > Application Profiles > (AP) > Application EPGs", yaml: "…application_profiles[].endpoint_groups[]", sheet: "tenants.application_profiles.endpoint_groups" },
        bd: { col: 1, row: 1, layer: "net", title: "Bridge Domain", gui: "Tenants > (Tenant) > Networking > Bridge Domains", yaml: "tenants[].bridge_domains[]", sheet: "tenants.bridge_domains" },
        vrf: { col: 2, row: 1, layer: "net", title: "VRF", gui: "Tenants > (Tenant) > Networking > VRFs", yaml: "tenants[].vrfs[]", sheet: "tenants.vrfs" },
        con: { col: 0, row: 2, layer: "con", title: "Contract", gui: "Tenants > (Tenant) > Contracts > Standard", yaml: "tenants[].contracts[]", sheet: "tenants.contracts" },
        flt: { col: 1, row: 2, layer: "con", title: "Filter", gui: "Tenants > (Tenant) > Contracts > Filters", yaml: "tenants[].filters[]", sheet: "tenants.filters.entries" },
        l3out: { col: 2, row: 0, layer: "net", title: "L3Out", gui: "Tenants > (Tenant) > Networking > L3Outs", yaml: "tenants[].l3outs[]", sheet: "tenants.l3outs" },
        rdom: { col: 3, row: 0, layer: "dom", title: "L3 Domain / VLAN Pool", gui: "Fabric > Access Policies > Physical and External Domains > L3 Domains", yaml: "access_policies.routed_domains", sheet: "access_policies.routed_domains" },
      },
      edges: [["tenant", "epg"], ["epg", "bd"], ["bd", "vrf"], ["epg", "con"], ["con", "flt"], ["bd", "l3out"], ["l3out", "rdom"]],
      steps: [
        { show: ["tenant"], head: "Tenant / AP", yaml: "tenants[].application_profiles[]", text: "テナントと、その中の Application Profile です。" },
        { show: ["epg"], head: "EPG", yaml: "endpoint_groups[]", text: "同じポリシーを適用する端末のまとまりです。" },
        { show: ["bd"], head: "Bridge Domain", yaml: "bridge_domains[]", text: "EPG の bridge_domain で指定します。サブネットは BD に書きます。" },
        { show: ["vrf"], head: "VRF", yaml: "vrfs[]", text: "BD の vrf で指定します。common の VRF も使えます。" },
        { show: ["con", "flt"], head: "Contract / Filter", yaml: "contracts[] / filters[]", text: "EPG の providers・consumers で Contract を、Contract の subjects で Filter を指定します。" },
        { show: ["l3out", "rdom"], head: "L3Out", yaml: "l3outs[]", text: "BD の l3outs で指定します。L3 Domain を通じて ① につながります。" },
      ],
      resolve: resolveTenant,
    },
    fabric: {
      label: "③ Fabric 共通設定",
      start: "Pod",
      intro: "NTP・SNMP・BGP などファブリック全体の設定",
      boxes: {
        pod: { col: 0, row: 0, layer: "node", title: "Pod", gui: "Fabric > Inventory > Pod Fabric Setup Policy", yaml: "pod_policies.pods", sheet: "pod_policies.pods" },
        prof: { col: 1, row: 0, layer: "fab", title: "Pod Profile / Selector", gui: "Fabric > Fabric Policies > Pods > Profiles", yaml: "fabric_policies.pod_profiles", sheet: "fabric_policies.pod_profiles.selectors" },
        podpg: { col: 2, row: 0, layer: "fab", title: "Pod Policy Group", gui: "Fabric > Fabric Policies > Pods > Policy Groups", yaml: "fabric_policies.pod_policy_groups", sheet: "fabric_policies.pod_policy_groups" },
        ntp: { col: 3, row: 0, layer: "pol", title: "Date and Time（NTP）", gui: "Fabric > Fabric Policies > Policies > Pod > Date and Time", yaml: "fabric_policies.pod_policies.date_time_policies", sheet: "fabric_policies.pod_policies.date_time_policies.ntp_servers" },
        snmp: { col: 3, row: 1, layer: "pol", title: "SNMP", gui: "Fabric > Fabric Policies > Policies > Pod > SNMP", yaml: "fabric_policies.pod_policies.snmp_policies", sheet: "fabric_policies.pod_policies.snmp_policies" },
        bgp: { col: 2, row: 2, layer: "pol", title: "BGP AS / Route Reflector", gui: "System > System Settings > BGP Route Reflector", yaml: "fabric_policies.fabric_bgp_as / fabric_bgp_rr", sheet: "" },
        dns: { col: 1, row: 1, layer: "pol", title: "DNS Profile", gui: "Fabric > Fabric Policies > Policies > Global > DNS Profiles", yaml: "fabric_policies.dns_policies", sheet: "fabric_policies.dns_policies" },
      },
      edges: [["pod", "prof"], ["prof", "podpg"], ["podpg", "ntp"], ["podpg", "snmp"], ["podpg", "bgp"]],
      steps: [
        { show: ["pod"], head: "Pod", yaml: "pod_policies.pods", text: "Pod ID と TEP Pool です。" },
        { show: ["prof"], head: "Pod Profile", yaml: "fabric_policies.pod_profiles", text: "どの Pod にどの Policy Group を当てるかを決めます。" },
        { show: ["podpg"], head: "Pod Policy Group", yaml: "fabric_policies.pod_policy_groups", text: "日時・SNMP などのポリシーを束ねます。" },
        { show: ["ntp", "snmp"], head: "NTP / SNMP", yaml: "fabric_policies.pod_policies", text: "名前で定義し、Pod Policy Group から参照します。" },
        { show: ["bgp"], head: "BGP AS / RR", yaml: "fabric_bgp_as / fabric_bgp_rr", text: "ファブリック内 BGP の AS 番号と、RR になる Spine です。" },
        { show: ["dns"], head: "DNS", yaml: "fabric_policies.dns_policies", text: "Pod Policy Group とは別に定義します。" },
      ],
      resolve: resolveFabric,
    },
  };

  // ---------- 起点の候補 ----------
  function starts(apic, chapter) {
    const out = [];
    if (chapter === "access") {
      for (const t of list(apic, "tenants")) for (const ap of list(t, "application_profiles")) for (const e of list(ap, "endpoint_groups")) {
        list(e, "static_ports").forEach((p, i) => {
          const nodes = [p.node_id, p.node2_id].filter((x) => x !== undefined).join("-");
          const intf = p.channel !== undefined ? `PG ${p.channel}` : `eth${p.module !== undefined ? p.module : 1}/${p.port}`;
          out.push({ key: JSON.stringify([str(t.name), str(ap.name), str(e.name), i]), label: `${t.name} / ${e.name}：Node ${nodes} ${intf} VLAN ${str(p.vlan)}` });
        });
      }
    } else if (chapter === "tenant") {
      for (const t of list(apic, "tenants")) for (const ap of list(t, "application_profiles")) for (const e of list(ap, "endpoint_groups")) {
        out.push({ key: JSON.stringify([str(t.name), str(ap.name), str(e.name)]), label: `${t.name} / ${ap.name} / ${e.name}` });
      }
    } else {
      for (const p of list(apic, "pod_policies.pods")) out.push({ key: JSON.stringify([str(p.id)]), label: `Pod ${p.id}` });
      if (!out.length) out.push({ key: JSON.stringify(["1"]), label: "Pod 1（pods の定義なし）" });
    }
    return out;
  }

  const R = (status, items, note) => ({ status, items: items || [], note: note || "" });
  // 参照先の一覧がデータに 1 件も無いときは「未読込」（別ファイルで管理していて読み込んでいないだけのことが多い。確認事項と同じ扱い）
  const missOr = (apic, ...paths) => (paths.some((p) => list(apic, p).length) ? "missing" : "unloaded");
  // 値の無い行（「tep_pool: 」など）は出さない
  const item = (label, lines) => ({ label: str(label), lines: (lines || []).filter((x) => x !== "" && x !== undefined && !/:\s*$/.test(String(x))) });

  function findEpg(apic, tn, apn, en) {
    const t = byName(apic, "tenants", tn), ap = t && byName(t, "application_profiles", apn), e = ap && byName(ap, "endpoint_groups", en);
    return { t, ap, e };
  }

  function resolveAccess(apic, key, ctx) {
    const [tn, apn, en, idx] = JSON.parse(key);
    const { t, e } = findEpg(apic, tn, apn, en);
    const sp = e && list(e, "static_ports")[idx];
    const out = {};
    if (!sp) return out;
    const nodes = [sp.node_id, sp.node2_id].filter((x) => x !== undefined).map(str);
    const nodeDefs = list(apic, "node_policies.nodes");
    const nodeKnown = nodeDefs.length > 0;
    out.node = R(nodes.every((n) => nodeDefs.some((d) => str(d.id) === n)) ? "ok" : nodeKnown ? "missing" : "unloaded",
      nodes.map((n) => { const d = nodeDefs.find((x) => str(x.id) === n); return item(d ? `${d.name || "Node"} (${n})` : `Node ${n}`, d ? [`role: ${str(d.role)}`, `pod: ${str(d.pod)}`] : ["node_policies に無い"]); }));
    const isVpc = sp.node2_id !== undefined;
    if (isVpc) {
      const g = list(apic, "node_policies.vpc_groups.groups").find((x) => new Set([str(x.switch_1), str(x.switch_2)]).size === 2 && nodes.includes(str(x.switch_1)) && nodes.includes(str(x.switch_2)));
      out.vpc = g ? R("ok", [item(g.name, [`id: ${str(g.id)}`, `${g.switch_1} - ${g.switch_2}`])]) : R(missOr(apic, "node_policies.vpc_groups.groups"), [item(`Node ${nodes.join(" - ")}`, ["vpc_groups に組が無い"])]);
    } else out.vpc = R("na", [], "vPC ではないので不要");
    const mod = sp.module !== undefined ? sp.module : 1;
    // ポートと PG の対応は、NaC の書き方（new / auto / manual）で書く場所が違う（access.js）
    const ports = ctx.ports;
    const ifs = sp.channel !== undefined ? ports.byPg(sp.channel, nodes) : nodes.flatMap((n) => ports.lookup(n, mod, sp.port));
    const manual = ports.mode === "manual";
    if (manual) out.intf_box = { title: "Interface Profile / Selector", yaml: "access_policies.leaf_switch_profiles → leaf_interface_profiles", sheet: "access_policies.leaf_interface_profiles.selectors",
      gui: "Fabric > Access Policies > Switches > Leaf Switches > Profiles ／ Interfaces > Leaf Interfaces > Profiles" };
    const src = manual ? "access_policies.leaf_interface_profiles" : "interface_policies.nodes";
    out.intf = ifs.length ? R("ok", ifs.map((e) => item(`Node ${e.node} eth${e.module}/${e.port}`, [`policy_group: ${e.pg}`, e.where])))
      : R(missOr(apic, manual ? "access_policies.leaf_interface_profiles" : "interface_policies.nodes"), [], sp.channel !== undefined ? `PG ${sp.channel} を使うポートが ${src} に無い` : `このポートが ${src} に無い`);
    const pgName = sp.channel !== undefined ? str(sp.channel) : ifs.length ? ifs[0].pg : "";
    const pg = pgName && (byName(apic, "access_policies.leaf_interface_policy_groups", pgName) || byName(apic, "access_policies.spine_interface_policy_groups", pgName));
    out.pg = pg ? R("ok", [item(pg.name, [`type: ${str(pg.type || "access")}`, `aaep: ${str(pg.aaep)}`])]) : pgName ? R(missOr(apic, "access_policies.leaf_interface_policy_groups", "access_policies.spine_interface_policy_groups"), [item(pgName, ["policy group が無い"])]) : R("absent");
    const pols = pg ? ["link_level_policy", "cdp_policy", "lldp_policy", "port_channel_policy", "spanning_tree_policy", "mcp_policy"].filter((k) => pg[k] !== undefined).map((k) => item(`${k.replace(/_policy$/, "")}: ${pg[k]}`)) : [];
    out.pol = pg ? (pols.length ? R("ok", pols) : R("absent", [], "指定なし（既定のポリシー）")) : R("absent");
    const aaep = pg && pg.aaep !== undefined ? byName(apic, "access_policies.aaeps", pg.aaep) : null;
    out.aaep = aaep ? R("ok", [item(aaep.name, [`domains: ${arr(aaep.physical_domains).concat(arr(aaep.routed_domains)).join(", ")}`])]) : pg && pg.aaep !== undefined ? R(missOr(apic, "access_policies.aaeps"), [item(pg.aaep, ["aaeps に無い"])]) : R("absent", [], pg ? "PG に aaep が無い" : "");
    const aaepDoms = new Set(aaep ? arr(aaep.physical_domains).map(str) : []);
    const doms = [...new Set(arr(e.physical_domains).map(str))];
    const domItems = doms.map((d) => { const def = byName(apic, "access_policies.physical_domains", d); return { d, def, inAaep: aaepDoms.has(d) }; });
    out.dom = doms.length ? R(domItems.some((x) => x.def && (!aaep || x.inAaep)) ? "ok" : domItems.some((x) => x.def) ? "ng" : missOr(apic, "access_policies.physical_domains"),
      domItems.map((x) => item(x.d, [x.def ? `vlan_pool: ${str(x.def.vlan_pool)}` : "physical_domains に無い", aaep ? (x.inAaep ? "AAEP に含まれる" : "AAEP に含まれない") : ""])))
      : arr(e.vmware_vmm_domains).length ? R("na", [], "VMM ドメインのみ（ガイドは Physical Domain をたどる）") : R("missing", [], "EPG に physical_domains が無い");
    const vlan = Number(sp.vlan);
    const poolItems = domItems.filter((x) => x.def && x.def.vlan_pool !== undefined).map((x) => {
      const p = byName(apic, "access_policies.vlan_pools", x.def.vlan_pool);
      const ranges = p ? list(p, "ranges").map((r) => [Number(r.from), Number(r.to !== undefined ? r.to : r.from)]) : [];
      return { name: str(x.def.vlan_pool), p, ranges, hit: ranges.some(([a, b]) => vlan >= a && vlan <= b) };
    });
    out.pool = poolItems.length ? R(poolItems.some((x) => x.hit) ? "ok" : poolItems.some((x) => x.p) ? "ng" : missOr(apic, "access_policies.vlan_pools"),
      poolItems.map((x) => item(x.name, [x.p ? x.ranges.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", ") : "vlan_pools に無い", x.p ? (x.hit ? `VLAN ${sp.vlan} は範囲内` : `VLAN ${sp.vlan} は範囲外`) : ""]))) : R("absent");
    out.epg = R("ok", [item(e.name, [`tenant: ${tn}`, `domains: ${doms.join(", ")}`])]);
    out.sp = R("ok", [item(`Node ${nodes.join("-")} ${sp.channel !== undefined ? `PG ${sp.channel}` : `eth${mod}/${sp.port}`}`, [`vlan: ${str(sp.vlan)}`, `mode: ${str(sp.mode || "regular")}`])]);
    return out;
  }

  function resolveTenant(apic, key) {
    const [tn, apn, en] = JSON.parse(key);
    const { t, ap, e } = findEpg(apic, tn, apn, en);
    const out = {};
    if (!e) return out;
    const common = byName(apic, "tenants", "common");
    const inT = (path, name) => byName(t, path, name) || (common && byName(common, path, name));
    out.tenant = R("ok", [item(t.name, [`AP: ${ap.name}`, str(t.description)])]);
    out.epg = R("ok", [item(e.name, [str(e.description)])]);
    const bd = e.bridge_domain !== undefined ? inT("bridge_domains", e.bridge_domain) : null;
    out.bd = bd ? R("ok", [item(bd.name, list(bd, "subnets").slice(0, 3).map((s) => str(s.ip)))]) : e.bridge_domain !== undefined ? R("missing", [item(e.bridge_domain, ["bridge_domains に無い"])]) : R("absent");
    const vrf = bd && bd.vrf !== undefined ? inT("vrfs", bd.vrf) : null;
    out.vrf = vrf ? R("ok", [item(vrf.name, [byName(t, "vrfs", bd.vrf) ? "" : "common"])]) : bd && bd.vrf !== undefined ? R("missing", [item(bd.vrf, ["vrfs に無い"])]) : R(bd ? "absent" : "na");
    const c = isMap(e.contracts) ? e.contracts : {};
    const cons = [].concat(arr(c.providers).map((n) => ["P", n]), arr(c.consumers).map((n) => ["C", n]), arr(c.imported_consumers).map((n) => ["IC", n]));
    const conDefs = cons.map(([k, n]) => ({ k, n: str(n), def: inT("contracts", n) || byName(t, "imported_contracts", n) }));
    out.con = cons.length ? R(conDefs.every((x) => x.def) ? "ok" : "missing", conDefs.map((x) => item(`${x.k}: ${x.n}`, [x.def ? str(x.def.scope || "") : "contracts に無い"]))) : R("absent", [], "Contract なし");
    const flts = [...new Set(conDefs.filter((x) => x.def).flatMap((x) => list(x.def, "subjects").flatMap((s) => arr(s.filters).map((f) => str(isMap(f) ? f.filter : f)))))];
    out.flt = flts.length ? R("ok", flts.map((f) => { const d = inT("filters", f); return item(f, d ? list(d, "entries").slice(0, 2).map((x) => `${str(x.protocol || x.ethertype)} ${str(x.destination_from_port || "")}`.trim()) : [f === "default" ? "APIC 組み込み（common）" : "filters に無い"]); })) : R(cons.length ? "absent" : "na");
    const l3s = bd ? arr(bd.l3outs).map(str) : [];
    const l3Defs = l3s.map((n) => ({ n, def: inT("l3outs", n) }));
    out.l3out = l3s.length ? R(l3Defs.every((x) => x.def) ? "ok" : "missing", l3Defs.map((x) => item(x.n, [x.def ? `vrf: ${str(x.def.vrf)}` : "l3outs に無い", x.def ? `domain: ${str(x.def.domain)}` : ""]))) : R("absent", [], "BD に l3outs なし");
    const rd = l3Defs.filter((x) => x.def && x.def.domain !== undefined).map((x) => { const d = byName(apic, "access_policies.routed_domains", x.def.domain); return { n: str(x.def.domain), d }; });
    out.rdom = rd.length ? R(rd.every((x) => x.d) ? "ok" : missOr(apic, "access_policies.routed_domains"), rd.map((x) => item(x.n, [x.d ? `vlan_pool: ${str(x.d.vlan_pool)}` : "routed_domains に無い"]))) : R(l3s.length ? "absent" : "na");
    return out;
  }

  function resolveFabric(apic, key, ctx) {
    const [podId] = JSON.parse(key);
    const out = {};
    const pod = list(apic, "pod_policies.pods").find((p) => str(p.id) === podId);
    out.pod = pod ? R("ok", [item(`Pod ${pod.id}`, [`tep_pool: ${str(pod.tep_pool)}`])]) : R("absent", [], "pod_policies.pods に定義なし");
    let sel = null, prof = null;
    for (const p of list(apic, "fabric_policies.pod_profiles")) for (const s of list(p, "selectors")) {
      const all = str(s.type || "range") === "all";
      const inBlock = list(s, "pod_blocks").some((b) => Number(podId) >= Number(b.from) && Number(podId) <= Number(b.to !== undefined ? b.to : b.from));
      if (!sel && (all || inBlock)) { sel = s; prof = p; }
    }
    // auto_generate_(switch_)pod_profiles のときは、NaC が Pod ごとにプロファイルを作り、pods[].policy の Policy Group を当てる
    const auto = ctx.autoPodProfiles && pod;
    const pgRef = sel ? sel.policy : auto ? pod.policy : undefined;
    out.prof = sel ? R("ok", [item(`${prof.name} / ${sel.name}`, [`type: ${str(sel.type || "range")}`, `policy: ${str(sel.policy)}`])])
      : auto ? R("auto", [item(`Pod ${pod.id} 用（自動作成）`, [`policy: ${str(pod.policy)}（pods[].policy）`])], "auto_generate_pod_profiles または auto_generate_switch_pod_profiles")
      : R("absent", [], "この Pod に当たるセレクタが無い");
    const pg = pgRef !== undefined ? byName(apic, "fabric_policies.pod_policy_groups", pgRef) : null;
    out.podpg = pg ? R("ok", [item(pg.name, [pg.date_time_policy ? `date_time: ${pg.date_time_policy}` : "", pg.snmp_policy ? `snmp: ${pg.snmp_policy}` : ""])]) : pgRef !== undefined ? R(missOr(apic, "fabric_policies.pod_policy_groups"), [item(pgRef, ["pod_policy_groups に無い"])]) : R("absent");
    const dt = pg && pg.date_time_policy !== undefined ? byName(apic, "fabric_policies.pod_policies.date_time_policies", pg.date_time_policy) : null;
    out.ntp = dt ? R("ok", [item(dt.name, list(dt, "ntp_servers").slice(0, 3).map((s) => `${str(s.hostname_ip)}${s.preferred ? " (preferred)" : ""}`))]) : pg && pg.date_time_policy !== undefined ? R("missing", [item(pg.date_time_policy, ["date_time_policies に無い"])]) : R("absent");
    const sn = pg && pg.snmp_policy !== undefined ? byName(apic, "fabric_policies.pod_policies.snmp_policies", pg.snmp_policy) : null;
    // コミュニティ名は秘密の値なので件数だけ出す
    out.snmp = sn ? R("ok", [item(sn.name, [`communities: ${arr(sn.communities).length} 件`, sn.location ? `location: ${sn.location}` : ""])]) : pg && pg.snmp_policy !== undefined ? R("missing", [item(pg.snmp_policy, ["snmp_policies に無い"])]) : R("absent");
    const as = at(apic, "fabric_policies.fabric_bgp_as");
    const rr = arr(at(apic, "fabric_policies.fabric_bgp_rr")).map((x) => (isMap(x) ? str(x.node_id) : str(x)));
    out.bgp = as !== undefined || rr.length ? R("ok", [item(`AS ${str(as)}`, [rr.length ? `RR: ${rr.join(", ")}` : "RR の指定なし"])]) : R("absent");
    const dns = list(apic, "fabric_policies.dns_policies");
    out.dns = dns.length ? R("ok", dns.map((d) => item(d.name, list(d, "providers").slice(0, 2).map((p) => str(p.ip))))) : R("absent");
    return out;
  }

  // ---------- 図 ----------
  const COL_W = 200, COL_GAP = 46, ROW_H = 96, ROW_GAP = 30, PAD = 16, TOP = 16;
  const LAYER = {
    node: { fill: "#e3f4ef", stroke: "#0f6e56", ink: "#085041" }, intf: { fill: "#eeedfe", stroke: "#534ab7", ink: "#3c3489" },
    pg: { fill: "#faece7", stroke: "#993c1d", ink: "#712b13" }, dom: { fill: "#e6f1fb", stroke: "#185fa5", ink: "#0c447c" },
    tenant: { fill: "#f1efe8", stroke: "#5f5e5a", ink: "#444441" }, net: { fill: "#e6f1fb", stroke: "#185fa5", ink: "#0c447c" },
    con: { fill: "#faeeda", stroke: "#854f0b", ink: "#633806" }, fab: { fill: "#eeedfe", stroke: "#534ab7", ink: "#3c3489" },
    pol: { fill: "#faece7", stroke: "#993c1d", ink: "#712b13" },
  };
  const esc = (s) => str(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const textW = (s, size) => [...str(s)].reduce((w, ch) => w + (ch.charCodeAt(0) > 0xff ? size : size * 0.6), 0);
  const fit = (s, size, w) => { s = str(s); if (textW(s, size) <= w) return s; let o = ""; for (const ch of s) { if (textW(o + ch + "…", size) > w) break; o += ch; } return o + "…"; };

  /** 章の step 段目までを描く。resolved は resolve() の結果（無ければ構造だけ） */
  function renderSvg(chapterId, step, resolved, opts) {
    opts = opts || {};
    const ch = CHAPTERS[chapterId];
    const shown = new Set(ch.steps.slice(0, step + 1).flatMap((s) => s.show));
    const fresh = new Set(ch.steps[step] ? ch.steps[step].show : []);
    const cols = Math.max(...Object.values(ch.boxes).map((b) => b.col)) + 1;
    const rows = Math.max(...Object.values(ch.boxes).map((b) => b.row)) + 1;
    const W = PAD * 2 + cols * COL_W + (cols - 1) * COL_GAP, H = TOP + PAD + rows * ROW_H + (rows - 1) * ROW_GAP;
    const pos = (b) => ({ x: PAD + b.col * (COL_W + COL_GAP), y: TOP + b.row * (ROW_H + ROW_GAP), w: COL_W, h: ROW_H });
    const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'Segoe UI', 'Meiryo UI', 'Hiragino Sans', sans-serif" role="img" aria-label="${esc(ch.label)}">`];
    out.push(`<defs><marker id="ga" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" stroke-width="1.5"/></marker></defs>`);
    // 線：同じ行なら水平、同じ列なら垂直、それ以外は L 字
    for (const [a, b, kind] of ch.edges) {
      if (!shown.has(a) || !shown.has(b)) continue;
      const A = pos(ch.boxes[a]), B = pos(ch.boxes[b]);
      let d;
      if (A.y === B.y) d = A.x < B.x ? `M${A.x + A.w},${A.y + A.h / 2} L${B.x - 2},${B.y + B.h / 2}` : `M${A.x},${A.y + A.h / 2} L${B.x + B.w + 2},${B.y + B.h / 2}`;
      else if (A.x === B.x) d = A.y < B.y ? `M${A.x + A.w / 2},${A.y + A.h} L${B.x + B.w / 2},${B.y - 2}` : `M${A.x + A.w / 2},${A.y} L${B.x + B.w / 2},${B.y + B.h + 2}`;
      // 行も列も違うときは、縦に出てから横に入る（横の線が他の箱や線と重ならないように）
      else d = `M${A.x + A.w / 2},${B.y > A.y ? A.y + A.h : A.y} L${A.x + A.w / 2},${B.y + B.h / 2} L${B.x > A.x ? B.x - 2 : B.x + B.w + 2},${B.y + B.h / 2}`;
      out.push(`<path d="${d}" fill="none" stroke="#7b8794" stroke-width="1.3"${kind === "ref" ? ` stroke-dasharray="4 3"` : ""} marker-end="url(#ga)"/>`);
    }
    for (let [id, b] of Object.entries(ch.boxes)) {
      if (!shown.has(id)) continue;
      const r = resolved ? resolved[id] : null;
      if (resolved && resolved[id + "_box"]) b = Object.assign({}, b, resolved[id + "_box"]);
      const p = pos(b), c = LAYER[b.layer];
      const st = r ? r.status : "ok";
      const dashed = st !== "ok";
      const bad = st === "missing" || st === "ng";
      // 未設定・対象外・未読込は灰色（エラーと見間違えないように）
      const quiet = st === "absent" || st === "na" || st === "unloaded";
      const stroke = bad ? "#c92a2a" : quiet ? "#9aa5b1" : c.stroke;
      const fill = st === "na" || st === "absent" || st === "unloaded" ? "#f7f7f5" : c.fill;
      out.push(`<g class="gbox" data-box="${id}"><title>${esc(b.title)}\n${esc(b.yaml)}</title>`);
      out.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${fresh.has(id) ? 2.4 : 1}"${dashed ? ` stroke-dasharray="5 3"` : ""}/>`);
      out.push(`<text x="${p.x + 10}" y="${p.y + 18}" font-size="11" font-weight="700" fill="${c.ink}">${esc(fit(b.title, 11, p.w - 20))}</text>`);
      const lines = [];
      if (r) {
        for (const it of r.items.slice(0, 2)) { lines.push([it.label, 12.5, true]); for (const l of it.lines.slice(0, it === r.items[0] && r.items.length === 1 ? 3 : 1)) lines.push([l, 10.5, false]); }
        if (r.items.length > 2) lines.push([`ほか ${r.items.length - 2} 件`, 10.5, false]);
        if (!r.items.length) lines.push([{ missing: "定義が見つからない", ng: "問題あり", unloaded: "データ未読込", auto: "NaC が自動作成", absent: "未設定", na: "対象外", auto: "NaC が自動作成" }[st] || "", 12, true]);
        if (r.note && !r.items.length) lines.push([r.note, 10, false]);
      }
      let y = p.y + 36;
      for (const [t, size, strong] of lines) {
        if (y > p.y + p.h - 4) break;
        out.push(`<text x="${p.x + 10}" y="${y}" font-size="${size}" ${strong ? 'font-weight="600" ' : ""}fill="${bad && strong ? "#c92a2a" : strong ? "#1f2933" : "#52606d"}">${esc(fit(t, size, p.w - 20))}</text>`);
        y += size + 4;
      }
      out.push(`</g>`);
    }
    out.push(`</svg>`);
    return out.join("\n");
  }

  // ctx: { ports: access.portIndex(...), autoPodProfiles }。ports が無ければ new_interface_configuration として扱う
  const A = typeof require !== "undefined" && typeof module !== "undefined" ? require("./access.js") : root.OMP.access;
  function resolve(apic, chapterId, key, ctx) {
    ctx = Object.assign({}, ctx || {});
    if (!ctx.ports) ctx.ports = A.portIndex(apic, ctx.newInterface ? "new" : A.interfaceMode(apic, null, null));
    return CHAPTERS[chapterId].resolve(apic, key, ctx);
  }
  const api = { CHAPTERS, starts, renderSvg, resolve };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).guide = api;
})(typeof window !== "undefined" ? window : globalThis);
