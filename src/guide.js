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
  const A = typeof require !== "undefined" && typeof module !== "undefined" ? require("./access.js") : root.OMP.access;
  // 翻訳は I.t と書く（このファイルでは t をテナントの変数名に使っているため）
  const I = typeof require !== "undefined" && typeof module !== "undefined" ? require("./i18n.js") : root.OMP.i18n;
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
  const str = (v) => (v === undefined || v === null ? "" : String(v));
  const at = (o, path) => path.split(".").reduce((c, k) => (isMap(c) ? c[k] : undefined), o);
  const list = (o, path) => arr(at(o, path)).filter(isMap);
  const byName = (o, path, name) => list(o, path).find((x) => str(x.name) === str(name));

  // ---------- 章の定義（箱の位置・色・説明・GUI の場所・YAML・シート） ----------
  // GUI の場所は APIC 6.0 を想定。画面で確かめていない箇所があるため、UI に注記を出す。
  const RAW = {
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
    l3out: {
      label: "③ L3Out",
      start: "L3Out インターフェース",
      intro: "外部ネットワークへの出口と、それを通すポートの設定",
      boxes: {
        l3out: { col: 0, row: 0, layer: "net", title: "L3Out", gui: "Tenants > (Tenant) > Networking > L3Outs", yaml: "tenants[].l3outs[]", sheet: "tenants.l3outs" },
        ext: { col: 1, row: 0, layer: "net", title: "External EPG", gui: "Tenants > (Tenant) > Networking > L3Outs > (L3Out) > External EPGs", yaml: "l3outs[].external_endpoint_groups[]", sheet: "tenants.l3outs.external_endpoint_groups" },
        node: { col: 0, row: 1, layer: "node", title: "Node Profile / Node", gui: "… > L3Outs > (L3Out) > Logical Node Profiles", yaml: "l3outs[].node_profiles[].nodes[]", sheet: "tenants.l3outs.node_profiles.nodes" },
        lif: { col: 0, row: 2, layer: "tenant", title: "L3Out Interface", gui: "… > Logical Node Profiles > (NP) > Logical Interface Profiles", yaml: "…interface_profiles[].interfaces[]", sheet: "tenants.l3outs.node_profiles.interface_profiles.interfaces" },
        intf: { col: 1, row: 2, layer: "intf", title: "Interface", gui: "Fabric > Access Policies > Interface Configuration", yaml: "interface_policies.nodes[].interfaces[]", sheet: "interface_policies.nodes.interfaces" },
        pg: { col: 2, row: 2, layer: "pg", title: "Interface Policy Group", gui: "Fabric > Access Policies > Interfaces > Leaf / Spine Interfaces > Policy Groups", yaml: "access_policies.leaf/spine_interface_policy_groups", sheet: "access_policies.leaf_interface_policy_groups" },
        aaep: { col: 3, row: 2, layer: "pg", title: "AAEP", gui: "Fabric > Access Policies > Policies > Global > Attachable Access Entity Profiles", yaml: "access_policies.aaeps", sheet: "access_policies.aaeps" },
        rdom: { col: 3, row: 3, layer: "dom", title: "L3 Domain", gui: "Fabric > Access Policies > Physical and External Domains > L3 Domains", yaml: "access_policies.routed_domains", sheet: "access_policies.routed_domains" },
        pool: { col: 2, row: 3, layer: "dom", title: "VLAN Pool", gui: "Fabric > Access Policies > Pools > VLAN", yaml: "access_policies.vlan_pools", sheet: "access_policies.vlan_pools.ranges" },
      },
      edges: [["l3out", "ext"], ["l3out", "node"], ["node", "lif"], ["lif", "intf"], ["intf", "pg"], ["pg", "aaep"], ["aaep", "rdom"], ["rdom", "pool"]],
      steps: [
        { show: ["l3out"], head: "L3Out", yaml: "tenants[].l3outs[]", text: "VRF と L3 Domain（domain）を指定します。" },
        { show: ["ext"], head: "External EPG", yaml: "l3outs[].external_endpoint_groups[]", text: "外部ネットワークのサブネットと、使う Contract を書きます。" },
        { show: ["node"], head: "Node Profile", yaml: "l3outs[].node_profiles[].nodes[]", text: "L3Out に参加するノードと Router ID です。" },
        { show: ["lif"], head: "L3Out Interface", yaml: "…interface_profiles[].interfaces[]", text: "IP と種類（routed・サブインターフェース・SVI）を書きます。SVI とサブインターフェースは VLAN も。" },
        { show: ["intf"], head: "Interface", yaml: "interface_policies.nodes[].interfaces[]", text: "物理ポートの Policy Group。書く場所は ① と同じです（Spine は Spine 側）。" },
        { show: ["pg"], head: "Policy Group", yaml: "leaf/spine_interface_policy_groups", text: "ポートの設定を束ね、AAEP を指定します。" },
        { show: ["aaep"], head: "AAEP", yaml: "access_policies.aaeps", text: "routed_domains に L3Out の L3 Domain が必要です。" },
        { show: ["rdom"], head: "L3 Domain", yaml: "access_policies.routed_domains", text: "L3Out の domain です。VLAN Pool を指定します。" },
        { show: ["pool"], head: "VLAN Pool", yaml: "access_policies.vlan_pools", text: "SVI・サブインターフェースの VLAN は、この範囲内に。" },
      ],
      resolve: resolveL3out,
    },
    fabric: {
      label: "④ Fabric 共通設定",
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
    contract: {
      label: "⑤ Contract",
      start: "Contract",
      intro: "どの EPG からどの EPG へ、何の通信を許可するか",
      boxes: {
        prov: { col: 0, row: 0, layer: "tenant", title: "Provider", gui: "… > (EPG / External EPG) > Contracts ／ Networking > VRFs > (VRF) > EPG Collection for VRF", yaml: "…contracts.providers", sheet: "tenants.application_profiles.endpoint_groups" },
        con: { col: 1, row: 0, layer: "con", title: "Contract", gui: "Tenants > (Tenant) > Contracts > Standard", yaml: "tenants[].contracts[]", sheet: "tenants.contracts" },
        cons: { col: 2, row: 0, layer: "tenant", title: "Consumer", gui: "… > (EPG / External EPG) > Contracts ／ Networking > VRFs > (VRF) > EPG Collection for VRF", yaml: "…contracts.consumers / imported_consumers", sheet: "tenants.application_profiles.endpoint_groups" },
        vrf: { col: 0, row: 1, layer: "net", title: "VRF（強制・vzAny）", gui: "Tenants > (Tenant) > Networking > VRFs", yaml: "tenants[].vrfs[]", sheet: "tenants.vrfs" },
        subj: { col: 1, row: 1, layer: "con", title: "Subject", gui: "Tenants > (Tenant) > Contracts > Standard > (Contract) > (Subject)", yaml: "contracts[].subjects[]", sheet: "tenants.contracts.subjects" },
        imp: { col: 2, row: 1, layer: "con", title: "Imported Contract", gui: "Tenants > (Tenant) > Contracts > Imported", yaml: "tenants[].imported_contracts[]", sheet: "tenants.imported_contracts" },
        flt: { col: 1, row: 2, layer: "con", title: "Filter", gui: "Tenants > (Tenant) > Contracts > Filters", yaml: "tenants[].filters[]", sheet: "tenants.filters" },
        ent: { col: 2, row: 2, layer: "con", title: "Filter Entry", gui: "Tenants > (Tenant) > Contracts > Filters > (Filter)", yaml: "filters[].entries[]", sheet: "tenants.filters.entries" },
      },
      edges: [["prov", "con"], ["cons", "con"], ["con", "subj"], ["subj", "flt"], ["flt", "ent"], ["imp", "cons", "ref"], ["vrf", "prov", "ref"]],
      steps: [
        { show: ["con"], head: "Contract", yaml: "tenants[].contracts[]", text: "通信を許可するための約束です。scope（既定は context＝同じ VRF の中）で、効く範囲が決まります。" },
        { show: ["prov"], head: "Provider", yaml: "…contracts.providers", text: "サービスを提供する側です（例：Web サーバーの EPG）。EPG・External EPG・VRF（vzAny）などに書きます。" },
        { show: ["cons"], head: "Consumer", yaml: "…contracts.consumers", text: "サービスを使う側です。Provider と Consumer の両方がそろって、初めて通信が許可されます。" },
        { show: ["subj"], head: "Subject", yaml: "contracts[].subjects[]", text: "Filter を束ね、許可（permit）か拒否（deny）かを決めます。reverse_filter_ports（既定 true）で戻りの通信も通します。" },
        { show: ["flt", "ent"], head: "Filter / Entry", yaml: "tenants[].filters[].entries[]", text: "プロトコルとポートです。宛先ポートは Provider 側のポートです（Consumer から Provider への向き）。" },
        { show: ["imp"], head: "他テナントへ", yaml: "tenants[].imported_contracts[]", text: "別のテナントで使うときは scope を global にし、相手のテナントの imported_contracts に登録して、imported_consumers に書きます。" },
        { show: ["vrf"], head: "VRF", yaml: "vrfs[].enforcement_preference / vrfs[].contracts", text: "VRF が unenforced なら、Contract に関係なくすべての通信が通ります。VRF の contracts（vzAny）は、その VRF のすべての EPG に効きます。" },
      ],
      resolve: resolveContract,
    },
    mpod: {
      label: "⑥ Multi-Pod / IPN",
      start: "IPN インターフェース",
      intro: "Pod どうしを IPN でつなぐための設定",
      boxes: {
        l3out: { col: 0, row: 0, layer: "net", title: "L3Out（infra）", gui: "Tenants > infra > Networking > L3Outs", yaml: "tenants[infra].l3outs[] (multipod: true)", sheet: "tenants.l3outs" },
        pod: { col: 1, row: 0, layer: "node", title: "Pod / TEP", gui: "Fabric > Inventory > Pod Fabric Setup Policy", yaml: "pod_policies.pods", sheet: "pod_policies.pods" },
        ecp: { col: 2, row: 0, layer: "fab", title: "Fabric External Connection", gui: "Tenants > infra > Policies > Protocol > Fabric Ext Connection Policies", yaml: "fabric_policies.external_connectivity_policy", sheet: "" },
        bgp: { col: 3, row: 0, layer: "pol", title: "BGP（Pod 間）", gui: "System > System Settings > BGP Route Reflector", yaml: "fabric_policies.fabric_bgp_rr / fabric_bgp_ext_rr", sheet: "" },
        node: { col: 0, row: 1, layer: "node", title: "Spine / Router ID", gui: "… > L3Outs > (L3Out) > Logical Node Profiles", yaml: "l3outs[].node_profiles[].nodes[]", sheet: "tenants.l3outs.node_profiles.nodes" },
        lif: { col: 0, row: 2, layer: "tenant", title: "IPN Interface", gui: "… > Logical Node Profiles > (NP) > Logical Interface Profiles", yaml: "…interface_profiles[].interfaces[]", sheet: "tenants.l3outs.node_profiles.interface_profiles.interfaces" },
        intf: { col: 1, row: 2, layer: "intf", title: "Interface", gui: "Fabric > Access Policies > Interface Configuration", yaml: "interface_policies.nodes[].interfaces[]", sheet: "interface_policies.nodes.interfaces" },
        pg: { col: 2, row: 2, layer: "pg", title: "Spine Policy Group", gui: "Fabric > Access Policies > Interfaces > Spine Interfaces > Policy Groups", yaml: "access_policies.spine_interface_policy_groups", sheet: "access_policies.spine_interface_policy_groups" },
        aaep: { col: 3, row: 2, layer: "pg", title: "AAEP", gui: "Fabric > Access Policies > Policies > Global > Attachable Access Entity Profiles", yaml: "access_policies.aaeps", sheet: "access_policies.aaeps" },
        rdom: { col: 3, row: 3, layer: "dom", title: "L3 Domain", gui: "Fabric > Access Policies > Physical and External Domains > L3 Domains", yaml: "access_policies.routed_domains", sheet: "access_policies.routed_domains" },
        pool: { col: 2, row: 3, layer: "dom", title: "VLAN Pool", gui: "Fabric > Access Policies > Pools > VLAN", yaml: "access_policies.vlan_pools", sheet: "access_policies.vlan_pools.ranges" },
      },
      edges: [["pod", "ecp"], ["ecp", "bgp"], ["l3out", "node"], ["node", "lif"], ["lif", "intf"], ["intf", "pg"], ["pg", "aaep"], ["aaep", "rdom"], ["rdom", "pool"]],
      steps: [
        { show: ["pod"], head: "Pod / TEP", yaml: "pod_policies.pods", text: "Pod ごとの TEP Pool と、Pod 間の通信に使う Data Plane TEP（data_plane_tep）です。" },
        { show: ["ecp"], head: "Fabric External Connection", yaml: "fabric_policies.external_connectivity_policy", text: "Fabric ID・Site ID と、Pod 間 BGP のつなぎ方（peering_type）を決めます。" },
        { show: ["bgp"], head: "BGP", yaml: "fabric_bgp_rr / fabric_bgp_ext_rr", text: "Pod をまたぐ MP-BGP EVPN です。peering_type が route_reflector なら、外部 RR になる Spine（fabric_bgp_ext_rr）を指定します。" },
        { show: ["l3out"], head: "L3Out（infra）", yaml: "tenants[infra].l3outs[]", text: "infra テナントの L3Out です。multipod: true、vrf は overlay-1 にします。" },
        { show: ["node"], head: "Spine", yaml: "l3outs[].node_profiles[].nodes[]", text: "IPN につなぐ Spine と Router ID です。Pod 2 以降の Spine は pod_id も書きます。" },
        { show: ["lif"], head: "IPN Interface", yaml: "…interface_profiles[].interfaces[]", text: "IPN 向けのサブインターフェースです。VLAN 4 と IP を書きます。" },
        { show: ["intf", "pg"], head: "Spine のポート", yaml: "interface_policies.nodes[].interfaces[]", text: "Spine のポートと Policy Group（spine_interface_policy_groups）です。" },
        { show: ["aaep", "rdom", "pool"], head: "AAEP / Domain / VLAN Pool", yaml: "access_policies.aaeps → routed_domains → vlan_pools", text: "AAEP に L3 Domain を含め、その VLAN Pool に VLAN 4 を入れます。" },
      ],
      resolve: resolveMultipod,
    },
    mgmt: {
      label: "⑦ 管理アクセス",
      start: "Node",
      intro: "ノードの管理アドレスと、そこへの管理アクセスの許可（OOB・In-Band）",
      boxes: {
        node: { col: 0, row: 0, layer: "node", title: "Node（管理アドレス）", gui: "Tenants > mgmt > Node Management Addresses > Static Node Management Addresses", yaml: "node_policies.nodes[].oob_address / inb_address", sheet: "node_policies.nodes" },
        oob: { col: 1, row: 0, layer: "tenant", title: "Out-of-Band EPG", gui: "Tenants > mgmt > Node Management EPGs > Out-of-Band EPG", yaml: "tenants[mgmt].oob_endpoint_groups[]", sheet: "tenants.oob_endpoint_groups" },
        oobcon: { col: 2, row: 0, layer: "con", title: "OOB Contract", gui: "Tenants > mgmt > Contracts > Out-Of-Band Contracts", yaml: "tenants[mgmt].oob_contracts[]", sheet: "tenants.oob_contracts" },
        ext: { col: 3, row: 0, layer: "tenant", title: "External Mgmt Instance", gui: "Tenants > mgmt > External Management Network Instance Profiles", yaml: "tenants[mgmt].ext_mgmt_instances[]", sheet: "tenants.ext_mgmt_instances" },
        flt: { col: 2, row: 1, layer: "con", title: "Filter", gui: "Tenants > mgmt > Contracts > Filters", yaml: "tenants[mgmt].filters[]", sheet: "tenants.filters" },
        inb: { col: 1, row: 2, layer: "tenant", title: "In-Band EPG", gui: "Tenants > mgmt > Node Management EPGs > In-Band EPG", yaml: "tenants[mgmt].inb_endpoint_groups[]", sheet: "tenants.inb_endpoint_groups" },
        bd: { col: 2, row: 2, layer: "net", title: "BD（In-Band）", gui: "Tenants > mgmt > Networking > Bridge Domains", yaml: "tenants[mgmt].bridge_domains[]", sheet: "tenants.bridge_domains" },
        inbcon: { col: 1, row: 3, layer: "con", title: "Contract（In-Band）", gui: "Tenants > mgmt > Contracts > Standard", yaml: "tenants[mgmt].contracts[]", sheet: "tenants.contracts" },
      },
      edges: [["node", "oob"], ["oob", "oobcon"], ["ext", "oobcon"], ["oobcon", "flt"], ["node", "inb"], ["inb", "bd"], ["inb", "inbcon"]],
      steps: [
        { show: ["node"], head: "管理アドレス", yaml: "node_policies.nodes[]", text: "ノードごとの管理アドレスです。oob_address は OOB、inb_address は In-Band に使います。" },
        { show: ["oob"], head: "Out-of-Band EPG", yaml: "node_policies.oob_endpoint_group", text: "OOB のアドレスは、node_policies.oob_endpoint_group（既定 default）の EPG に入ります。" },
        { show: ["oobcon", "flt"], head: "OOB Contract", yaml: "tenants[mgmt].oob_contracts[]", text: "OOB 専用の Contract です。OOB EPG が Provider になり、Filter で許可するプロトコルを決めます。" },
        { show: ["ext"], head: "External Mgmt Instance", yaml: "tenants[mgmt].ext_mgmt_instances[]", text: "どこから管理アクセスを許可するか（subnets）を決めます。OOB Contract の Consumer です。" },
        { show: ["inb", "bd"], head: "In-Band EPG", yaml: "tenants[mgmt].inb_endpoint_groups[]", text: "In-Band は VLAN と mgmt テナントの BD を使い、BD のサブネットがゲートウェイです。APIC がつながるポートの AAEP・Domain・VLAN Pool にも、この VLAN が必要です（このガイドではたどりません）。" },
        { show: ["inbcon"], head: "Contract（In-Band）", yaml: "inb_endpoint_groups[].contracts", text: "In-Band は通常の Contract を使います。" },
      ],
      resolve: resolveMgmt,
    },
    route: {
      label: "⑧ ルート制御",
      start: "L3Out",
      intro: "どの経路を外へ広報し、どの経路を受け取るか",
      boxes: {
        bd: { col: 0, row: 0, layer: "net", title: "BD サブネット", gui: "Tenants > (Tenant) > Networking > Bridge Domains > (BD) > Subnets ／ Policy > L3 Configurations", yaml: "bridge_domains[].subnets[].public / bridge_domains[].l3outs", sheet: "tenants.bridge_domains.subnets" },
        l3out: { col: 1, row: 0, layer: "net", title: "L3Out", gui: "Tenants > (Tenant) > Networking > L3Outs > (L3Out)", yaml: "tenants[].l3outs[]", sheet: "tenants.l3outs" },
        rmap: { col: 2, row: 0, layer: "pol", title: "Route Map", gui: "… > L3Outs > (L3Out) > Route map for import and export route control", yaml: "l3outs[].export_route_map / import_route_map / route_maps", sheet: "" },
        match: { col: 3, row: 0, layer: "pol", title: "Match Rule", gui: "Tenants > (Tenant) > Policies > Protocol > Match Rules", yaml: "tenants[].policies.match_rules[]", sheet: "tenants.policies.match_rules" },
        ext: { col: 1, row: 1, layer: "net", title: "External EPG サブネット", gui: "… > L3Outs > (L3Out) > External EPGs > (External EPG) > Subnets", yaml: "external_endpoint_groups[].subnets[]", sheet: "tenants.l3outs.external_endpoint_groups.subnets" },
        set: { col: 3, row: 1, layer: "pol", title: "Set Rule", gui: "Tenants > (Tenant) > Policies > Protocol > Set Rules", yaml: "tenants[].policies.set_rules[]", sheet: "tenants.policies.set_rules" },
      },
      edges: [["bd", "l3out"], ["l3out", "rmap"], ["rmap", "match"], ["rmap", "set"], ["l3out", "ext"], ["rmap", "ext", "ref"]],
      steps: [
        { show: ["l3out"], head: "L3Out", yaml: "tenants[].l3outs[]", text: "VRF と、外部ルーターとのルーティング（OSPF・BGP など）です。import_route_control_enforcement を有効にすると、受け取る経路も制御します。" },
        { show: ["bd"], head: "BD サブネット", yaml: "bridge_domains[].subnets[].public / bridge_domains[].l3outs", text: "BD のサブネットを外へ広報するには、サブネットを public: true にし、BD の l3outs にこの L3Out を書きます（または Route Map で指定）。" },
        { show: ["ext"], head: "External EPG サブネット", yaml: "external_endpoint_groups[].subnets[]", text: "import_security は分類（どの宛先をこの External EPG とみなすか）、export_route_control は広報、import_route_control は受け取る経路の指定です。" },
        { show: ["rmap"], head: "Route Map", yaml: "export_route_map / import_route_map / route_maps", text: "export_route_map は default-export、import_route_map は default-import です。External EPG に当てる場合は route_control_profiles で指定します。" },
        { show: ["match", "set"], head: "Match Rule / Set Rule", yaml: "tenants[].policies.match_rules / set_rules", text: "Match Rule で経路（プレフィックス）を選び、Set Rule で属性（コミュニティ・メトリックなど）を変えます。" },
      ],
      resolve: resolveRoute,
    },
  };

  // 章の定義を今の言語にしたもの（見出し・説明・箱の名前を訳す。GUI の場所・YAML・シートはそのまま）
  const TR = new Set(["label", "start", "intro", "title", "head", "text"]);
  const tr = (o) => (Array.isArray(o) ? o.map(tr) : isMap(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && TR.has(k) ? I.t(v) : tr(v)])) : o);
  const cache = {};
  function chapters() { const l = I.getLang(); return cache[l] || (cache[l] = tr(RAW)); }

  // ---------- 起点の候補 ----------
  const isMpodL3out = (t, l) => l.multipod === true || str(t.name) === "infra";
  function starts(apic, chapter) {
    const out = [];
    if (chapter === "access") {
      for (const t of list(apic, "tenants")) for (const ap of list(t, "application_profiles")) for (const e of list(ap, "endpoint_groups")) {
        list(e, "static_ports").forEach((p, i) => {
          const nodes = [p.node_id, p.node2_id].filter((x) => x !== undefined).join("-");
          const intf = p.channel !== undefined ? `PG ${p.channel}` : `eth${p.module !== undefined ? p.module : 1}/${p.port}`;
          out.push({ key: JSON.stringify([str(t.name), str(ap.name), str(e.name), i]), label: I.t("{where}：{attr}", { where: `${t.name} / ${e.name}`, attr: `Node ${nodes} ${intf} VLAN ${str(p.vlan)}` }) });
        });
      }
    } else if (chapter === "tenant") {
      for (const t of list(apic, "tenants")) for (const ap of list(t, "application_profiles")) for (const e of list(ap, "endpoint_groups")) {
        out.push({ key: JSON.stringify([str(t.name), str(ap.name), str(e.name)]), label: `${t.name} / ${ap.name} / ${e.name}` });
      }
    } else if (chapter === "l3out" || chapter === "mpod") {
      // Multi-Pod の L3Out は ⑥ でたどる。multipod: true が無くても、infra テナントの L3Out は Multi-Pod 用とみなす
      // （APIC のウィザードで作った L3Out を書き起こすと、multipod: true が抜けやすい）
      const mp = chapter === "mpod";
      for (const t of list(apic, "tenants")) for (const l of list(t, "l3outs")) {
        if (isMpodL3out(t, l) !== mp) continue;
        let n = 0;
        for (const np of list(l, "node_profiles")) for (const ip of list(np, "interface_profiles")) list(ip, "interfaces").forEach((i, k) => {
          const pth = A.pathOf(i, null, null);
          out.push({ key: JSON.stringify([str(t.name), str(l.name), str(np.name), str(ip.name), k]), label: I.t("{where}：{attr}", { where: `${t.name} / ${l.name}`, attr: `${mp ? pth.label : pth.label.replace(/^Pod\S+ /, "")}${i.vlan !== undefined ? ` VLAN ${i.vlan}` : ""}${i.ip !== undefined ? ` ${i.ip}` : ""}` }) });
          n++;
        });
        if (!n) out.push({ key: JSON.stringify([str(t.name), str(l.name), "", "", -1]), label: I.t("{l3out}（インターフェースなし）", { l3out: `${t.name} / ${l.name}` }) });
      }
      if (mp && !out.length) out.push({ key: JSON.stringify(["", "", "", "", -1]), label: I.t("Multi-Pod の L3Out なし（Pod と BGP だけを表示）") });
    } else if (chapter === "contract") {
      for (const t of list(apic, "tenants")) for (const c of list(t, "contracts")) out.push({ key: JSON.stringify([str(t.name), str(c.name)]), label: `${t.name} / ${c.name}` });
    } else if (chapter === "route") {
      for (const t of list(apic, "tenants")) for (const l of list(t, "l3outs")) if (!isMpodL3out(t, l)) out.push({ key: JSON.stringify([str(t.name), str(l.name)]), label: `${t.name} / ${l.name}` });
    } else if (chapter === "mgmt") {
      for (const n of list(apic, "node_policies.nodes")) {
        const a = [n.oob_address !== undefined ? `OOB ${n.oob_address}` : "", n.inb_address !== undefined ? `INB ${n.inb_address}` : ""].filter(Boolean).join(" ");
        out.push({ key: JSON.stringify([str(n.id)]), label: `${n.name ? `${n.name} ` : ""}(${n.id})${a ? ` ${a}` : ""}` });
      }
    } else {
      for (const p of list(apic, "pod_policies.pods")) out.push({ key: JSON.stringify([str(p.id)]), label: `Pod ${p.id}` });
      if (!out.length) out.push({ key: JSON.stringify(["1"]), label: I.t("Pod 1（pods の定義なし）") });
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

  // ポート → PG → ポリシー → AAEP（Access Policy の章と L3Out の章で共通）。out の intf / pg / pol / aaep を埋める
  function resolvePortChain(apic, p, ports, out) {
    const path = A.pathOf(p, ports, null);
    const role = ports.roleOf(path.nodes[0]);
    const manual = ports.modes[role] === "manual";
    const ifs = p.channel !== undefined ? ports.byPg(p.channel, path.nodes) : path.hits;
    if (manual) out.intf_box = role === "spine"
      ? { title: "Interface Profile / Selector", yaml: "access_policies.spine_switch_profiles → spine_interface_profiles", sheet: "access_policies.spine_interface_profiles.selectors",
          gui: "Fabric > Access Policies > Switches > Spine Switches > Profiles ／ Interfaces > Spine Interfaces > Profiles" }
      : { title: path.fex ? "Interface / FEX Profile" : "Interface Profile / Selector", yaml: path.fex ? I.t("leaf_interface_profiles（fex_id・fex_profile）→ fex_interface_profiles") : "access_policies.leaf_switch_profiles → leaf_interface_profiles",
          sheet: path.fex ? "access_policies.fex_interface_profiles.selectors" : "access_policies.leaf_interface_profiles.selectors",
          gui: path.fex ? "Fabric > Access Policies > Interfaces > Leaf Interfaces > Profiles ／ FEX Profiles" : "Fabric > Access Policies > Switches > Leaf Switches > Profiles ／ Interfaces > Leaf Interfaces > Profiles" };
    else if (path.fex) out.intf_box = { yaml: "interface_policies.nodes[].fexes[].interfaces[]", title: "FEX Interface" };
    const src = manual ? (path.fex ? "access_policies.fex_interface_profiles" : `access_policies.${role}_interface_profiles`) : path.fex ? "interface_policies.nodes[].fexes" : "interface_policies.nodes";
    // FEX をつなぐ Leaf のポート（FEX のポートのときに添える）
    const uplink = (e) => (e.fex ? ports.fexUplinks(e.node, e.fex).slice(0, 2).map((u) => `FEX ${u.fex} uplink: eth${u.module}/${u.port}`) : []);
    out.intf = ifs.length ? R("ok", ifs.map((e) => item(`Node ${e.node}${e.fex ? ` FEX ${e.fex}` : ""} eth${e.module}/${e.port}`, [`policy_group: ${e.pg}`].concat(uplink(e), [e.where]))))
      : R(missOr(apic, manual ? src : "interface_policies.nodes"), [], p.channel !== undefined ? I.t("PG {pg} を使うポートが {src} に無い", { pg: p.channel, src }) : I.t("このポートが {src} に無い", { src }));
    const pgName = p.channel !== undefined ? str(p.channel) : ifs.length ? ifs[0].pg : "";
    const pg = pgName && (byName(apic, "access_policies.leaf_interface_policy_groups", pgName) || byName(apic, "access_policies.spine_interface_policy_groups", pgName));
    // Spine の Policy Group には type が無い
    const spinePg = pg && !byName(apic, "access_policies.leaf_interface_policy_groups", pgName);
    out.pg = pg ? R("ok", [item(pg.name, [spinePg ? "spine" : `type: ${str(pg.type || "access")}`, `aaep: ${str(pg.aaep)}`])]) : pgName ? R(missOr(apic, "access_policies.leaf_interface_policy_groups", "access_policies.spine_interface_policy_groups"), [item(pgName, [I.t("policy group が無い")])]) : R("absent");
    const pols = pg ? ["link_level_policy", "cdp_policy", "lldp_policy", "port_channel_policy", "spanning_tree_policy", "mcp_policy", "l2_policy"].filter((k) => pg[k] !== undefined).map((k) => item(`${k.replace(/_policy$/, "")}: ${pg[k]}`)) : [];
    out.pol = pg ? (pols.length ? R("ok", pols) : R("absent", [], I.t("指定なし（既定のポリシー）"))) : R("absent");
    const aaep = pg && pg.aaep !== undefined ? byName(apic, "access_policies.aaeps", pg.aaep) : null;
    out.aaep = aaep ? R("ok", [item(aaep.name, [`domains: ${arr(aaep.physical_domains).concat(arr(aaep.routed_domains), arr(aaep.vmware_vmm_domains).map((x) => (isMap(x) ? x.name : x))).join(", ")}`])])
      : pg && pg.aaep !== undefined ? R(missOr(apic, "access_policies.aaeps"), [item(pg.aaep, [I.t("aaeps に無い")])]) : R("absent", [], pg ? I.t("PG に aaep が無い") : "");
    return { path, pg, aaep };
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
      nodes.map((n) => { const d = nodeDefs.find((x) => str(x.id) === n); return item(d ? `${d.name || "Node"} (${n})` : `Node ${n}`, d ? [`role: ${str(d.role)}`, `pod: ${str(d.pod)}`] : [I.t("node_policies に無い")]); }));
    const isVpc = sp.node2_id !== undefined;
    if (isVpc) {
      const g = list(apic, "node_policies.vpc_groups.groups").find((x) => new Set([str(x.switch_1), str(x.switch_2)]).size === 2 && nodes.includes(str(x.switch_1)) && nodes.includes(str(x.switch_2)));
      out.vpc = g ? R("ok", [item(g.name, [`id: ${str(g.id)}`, `${g.switch_1} - ${g.switch_2}`])]) : R(missOr(apic, "node_policies.vpc_groups.groups"), [item(`Node ${nodes.join(" - ")}`, [I.t("vpc_groups に組が無い")])]);
    } else out.vpc = R("na", [], I.t("vPC ではないので不要"));
    const { aaep } = resolvePortChain(apic, sp, ctx.ports, out);
    const aaepDoms = new Set(aaep ? arr(aaep.physical_domains).map(str) : []);
    const doms = [...new Set(arr(e.physical_domains).map(str))];
    const domItems = doms.map((d) => { const def = byName(apic, "access_policies.physical_domains", d); return { d, def, inAaep: aaepDoms.has(d) }; });
    out.dom = doms.length ? R(domItems.some((x) => x.def && (!aaep || x.inAaep)) ? "ok" : domItems.some((x) => x.def) ? "ng" : missOr(apic, "access_policies.physical_domains"),
      domItems.map((x) => item(x.d, [x.def ? `vlan_pool: ${str(x.def.vlan_pool)}` : I.t("physical_domains に無い"), aaep ? (x.inAaep ? I.t("AAEP に含まれる") : I.t("AAEP に含まれない")) : ""])))
      : arr(e.vmware_vmm_domains).length ? R("na", [], I.t("VMM ドメインのみ（ガイドは Physical Domain をたどる）")) : R("missing", [], I.t("EPG に physical_domains が無い"));
    const vlan = Number(sp.vlan);
    const poolItems = domItems.filter((x) => x.def && x.def.vlan_pool !== undefined).map((x) => {
      const p = byName(apic, "access_policies.vlan_pools", x.def.vlan_pool);
      const ranges = p ? list(p, "ranges").map((r) => [Number(r.from), Number(r.to !== undefined ? r.to : r.from)]) : [];
      return { name: str(x.def.vlan_pool), p, ranges, hit: ranges.some(([a, b]) => vlan >= a && vlan <= b) };
    });
    out.pool = poolItems.length ? R(poolItems.some((x) => x.hit) ? "ok" : poolItems.some((x) => x.p) ? "ng" : missOr(apic, "access_policies.vlan_pools"),
      poolItems.map((x) => item(x.name, [x.p ? x.ranges.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", ") : I.t("vlan_pools に無い"), x.p ? (x.hit ? I.t("VLAN {v} は範囲内", { v: sp.vlan }) : I.t("VLAN {v} は範囲外", { v: sp.vlan })) : ""]))) : R("absent");
    out.epg = R("ok", [item(e.name, [`tenant: ${tn}`, `domains: ${doms.join(", ")}`])]);
    const spPath = A.pathOf(sp, null, null);
    out.sp = R("ok", [item(spPath.label.replace(/^Pod\S+ /, ""), [`vlan: ${str(sp.vlan)}`, `mode: ${str(sp.mode || "regular")}`])]);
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
    out.bd = bd ? R("ok", [item(bd.name, list(bd, "subnets").slice(0, 3).map((s) => str(s.ip)))]) : e.bridge_domain !== undefined ? R("missing", [item(e.bridge_domain, [I.t("bridge_domains に無い")])]) : R("absent");
    const vrf = bd && bd.vrf !== undefined ? inT("vrfs", bd.vrf) : null;
    out.vrf = vrf ? R("ok", [item(vrf.name, [byName(t, "vrfs", bd.vrf) ? "" : "common"])]) : bd && bd.vrf !== undefined ? R("missing", [item(bd.vrf, [I.t("vrfs に無い")])]) : R(bd ? "absent" : "na");
    const c = isMap(e.contracts) ? e.contracts : {};
    const cons = [].concat(arr(c.providers).map((n) => ["P", n]), arr(c.consumers).map((n) => ["C", n]), arr(c.imported_consumers).map((n) => ["IC", n]));
    const conDefs = cons.map(([k, n]) => ({ k, n: str(n), def: inT("contracts", n) || byName(t, "imported_contracts", n) }));
    out.con = cons.length ? R(conDefs.every((x) => x.def) ? "ok" : "missing", conDefs.map((x) => item(`${x.k}: ${x.n}`, [x.def ? str(x.def.scope || "") : I.t("contracts に無い")]))) : R("absent", [], I.t("Contract なし"));
    const flts = [...new Set(conDefs.filter((x) => x.def).flatMap((x) => list(x.def, "subjects").flatMap((s) => arr(s.filters).map((f) => str(isMap(f) ? f.filter : f)))))];
    out.flt = flts.length ? R("ok", flts.map((f) => { const d = inT("filters", f); return item(f, d ? list(d, "entries").slice(0, 2).map((x) => `${str(x.protocol || x.ethertype)} ${str(x.destination_from_port || "")}`.trim()) : [f === "default" ? I.t("APIC 組み込み（common）") : I.t("filters に無い")]); })) : R(cons.length ? "absent" : "na");
    const l3s = bd ? arr(bd.l3outs).map(str) : [];
    const l3Defs = l3s.map((n) => ({ n, def: inT("l3outs", n) }));
    out.l3out = l3s.length ? R(l3Defs.every((x) => x.def) ? "ok" : "missing", l3Defs.map((x) => item(x.n, [x.def ? `vrf: ${str(x.def.vrf)}` : I.t("l3outs に無い"), x.def ? `domain: ${str(x.def.domain)}` : ""]))) : R("absent", [], I.t("BD に l3outs なし"));
    const rd = l3Defs.filter((x) => x.def && x.def.domain !== undefined).map((x) => { const d = byName(apic, "access_policies.routed_domains", x.def.domain); return { n: str(x.def.domain), d }; });
    out.rdom = rd.length ? R(rd.every((x) => x.d) ? "ok" : missOr(apic, "access_policies.routed_domains"), rd.map((x) => item(x.n, [x.d ? `vlan_pool: ${str(x.d.vlan_pool)}` : I.t("routed_domains に無い")]))) : R(l3s.length ? "absent" : "na");
    return out;
  }

  // L3Out のインターフェースから、ノード → ポート → PG → AAEP → L3 Domain → VLAN Pool をたどる（L3Out と Multi-Pod の章で共通）
  function resolveL3Path(apic, l, np, ip, intf, ctx, out) {
    const ids = [intf.node_id, intf.node2_id].filter((x) => x !== undefined).map(str);
    const nodes = list(np, "nodes");
    const hit = nodes.filter((n) => ids.includes(str(n.node_id)));
    out.node = hit.length ? R("ok", hit.map((n) => item(`Node ${n.node_id}`, [`router_id: ${str(n.router_id)}`, `profile: ${np.name}`])))
      : R(nodes.length ? "missing" : "absent", ids.map((i) => item(`Node ${i}`, [I.t("node_profiles の nodes に無い")])));
    const kind = intf.svi ? "SVI" : intf.vlan !== undefined ? I.t("サブインターフェース") : "routed";
    out.lif = R("ok", [item(`${kind} ${str(intf.ip || intf.ip_a || "")}`.trim(), [intf.vlan !== undefined ? `vlan: ${intf.vlan}` : "", `profile: ${ip.name}`, intf.mtu !== undefined ? `mtu: ${intf.mtu}` : ""])]);
    const { aaep } = resolvePortChain(apic, intf, ctx.ports, out);
    delete out.pol;
    const dom = l.domain !== undefined ? byName(apic, "access_policies.routed_domains", l.domain) : null;
    const inAaep = aaep ? arr(aaep.routed_domains).map(str).includes(str(l.domain)) : null;
    out.rdom = dom ? R(aaep && !inAaep ? "ng" : "ok", [item(dom.name, [`vlan_pool: ${str(dom.vlan_pool)}`, aaep ? (inAaep ? I.t("AAEP に含まれる") : I.t("AAEP に含まれない")) : ""])])
      : l.domain !== undefined ? R(missOr(apic, "access_policies.routed_domains"), [item(l.domain, [I.t("routed_domains に無い")])]) : R("missing", [], I.t("L3Out に domain が無い"));
    const pool = dom && dom.vlan_pool !== undefined ? byName(apic, "access_policies.vlan_pools", dom.vlan_pool) : null;
    if (intf.vlan === undefined) out.pool = R("na", pool ? [item(pool.name, [I.t("routed は VLAN を使わない")])] : [], I.t("routed インターフェースは VLAN を使わない"));
    else if (pool) {
      const ranges = list(pool, "ranges").map((r) => [Number(r.from), Number(r.to !== undefined ? r.to : r.from)]);
      const hitR = ranges.some(([a, b]) => Number(intf.vlan) >= a && Number(intf.vlan) <= b);
      out.pool = R(hitR ? "ok" : "ng", [item(pool.name, [ranges.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", "), hitR ? I.t("VLAN {v} は範囲内", { v: intf.vlan }) : I.t("VLAN {v} は範囲外", { v: intf.vlan })])]);
    } else out.pool = dom && dom.vlan_pool !== undefined ? R(missOr(apic, "access_policies.vlan_pools"), [item(dom.vlan_pool, [I.t("vlan_pools に無い")])]) : R("absent");
  }

  function resolveL3out(apic, key, ctx) {
    const [tn, ln, npn, ipn, k] = JSON.parse(key);
    const t = byName(apic, "tenants", tn), l = t && byName(t, "l3outs", ln);
    const out = {};
    if (!l) return out;
    out.l3out = R("ok", [item(l.name, [`vrf: ${str(l.vrf)}`, `domain: ${str(l.domain)}`])]);
    const exts = list(l, "external_endpoint_groups");
    out.ext = exts.length ? R("ok", exts.map((x) => item(x.name, [I.t("subnets: {n} 件", { n: list(x, "subnets").length })]))) : R("absent", [], I.t("External EPG なし"));
    const np = npn ? byName(l, "node_profiles", npn) : null, ip = np && byName(np, "interface_profiles", ipn);
    const intf = ip && list(ip, "interfaces")[k];
    if (!intf) {
      out.node = np || list(l, "node_profiles").length ? R("ok", list(l, "node_profiles").flatMap((x) => list(x, "nodes").map((n) => item(`Node ${n.node_id}`, [`router_id: ${str(n.router_id)}`])))) : R("absent");
      for (const b of ["lif", "intf", "pg", "aaep", "pool"]) out[b] = R("na", [], I.t("インターフェースなし"));
      const d = l.domain !== undefined ? byName(apic, "access_policies.routed_domains", l.domain) : null;
      out.rdom = d ? R("ok", [item(d.name, [`vlan_pool: ${str(d.vlan_pool)}`])]) : l.domain !== undefined ? R(missOr(apic, "access_policies.routed_domains"), [item(l.domain, [I.t("routed_domains に無い")])]) : R("absent", [], I.t("L3Out に domain が無い"));
    } else {
      resolveL3Path(apic, l, np, ip, intf, ctx, out);
    }
    return out;
  }

  function resolveFabric(apic, key, ctx) {
    const [podId] = JSON.parse(key);
    const out = {};
    const pod = list(apic, "pod_policies.pods").find((p) => str(p.id) === podId);
    out.pod = pod ? R("ok", [item(`Pod ${pod.id}`, [`tep_pool: ${str(pod.tep_pool)}`])]) : R("absent", [], I.t("pod_policies.pods に定義なし"));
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
      : auto ? R("auto", [item(I.t("Pod {id} 用（自動作成）", { id: pod.id }), [I.t("policy: {p}（pods[].policy）", { p: str(pod.policy) })])], I.t("auto_generate_pod_profiles または auto_generate_switch_pod_profiles"))
      : R("absent", [], I.t("この Pod に当たるセレクタが無い"));
    const pg = pgRef !== undefined ? byName(apic, "fabric_policies.pod_policy_groups", pgRef) : null;
    out.podpg = pg ? R("ok", [item(pg.name, [pg.date_time_policy ? `date_time: ${pg.date_time_policy}` : "", pg.snmp_policy ? `snmp: ${pg.snmp_policy}` : ""])]) : pgRef !== undefined ? R(missOr(apic, "fabric_policies.pod_policy_groups"), [item(pgRef, [I.t("pod_policy_groups に無い")])]) : R("absent");
    const dt = pg && pg.date_time_policy !== undefined ? byName(apic, "fabric_policies.pod_policies.date_time_policies", pg.date_time_policy) : null;
    out.ntp = dt ? R("ok", [item(dt.name, list(dt, "ntp_servers").slice(0, 3).map((s) => `${str(s.hostname_ip)}${s.preferred ? " (preferred)" : ""}`))]) : pg && pg.date_time_policy !== undefined ? R("missing", [item(pg.date_time_policy, [I.t("date_time_policies に無い")])]) : R("absent");
    const sn = pg && pg.snmp_policy !== undefined ? byName(apic, "fabric_policies.pod_policies.snmp_policies", pg.snmp_policy) : null;
    // コミュニティ名は秘密の値なので件数だけ出す
    out.snmp = sn ? R("ok", [item(sn.name, [I.t("communities: {n} 件", { n: arr(sn.communities).length }), sn.location ? `location: ${sn.location}` : ""])]) : pg && pg.snmp_policy !== undefined ? R("missing", [item(pg.snmp_policy, [I.t("snmp_policies に無い")])]) : R("absent");
    const as = at(apic, "fabric_policies.fabric_bgp_as");
    const rr = arr(at(apic, "fabric_policies.fabric_bgp_rr")).map((x) => (isMap(x) ? str(x.node_id) : str(x)));
    out.bgp = as !== undefined || rr.length ? R("ok", [item(`AS ${str(as)}`, [rr.length ? `RR: ${rr.join(", ")}` : I.t("RR の指定なし")])]) : R("absent");
    const dns = list(apic, "fabric_policies.dns_policies");
    out.dns = dns.length ? R("ok", dns.map((d) => item(d.name, list(d, "providers").slice(0, 2).map((p) => str(p.ip))))) : R("absent");
    return out;
  }

  // ---------- ⑤ Contract ----------
  // APIC が common に作る Filter（データに無くても存在する）
  const BUILTIN_FILTERS = new Set(["default", "arp", "est", "icmp"]);
  const inTenant = (apic, t, path, name) => byName(t, path, name) || byName(byName(apic, "tenants", "common") || {}, path, name);
  // VRF の名前から、定義のあるテナントを決める（テナント → common の順）
  function vrfRef(apic, t, name) {
    if (name === undefined) return null;
    const n = str(name);
    if (byName(t, "vrfs", n)) return { t: str(t.name), n };
    return byName(byName(apic, "tenants", "common") || {}, "vrfs", n) ? { t: "common", n } : { t: str(t.name), n };
  }
  const subjFilters = (s) => list(s, "filters").concat(list(s, "consumer_to_provider.filters"), list(s, "provider_to_consumer.filters"));

  // Contract（tn / cn）を Provider・Consumer として使う側を集める。
  // 名前の解決は APIC と同じで、そのテナント → common の順（common の Contract は、同じ名前を持たないテナントから使える）
  function contractUsers(apic, tn, cn) {
    const P = [], C = [], imps = [];
    for (const t2 of list(apic, "tenants")) {
      const own = str(t2.name) === tn;
      const sees = own || (tn === "common" && !byName(t2, "contracts", cn));
      const impNames = new Set();
      for (const x of list(t2, "imported_contracts")) if (str(x.contract) === cn && str(x.tenant) === tn) { impNames.add(str(x.name)); imps.push({ tenant: str(t2.name), name: str(x.name) }); }
      if (!sees && !impNames.size) continue;
      const add = (label, c, vrf) => {
        if (!isMap(c)) return;
        if (sees && arr(c.providers).map(str).includes(cn)) P.push({ label, vrf });
        if (sees && arr(c.consumers).map(str).includes(cn)) C.push({ label, vrf });
        if (arr(c.imported_consumers).map(str).some((n) => impNames.has(n))) C.push({ label: `${label} (imported)`, vrf });
      };
      const bdVrf = (bdName) => { const bd = bdName !== undefined ? inTenant(apic, t2, "bridge_domains", bdName) : null; return bd ? vrfRef(apic, t2, bd.vrf) : null; };
      for (const ap of list(t2, "application_profiles")) {
        for (const e of list(ap, "endpoint_groups").concat(list(ap, "useg_endpoint_groups"))) add(`EPG ${t2.name}/${ap.name}/${e.name}`, e.contracts, bdVrf(e.bridge_domain));
        for (const e of list(ap, "endpoint_security_groups")) add(`ESG ${t2.name}/${ap.name}/${e.name}`, e.contracts, vrfRef(apic, t2, e.vrf));
      }
      for (const l of list(t2, "l3outs")) for (const x of list(l, "external_endpoint_groups")) add(`External EPG ${t2.name}/${l.name}/${x.name}`, x.contracts, vrfRef(apic, t2, l.vrf));
      for (const v of list(t2, "vrfs")) add(`vzAny ${t2.name}/${v.name}`, v.contracts, { t: str(t2.name), n: str(v.name) });
      for (const e of list(t2, "inb_endpoint_groups")) add(`In-Band EPG ${t2.name}/${e.name}`, e.contracts, bdVrf(e.bridge_domain));
    }
    return { P, C, imps };
  }

  // Filter Entry を 1 行にする（書かれている値だけ）
  function entryText(e) {
    const port = (a, b) => (a === undefined ? "" : b === undefined || str(a) === str(b) ? str(a) : `${a}-${b}`);
    const dst = port(e.destination_from_port, e.destination_to_port), src = port(e.source_from_port, e.source_to_port);
    return [str(e.ethertype || "ip"), str(e.protocol || ""), dst ? `dst ${dst}` : "", src ? `src ${src}` : "", e.stateful ? "stateful" : ""].filter(Boolean).join(" ");
  }

  // Filter の名前の一覧を、Filter と Entry の箱にする（Contract の章と管理アクセスの章で共通）
  function resolveFilters(apic, t, names, out) {
    const defs = names.map((n) => ({ n, d: inTenant(apic, t, "filters", n) }));
    const builtin = (x) => !x.d && BUILTIN_FILTERS.has(x.n);
    out.flt = names.length ? R(defs.every((x) => x.d || builtin(x)) ? "ok" : "missing", defs.map((x) => item(x.n, [x.d ? I.t("entries: {n} 件", { n: list(x.d, "entries").length }) : builtin(x) ? I.t("APIC 組み込み（common）") : I.t("filters に無い")]))) : R("absent", [], I.t("Filter なし"));
    const ents = defs.filter((x) => x.d).flatMap((x) => list(x.d, "entries").map((e) => item(`${x.n} / ${str(e.name)}`, [entryText(e)])));
    out.ent = ents.length ? R("ok", ents) : R("na", [], names.length ? I.t("APIC 組み込みの Filter だけ") : "");
  }

  function resolveContract(apic, key) {
    const [tn, cn] = JSON.parse(key);
    const t = byName(apic, "tenants", tn), c = t && byName(t, "contracts", cn);
    const out = {};
    if (!c) return out;
    const scope = str(c.scope || "context");
    const subs = list(c, "subjects");
    out.con = R("ok", [item(c.name, [`scope: ${scope}`, `tenant: ${tn}`, I.t("subjects: {n} 件", { n: subs.length })])]);
    const u = contractUsers(apic, tn, cn);
    const side = (xs, other, note) => (xs.length ? R("ok", xs.map((x) => item(x.label, [x.vrf ? `vrf: ${x.vrf.t === tn ? x.vrf.n : `${x.vrf.t}/${x.vrf.n}`}` : ""]))) : other.length ? R("ng", [], note) : R("absent", [], I.t("どこからも使われていない")));
    out.prov = side(u.P, u.C, I.t("Provider がいない（Consumer だけでは通信は許可されない）"));
    out.cons = side(u.C, u.P, I.t("Consumer がいない（Provider だけでは通信は許可されない）"));
    out.subj = subs.length ? R("ok", subs.map((s) => {
      const fl = (x) => `${str(x.filter)}${str(x.action || "permit") === "deny" ? " (deny)" : ""}`;
      const both = list(s, "filters").map(fl), c2p = list(s, "consumer_to_provider.filters").map(fl), p2c = list(s, "provider_to_consumer.filters").map(fl);
      return item(s.name, [both.length ? `filters: ${both.join(", ")}` : "", c2p.length ? `consumer→provider: ${c2p.join(", ")}` : "", p2c.length ? `provider→consumer: ${p2c.join(", ")}` : "", s.reverse_filter_ports === false ? "reverse_filter_ports: false" : ""]);
    })) : R("ng", [], I.t("Subject が無い（何も許可されない）"));
    resolveFilters(apic, t, [...new Set(subs.flatMap((s) => subjFilters(s).map((f) => str(f.filter))))], out);
    out.imp = u.imps.length ? R(scope === "global" ? "ok" : "ng", u.imps.map((x) => item(x.name, [`tenant: ${x.tenant}`])), scope === "global" ? "" : I.t("scope が global でないと、他のテナントでは使えない"))
      : R("absent", [], I.t("他のテナントへの提供なし"));
    // VRF：Provider と Consumer の VRF。scope が context のままで VRF が違うと、通信は許可されない
    const vk = (v) => `${v.t}/${v.n}`;
    const pv = new Set(u.P.filter((x) => x.vrf).map((x) => vk(x.vrf))), cv = new Set(u.C.filter((x) => x.vrf).map((x) => vk(x.vrf)));
    const vrfs = [...new Map(u.P.concat(u.C).filter((x) => x.vrf).map((x) => [vk(x.vrf), x.vrf])).values()];
    const cross = scope === "context" && pv.size && cv.size && ![...pv].some((v) => cv.has(v));
    out.vrf = vrfs.length ? R(cross ? "ng" : "ok", vrfs.map((v) => {
      const d = byName(byName(apic, "tenants", v.t) || {}, "vrfs", v.n);
      const enf = str((d && d.enforcement_preference) || "enforced");
      const any = d && isMap(d.contracts) ? [arr(d.contracts.providers).length ? `P ${arr(d.contracts.providers).join(", ")}` : "", arr(d.contracts.consumers).length ? `C ${arr(d.contracts.consumers).join(", ")}` : ""].filter(Boolean).join(" / ") : "";
      return item(v.t === tn ? v.n : `${v.t}/${v.n}`, [enf === "unenforced" ? I.t("unenforced（Contract なしで全通信が通る）") : `enforcement: ${enf}`, any ? `vzAny: ${any}` : ""]);
    }), cross ? I.t("Provider と Consumer の VRF が違うのに scope が context") : "") : R("na");
    return out;
  }

  // ---------- ⑥ Multi-Pod / IPN ----------
  function resolveMultipod(apic, key, ctx) {
    const [tn, ln, npn, ipn, k] = JSON.parse(key);
    const out = {};
    const t = tn ? byName(apic, "tenants", tn) : null, l = t && byName(t, "l3outs", ln);
    const pods = list(apic, "pod_policies.pods");
    const multi = pods.length > 1 || !!l;
    const noDp = pods.filter((p) => p.data_plane_tep === undefined);
    out.pod = pods.length ? R(multi && noDp.length ? "ng" : "ok", pods.map((p) => item(`Pod ${p.id}`, [`tep_pool: ${str(p.tep_pool)}`, p.data_plane_tep !== undefined ? `data_plane_tep: ${p.data_plane_tep}` : I.t("data_plane_tep なし")])),
      multi && noDp.length ? I.t("Multi-Pod では、Pod ごとに data_plane_tep が必要") : "") : R("absent", [], I.t("pod_policies.pods に定義なし"));
    const ecp = at(apic, "fabric_policies.external_connectivity_policy");
    const peering = isMap(ecp) ? str(ecp.peering_type || "full_mesh") : "";
    // bgp_password は秘密の値なので出さない
    out.ecp = isMap(ecp) ? R("ok", [item(str(ecp.name || "external_connectivity_policy"), [ecp.fabric_id !== undefined ? `fabric_id: ${ecp.fabric_id}` : "", ecp.site_id !== undefined ? `site_id: ${ecp.site_id}` : "", `peering_type: ${peering}`, list(ecp, "routing_profiles").length ? I.t("routing_profiles: {n} 件", { n: list(ecp, "routing_profiles").length }) : ""])])
      : R(multi ? (isMap(at(apic, "fabric_policies")) ? "missing" : "unloaded") : "absent", [], multi ? I.t("Multi-Pod には external_connectivity_policy が必要") : I.t("external_connectivity_policy なし"));
    const ids = (v) => arr(v).map((x) => (isMap(x) ? str(x.node_id) : str(x)));
    const as = at(apic, "fabric_policies.fabric_bgp_as"), rr = ids(at(apic, "fabric_policies.fabric_bgp_rr")), ext = ids(at(apic, "fabric_policies.fabric_bgp_ext_rr"));
    const needExt = peering === "route_reflector" && !ext.length;
    out.bgp = as !== undefined || rr.length || ext.length ? R(needExt ? "ng" : "ok", [item(`AS ${str(as)}`, [rr.length ? `RR: ${rr.join(", ")}` : I.t("RR の指定なし"), ext.length ? `external RR: ${ext.join(", ")}` : ""])], needExt ? I.t("peering_type が route_reflector なのに fabric_bgp_ext_rr が無い") : "")
      : R(needExt ? "ng" : "absent", [], needExt ? I.t("peering_type が route_reflector なのに fabric_bgp_ext_rr が無い") : "");
    if (!l) {
      out.l3out = R("absent", [], I.t("infra テナントに L3Out なし（YAML に無い場合、APIC にだけある可能性）"));
      for (const b of ["node", "lif", "intf", "pg", "aaep", "rdom", "pool"]) out[b] = R("na", [], I.t("Multi-Pod の L3Out なし"));
      return out;
    }
    const okL = tn === "infra" && str(l.vrf) === "overlay-1";
    const note = !okL ? I.t("Multi-Pod の L3Out は infra テナント・vrf overlay-1") : l.multipod !== true ? I.t("multipod: true が無い（ウィザードで作った L3Out の書き起こしで抜けやすい）") : "";
    out.l3out = R(note ? "ng" : "ok", [item(l.name, [`tenant: ${tn}`, `vrf: ${str(l.vrf)}`, `multipod: ${l.multipod === true}`, `domain: ${str(l.domain)}`, isMap(l.ospf) ? `ospf area: ${str(l.ospf.area)}` : ""])], note);
    const np = npn ? byName(l, "node_profiles", npn) : null, ip = np && byName(np, "interface_profiles", ipn);
    const intf = ip && list(ip, "interfaces")[k];
    if (!intf) {
      out.node = list(l, "node_profiles").length ? R("ok", list(l, "node_profiles").flatMap((x) => list(x, "nodes").map((n) => item(`Node ${n.node_id}`, [`router_id: ${str(n.router_id)}`])))) : R("absent");
      for (const b of ["lif", "intf", "pg", "aaep", "rdom", "pool"]) out[b] = R("na", [], I.t("インターフェースなし"));
      return out;
    }
    resolveL3Path(apic, l, np, ip, intf, ctx, out);
    if (Number(intf.vlan) !== 4) out.lif = R("ng", out.lif.items, I.t("IPN 向けは VLAN 4 のサブインターフェース"));
    return out;
  }

  // ---------- ⑦ 管理アクセス ----------
  function resolveMgmt(apic, key) {
    const [id] = JSON.parse(key);
    const out = {};
    const n = list(apic, "node_policies.nodes").find((x) => str(x.id) === id);
    if (!n) return out;
    out.node = R("ok", [item(`${n.name || "Node"} (${n.id})`, [n.oob_address !== undefined ? `oob: ${n.oob_address}${n.oob_gateway !== undefined ? ` gw ${n.oob_gateway}` : ""}` : I.t("OOB アドレスなし"), n.inb_address !== undefined ? `inb: ${n.inb_address}${n.inb_gateway !== undefined ? ` gw ${n.inb_gateway}` : ""}` : I.t("In-Band アドレスなし")])]);
    const mgmt = byName(apic, "tenants", "mgmt");
    const noMgmt = (what) => R(mgmt ? "missing" : "unloaded", [item(what, [I.t("mgmt テナントに無い")])]);
    // OOB：ノード → OOB EPG → OOB Contract（→ Filter）← External Mgmt Instance
    if (n.oob_address === undefined) for (const b of ["oob", "oobcon", "flt", "ent", "ext"]) out[b] = R("na", [], I.t("OOB アドレスなし"));
    else {
      const name = str(at(apic, "node_policies.oob_endpoint_group") || "default");
      const e = mgmt && byName(mgmt, "oob_endpoint_groups", name);
      const provs = e && isMap(e.oob_contracts) ? arr(e.oob_contracts.providers).map(str) : [];
      out.oob = e ? R("ok", [item(name, [provs.length ? `oob_contracts: ${provs.join(", ")}` : I.t("OOB Contract なし")])])
        : name === "default" ? R("absent", [item("default", [I.t("APIC に既定で存在（YAML に定義なし）")])]) : noMgmt(name);
      const cons = provs.map((c) => ({ c, d: mgmt && byName(mgmt, "oob_contracts", c) }));
      out.oobcon = cons.length ? R(cons.every((x) => x.d) ? "ok" : "missing", cons.map((x) => item(x.c, [x.d ? I.t("subjects: {n} 件", { n: list(x.d, "subjects").length }) : I.t("oob_contracts に無い")]))) : R("absent", [], I.t("OOB Contract なし"));
      resolveFilters(apic, mgmt || {}, [...new Set(cons.filter((x) => x.d).flatMap((x) => list(x.d, "subjects").flatMap((s) => list(s, "filters").map((f) => str(f.filter)))))], out);
      if (!cons.length) out.flt = R("na");
      const insts = mgmt ? list(mgmt, "ext_mgmt_instances").filter((x) => isMap(x.oob_contracts) && arr(x.oob_contracts.consumers).map(str).some((c) => provs.includes(c))) : [];
      out.ext = insts.length ? R("ok", insts.map((x) => item(x.name, [`subnets: ${arr(x.subnets).map((s) => (isMap(s) ? str(s.ip || s.prefix) : str(s))).join(", ")}`])))
        : provs.length ? R("ng", [], I.t("OOB Contract の Consumer（ext_mgmt_instances）が無い")) : R("absent");
    }
    // In-Band：ノード → In-Band EPG → BD / Contract
    if (n.inb_address === undefined) for (const b of ["inb", "bd", "inbcon"]) out[b] = R("na", [], I.t("In-Band アドレスなし"));
    else {
      const ref = at(apic, "node_policies.inb_endpoint_group");
      const all = mgmt ? list(mgmt, "inb_endpoint_groups") : [];
      const e = ref !== undefined ? all.find((x) => str(x.name) === str(ref)) : all.length === 1 ? all[0] : null;
      out.inb = e ? R("ok", [item(e.name, [`vlan: ${str(e.vlan)}`, `bridge_domain: ${str(e.bridge_domain)}`])]) : R(mgmt ? "missing" : "unloaded", [], ref !== undefined ? I.t("{name} が inb_endpoint_groups に無い", { name: str(ref) }) : I.t("node_policies.inb_endpoint_group の指定なし"));
      const bdName = e && e.bridge_domain !== undefined ? str(e.bridge_domain) : "";
      const bd = bdName && mgmt ? byName(mgmt, "bridge_domains", bdName) : null;
      out.bd = bd ? R("ok", [item(bd.name, list(bd, "subnets").slice(0, 3).map((s) => `gw: ${str(s.ip)}`).concat([`vrf: ${str(bd.vrf)}`]))])
        : bdName === "inb" ? R("absent", [item("inb", [I.t("APIC に既定で存在（YAML に定義なし）")])]) : bdName ? noMgmt(bdName) : R(e ? "absent" : "na");
      const c = e && isMap(e.contracts) ? e.contracts : {};
      const refs = arr(c.providers).map((x) => ["P", str(x)]).concat(arr(c.consumers).map((x) => ["C", str(x)]));
      const defs = refs.map(([k2, x]) => ({ k: k2, x, d: inTenant(apic, mgmt || {}, "contracts", x) }));
      out.inbcon = refs.length ? R(defs.every((x) => x.d) ? "ok" : "missing", defs.map((x) => item(`${x.k}: ${x.x}`, [x.d ? I.t("subjects: {n} 件", { n: list(x.d, "subjects").length }) : I.t("contracts に無い")]))) : R(e ? "absent" : "na", [], e ? I.t("Contract なし") : "");
    }
    return out;
  }

  // ---------- ⑧ ルート制御 ----------
  const SUBNET_FLAGS = ["import_security", "export_route_control", "import_route_control", "shared_route_control", "shared_security", "aggregate_export_route_control", "aggregate_import_route_control", "aggregate_shared_route_control"];
  function resolveRoute(apic, key) {
    const [tn, ln] = JSON.parse(key);
    const t = byName(apic, "tenants", tn), l = t && byName(t, "l3outs", ln);
    const out = {};
    if (!l) return out;
    const impEnf = l.import_route_control_enforcement === true;
    const peers = list(l, "node_profiles").flatMap((np) => list(np, "bgp_peers").concat(list(np, "interface_profiles").flatMap((ip) => list(ip, "interfaces").flatMap((i) => list(i, "bgp_peers")))));
    const proto = [isMap(l.ospf) ? `OSPF area ${str(l.ospf.area)}` : "", peers.length ? I.t("BGP ピア {n} 件", { n: peers.length }) : "", isMap(l.eigrp) ? "EIGRP" : ""].filter(Boolean).join(" / ");
    out.l3out = R("ok", [item(l.name, [`vrf: ${str(l.vrf)}`, proto, `import_route_control_enforcement: ${impEnf}`])]);
    // BD：同じ VRF の BD。public のサブネットを、BD の l3outs（または export の Route Map）で広報する
    const hasExport = isMap(l.export_route_map);
    const bds = list(t, "bridge_domains").filter((b) => str(b.vrf) === str(l.vrf) && list(b, "subnets").length).map((b) => {
      const assoc = arr(b.l3outs).map(str).includes(str(l.name));
      const pub = list(b, "subnets").some((s) => s.public === true);
      return { b, assoc, pub, lost: pub && !arr(b.l3outs).length && !hasExport };
    }).sort((a, b) => (b.assoc && b.pub) - (a.assoc && a.pub));
    const lost = bds.filter((x) => x.lost);
    out.bd = bds.length ? R(lost.length ? "ng" : "ok", bds.map((x) => item(x.b.name, list(x.b, "subnets").slice(0, 2).map((s) => `${str(s.ip)} ${s.public === true ? "public" : "private"}`).concat([x.assoc ? I.t("この L3Out に関連付け") : arr(x.b.l3outs).length ? I.t("別の L3Out に関連付け") : I.t("L3Out の関連付けなし")]))),
      lost.length ? I.t("public のサブネットがあるのに、BD に l3outs が無い（広報されない）") : "") : R("absent", [], I.t("同じ VRF にサブネットのある BD なし"));
    // External EPG のサブネットとフラグ
    const subs = list(l, "external_endpoint_groups").flatMap((x) => list(x, "subnets").map((s) => ({ x, s, on: SUBNET_FLAGS.filter((f) => (f === "import_security" ? s.import_security !== false : s[f] === true)) })));
    const noEnf = subs.filter((y) => y.on.includes("import_route_control") && !impEnf);
    out.ext = subs.length ? R(noEnf.length ? "ng" : "ok", subs.map((y) => item(`${y.x.name} ${str(y.s.prefix)}`, [y.on.join(", ") || I.t("フラグなし")])), noEnf.length ? I.t("import_route_control_enforcement が無効なので、import_route_control は効かない") : "")
      : R("absent", [], I.t("External EPG のサブネットなし"));
    // Route Map：L3Out の default-export / default-import / route_maps と、External EPG から当てるもの
    const maps = [];
    if (isMap(l.export_route_map)) maps.push({ label: "default-export", m: l.export_route_map });
    if (isMap(l.import_route_map)) maps.push({ label: "default-import", m: l.import_route_map });
    for (const m of list(l, "route_maps")) maps.push({ label: str(m.name), m });
    const missing = [];
    for (const x of list(l, "external_endpoint_groups")) for (const rp of list(x, "route_control_profiles").concat(list(x, "subnets").flatMap((s) => list(s, "route_control_profiles")))) {
      const nm = str(rp.name);
      if (maps.some((y) => y.label === nm)) continue;
      const d = inTenant(apic, t, "policies.route_control_route_maps", nm);
      if (d) maps.push({ label: `${nm} (${str(rp.direction || "import")})`, m: d }); else missing.push(nm);
    }
    const ctxs = maps.flatMap((y) => list(y.m, "contexts"));
    const impNoEnf = isMap(l.import_route_map) && !impEnf;
    out.rmap = maps.length || missing.length ? R(missing.length ? "missing" : impNoEnf ? "ng" : "ok", maps.map((y) => item(y.label, list(y.m, "contexts").slice(0, 3).map((c) => `${str(c.name)}: ${str(c.action || "permit")}${c.order !== undefined ? ` #${c.order}` : ""}`))).concat(missing.map((nm) => item(nm, [I.t("route_maps に無い")]))),
      impNoEnf ? I.t("import_route_control_enforcement が無効なので、default-import は効かない") : "") : R("absent", [], I.t("Route Map なし（External EPG のサブネットのフラグで制御）"));
    const ref = (path, names, lines, none) => {
      const defs = [...new Set(names)].map((nm) => ({ nm, d: inTenant(apic, t, path, nm) }));
      return defs.length ? R(defs.every((x) => x.d) ? "ok" : "missing", defs.map((x) => item(x.nm, x.d ? lines(x.d) : [I.t("{path} に無い", { path })]))) : R(maps.length ? "absent" : "na", [], maps.length ? none : "");
    };
    out.match = ref("policies.match_rules", ctxs.flatMap((c) => arr(c.match_rules).map(str)), (d) => list(d, "prefixes").slice(0, 3).map((x) => `${str(x.ip)}${x.from_length !== undefined || x.to_length !== undefined ? ` (${str(x.from_length)}-${str(x.to_length)})` : ""}`), I.t("Match Rule なし"));
    out.set = ref("policies.set_rules", ctxs.filter((c) => c.set_rule !== undefined).map((c) => str(c.set_rule)), (d) => ["community", "metric", "preference", "weight", "tag", "next_hop"].filter((k2) => d[k2] !== undefined).map((k2) => `${k2}: ${str(d[k2])}`), I.t("Set Rule なし"));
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
    const ch = chapters()[chapterId];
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
        if (r.items.length > 2) lines.push([I.t("ほか {n} 件", { n: r.items.length - 2 }), 10.5, false]);
        if (!r.items.length) lines.push([{ missing: I.t("定義が見つからない"), ng: I.t("問題あり"), unloaded: I.t("データ未読込"), auto: I.t("NaC が自動作成"), absent: I.t("未設定"), na: I.t("対象外"), auto: I.t("NaC が自動作成") }[st] || "", 12, true]);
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
  function resolve(apic, chapterId, key, ctx) {
    ctx = Object.assign({}, ctx || {});
    if (!ctx.ports) ctx.ports = A.portIndex(apic, ctx.newInterface ? "new" : A.interfaceModes(apic, null, null));
    return RAW[chapterId].resolve(apic, key, ctx);
  }
  const api = { get CHAPTERS() { return chapters(); }, starts, renderSvg, resolve };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).guide = api;
})(typeof window !== "undefined" ? window : globalThis);
