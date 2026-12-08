Status: In Review

# 参照の候補 190 件の分け方（付表）

`tests/reference-candidates.txt`（nac-aci 2.1.0）の 190 件を、nac-aci の `.tf` で確かめて分けたもの。実装では、参照の表（`catalog/overrides.yaml`）と対象外の一覧に写す。

| # | 属性 | 分類 | 参照先・組・理由 |
| --- | --- | --- | --- |
| 1 | `access_policies.aaeps.endpoint_groups.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 2 | `access_policies.aaeps.endpoint_groups.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 3 | `access_policies.aaeps.endpoint_groups.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 4 | `access_policies.aaeps.nutanix_vmm_domains` | 名前 1 つ | fabric_policies.nutanix_vmm_domains |
| 5 | `access_policies.dhcp_relay_policies.providers.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 6 | `access_policies.dhcp_relay_policies.providers.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 7 | `access_policies.dhcp_relay_policies.providers.external_endpoint_group` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 8 | `access_policies.dhcp_relay_policies.providers.l3out` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 9 | `access_policies.dhcp_relay_policies.providers.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups ; tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 10 | `access_policies.interface_policies.netflow_exporters.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 11 | `access_policies.interface_policies.netflow_exporters.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 12 | `access_policies.interface_policies.netflow_exporters.external_endpoint_group` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 13 | `access_policies.interface_policies.netflow_exporters.l3out` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 14 | `access_policies.interface_policies.netflow_exporters.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups ; tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups ; tenant+vrf -> tenants.vrfs |
| 15 | `access_policies.interface_policies.netflow_exporters.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 16 | `access_policies.leaf_switch_profiles.selectors.policy` | 名前 1 つ | access_policies.leaf_switch_policy_groups |
| 17 | `access_policies.monitoring.policies.snmp_traps.destination_group` | 名前 1 つ | fabric_policies.monitoring.snmp_traps |
| 18 | `access_policies.monitoring.policies.syslogs.destination_group` | 名前 1 つ | fabric_policies.monitoring.syslogs |
| 19 | `access_policies.monitoring.policies.syslogs.faults` | 対象外 | 決まった値（enabled / disabled） |
| 20 | `access_policies.monitoring.policies.syslogs.session` | 対象外 | 決まった値（enabled / disabled） |
| 21 | `access_policies.physical_domains.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 22 | `access_policies.routed_domains.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 23 | `access_policies.span.destination_groups.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 24 | `access_policies.span.destination_groups.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 25 | `access_policies.span.destination_groups.sub_port` | 対象外 | ポートの番号 |
| 26 | `access_policies.span.destination_groups.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 27 | `access_policies.span.source_groups.filter_group` | 名前 1 つ | access_policies.span.filter_groups |
| 28 | `access_policies.span.source_groups.sources.access_paths.sub_port` | 対象外 | ポートの番号 |
| 29 | `access_policies.span.source_groups.sources.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 30 | `access_policies.span.source_groups.sources.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 31 | `access_policies.span.source_groups.sources.l3out` | 組の一部 | tenant+l3out -> tenants.l3outs |
| 32 | `access_policies.span.source_groups.sources.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups ; tenant+l3out -> tenants.l3outs |
| 33 | `access_policies.spine_interface_policy_groups.aaep` | 名前 1 つ | access_policies.aaeps |
| 34 | `access_policies.spine_switch_profiles.interface_profiles` | 名前 1 つ | access_policies.spine_interface_profiles |
| 35 | `access_policies.spine_switch_profiles.selectors.policy` | 名前 1 つ | access_policies.spine_switch_policy_groups |
| 36 | `access_policies.vlan_pools.ranges.role` | 対象外 | 決まった値（leaf / spine、プールの役割） |
| 37 | `access_policies.vspan.destination_groups.destinations.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 38 | `access_policies.vspan.destination_groups.destinations.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 39 | `access_policies.vspan.destination_groups.destinations.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 40 | `access_policies.vspan.sessions.sources.access_paths.sub_port` | 対象外 | ポートの番号 |
| 41 | `access_policies.vspan.sessions.sources.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 42 | `access_policies.vspan.sessions.sources.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 43 | `access_policies.vspan.sessions.sources.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 44 | `fabric_policies.aaa.key_rings.ca_certificate` | 対象外 | 証明書の中身（名前ではない） |
| 45 | `fabric_policies.aaa.ldap.providers.filter` | 対象外 | LDAP の検索条件 |
| 46 | `fabric_policies.config_exports.remote_location` | 名前 1 つ | fabric_policies.remote_locations |
| 47 | `fabric_policies.config_exports.scheduler` | 名前 1 つ | fabric_policies.schedulers |
| 48 | `fabric_policies.external_connectivity_policy.routing_profiles.subnets` | 対象外 | IP のサブネット |
| 49 | `fabric_policies.geolocation.sites.buildings.floors.rooms.rows.racks.nodes` | 対象外 | ノードの番号（名前ではない） |
| 50 | `fabric_policies.leaf_switch_profiles.interface_profiles` | 名前 1 つ | fabric_policies.leaf_interface_profiles |
| 51 | `fabric_policies.leaf_switch_profiles.selectors.policy` | 名前 1 つ | fabric_policies.leaf_switch_policy_groups |
| 52 | `fabric_policies.monitoring.policies.fault_severity_policies.fault_severity_policies` | 対象外 | 入れ子のリスト（参照ではない） |
| 53 | `fabric_policies.monitoring.policies.snmp_traps.destination_group` | 名前 1 つ | fabric_policies.monitoring.snmp_traps |
| 54 | `fabric_policies.monitoring.policies.syslogs.destination_group` | 名前 1 つ | fabric_policies.monitoring.syslogs |
| 55 | `fabric_policies.monitoring.policies.syslogs.faults` | 対象外 | 決まった値（enabled / disabled） |
| 56 | `fabric_policies.monitoring.policies.syslogs.session` | 対象外 | 決まった値（enabled / disabled） |
| 57 | `fabric_policies.monitoring.policies.tacacs.destination_group` | 名前 1 つ | fabric_policies.monitoring.tacacs |
| 58 | `fabric_policies.nutanix_vmm_domains.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 59 | `fabric_policies.nutanix_vmm_domains.vlan_pool` | 名前 1 つ | access_policies.vlan_pools |
| 60 | `fabric_policies.remote_locations.path` | 対象外 | 保存先のパス |
| 61 | `fabric_policies.span.destination_groups.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 62 | `fabric_policies.span.destination_groups.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 63 | `fabric_policies.span.destination_groups.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 64 | `fabric_policies.span.source_groups.sources.bridge_domain` | 組の一部 | tenant+bridge_domain -> tenants.bridge_domains |
| 65 | `fabric_policies.span.source_groups.sources.tenant` | 組の一部 | tenant+bridge_domain -> tenants.bridge_domains ; tenant+vrf -> tenants.vrfs |
| 66 | `fabric_policies.span.source_groups.sources.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 67 | `fabric_policies.spine_switch_profiles.interface_profiles` | 名前 1 つ | fabric_policies.spine_interface_profiles |
| 68 | `fabric_policies.spine_switch_profiles.selectors.policy` | 名前 1 つ | fabric_policies.spine_switch_policy_groups |
| 69 | `fabric_policies.vmware_vmm_domains.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 70 | `fabric_policies.vmware_vmm_domains.vcenters.credential_policy` | 名前 1 つ | fabric_policies.vmware_vmm_domains.credential_policies |
| 71 | `interface_policies.nodes.role` | 対象外 | 決まった値（leaf / spine、プールの役割） |
| 72 | `node_policies.nodes.pod` | 対象外 | Pod の番号（名前ではない） |
| 73 | `node_policies.nodes.role` | 対象外 | 決まった値（leaf / spine、プールの役割） |
| 74 | `node_policies.nodes.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 75 | `node_policies.nodes.update_group` | 名前 1 つ | node_policies.update_groups |
| 76 | `node_policies.update_groups.scheduler` | 名前 1 つ | fabric_policies.schedulers |
| 77 | `node_policies.vpc_groups.groups.policy` | 名前 1 つ | access_policies.switch_policies.vpc_policies |
| 78 | `pod_policies.pods.external_tep_pools.prefix` | 対象外 | IP のプレフィックス |
| 79 | `tenants.application_profiles.endpoint_groups.contracts.masters.application_profile` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 80 | `tenants.application_profiles.endpoint_groups.contracts.masters.endpoint_group` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 81 | `tenants.application_profiles.endpoint_groups.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 82 | `tenants.application_profiles.endpoint_groups.static_ports.sub_port` | 対象外 | ポートの番号 |
| 83 | `tenants.application_profiles.endpoint_security_groups.contracts.masters.application_profile` | 組の一部 | application_profile+endpoint_security_group -> tenants.application_profiles.endpoint_security_groups |
| 84 | `tenants.application_profiles.endpoint_security_groups.contracts.masters.endpoint_security_group` | 組の一部 | application_profile+endpoint_security_group -> tenants.application_profiles.endpoint_security_groups |
| 85 | `tenants.application_profiles.endpoint_security_groups.epg_selectors.application_profile` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 86 | `tenants.application_profiles.endpoint_security_groups.epg_selectors.endpoint_group` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 87 | `tenants.application_profiles.endpoint_security_groups.vrf` | 名前 1 つ | tenants.vrfs |
| 88 | `tenants.application_profiles.useg_endpoint_groups.bridge_domain` | 名前 1 つ | tenants.bridge_domains |
| 89 | `tenants.application_profiles.useg_endpoint_groups.contracts.masters.application_profile` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 90 | `tenants.application_profiles.useg_endpoint_groups.contracts.masters.endpoint_group` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 91 | `tenants.application_profiles.useg_endpoint_groups.physical_domains` | 名前 1 つ | access_policies.physical_domains |
| 92 | `tenants.application_profiles.useg_endpoint_groups.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 93 | `tenants.contracts.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 94 | `tenants.contracts.subjects.consumer_to_provider.filters.filter` | 名前 1 つ | tenants.filters |
| 95 | `tenants.contracts.subjects.provider_to_consumer.filters.filter` | 名前 1 つ | tenants.filters |
| 96 | `tenants.contracts.subjects.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 97 | `tenants.ext_mgmt_instances.subnets` | 対象外 | IP のサブネット |
| 98 | `tenants.imported_contracts.contract` | 組の一部 | tenant+contract -> tenants.contracts |
| 99 | `tenants.imported_contracts.tenant` | 組の一部 | tenant+contract -> tenants.contracts |
| 100 | `tenants.inb_endpoint_groups.bridge_domain` | 名前 1 つ | tenants.bridge_domains |
| 101 | `tenants.inb_endpoint_groups.static_routes` | 対象外 | IP の経路 |
| 102 | `tenants.l3outs.export_route_map.contexts.match_rules` | 名前 1 つ | tenants.policies.match_rules |
| 103 | `tenants.l3outs.export_route_map.contexts.set_rule` | 名前 1 つ | tenants.policies.set_rules |
| 104 | `tenants.l3outs.external_endpoint_groups.contracts.masters.external_endpoint_group` | 組の一部 | l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 105 | `tenants.l3outs.external_endpoint_groups.contracts.masters.l3out` | 組の一部 | l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 106 | `tenants.l3outs.external_endpoint_groups.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 107 | `tenants.l3outs.external_endpoint_groups.subnets.prefix` | 対象外 | IP のプレフィックス |
| 108 | `tenants.l3outs.import_route_map.contexts.match_rules` | 名前 1 つ | tenants.policies.match_rules |
| 109 | `tenants.l3outs.import_route_map.contexts.set_rule` | 名前 1 つ | tenants.policies.set_rules |
| 110 | `tenants.l3outs.node_profiles.interface_profiles.interfaces.pod` | 対象外 | Pod の番号（名前ではない） |
| 111 | `tenants.l3outs.node_profiles.interface_profiles.interfaces.sub_port` | 対象外 | ポートの番号 |
| 112 | `tenants.l3outs.node_profiles.interface_profiles.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 113 | `tenants.l3outs.node_profiles.nodes.pod` | 対象外 | Pod の番号（名前ではない） |
| 114 | `tenants.l3outs.node_profiles.nodes.static_routes.prefix` | 対象外 | IP のプレフィックス |
| 115 | `tenants.l3outs.node_profiles.nodes.static_routes.track_list` | 名前 1 つ | tenants.policies.track_lists |
| 116 | `tenants.l3outs.nodes.interfaces.pod` | 対象外 | Pod の番号（名前ではない） |
| 117 | `tenants.l3outs.nodes.interfaces.sub_port` | 対象外 | ポートの番号 |
| 118 | `tenants.l3outs.nodes.pod` | 対象外 | Pod の番号（名前ではない） |
| 119 | `tenants.l3outs.nodes.static_routes.prefix` | 対象外 | IP のプレフィックス |
| 120 | `tenants.l3outs.nodes.static_routes.track_list` | 名前 1 つ | tenants.policies.track_lists |
| 121 | `tenants.l3outs.qos_class` | 対象外 | QoS のクラス（level1 などの決まった値） |
| 122 | `tenants.l3outs.redistribution_route_maps.route_map` | 名前 1 つ | tenants.policies.route_control_route_maps |
| 123 | `tenants.l3outs.redistribution_route_maps.source` | 対象外 | 決まった値（再配布の元） |
| 124 | `tenants.l3outs.route_maps.contexts.match_rules` | 名前 1 つ | tenants.policies.match_rules |
| 125 | `tenants.l3outs.route_maps.contexts.set_rule` | 名前 1 つ | tenants.policies.set_rules |
| 126 | `tenants.oob_contracts.subjects.filters.filter` | 名前 1 つ | tenants.filters |
| 127 | `tenants.oob_endpoint_groups.static_routes` | 対象外 | IP の経路 |
| 128 | `tenants.policies.dhcp_relay_policies.providers.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 129 | `tenants.policies.dhcp_relay_policies.providers.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 130 | `tenants.policies.dhcp_relay_policies.providers.external_endpoint_group` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 131 | `tenants.policies.dhcp_relay_policies.providers.l3out` | 組の一部 | tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 132 | `tenants.policies.dhcp_relay_policies.providers.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups ; tenant+l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 133 | `tenants.policies.endpoint_ip_tags.vrf` | 名前 1 つ | tenants.vrfs |
| 134 | `tenants.policies.endpoint_mac_tags.bridge_domain` | 名前 1 つ | tenants.bridge_domains |
| 135 | `tenants.policies.endpoint_mac_tags.vrf` | 名前 1 つ | tenants.vrfs |
| 136 | `tenants.policies.monitoring.policies.fault_severity_policies.fault_severity_policies` | 対象外 | 入れ子のリスト（参照ではない） |
| 137 | `tenants.policies.monitoring.policies.snmp_traps.destination_group` | 名前 1 つ | fabric_policies.monitoring.snmp_traps |
| 138 | `tenants.policies.monitoring.policies.syslogs.destination_group` | 名前 1 つ | fabric_policies.monitoring.syslogs |
| 139 | `tenants.policies.monitoring.policies.syslogs.faults` | 対象外 | 決まった値（enabled / disabled） |
| 140 | `tenants.policies.monitoring.policies.syslogs.session` | 対象外 | 決まった値（enabled / disabled） |
| 141 | `tenants.policies.netflow_exporters.application_profile` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 142 | `tenants.policies.netflow_exporters.endpoint_group` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 143 | `tenants.policies.netflow_exporters.external_endpoint_group` | 組の一部 | l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 144 | `tenants.policies.netflow_exporters.l3out` | 組の一部 | l3out+external_endpoint_group -> tenants.l3outs.external_endpoint_groups |
| 145 | `tenants.policies.netflow_exporters.vrf` | 名前 1 つ | tenants.vrfs |
| 146 | `tenants.policies.route_control_route_maps.contexts.match_rules` | 名前 1 つ | tenants.policies.match_rules |
| 147 | `tenants.policies.route_control_route_maps.contexts.set_rule` | 名前 1 つ | tenants.policies.set_rules |
| 148 | `tenants.policies.set_rules.next_hop` | 対象外 | IP のアドレス |
| 149 | `tenants.policies.span.destination_groups.application_profile` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 150 | `tenants.policies.span.destination_groups.endpoint_group` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 151 | `tenants.policies.span.destination_groups.tenant` | 組の一部 | tenant+application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 152 | `tenants.policies.span.source_groups.destination` | 名前 1 つ | tenants.policies.span.destination_groups |
| 153 | `tenants.policies.span.source_groups.sources.application_profile` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 154 | `tenants.policies.span.source_groups.sources.endpoint_group` | 組の一部 | application_profile+endpoint_group -> tenants.application_profiles.endpoint_groups |
| 155 | `tenants.policies.track_lists.track_members` | 名前 1 つ | tenants.policies.track_members |
| 156 | `tenants.security_domains` | 名前 1 つ | fabric_policies.aaa.security_domains |
| 157 | `tenants.services.device_selection_policies.contract` | 名前 1 つ | tenants.contracts |
| 158 | `tenants.services.device_selection_policies.service_graph_template` | 名前 1 つ | tenants.services.service_graph_templates |
| 159 | `tenants.services.imported_l4l7_devices.tenant` | 組の一部 | tenant+name -> tenants.services.l4l7_devices |
| 160 | `tenants.services.l4l7_devices.logical_interfaces.concrete_interfaces.device` | 組の一部 | tenant+l4l7_device(上位)+device -> tenants.services.l4l7_devices.concrete_devices |
| 161 | `tenants.services.l4l7_devices.physical_domain` | 名前 1 つ | access_policies.physical_domains |
| 162 | `tenants.services.l4l7_devices.vmware_vmm_domain` | 名前 1 つ | fabric_policies.vmware_vmm_domains |
| 163 | `tenants.services.redirect_backup_policies.l3_destinations.redirect_health_group` | 名前 1 つ | tenants.services.redirect_health_groups |
| 164 | `tenants.services.redirect_policies.l1l2_destinations.pod` | 対象外 | Pod の番号（名前ではない） |
| 165 | `tenants.services.redirect_policies.l1l2_destinations.redirect_health_group` | 名前 1 つ | tenants.services.redirect_health_groups |
| 166 | `tenants.services.redirect_policies.l3_destinations.pod` | 対象外 | Pod の番号（名前ではない） |
| 167 | `tenants.services.redirect_policies.l3_destinations.redirect_health_group` | 名前 1 つ | tenants.services.redirect_health_groups |
| 168 | `tenants.services.service_graph_templates.devices.tenant` | 組の一部 | tenant+name -> tenants.services.l4l7_devices |
| 169 | `tenants.sr_mpls_l3outs.domain` | 名前 1 つ | access_policies.routed_domains |
| 170 | `tenants.sr_mpls_l3outs.external_endpoint_groups.subnets.prefix` | 対象外 | IP のプレフィックス |
| 171 | `tenants.sr_mpls_l3outs.sr_mpls_infra_l3outs.external_endpoint_groups` | 対象外 | 参照先（infra テナントの SR-MPLS の L3Out の External EPG）を、データの中で特定できない |
| 172 | `tenants.sr_mpls_l3outs.vrf` | 名前 1 つ | tenants.vrfs |
| 173 | `tenants.vrfs.leaked_external_prefixes.destinations.tenant` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 174 | `tenants.vrfs.leaked_external_prefixes.destinations.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 175 | `tenants.vrfs.leaked_external_prefixes.prefix` | 対象外 | IP のプレフィックス |
| 176 | `tenants.vrfs.leaked_internal_prefixes.destinations.tenant` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 177 | `tenants.vrfs.leaked_internal_prefixes.destinations.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 178 | `tenants.vrfs.leaked_internal_prefixes.prefix` | 対象外 | IP のプレフィックス |
| 179 | `tenants.vrfs.leaked_internal_subnets.destinations.tenant` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 180 | `tenants.vrfs.leaked_internal_subnets.destinations.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 181 | `tenants.vrfs.leaked_internal_subnets.prefix` | 対象外 | IP のプレフィックス |
| 182 | `tenants.vrfs.pim.config_stripe_winner_policies.pod` | 対象外 | Pod の番号（名前ではない） |
| 183 | `tenants.vrfs.pim.fabric_rps.multicast_route_map` | 名前 1 つ | tenants.policies.multicast_route_maps |
| 184 | `tenants.vrfs.pim.inter_vrf_policies.multicast_route_map` | 名前 1 つ | tenants.policies.multicast_route_maps |
| 185 | `tenants.vrfs.pim.inter_vrf_policies.tenant` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 186 | `tenants.vrfs.pim.inter_vrf_policies.vrf` | 組の一部 | tenant+vrf -> tenants.vrfs |
| 187 | `tenants.vrfs.pim.static_rps.multicast_route_map` | 名前 1 つ | tenants.policies.multicast_route_maps |
| 188 | `tenants.vrfs.pimv6.static_rps.multicast_route_map` | 名前 1 つ | tenants.policies.multicast_route_maps |
| 189 | `tenants.vrfs.route_summarization_policies.nodes.pod` | 対象外 | Pod の番号（名前ではない） |
| 190 | `tenants.vrfs.route_summarization_policies.subnets.prefix` | 対象外 | IP のプレフィックス |
