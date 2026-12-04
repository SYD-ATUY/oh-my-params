/*
 * YAML の読み込みと、NaC と同じ規則での複数ファイルの結合。
 * DOM には触れない（Node で単体テストできる）。
 *
 * 結合の規則は terraform-provider-utils の yaml_merge（nac-aci が使うもの）に合わせる：
 *  - map は再帰的に結合し、スカラーは後のファイルの値で上書きする
 *  - リストの dict 要素は「両方にある primitive 属性が 1 つ以上あり、それがすべて等しい」とき結合する
 *  - どちらかのリストに既に重複がある場合は、結合せずに連結する
 *  - スカラーの要素は常に追加する（重複も残る）
 *  - null の値は無視する
 * name による結合ではない点に注意（NaC がそうしていないため）。
 */
(function (root) {
  "use strict";

  // !env / !vault は値を解決せず、タグ付きの文字列として持つ（秘密の値を画面に出さないため）
  class Tag {
    constructor(tag, value) { this.tag = tag; this.value = value; }
    toString() { return `${this.tag} ${this.value}`; }
  }
  const TAGS = ["!env", "!vault"];

  const isTag = (v) => v instanceof Tag;
  const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && !isTag(v);
  const isPrim = (v) => !isMap(v) && !Array.isArray(v);
  // 比較用のキー（タグは文字列表現で比較する）
  const pkey = (v) => (isTag(v) ? "\u0000" + String(v) : typeof v + ":" + String(v));
  const same = (a, b) => pkey(a) === pkey(b);

  function schemaFor(yaml) {
    const types = TAGS.map((t) => new yaml.Type(t, { kind: "scalar", construct: (d) => new Tag(t, d === null ? "" : d) }));
    // マージキー（<<: *anchor）は NaC（Go の yaml・Python の ruamel）が受け付けるので、こちらも受け付ける
    return yaml.CORE_SCHEMA.extend({ implicit: yaml.types && yaml.types.merge ? [yaml.types.merge] : [], explicit: types });
  }

  // YAML 1.2 CORE スキーマで読む（yes/no・日付らしい値を文字列のまま残すため）。"---" 区切りの複数文書に対応。
  function parseYaml(text, yaml) {
    const docs = [];
    try {
      yaml.loadAll(String(text).replace(/^﻿/, ""), (d) => docs.push(d), { schema: schemaFor(yaml) });
    } catch (e) {
      const where = e.mark ? { line: e.mark.line + 1, column: e.mark.column + 1 } : null;
      const err = new Error(e.reason || e.message);
      err.where = where;
      throw err;
    }
    return docs.filter((d) => d !== undefined && d !== null);
  }

  const clone = (v) => (Array.isArray(v) ? v.map(clone) : isMap(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
  const prims = (m) => {
    const o = new Map();
    for (const [k, v] of Object.entries(m)) if (isPrim(v) && v !== null && v !== undefined) o.set(k, pkey(v));
    return o;
  };
  function primsMatch(a, b) {
    let shared = false;
    for (const [k, v] of a) if (b.has(k)) { shared = true; if (b.get(k) !== v) return false; }
    return shared;
  }
  function hasDuplicates(list) {
    const ps = list.filter(isMap).map(prims);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (primsMatch(ps[i], ps[j])) return true;
    return false;
  }

  /**
   * src を dst に結合する（dst を書き換える）。
   * ev: { conflicts: [], duplicates: [], shapes: [], label(path, item, index) }
   * path は表示用（tenants[TEN-A].bridge_domains[BD1] の形）、mpath はデータモデルのパス（tenants.bridge_domains）。
   */
  function mergeInto(src, dst, ev, path, mpath, source) {
    for (const [k, sv] of Object.entries(src)) {
      if (sv === null || sv === undefined) continue;
      const p = path ? `${path}.${k}` : k, mp = mpath ? `${mpath}.${k}` : k;
      const dv = dst[k];
      if (dv === undefined || dv === null) { dst[k] = sv; continue; }
      if (isMap(sv) && isMap(dv)) { mergeInto(sv, dv, ev, p, mp, source); continue; }
      if (Array.isArray(sv) && Array.isArray(dv)) {
        if (!sv.length || !dv.length) { dst[k] = dv.concat(sv); continue; }
        if (hasDuplicates(sv) || hasDuplicates(dv)) {
          ev.duplicates.push({ path: p, mpath: mp, source });
          dst[k] = dv.concat(sv);
          continue;
        }
        const index = dv.map((x) => (isMap(x) ? prims(x) : null));
        for (const item of sv) {
          if (!isMap(item)) {
            if (dv.some((x) => isPrim(x) && same(x, item))) ev.scalarDuplicates.push({ path: p, mpath: mp, value: String(item), source });
            dv.push(item); index.push(null); continue;
          }
          const ps = prims(item);
          let hit = -1;
          if (ps.size) for (let i = 0; i < dv.length; i++) if (index[i] && primsMatch(ps, index[i])) { hit = i; break; }
          if (hit >= 0) {
            mergeInto(item, dv[hit], ev, `${p}[${ev.label(mp, dv[hit], hit)}]`, mp, source);
            index[hit] = prims(dv[hit]);
          } else { dv.push(item); index.push(ps); }
        }
        continue;
      }
      if (isPrim(sv) && isPrim(dv)) {
        if (!same(sv, dv)) ev.conflicts.push({ path: p, mpath: mp, before: String(dv), after: String(sv), source });
        dst[k] = sv;
        continue;
      }
      ev.shapes.push({ path: p, mpath: mp, before: Array.isArray(dv) ? "list" : isMap(dv) ? "map" : "scalar", after: Array.isArray(sv) ? "list" : isMap(sv) ? "map" : "scalar", source });
    }
    return dst;
  }

  /**
   * 文書を順に結合する。docs: [{ doc, source }]（source はファイル名）
   * 返り値：{ data: {apic}, defaults, other, events }
   */
  function combine(docs, labelFn) {
    const ev = { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [], label: labelFn || ((mp, item, i) => (isMap(item) && item.name !== undefined ? item.name : i)) };
    const data = {}, defaults = {}, other = {};
    const topLevel = new Set();
    for (const { doc, source } of docs) {
      if (!isMap(doc)) continue;
      for (const k of Object.keys(doc)) {
        const v = clone(doc[k]);
        if (k === "apic") mergeInto({ apic: v }, data, ev, "", "", source);
        else if (k === "defaults") mergeInto({ defaults: v }, defaults, { ...ev, conflicts: [] }, "", "", source);
        else { mergeInto({ [k]: v }, other, ev, "", "", source); topLevel.add(k); }
      }
    }
    // data.apic の中のパスは apic. を外して扱う
    const strip = (a) => a.map((x) => ({ ...x, path: x.path.replace(/^apic\.?/, ""), mpath: x.mpath.replace(/^apic\.?/, "") }));
    return {
      apic: isMap(data.apic) ? data.apic : {},
      defaults: isMap(defaults.defaults) ? defaults.defaults : {},
      other, otherKeys: [...topLevel],
      events: { conflicts: strip(ev.conflicts), duplicates: strip(ev.duplicates), scalarDuplicates: strip(ev.scalarDuplicates), shapes: strip(ev.shapes) },
    };
  }

  const api = { Tag, isTag, isMap, isPrim, parseYaml, combine, mergeInto, hasDuplicates, clone };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).nac = api;
})(typeof window !== "undefined" ? window : globalThis);
