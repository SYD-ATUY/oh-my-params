# Oh My Params for NaC-ACI

Turn [Network as Code (NaC)](https://netascode.cisco.com/) YAML for Cisco ACI into a
parameter sheet (Excel), and review it in the browser.

- **One HTML file.** Open `oh-my-params-nac-aci.html` in Chrome or Edge. No install, no network access.
- **Covers the whole data model.** Sheets are generated from a catalog extracted from the
  [nac-aci](https://github.com/netascode/terraform-aci-nac-aci) module, so every list in your data
  gets its own sheet, arranged in **Tenant** and **Fabric** tabs like the APIC GUI.
- **Shows defaults.** Values you left out are filled with the NaC default (or your
  `defaults.nac.yaml`) and shown in grey italics, so the sheet says what the fabric will get.
- **Merges like NaC.** Several files are merged with the same rules as the module's `yaml_merge`.
- **Checks.** Duplicate keys, broken references, static port conflicts, VLANs outside the VLAN pool of
  the usable domains (EPG or L3Out domains that are on the port's AAEP; physical, routed and VMware VMM),
  AAEP/domain mismatches for static ports, static endpoints and L3Out interfaces, the same VLAN on a leaf
  in several EPGs (ports with port-local VLAN scope excluded), and attributes unknown to the data model.
- **Draws the logical view.** Per tenant: VRF → Bridge Domain → EPG, contracts (provider / consumer)
  and L3Out / External EPGs, in fixed columns so the same YAML always gives the same picture.
  Shown in the browser (SVG) and added to the Excel file as an image. It is generated, not edited:
  change the YAML and export again.
- **Guide: where is what.** Four chapters (access policies, tenant, L3Out, fabric-wide settings) build up the
  object chain step by step, like Cisco's access-policy troubleshooting article, and for each object show the
  APIC GUI location, the YAML path and the sheet. Pick a static port, EPG, L3Out interface or pod and the chain is traced in
  your data; broken links (VLAN outside the pool, domain not in the AAEP, missing objects) are marked.
  Without data, an invented sample is used.
- **Review a change before `terraform apply`.** Load the current data and, next to it, the planned data
  (e.g. the change branch). Sheets mark added / changed / removed rows (changed cells keep the old value), with a
  "changes only" filter; checks show what the change breaks and what it fixes; the diagram outlines changed
  objects; Excel gets a change list.
- **Understand one value.** Click a cell to see the file and line it came from, and which file overrode
  which. Click a row number to see what the row refers to and everything that refers to it
  (e.g. a VLAN pool → domains → AAEPs → policy groups → ports → EPGs), i.e. what a change would affect.
- **APIC class names.** Each sheet shows the APIC class its rows become (`fvBD`, `fvRsPathAtt`, ...),
  for matching with the APIC object browser, moquery and API docs.
- **Search everything.** One box searches all sheets for an IP, VLAN, node or name.
- **Command line and CI.** `bin/omp.js` builds the Excel, runs the checks or writes a change report
  (Markdown / HTML with diagrams) — e.g. as a pull request comment ([example](examples/pr-review.yml)).
- **Keeps secrets out.** Passwords, keys and SNMP communities are masked by default.
  `!env` / `!vault` tags are shown as written, never resolved. YAML is never stored by the browser.

The UI is in Japanese for now.

## Use

1. Download `oh-my-params-nac-aci.html` from the [releases](../../releases) page and open it.
2. Drop your `*.nac.yaml` files or the whole data folder on the left pane.
   Files are merged top to bottom (later files win), folders in path order, as NaC does.
   Use ▲ to change the order.
3. Browse the sheets under **Tenant** / **Fabric**. Check **確認事項** (checks).
4. Fill in the cover page and export to Excel under **表紙・Excel 出力**.

The sheet shows the *intent* in the YAML. It matches the fabric only when
`terraform plan` reports no changes.

### Review a change

Load the current data as usual, tick **変更想定と比べる** and drop the planned data (for example the change
branch) in the second box. Sheets, checks, diagram and Excel then show the planned data, compared with the current. The sheet list then shows `+added ~changed −removed` per sheet.

### Command line

Node.js 18 or later, no `npm install` needed:

```sh
node bin/omp.js build data/ -o params.xlsx            # Excel, as the page exports it (without diagrams)
node bin/omp.js check data/ --fail-on error           # exit 1 when there are errors
node bin/omp.js diff data/ --before-ref main -o review.md --svg-dir diagrams --fail-on-new error
node bin/omp.js diff new/ --before old/ -o review.html  # one HTML file with the changed diagrams
```

`diff --before-ref` reads the same paths from another git revision. Exit codes: 0 ok, 1 findings
(`--fail-on`) or new findings (`--fail-on-new`), 2 usage or YAML errors.

## How it works

```
nac-aci module (defaults/defaults.yaml + aci_*.tf)
        │  catalog/extract.py
        ▼
catalog/nac-aci-<version>.json    generated: hierarchy, list keys, attributes, defaults
catalog/overrides.yaml            hand-maintained: tabs/groups, keys, secrets, references
        │  build.py
        ▼
dist/oh-my-params-nac-aci.html    viewer: one sheet per list, parent keys as leading columns
```

- One sheet per list of objects (e.g. `tenants.bridge_domains.subnets`). The parent keys
  (`tenant`, `bridge_domain`) are the first columns.
- Nested maps become columns (`ospf.area`). Nested lists become child sheets; the parent shows
  a count you can click.
- Values outside any list (e.g. `fabric_policies.fabric_bgp_as`) go to a *Settings* sheet per group.
- Data the catalog does not know is still shown, and listed on the checks tab. Nothing is dropped.

### Merge rules (same as NaC)

- Maps merge recursively; a scalar in a later file replaces the earlier one (reported as a conflict).
- Two list items merge when they share at least one plain attribute and all shared plain
  attributes are equal. This is not "merge by name".
- A list that already contains such duplicates is concatenated, not merged.
- Plain values in a list are appended, so duplicates stay (reported).

## Development

```sh
python3 -m pip install pyyaml
node tests/run.js                 # tests (no npm packages needed)
node tests/smoke.js DIR...        # smoke test on real NaC data (CI: the official nac-aci examples)
python3 tests/check_public.py     # no site data in tracked files
python3 build.py                  # -> dist/oh-my-params-nac-aci.html
```

| Path | What |
|---|---|
| `src/nac.js` | YAML loading (`!env` / `!vault`), NaC merge |
| `src/model.js` | catalog + overrides lookup |
| `src/sheets.js` | sheet generation |
| `src/checks.js` | checks |
| `src/diagram.js` | logical diagram (layout + SVG) |
| `src/guide.js` | guide chapters, tracing, SVG |
| `src/xlsx.js` | Excel output (ExcelJS) |
| `src/app.*`, `src/style.css` | UI |
| `catalog/` | data-model catalog, extractor, overrides |
| `tests/` | tests and invented sample data |

### Supporting a new nac-aci release

```sh
git clone --branch vX.Y.Z --depth 1 https://github.com/netascode/terraform-aci-nac-aci /tmp/nac-aci
python3 catalog/extract.py /tmp/nac-aci -o catalog/nac-aci-X.Y.Z.json --report
git diff --no-index catalog/nac-aci-<old>.json catalog/nac-aci-X.Y.Z.json   # what changed in the data model
node tests/run.js   # fails if overrides.yaml refers to paths that no longer exist
```

All catalog files in `catalog/` are built into the HTML; the viewer lets you pick the version
(newest is the default). The `catalog-update` workflow does the first two steps when a new tag appears.

### Never commit real data

Test data must be invented (see `tests/fixtures/README.md`). Put customer names, site codes and
host names in `.public-denylist` (git-ignored) and enable the hook:

```sh
ln -s ../../scripts/pre-commit .git/hooks/pre-commit
```

## Limitations

- The catalog is derived from the module source, not from an official schema. Some attributes may
  be missing (they still show, but are flagged as unknown). Register them in `extra_attrs` of
  `catalog/overrides.yaml`, or improve `catalog/extract.py`.
- `name_suffix` is shown as an extra *name (APIC)* column for the object itself; references are not suffixed.
- Defaults are shown for every row; a few defaults apply only under conditions the viewer does not model.
- Guide: APIC GUI locations assume APIC 6.0 and have not all been checked on a live APIC.
- Where port settings live depends on `new_interface_configuration` / `auto_generate_*` (interface_policies, with
  `fexes[]` for FEX ports) or neither (leaf/spine switch and interface profiles, FEX via the selector's `fex_id` /
  `fex_profile` and `fex_interface_profiles`); leaf and spine are decided separately. All of these are read.
  FEX support follows the nac-aci 2.1.0 source and has not been checked against a fabric with FEX.
- APIC classes: 267 of 383 lists are mapped automatically. Where several modules read one list, the first
  class may not be the object itself; known cases are corrected in `apic_classes`.
- References and impact follow the reference table in `overrides.yaml`; relations not listed there are not shown.
- Provenance is not available for values that come in through YAML merge keys (`<<`).
- The diagram covers application EPGs. uSeg EPGs, ESGs, service graphs and L4-L7 devices are not drawn yet.
  Contracts used by more than 8 EPGs are written inside the EPG boxes instead of drawn as lines.

## Third-party

See [NOTICE](NOTICE). js-yaml and ExcelJS (MIT) are bundled. The catalog contains data derived
from the nac-aci module (Apache-2.0).

---

## 日本語

NaC（Network as Code）の ACI 用 YAML から、パラメータシート（Excel）を作るツールです。

- HTML 1 ファイルで動きます。インストール不要、外部への通信はありません。
- nac-aci モジュールから抽出したデータモデルの一覧を元に、データ内のすべてのリストをシートにします。APIC GUI と同じく **Tenant / Fabric** のタブに分けて表示します。
- YAML で省略した値は NaC の既定値（または `defaults.nac.yaml`）で埋め、灰色斜体で示します。
- 複数ファイルは NaC と同じ規則で結合します（上から順。後のファイルが優先）。
- 確認事項：キーの重複、参照切れ、Static Port の重複、VLAN Pool の範囲外、AAEP とドメインの不一致、データモデルに無い属性。
- テナントの論理構成図（VRF → BD → EPG、Contract、L3Out / External EPG）を、列を固定した配置で描きます。画面では SVG、Excel には画像で入ります。図は YAML から生成するもので、手で直すものではありません。
- ガイド：Access Policy・Tenant・L3Out・Fabric 共通設定の 4 章で、オブジェクトの連鎖を 1 段ずつ組み上げ、各オブジェクトの「APIC GUI の場所・YAML のパス・シート」を示します。Static Port・EPG・L3Out インターフェース・Pod を選ぶと、読み込んだ YAML で連鎖をたどり、切れている箇所（VLAN Pool の範囲外、AAEP にドメインが無い、定義が無い）を示します。YAML を読み込む前は架空の見本データで表示します。
- パスワード・鍵・SNMP コミュニティは既定で伏せ字にします。`!env` / `!vault` は解決せず、そのまま表示します。YAML はブラウザに保存しません。

- 変更のレビュー：現在のデータを通常どおり読み込み、「変更想定と比べる」の欄に変更後のデータ（例：変更ブランチ）を読み込むと、行の追加・変更・削除（変更したセルには変更前の値）、この変更で増えた・解消した確認事項、論理構成図の変わる箇所を示し、Excel に「変更一覧」を加えます。
- セルを押すと、その値を書いたファイルと行（上書きがあればその順）を示します。行番号を押すと、その行が参照しているものと、その行を参照しているもの（影響範囲。VLAN Pool → ドメイン → AAEP → PG → ポート → EPG のように段をたどります）を示します。
- 各シートに、行が APIC で何のクラスになるか（`fvBD`・`fvRsPathAtt` など）を示します。
- 全シート検索：IP・VLAN・ノード・名前で全シートの行を探せます。
- コマンドライン（`bin/omp.js`）：Excel の作成、確認事項（CI で失敗させる）、変更レポート（Markdown／図入り HTML。プルリクエストへのコメント例は `examples/pr-review.yml`）。

シートが示すのは YAML に書いた意図です。実機と一致するのは `terraform plan` で差分が無いときです。
