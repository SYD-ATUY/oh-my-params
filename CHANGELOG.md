# Changelog

## 2.0.0 (unreleased)

Rewrite. The viewer is generated from a catalog of the nac-aci data model instead of hand-written sheets.

- All lists in the data get a sheet, arranged in Tenant / Fabric tabs and APIC-like groups
- Catalog extracted from nac-aci 2.1.0 (`catalog/extract.py`); several catalog versions can be built in
- Files merged with the NaC rules (shared plain attributes, not only `name`); order is the order shown, folders in path order
- Folder drop, reordering of files
- `!env` / `!vault` tags shown as written instead of failing to load
- Secrets masked by default (sheets and Excel)
- Defaults from the module's `defaults.yaml` for every attribute, overridden by `defaults.nac.yaml`
- New checks: duplicate keys, references (VRF, BD, L3Out, contracts, filters, domains, VLAN pools, AAEPs, policy groups),
  static port VLAN outside the domain's VLAN pool, AAEP missing the EPG's domain, same VLAN on a leaf in several EPGs,
  attributes unknown to the data model; vPC node order and omitted `pod_id` normalised
- Binding checks cover static endpoints and L3Out interfaces, VMware VMM domains, only domains on the port's
  AAEP make a VLAN valid, port-local VLAN scope is honoured, PG lookup on every node of a single port, leaf VLAN
  reuse explained by one path conflict is not repeated; `extra_attrs` in overrides for catalog gaps
- Excel: numbers as numbers, table of contents grouped by tab, data-model path on each sheet, tool and catalog version on the cover
- Logical diagram per tenant (VRF → BD → EPG, contracts, L3Out / External EPG): fixed columns, SVG in the browser,
  PNG sheet per tenant in Excel, click a box to jump to its row; contracts used by many EPGs shown as text instead of lines
- Guide tab: access policy / tenant / fabric-wide chains built up step by step with APIC GUI location, YAML path
  and sheet per object; traces a chosen static port, EPG or pod in the loaded data (bundled sample when none)
- Source split into modules with tests; `build.py` assembles the single HTML file

## 1.x

Hand-written tenant sheets.
