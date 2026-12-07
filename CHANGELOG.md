# Changelog

## 2.0.1 (2026-12-07)

Fixes for the handling of secret values.

- Fix: with masking on, the provenance panel showed the YAML source line of a masked value, and of any other value
  on the same line (for example a flow mapping with a BGP password). Lines that contain a secret attribute are no
  longer shown; the file and line number still are
- Fix: a change of only a secret value showed as "no change" in comparisons, reports and the Excel change list.
  It is now shown as a change, masked on both sides (`********` → `********`)
- Fix: key IDs (`auth_key_id`), public keys (`ssh_public_key`), port-channel hash types (`hash_key`) and tag names
  (`key` in `tag_annotations` / `tag_selectors`) are no longer masked. Secret patterns match the end of an attribute
  name; `secrets.except` in `catalog/overrides.yaml` lists names and paths that are not secret
- Tests now watch that sample secrets appear in no output (sheets, Excel, reports, provenance), that values such as
  `=1+1` are written to Excel as text, and that the viewer and bundled libraries make no network requests
- README: a vision line, why the tool exists, a migration model and the five jobs a spreadsheet used to do

## 2.0.0 (2026-12-07)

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
- Not tied to one way of writing NaC: port → policy group is read from interface_policies (new_interface_configuration
  or auto_generate_*) or from leaf_switch_profiles / leaf_interface_profiles; auto-generated pod profiles use pods[].policy;
  a check reports interface_policies that NaC would ignore; flags can come from defaults.nac.yaml
- FEX ports (interface_policies.nodes[].fexes[], or leaf selector fex_id/fex_profile + fex_interface_profiles) are
  no longer matched to the leaf port of the same number; spine ports read from interface_policies or spine profiles,
  with leaf and spine modes decided separately
- Guide: new chapter ③ L3Out (L3Out → External EPG → node → interface → PG → AAEP → L3 domain → VLAN pool), works for spines
- Guide: four more chapters. ⑤ Contract (provider / consumer → contract → subject → filter → entry, imported contracts,
  VRF enforcement and vzAny), ⑥ Multi-Pod / IPN (pods and data plane TEPs, fabric external connection, BGP between pods,
  infra L3Out → spine → VLAN 4 subinterface → spine PG → AAEP → L3 domain → VLAN pool), ⑦ Management access (node
  addresses → OOB EPG → OOB contract → filter ← external management instance; in-band EPG → BD / contract),
  ⑧ Route control (BD subnets, L3Out, external EPG subnet flags, route maps → match / set rules). Settings that have no
  effect are shown as problems (provider or consumer missing, scope context across VRFs, IPN VLAN not 4,
  import route control without enforcement, public BD subnet without an L3Out)
- Sample data adds a second pod with an infra L3Out, the mgmt tenant (OOB and in-band) and an export route map
- YAML merge keys (<<) and anchors; VLAN pools with non-numeric ranges are not used for judging
- More references (VMM domains, static port channel → PG, profiles, pod policy groups) and APIC built-ins (overlay-1, inb, oob)
- Duplicate keys found when a key attribute is omitted (its default is used)
- Smoke test on the official nac-aci examples in CI
- Review mode: compare with the data before the change (sheets, checks, diagram, Excel change list)
- Provenance: file and line of each value, with the override history
- Impact view: what a row refers to and what refers to it, followed several levels
- APIC class per sheet, extracted from the module (`apic` in the catalog, `apic_classes` in overrides)
- Search across all sheets
- Excel: sheets protected by default (no password), "generated document, the YAML is the source of truth" notice
  on the cover and in every page footer, with generation time and an identifier of the input data
- Data model follows your nac-aci release: version read from `*.tf` / `.terraform/modules/modules.json`
  (matching catalog chosen, warning when not built in); the module's `defaults/defaults.yaml` can replace the
  built-in defaults; `.terraform/` contents are skipped when loading folders; catalog for nac-aci 2.0.0;
  `catalog/diff.py` and a data-model change list in the catalog update pull request
- English UI (switch in the header); Excel output and CLI reports follow the language (`--lang`)
- Sample data buttons and demo links (`?demo`, `?demo=compare`, `?lang=`); GitHub Pages workflow
- Licensed under Apache-2.0; third-party notices for the ExcelJS bundle
- Command line `bin/omp.js` (build / check / diff with Markdown or HTML report) and a pull request example
- Excel: numbers as numbers, table of contents grouped by tab, data-model path on each sheet, tool and catalog version on the cover
- Logical diagram per tenant (VRF → BD → EPG, contracts, L3Out / External EPG): fixed columns, SVG in the browser,
  PNG sheet per tenant in Excel, click a box to jump to its row; contracts used by many EPGs shown as text instead of lines
- Guide tab: access policy / tenant / fabric-wide chains built up step by step with APIC GUI location, YAML path
  and sheet per object; traces a chosen static port, EPG or pod in the loaded data (bundled sample when none)
- Source split into modules with tests; `build.py` assembles the single HTML file
- Child lists: a parent cell summarises one to three child rows; pointing at the count shows the child rows as a small table
- References: `*_policy` attributes are linked to their policy lists; jump from a table cell to the referenced row.
  Inferred references are not reported as missing (APIC has default policies with those names)
- Column filters like Excel's AutoFilter; the version is shown at the bottom right; the input pane folds to the left
- Guide: infra L3Outs without `multipod: true` appear in the Multi-Pod chapter
- Security: bundled js-yaml 4.3.3, which fixes three high-severity denial-of-service advisories for crafted YAML
  (GHSA-2883-xcg3-v3hh, GHSA-5p4m-2wfm-xmqj, GHSA-52cp-r559-cp3m). YAML merge keys may bring in up to 1,000,000 keys
  in total: js-yaml's own limit of 10,000 rejects large but valid NaC data, while merge chains still fail within a second
- Publishing checks for this repository (`tests/check_public.py`): secrets in NaC data, private keys and tokens,
  public IPv6 addresses, serial numbers, image metadata and the whole git history (`--history`, with an allowlist for
  invented examples); GitHub Pages and releases are published only after these checks pass
- CI: current major versions of the actions (Node.js 24); write access only in the release job

## 1.x

Hand-written tenant sheets.
