// @ts-check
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
  /** @typedef {import("../types/omp").YamlValue} YamlValue */
  /** @typedef {import("../types/omp").YamlMap} YamlMap */
  /** @typedef {import("../types/omp").SourceDoc} SourceDoc */
  /** @typedef {import("../types/omp").Origin} Origin */
  /** @typedef {import("../types/omp").MergeLog} MergeLog */
  /** @typedef {import("../types/omp").LabelFn} LabelFn */
  /** @typedef {import("../types/omp").Combined} Combined */

  // !env / !vault は値を解決せず、タグ付きの文字列として持つ（秘密の値を画面に出さないため）
  class Tag {
    /** @param {string} tag @param {unknown} value */
    constructor(tag, value) { this.tag = tag; this.value = value; }
    toString() { return `${this.tag} ${this.value}`; }
  }
  const TAGS = ["!env", "!vault"];

  /** @type {(v: unknown) => v is Tag} */
  const isTag = (v) => v instanceof Tag;
  /** @param {unknown} v @returns {v is YamlMap} */
  const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && !isTag(v);
  /** @type {(v: unknown) => boolean} */
  const isPrim = (v) => !isMap(v) && !Array.isArray(v);
  // 比較用のキー（タグは文字列表現で比較する）
  const pkey = (v) => (isTag(v) ? "\u0000" + String(v) : typeof v + ":" + String(v));
  const same = (a, b) => pkey(a) === pkey(b);

  function schemaFor(yaml) {
    const types = TAGS.map((t) => new yaml.Type(t, { kind: "scalar", construct: (d) => new Tag(t, d === null ? "" : d) }));
    // マージキー（<<: *anchor）は NaC（Go の yaml・Python の ruamel）が受け付けるので、こちらも受け付ける
    return yaml.CORE_SCHEMA.extend({ implicit: yaml.types && yaml.types.merge ? [yaml.types.merge] : [], explicit: types });
  }

  // ---- 出どころ（どのファイルの何行目で書かれた値か） ----
  // LINES：map → { キー: 行番号(1 始まり) }、OWNER：map → ファイル名、PROV：結合後の map → { キー: [{source, line}] }（上書きの履歴）
  // WeakMap なので、データを捨てれば一緒に消える。値そのものには何も足さない（YAML の内容を汚さないため）。
  const LINES = new WeakMap(), OWNER = new WeakMap(), PROV = new WeakMap();
  // js-yaml の listener：open で枠を積み、close で外す。mapping の子は「キー, 値, キー, 値…」の順に閉じるので、キーの行が分かる
  function lineListener() {
    /** @type {Array<{ line: number, kids: Array<{ line: number, v: unknown }> }>} */
    const stack = [];
    return (ev, st) => {
      if (ev === "open") { stack.push({ line: st.line, kids: [] }); return; }
      const f = stack.pop(); if (!f) return;
      if (stack.length) stack[stack.length - 1].kids.push({ line: f.line, v: st.result });
      if (st.kind === "mapping" && isMap(st.result) && f.kids.length % 2 === 0) {
        /** @type {Record<string, number>} */
        const m = {};
        for (let i = 0; i < f.kids.length; i += 2) { const k = f.kids[i].v; if (isPrim(k) && k !== null) m[String(k)] = f.kids[i].line + 1; }
        // マージキー（<<）で取り込んだキーは、アンカーを付けたマップのそのキーの行にする（docs/specs/merge-key-origin）。
        // js-yaml は、<< の値として、アンカーのマップと同じオブジェクトを渡す。直接書いたキーが優先、並べたときは先のマップ
        for (let i = 0; i < f.kids.length; i += 2) {
          if (f.kids[i].v !== "<<") continue;
          delete m["<<"];
          const v = f.kids[i + 1].v;
          for (const src of Array.isArray(v) ? v : [v]) {
            const lines = isMap(src) ? LINES.get(src) : undefined;
            if (lines) for (const [k, ln] of Object.entries(lines)) if (!(k in m)) m[k] = ln;
          }
        }
        LINES.set(st.result, m);
      }
    };
  }

  // マージキー（<<）で取り込むキーの総数の上限。js-yaml 4.3 の既定（10000）は、20 キーのテンプレートを
  // 500 個の要素が取り込むだけで超え、NaC（Terraform）が読めるデータを拒んでしまう。上限を外すと、取り込みの
  // 連鎖（長さの二乗でキーが増える）で止まらなくなるので、正当なデータ（10 万キーで 0.1 秒以内）は通し、
  // 連鎖は 1 秒以内に誤りにできる値にする（docs/specs/js-yaml-update/spec.md の前提 D5）
  const MAX_TOTAL_MERGE_KEYS = 1000000;

  /**
   * YAML 1.2 CORE スキーマで読む（yes/no・日付らしい値を文字列のまま残すため）。"---" 区切りの複数文書に対応。
   * 誤りは Error に where（{ line, column }、1 始まり）を付けて投げる
   * @param {string} text
   * @param {any} yaml js-yaml（vendor/js-yaml.min.js）
   * @returns {unknown[]}
   */
  function parseYaml(text, yaml) {
    /** @type {unknown[]} */
    const docs = [];
    try {
      yaml.loadAll(String(text).replace(/^﻿/, ""), (d) => docs.push(d), { schema: schemaFor(yaml), listener: lineListener(), maxTotalMergeKeys: MAX_TOTAL_MERGE_KEYS });
    } catch (thrown) {
      const e = /** @type {{ mark?: { line: number, column: number }, reason?: string, message?: string }} */ (thrown);
      const where = e.mark ? { line: e.mark.line + 1, column: e.mark.column + 1 } : null;
      const err = /** @type {Error & { where?: { line: number, column: number } | null }} */ (new Error(e.reason || e.message));
      err.where = where;
      throw err;
    }
    return docs.filter((d) => d !== undefined && d !== null);
  }

  // 複製するとき、行番号と出どころのファイル名も引き継ぐ
  /** @type {(v: any, source?: string) => any} */
  const clone = (v, source) => {
    if (Array.isArray(v)) return v.map((x) => clone(x, source));
    if (!isMap(v)) return v;
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x, source)]));
    if (LINES.has(v)) LINES.set(o, LINES.get(v));
    const src = source !== undefined ? source : OWNER.get(v);
    if (src !== undefined) OWNER.set(o, src);
    return o;
  };
  /** @type {(m: object, k: string) => Origin} */
  const at = (m, k) => ({ source: OWNER.get(m), line: (LINES.get(m) || {})[k] });
  // dst のキー k に src の値が書かれたことを記録する（最初の 1 回は dst 自身の出どころから始める）
  function note(dst, k, src) {
    let h = PROV.get(dst); if (!h) { h = {}; PROV.set(dst, h); }
    if (!h[k]) h[k] = dst[k] === undefined || dst[k] === null ? [] : [at(dst, k)];
    h[k].push(at(src, k));
  }
  /**
   * 結合後の map のキー k が、どのファイルの何行目から来たか（後ろほど新しい＝採用された値）
   * @param {unknown} m
   * @param {string} k
   * @returns {Origin[]}
   */
  function originOf(m, k) {
    if (!isMap(m)) return [];
    const h = PROV.get(m);
    if (h && h[k]) return h[k].filter((x) => x.source !== undefined);
    const o = at(m, k);
    return o.source !== undefined ? [o] : [];
  }
  /** @type {(m: YamlMap) => Map<string, string>} */
  const prims = (m) => {
    /** @type {Map<string, string>} */
    const o = new Map();
    for (const [k, v] of Object.entries(m)) if (isPrim(v) && v !== null && v !== undefined) o.set(k, pkey(v));
    return o;
  };
  function primsMatch(a, b) {
    let shared = false;
    for (const [k, v] of a) if (b.has(k)) { shared = true; if (b.get(k) !== v) return false; }
    return shared;
  }
  /**
   * リストに、結合の規則で同じとみなす map の要素が 2 つ以上あるか
   * @param {unknown[]} list
   * @returns {boolean}
   */
  function hasDuplicates(list) {
    const ps = list.filter(isMap).map(prims);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (primsMatch(ps[i], ps[j])) return true;
    return false;
  }

  /**
   * src を dst に結合する（dst を書き換える）。
   * ev: { conflicts: [], duplicates: [], shapes: [], label(path, item, index) }
   * path は表示用（tenants[TEN-A].bridge_domains[BD1] の形）、mpath はデータモデルのパス（tenants.bridge_domains）。
   * @param {YamlMap} src
   * @param {YamlMap} dst
   * @param {MergeLog} ev
   * @param {string} path
   * @param {string} mpath
   * @param {string} [source]
   * @returns {YamlMap}
   */
  function mergeInto(src, dst, ev, path, mpath, source) {
    for (const [k, sv] of Object.entries(src)) {
      if (sv === null || sv === undefined) continue;
      const p = path ? `${path}.${k}` : k, mp = mpath ? `${mpath}.${k}` : k;
      const dv = dst[k];
      if (OWNER.has(src) && OWNER.has(dst) && !isMap(sv)) note(dst, k, src);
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
            // index は map の要素にだけ作るので、当たった要素は map
            const target = /** @type {YamlMap} */ (dv[hit]);
            mergeInto(item, target, ev, `${p}[${ev.label(mp, target, hit)}]`, mp, source);
            index[hit] = prims(target);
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
   * 返り値：{ apic, defaults, other, otherKeys, events }
   * @param {SourceDoc[]} docs
   * @param {LabelFn} [labelFn]
   * @returns {Combined}
   */
  function combine(docs, labelFn) {
    /** @type {MergeLog} */
    const ev = { conflicts: [], duplicates: [], scalarDuplicates: [], shapes: [], label: labelFn || ((mp, item, i) => (isMap(item) && item.name !== undefined ? item.name : i)) };
    /** @type {YamlMap} */
    const data = {}, defaults = {}, other = {};
    const topLevel = new Set();
    for (const { doc, source } of docs) {
      if (!isMap(doc)) continue;
      for (const k of Object.keys(doc)) {
        const v = clone(doc[k], source);
        if (k === "apic") mergeInto({ apic: v }, data, ev, "", "", source);
        else if (k === "defaults") mergeInto({ defaults: v }, defaults, { ...ev, conflicts: [] }, "", "", source);
        else { mergeInto({ [k]: v }, other, ev, "", "", source); topLevel.add(k); }
      }
    }
    // data.apic の中のパスは apic. を外して扱う
    /** @type {<E extends { path: string, mpath: string }>(a: E[]) => E[]} */
    const strip = (a) => a.map((x) => ({ ...x, path: x.path.replace(/^apic\.?/, ""), mpath: x.mpath.replace(/^apic\.?/, "") }));
    return {
      apic: isMap(data.apic) ? data.apic : {},
      defaults: isMap(defaults.defaults) ? defaults.defaults : {},
      other, otherKeys: [...topLevel],
      events: { conflicts: strip(ev.conflicts), duplicates: strip(ev.duplicates), scalarDuplicates: strip(ev.scalarDuplicates), shapes: strip(ev.shapes) },
    };
  }

  const api = { Tag, isTag, isMap, isPrim, parseYaml, combine, mergeInto, hasDuplicates, clone, originOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).nac = api;
})(typeof window !== "undefined" ? window : globalThis);
