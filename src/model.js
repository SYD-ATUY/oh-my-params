// @ts-check
/*
 * データモデルの一覧（カタログ）と、人が保守する補正（overrides）を引く。
 * カタログは catalog/extract.py が nac-aci から生成したもの。手で直さない。
 */
(function (root) {
  "use strict";
  /** @typedef {import("../types/omp").Catalog} Catalog */
  /** @typedef {import("../types/omp").CatalogNode} CatalogNode */
  /** @typedef {import("../types/omp").Overrides} Overrides */
  /** @typedef {import("../types/omp").Reference} Reference */
  /** @typedef {import("../types/omp").DefaultValue} DefaultValue */
  /** @typedef {import("../types/omp").InheritedEntry} InheritedEntry */
  /** @typedef {import("../types/omp").Placement} Placement */
  /** @typedef {import("../types/omp").YamlMap} YamlMap */
  /** @typedef {import("../types/omp").YamlValue} YamlValue */
  // ほかのモジュール（nac.js）の型は付けない（モジュールの登録の形が IIFE のため）。受け渡すデータの形は types/omp.d.ts で書く
  /** @type {any} */
  const N = typeof require !== "undefined" && typeof module !== "undefined" ? require("./nac.js") : (root.OMP || {}).nac;
  /** @type {(v: unknown) => v is YamlMap} */
  const isMap = N.isMap;
  // 版（2.1.0 など）を数字の 3 つ組で比べる。src/version.js にも同じ比べ方があるが、読み込みの順が model.js の後なので持つ
  /** @type {(a: string, b: string) => number} */
  const compareVersions = (a, b) => {
    const p = (s) => (String(s).match(/\d+/g) || []).slice(0, 3).map(Number).concat([0, 0, 0]).slice(0, 3);
    const x = p(a), y = p(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  };

  class Model {
    /**
     * @param {Catalog} catalog
     * @param {Overrides | null | undefined} overrides
     */
    constructor(catalog, overrides) {
      this.catalog = catalog;
      // カタログの抽出漏れを overrides.yaml の extra_attrs で補う（「モデル一覧に無い属性」の誤指摘を消すため）
      /** @type {Record<string, CatalogNode>} */
      this.nodes = catalog.nodes;
      const extra = (overrides && overrides.extra_attrs) || {};
      if (Object.keys(extra).length) {
        this.nodes = Object.assign({}, catalog.nodes);
        for (const [p, attrs] of Object.entries(extra)) {
          /** @type {CatalogNode} */
          const n = this.nodes[p] ? { ...this.nodes[p], attrs: { ...this.nodes[p].attrs } } : { kind: "map", attrs: {} };
          for (const a of attrs) if (!(a in n.attrs)) n.attrs[a] = {};
          this.nodes[p] = n;
        }
      }
      /** @type {Overrides} */
      this.ov = overrides || {};
      /** @type {Reference[] | undefined} */
      this._refs = undefined;
      /** @type {YamlMap | null} */
      this.moduleDefaults = null;
      this.version = (catalog.source && catalog.source.version) || "?";
      this.secretRes = ((this.ov.secrets && this.ov.secrets.attr_patterns) || []).map((p) => new RegExp(p, "i"));
      this.secretPaths = new Set((this.ov.secrets && this.ov.secrets.paths) || []);
      // 秘密ではないもの：属性名（どのパスでも）か、属性のパス（そのパスでだけ）
      this.secretExcept = new Set((this.ov.secrets && this.ov.secrets.except) || []);
      // タブとグループ：長いパスほど優先
      /** @type {Array<Placement & { prefix: string }>} */
      this.placement = [];
      for (const tab of this.ov.tabs || []) {
        for (const g of tab.groups || []) (g.match || []).forEach((m, i) => this.placement.push({ prefix: m, order: i, tab: tab.id, tabLabel: tab.label, group: g.id, groupLabel: g.label }));
      }
      this.placement.sort((a, b) => b.prefix.length - a.prefix.length);
    }

    /** @param {string} path @returns {CatalogNode | undefined} */
    node(path) { return this.nodes[path]; }
    /** @param {string} path */
    isList(path) { const n = this.nodes[path]; return !!n && n.kind === "list"; }
    /**
     * 参照の表：overrides.yaml の references（手書き）に、名前から確実に分かるものを足す。
     * 推定の規則：リストの要素の属性「〜_policy」が、同じ最上位区分の「〜_policies」リストを指す（候補が 1 つのときだけ）。
     * 例：access_policies.leaf_interface_policy_groups.link_level_policy -> access_policies.interface_policies.link_level_policies
     * 推定した参照は inferred: true。参照切れの確認には使わない（APIC が持つ既定のポリシー名を書くことがあるため）。
     * @returns {Reference[]}
     */
    references() {
      if (this._refs) return this._refs;
      // since：その版より古いカタログでは使わない（参照元か参照先のリストが、その版で増えたもの）
      const hand = (this.ov.references || []).filter((r) => !r.since || compareVersions(this.version, r.since) >= 0);
      const known = new Set(hand.map((r) => r.from));
      /** @type {Map<string, string[]>} */
      const byLast = new Map();
      for (const [p, n] of Object.entries(this.nodes)) if (n.kind === "list") { const k = p.slice(p.lastIndexOf(".") + 1); const l = byLast.get(k) || []; l.push(p); byLast.set(k, l); }
      const root = (p) => p.split(".")[0];
      for (const [p, n] of Object.entries(this.nodes)) {
        if (n.kind !== "list") continue;
        for (const a of Object.keys(n.attrs || {})) {
          const from = `${p}.${a}`;
          if (!a.endsWith("_policy") || known.has(from) || this.nodes[from]) continue;
          let to = (byLast.get(a.slice(0, -1) + "ies") || []).filter((t) => t !== p);
          const same = to.filter((t) => root(t) === root(p));
          if (same.length) to = same;
          if (to.length !== 1) continue; // 候補が複数なら推定しない
          hand.push({ from, to: to[0], scope: root(p) === "tenants" && root(to[0]) === "tenants" ? "tenant" : "global", inferred: true });
        }
      }
      return (this._refs = hand);
    }
    /** @param {string} path @returns {Record<string, import("../types/omp").CatalogAttr>} */
    attrs(path) { const n = this.nodes[path]; return n ? n.attrs : {}; }
    /** @param {string} path @param {string} attr */
    ignored(path, attr) { const ig = this.ov.ignore_attrs && this.ov.ignore_attrs[path]; return !!ig && ig.includes(attr); }
    /** 項目を識別する属性 @param {string} path @returns {string[] | null} */
    keyOf(path) {
      if (this.ov.keys && this.ov.keys[path]) return this.ov.keys[path];
      const n = this.nodes[path];
      return (n && n.key) || null;
    }
    /** 要素の見出し（nodes[101]、bridge_domains[BD1] など） @param {string} path @param {unknown} item @param {number} index @returns {string} */
    label(path, item, index) {
      if (!isMap(item)) return String(index);
      const ks = (this.keyOf(path) || ["name", "id"]).filter((k) => item[k] !== undefined && item[k] !== null);
      if (!ks.length) {
        for (const k of ["name", "id", "node_id", "ip", "prefix"]) if (item[k] !== undefined) return String(item[k]);
        return String(index);
      }
      return ks.map((k) => String(item[k])).join("/");
    }
    /** @param {string} path @returns {Placement} */
    place(path) {
      for (const p of this.placement) if (p.prefix === "" ? path === "" : path === p.prefix || path.startsWith(p.prefix + ".")) return p;
      return { tab: "other", tabLabel: "Other", group: "other", groupLabel: "Other", order: 0 };
    }
    /** @param {string} path @param {string} attr */
    isSecret(path, attr) {
      const full = path ? `${path}.${attr}` : attr;
      if (this.secretExcept.has(attr) || this.secretExcept.has(full)) return false;
      if (this.secretPaths.has(full) || this.secretPaths.has(path)) return true;
      return this.secretRes.some((re) => re.test(attr));
    }
    /**
     * 読み込んだ nac-aci モジュール本体の defaults/defaults.yaml（defaults: の中身）。
     * 指定すると、カタログ（同梱）の既定値の代わりにこちらを使う。null で解除。
     * @param {unknown} defaults
     */
    setModuleDefaults(defaults) { this.moduleDefaults = isMap(defaults) && isMap(defaults.apic) ? defaults : null; }
    /**
     * 既定値：defaults.nac.yaml（利用者）→ 読み込んだモジュールの defaults.yaml → カタログ（同梱の nac-aci の defaults.yaml）の順。
     * 返り値 { v, src: "user"|"modfile"|"module" } または null
     * @param {string} path
     * @param {string} attr
     * @param {unknown} userDefaults defaults.nac.yaml の defaults:（無ければ null）
     * @returns {DefaultValue | null}
     */
    defaultOf(path, attr, userDefaults) {
      // 既定値を別の名前のキーから読む属性（default_inherited の default_key。L3Out の pod_id は pod）
      attr = this.inheritedEntry(path, attr).default_key || attr;
      /** @type {(tree: unknown) => YamlValue | undefined} */
      const look = (tree) => {
        /** @type {unknown} */
        let cur = isMap(tree) ? tree.apic : undefined;
        for (const seg of path ? path.split(".") : []) { cur = isMap(cur) ? cur[seg] : undefined; }
        return isMap(cur) && cur[attr] !== undefined && cur[attr] !== null && !isMap(cur[attr]) ? cur[attr] : undefined;
      };
      const u = look(userDefaults);
      if (u !== undefined) return { v: u, src: "user" };
      if (this.moduleDefaults) {
        const m = look(this.moduleDefaults);
        if (m !== undefined) return { v: m, src: "modfile" };
        // モジュールの既定値ファイルを読み込んだときは、そこに無い値をカタログで補わない（その版に無い既定値を出さないため）
        // ただし、ファイルに無いパス（その版に無いオブジェクト）はカタログに従う
        /** @type {unknown} */
        let cur = this.moduleDefaults.apic;
        for (const seg of path ? path.split(".") : []) { cur = isMap(cur) ? cur[seg] : undefined; }
        if (isMap(cur)) return null;
      }
      const a = this.attrs(path)[attr];
      if (a && a.default !== undefined && a.default !== null && !isMap(a.default)) return { v: a.default, src: "module" };
      return null;
    }
    /** default_inherited の項目（文字列は from だけの省略形）。無ければ空のオブジェクト @param {string} path @param {string} attr @returns {InheritedEntry} */
    inheritedEntry(path, attr) {
      const x = this.ov.default_inherited && this.ov.default_inherited[path] && this.ov.default_inherited[path][attr];
      return typeof x === "string" ? { from: x } : x || {};
    }
    /**
     * 別の要素の値が先に使われる既定値なら、先に使われる値の説明（docs/specs/default-conditions の種類 2）。
     * since の版よりカタログが古ければ null（nac-aci 2.0.0 の VMM ドメインは既定値をそのまま使った）
     * @param {string} path
     * @param {string} attr
     * @returns {string | null}
     */
    inheritedFrom(path, attr) {
      const e = this.inheritedEntry(path, attr);
      if (!e.from) return null;
      if (e.since && compareVersions(this.version, e.since) < 0) return null;
      return e.from;
    }
    /**
     * 既定値が使われるか（overrides の default_conditions。docs/specs/default-conditions の種類 1）。
     * true＝使われる（条件が無いときも）、false＝使われない、null＝判断できない（条件の値がタグなど）。
     * when はすべて合うとき、unless はどれも合わないときに使われる。written_only は YAML に書いた値だけを見る
     * （nac-aci が try(x.type == "2R3C", false) と書くもの）。ほかは書いた値、無ければ既定値を見る
     * @param {string} path
     * @param {string} attr
     * @param {Record<string, unknown>} item
     * @param {unknown} userDefaults
     * @returns {boolean | null}
     */
    defaultConditionMet(path, attr, item, userDefaults) {
      const c = this.ov.default_conditions && this.ov.default_conditions[path] && this.ov.default_conditions[path][attr];
      if (!c) return true;
      // 合う：true、合わない：false、分からない：null
      /** @type {(e: [string, YamlValue]) => boolean | null} */
      const test = ([k, want]) => {
        let v = item[k];
        if (v === undefined || v === null) {
          const d = c.written_only ? null : this.defaultOf(path, k, userDefaults);
          v = d ? d.v : undefined;
        }
        if (v !== undefined && v !== null && typeof v === "object") return null;
        return v !== undefined && v !== null && String(v) === String(want);
      };
      const when = Object.entries(c.when || {}).map(test), unless = Object.entries(c.unless || {}).map(test);
      if (when.includes(false) || unless.includes(true)) return false;
      if (when.includes(null) || unless.includes(null)) return null;
      return true;
    }
    /** @param {string} path @param {string} attr @param {Record<string, unknown>} item */
    defaultNotApplicable(path, attr, item) {
      const r = this.ov.default_not_applicable && this.ov.default_not_applicable[path];
      return !!(r && r[attr] && r[attr].some((k) => item[k] !== undefined && item[k] !== null));
    }
    /**
     * そのパスの要素が APIC で何というクラスになるか（先頭が本体。続くのは一緒に作られる子・関係のクラス）
     * @param {string} path
     * @returns {string[]}
     */
    apicClasses(path) {
      const o = this.ov.apic_classes && this.ov.apic_classes[path];
      if (o) return /** @type {string[]} */ ([]).concat(o);
      const n = this.node(path);
      return n && Array.isArray(n.apic) ? n.apic.slice() : [];
    }
    /** @param {string} path @param {unknown} userDefaults @returns {string} */
    nameSuffix(path, userDefaults) {
      const d = this.defaultOf(path, "name_suffix", userDefaults);
      return d && d.v ? String(d.v) : "";
    }
  }

  const api = { Model };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).model = api;
})(typeof window !== "undefined" ? window : globalThis);
