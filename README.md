# Oh My Params

> **From Spreadsheets to Source of Truth.** Move network configuration management from manually maintained spreadsheets to YAML in Git as the single source of truth.

**A tool for reading, reviewing, and documenting Cisco ACI [Network as Code (NaC)](https://netascode.cisco.com/) data before deployment.**

Even with the same ACI Terraform provider, NaC’s higher-level YAML data model is far easier for humans to read than dealing directly with ACI’s complex Managed Object (MO) hierarchy as individual resources.
However, in enterprise environments, operations teams, change approvers, and engineers without deep ACI expertise still struggle to review configurations from YAML alone. Key parameters are split across multiple files, many rely on implicit module defaults, and a two-line diff can unexpectedly impact ports in another tenant.

**Oh My Params** is built to bridge the gap between coders and non-coders. Treating the NaC YAML version-controlled in Git, the desired state of your network, as the Single Source of Truth (SoT), it eliminates manual spreadsheet maintenance by automatically generating familiar parameter sheets, logical topology diagrams, and configuration guides—making changes and their blast radius clear to everyone before running `terraform apply`.

**[Try the demo](https://syd-atuy.github.io/oh-my-params/?demo=compare&lang=en)** — runs in your browser with invented sample data. ·
[日本語の説明はこちら（README.ja.md）](README.ja.md)

![Parameter sheets with the provenance of a value](docs/images/sheets.png)

- **One HTML file, nothing to install.** Open it in Chrome or Edge. Your YAML never leaves the browser.
- **The whole data model.** Every list in your data gets a sheet, arranged in Tenant / Fabric tabs like the APIC GUI.
  Generated from the [nac-aci](https://github.com/netascode/terraform-aci-nac-aci) module, so it follows new releases.
- **nac-aci 2.0.0 and 2.1.0.** The release is read from your Terraform files and its data model is used; for other releases the nearest older one is used, with a warning in the header ([Supported versions](#supported-versions)).
- **What the fabric will get.** Values you left out are filled with the NaC default (or your `defaults.nac.yaml`) and
  shown in grey. Files are merged with the same rules as NaC.
- **Excel output** with cover page, revision history, table of contents, diagrams and findings.
- **English and Japanese.** Switch in the header; the Excel file and reports follow the language.

## Why Oh My Params?

Infrastructure as Code (IaC) is standard practice in the cloud, where tools like Terraform define and manage infrastructure declaratively. Networks have been slower to follow: device-specific configuration and hard-to-abstract features keep many teams on CLI changes and hand-maintained spreadsheets. Cisco ACI's controller and the NaC data model provide a declarative foundation for the network.

Technology alone does not change operations, though. In many enterprise environments, especially in Japan, where they are called parameter sheets, configuration spreadsheets are built into design reviews, change approvals, implementation and operational handover, and they cannot simply be dropped. The problem is not the spreadsheet itself; it is the spreadsheet being the only record of the configuration.

Oh My Params keeps the familiar sheets but moves the source of truth to the YAML in Git. Sheets become documents you generate when you need them, and teams can move forward one step at a time:

| Step | How the configuration is managed | What Oh My Params provides |
| --- | --- | --- |
| 0 | Hand-maintained spreadsheets (Excel) are the source of truth | – |
| 1 | The YAML in Git is the source of truth; parameter sheets are generated | Parameter sheets, logical diagrams and Excel output (marked as generated, sheets protected) |
| 2 | Changes are reviewed as diffs in Git | Comparison with planned data, `omp diff --before-ref` |
| 3 | Changes are reviewed and approved in pull requests | [`examples/pr-review.yml`](examples/pr-review.yml): every pull request gets the changed parameters, new findings and diagrams |
| 4 | CI checks the configuration automatically | `omp check --fail-on`, `omp diff --fail-on-new` |
| 5 | `terraform plan` is reviewed, then applied | Outside this tool (the job of NaC and Terraform) |

You can start at any step. The goal is not to produce parameter sheets, but to stop maintaining spreadsheets by hand.

### Five jobs the spreadsheet used to do

If you stop maintaining spreadsheets by hand, each job they did needs a new home. With NaC:

| Job | Before (spreadsheet) | With NaC | What Oh My Params does |
| --- | --- | --- | --- |
| Design agreement | Designers and customers agree on the values in one table | Pull request review | Writes the changed parameters, findings and diagrams into the pull request ([`examples/pr-review.yml`](examples/pr-review.yml)) |
| Approval and delivery evidence | The "this is what we built" deliverable | The approved commit, and documents generated from it | Excel output marked as generated, with the generation time and an identifier of the input data |
| Input for the build | What engineers type into the CLI or GUI | Terraform applies the YAML | – |
| Test baseline | What you compare the devices against by eye | `terraform plan` shows no changes; tests with [nac-test](https://github.com/netascode/nac-test) | – |
| Operations reference | The record of how things are configured now | The YAML on the main branch in Git (the current desired state) and its history (when and why it changed) | Makes that YAML readable as parameter sheets, diagrams and a guide. It matches the fabric when `terraform plan` shows no changes |

### The YAML in Git is the source of truth. The sheets are not.

This tool exists to move teams from hand-maintained parameter sheets to configuration as code — not to keep
hand-maintained parameter sheets alive. Everything it produces is **generated, read-only output**:

- Never edit the Excel file, the diagrams or the reports. Change the YAML in Git and generate them again.
- Every sheet is protected by default (no password; it prevents accidental edits, it is not security),
  and every page carries a footer saying it is generated and that the YAML is the source of truth,
  with the generation time and an identifier of the input data.
- There is deliberately no way to import an edited sheet back. Parameter sheets that drift from the real
  configuration are the problem this tool is meant to end.

---

## What you can do with it

### Review a change before applying it

Load the current data, then the planned data next to it. Added, changed and removed rows are marked
(changed cells keep the old value), checks tell you which problems the change introduces or fixes,
and the diagram outlines what changes. Use it while you plan or test a change on your machine;
in pull requests, the command line does the same (see [CI](#use-it-in-ci)).

![Compare current and planned data](docs/images/compare.png)

### Know what a change will affect

Click a row number to see what the object refers to, and everything that refers to it —
several levels deep. A VLAN pool leads to its domains, the AAEPs, the policy groups, the ports and the EPGs that use them.

![Impact of a VLAN pool](docs/images/impact.png)

### Find where a value comes from

Click a cell to see the file and line that set it. If several files set it, you see the override order
and which value won. Default values say they are defaults.

### Catch mistakes NaC accepts

Duplicate keys, broken references, static ports on the same path and VLAN, VLANs outside the pool of the
domains the port can use, AAEPs missing the EPG's domain, the same VLAN on a leaf in several EPGs,
interface settings that NaC would ignore in your interface mode, and attributes the data model does not know.
On the official nac-aci comprehensive example it finds two real inconsistencies.

![Checks](docs/images/checks.png)

### See the logical design

Per tenant: VRF → Bridge Domain → EPG, contracts (provider / consumer), L3Outs and external EPGs,
in fixed columns so the same YAML always gives the same picture. It is generated, never edited by hand.

![Logical diagram](docs/images/diagram.png)

### Learn where things live in ACI

Four chapters — access policies, tenant, L3Out, fabric-wide settings — build the object chain step by step
and show, for each object, the APIC GUI location, the YAML path, the APIC class and the sheet.
Pick a static port, EPG, L3Out interface or pod, and the chain is traced in your data, with broken links marked.
Without data, an invented sample is used.

![Guide: tracing a static port](docs/images/guide.png)

### And

- **APIC class names** (`fvBD`, `fvRsPathAtt`, ...) on every sheet, for the object browser, `moquery` and the API docs.
- **Search** all sheets for an IP, VLAN, node or name.
- **Secrets masked** by default. `!env` / `!vault` tags are shown as written, never resolved.

---

## Quick start

1. Download `oh-my-params.html` from [Releases](../../releases) and open it in Chrome or Edge
   (or use the [demo page](https://syd-atuy.github.io/oh-my-params/)). Click **Load sample data** to try it without your own data.
2. Drop your `*.nac.yaml` files, or the whole data folder, on the left pane.
   Files are merged top to bottom (later files win), folders in path order — as NaC does.
3. Browse the sheets under **Tenant** / **Fabric**, look at **確認事項** (checks), **論理構成図** (diagram) and **ガイド** (guide).
4. To review a change: tick **変更想定と比べる** and drop the planned data in the second box.
5. To export: fill in the cover page under **表紙・Excel 出力** and download the Excel file.
   Sheets are protected by default; untick **シートを保護する** to turn it off.

The sheets show the *intent* written in the YAML. They match the fabric only when `terraform plan` reports no changes.

To try it on real NaC data, use the official examples: clone
[nac-aci-simple-example](https://github.com/netascode/nac-aci-simple-example) or
[nac-aci-comprehensive-example](https://github.com/netascode/nac-aci-comprehensive-example) and drop their `data` folder.

Demo links: `?demo` loads the sample data, `?demo=compare` also the planned sample data; add `&lang=en` or `&lang=ja`.

## Command line

Node.js 18 or later. No `npm install`.

```sh
git clone https://github.com/SYD-ATUY/oh-my-params && cd oh-my-params

node bin/omp.js build data/ -o params.xlsx                 # Excel (without diagrams)
node bin/omp.js check data/ --fail-on error                # exit 1 when there are errors
node bin/omp.js diff data/ --before-ref main -o review.md  # what this branch changes, compared with main
node bin/omp.js diff new/ --before old/ -o review.html     # one HTML report with the changed diagrams
```

| Option | Meaning |
|---|---|
| `--before <path...>` / `--before-ref <git-ref>` | the data to compare with: folders, or the same paths in another git revision |
| `-o <file>` | report file; `.md` for Markdown, `.html` for HTML with diagrams (default: Markdown to stdout) |
| `--svg-dir <dir>` | write the changed tenants' diagrams as SVG |
| `--xlsx <file>` | also write the Excel file, with a change list |
| `--fail-on error\|warn` | `check`: exit 1 on findings at this level or above |
| `--fail-on-new error\|warn` | `diff`: exit 1 when the change introduces such findings |
| `--no-mask`, `--no-defaults`, `--catalog <version>` | show secrets, hide default-only columns, pick the nac-aci version |
| `--lang ja\|en` | language of reports, findings and Excel (default: from `LANG`) |
| `--module-defaults <file>` | the module's `defaults/defaults.yaml` (default: found under `.terraform/modules`) |
| `--no-protect` | `build`: do not protect the sheets |

Exit codes: `0` ok, `1` findings, `2` usage or YAML error.

### Use it in CI

[`examples/pr-review.yml`](examples/pr-review.yml) runs `omp diff` on every pull request that touches your data,
posts the report as a comment, and attaches the diagrams and the Excel file. Nothing is sent outside GitHub.

---

## How it works

```
nac-aci module (defaults/defaults.yaml, aci_*.tf, modules/*/main.tf)
        │  catalog/extract.py
        ▼
catalog/nac-aci-<version>.json    generated: hierarchy, list keys, attributes, defaults, APIC classes
catalog/overrides.yaml            hand-maintained: tabs and groups, keys, secrets, references
        │  build.py
        ▼
dist/oh-my-params.html    one file: viewer + catalog + js-yaml + ExcelJS
bin/omp.js                        the same code from the command line
```

- One sheet per list of objects (e.g. `tenants.bridge_domains.subnets`); the parent keys are the first columns.
  Nested maps become columns (`ospf.area`); nested lists become child sheets.
- Values outside any list go to a *Settings* sheet per group.
- Data the catalog does not know is still shown and listed in the checks. Nothing is dropped.

Merge rules, as in NaC's `yaml_merge`: maps merge recursively and a later scalar wins (reported as a conflict);
two list items merge when they share at least one plain attribute and all shared plain attributes are equal
(not "merge by name"); a list that already holds such duplicates is concatenated; plain list values are appended.

Interface settings are read from wherever your data puts them: `interface_policies` (with
`new_interface_configuration` or `auto_generate_*`, FEX under `fexes[]`) or leaf / spine switch and interface profiles
(FEX through the selector's `fex_id` and `fex_interface_profiles`). Leaf and spine are decided separately.

## Supported versions

| nac-aci | Catalog |
|---|---|
| 2.1.0 | `catalog/nac-aci-2.1.0.json` |
| 2.0.0 | `catalog/nac-aci-2.0.0.json` |

### Matching your nac-aci version

Defaults change between releases (2.1.0 changed `fabric_isis_bfd` from true to false), so the sheets should use
the data model of the release you deploy with.

- **Version.** Drop your Terraform root folder (or `main.tf` and `.terraform/modules/modules.json` with the data).
  The version is read from `.terraform/modules/modules.json` (what `terraform init` installed) or from the
  `module` block with `source = "netascode/nac-aci/aci"` in `*.tf`, and the matching catalog is chosen.
  If that release is not built in, the nearest older one is used and the header shows a warning.
  The command line does the same, looking next to the data and in its parent folder.
- **Defaults.** Drop the module's `defaults/defaults.yaml` (under `.terraform/modules/<name>/`) and its values
  replace the built-in defaults, so the sheets show that release's defaults even without a matching catalog.
  Your `defaults.nac.yaml` still wins. Command line: found automatically, or `--module-defaults <file>`.
- **Folders.** When a folder is loaded, `.terraform/` is skipped except for `modules.json` and the module defaults,
  so the module's own example YAML never mixes into your data.
- **New releases.** The `catalog-update` workflow builds the catalog for a new nac-aci release and opens a pull
  request listing what changed: paths and attributes added or removed, changed defaults, APIC class changes,
  and `overrides.yaml` entries that need fixing (`python3 catalog/diff.py OLD.json NEW.json`).

Several catalogs can be built in; the viewer lets you choose (newest by default).
The architecture dropdown in the header lists the NaC data models the tool reads; today that is APIC (Cisco ACI) only.
The `catalog-update` workflow extracts a new catalog when nac-aci publishes a release.

## Limitations

- The catalog is derived from the module source, not from an official schema. Missing attributes still show,
  flagged as unknown; add them to `extra_attrs` in `catalog/overrides.yaml` or improve the extractor.
- APIC classes: 267 of 383 lists are mapped automatically; known wrong guesses are corrected in `apic_classes`.
- References and impact follow the reference table in `overrides.yaml`; relations not listed there are not shown.
  190 reference-like attributes are not in the table yet, mostly ones that point to an object by several names together
  (tenant, application profile and EPG); they are listed in `tests/reference-candidates.txt`.
- Provenance is not available for values brought in by YAML merge keys (`<<`).
- Defaults are shown for every row; a few apply only under conditions the viewer does not model.
- APIC GUI locations in the guide assume APIC 6.0 and have not all been checked on a live APIC.
  FEX handling follows the nac-aci source and has not been checked on a fabric with FEX.
- The diagram covers application EPGs; uSeg EPGs, ESGs, service graphs and L4-L7 devices are not drawn yet.
- The command line cannot put diagrams into the Excel file (they need a browser to render); it writes SVG instead.

## Development

```sh
python3 -m pip install pyyaml
npm test                         # unit tests (no npm packages needed) + check for site data
node tests/smoke.js DIR...       # on real NaC data; CI uses the official nac-aci examples
python3 build.py                 # -> dist/oh-my-params.html
```

| Path | What |
|---|---|
| `src/i18n.js`, `src/i18n-en.js` | language switch; English texts keyed by the Japanese source text |
| `src/nac.js` | YAML loading (`!env`, `!vault`, line numbers), NaC merge, provenance |
| `src/model.js` | catalog and overrides lookup |
| `src/sheets.js` | sheet generation |
| `src/access.js` | interface modes and port index (leaf, spine, FEX) |
| `src/checks.js` | checks |
| `src/refs.js` | references and impact |
| `src/diff.js` | comparison of sheets, checks and diagrams |
| `src/diagram.js` | logical diagram |
| `src/guide.js` | guide chapters and tracing |
| `src/xlsx.js` | Excel output |
| `src/app.*`, `src/style.css` | UI |
| `bin/omp.js` | command line |
| `catalog/` | data-model catalogs, extractor, overrides |
| `tests/` | tests and invented sample data |

Adding a nac-aci release:

```sh
git clone --branch vX.Y.Z --depth 1 https://github.com/netascode/terraform-aci-nac-aci /tmp/nac-aci
python3 catalog/extract.py /tmp/nac-aci -o catalog/nac-aci-X.Y.Z.json --report
git diff --no-index catalog/nac-aci-<old>.json catalog/nac-aci-X.Y.Z.json   # what changed in the data model
npm test                                                                    # fails if overrides refer to removed paths
```

### Never commit real data

Test data must be invented (RFC 5737 addresses, made-up names; see `tests/fixtures/README.md`).
Put your customer names, site codes and host names in `.public-denylist` (git-ignored) and enable the hook:

```sh
ln -s ../../scripts/pre-commit .git/hooks/pre-commit
```

## Contributing

Issues and pull requests are welcome. Please include a small, invented YAML example that shows the problem —
never real configuration.

## License

[Apache License 2.0](LICENSE).

Bundled third-party code: js-yaml and ExcelJS (MIT), and the packages inside the ExcelJS bundle;
see [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
The catalog contains data derived from the nac-aci module (Apache-2.0).

This is an independent project. It is not affiliated with, endorsed by or supported by Cisco.
Cisco, Cisco ACI and APIC are trademarks of Cisco Systems, Inc.
