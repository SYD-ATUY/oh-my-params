# Test data

Everything here is invented and safe to publish:

- names: `TENANT-A`, `BD-WEB`, `LEAF101`, … (no real customer, site or host names)
- addresses: documentation ranges only (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) and private ranges for TEP pools
- secrets: obviously fake strings (`sample-not-a-real-...`) or `!env` tags

Do not copy real `*.nac.yaml` files here, not even partly. `tests/check_public.py` checks this in CI.

| Folder | Purpose |
|---|---|
| `sample/` | A small, valid fabric. The tests expect no checks to fire. |
| `issues/` | Data with intentional problems. The tests expect each check to fire. |
| `sample_v2/` | `sample/` with a few changes (BD added and changed, a static port removed, a VLAN moved outside the pool). Used to test the comparison. |
| `references/` | Uses the references in `catalog/overrides.yaml` that `sample/` does not (VMM domains, an external EPG providing a contract, leaf switch and interface profiles, a pod policy group). The tests expect every reference in the table to show up as an impact. |
| `default-conditions/` | Defaults that apply only when another attribute of the same item has a value (data plane policing, IP SLA, VRF). Used to test `default_conditions` in `catalog/overrides.yaml`. |
| `diagram/` | The logical diagram with uSeg EPGs, ESGs, contract subjects (both directions and per direction), service graphs and L4-L7 devices, including undefined ones (`docs/specs/diagram-more`). `sample-layout-before.json` is the sample's diagram before that change, to check it stays the same outside the contract boxes. |
