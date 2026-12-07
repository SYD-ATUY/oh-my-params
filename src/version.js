/*
 * データモデルの版を合わせる：
 *   - 利用者のファイルから nac-aci の版を読み取る（.terraform/modules/modules.json、*.tf の module ブロック）
 *   - 同梱のカタログから、その版に合うもの（無ければ近いもの）を選ぶ
 *   - nac-aci モジュール本体の defaults/defaults.yaml を見分ける（カタログの既定値の代わりに使う）
 *   - フォルダを読み込むとき、.terraform の中身（モジュールの例の YAML など）を読まない
 */
(function (root) {
  "use strict";
  const I = typeof require !== "undefined" && typeof module !== "undefined" ? require("./i18n.js") : root.OMP.i18n;
  const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const MODULE = /(^|\/)netascode\/nac-aci\/aci$|terraform-aci-nac-aci/;
  const semver = (s) => { const m = String(s || "").match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1, 4).map(Number) : null; };
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const str = (v) => v.join(".");

  /** モジュールの source が nac-aci か */
  const isNacAci = (source) => MODULE.test(String(source || "").replace(/^registry\.terraform\.io\//, "").replace(/\.git(\?.*)?$/, "").replace(/^git::https?:\/\/github\.com\//, ""));

  /** .terraform/modules/modules.json（terraform init で入った版） */
  function fromModulesJson(text) {
    let j; try { j = JSON.parse(text); } catch (e) { return null; }
    for (const m of (j && j.Modules) || []) {
      if (isNacAci(m.Source) && semver(m.Version)) return { version: str(semver(m.Version)), how: "installed" };
    }
    return null;
  }

  /** *.tf の module ブロック：source が nac-aci のものの version（制約なら書かれた版）。git の ref=vX.Y.Z も読む */
  function fromTerraform(text) {
    // コメントを除く（"https://" の // は残す）
    const s = String(text).replace(/#[^\n]*/g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
    const re = /module\s+"[^"]*"\s*\{/g;
    let m;
    while ((m = re.exec(s))) {
      // 対応する閉じ括弧まで
      let depth = 1, i = re.lastIndex;
      for (; i < s.length && depth; i++) { if (s[i] === "{") depth++; else if (s[i] === "}") depth--; }
      const body = s.slice(re.lastIndex, i);
      const src = (body.match(/\bsource\s*=\s*"([^"]+)"/) || [])[1];
      if (!src || !isNacAci(src.split("?")[0]) && !/terraform-aci-nac-aci/.test(src)) continue;
      const ver = (body.match(/\bversion\s*=\s*"([^"]+)"/) || [])[1];
      if (ver && semver(ver)) return { version: str(semver(ver)), how: /^\s*\d+\.\d+\.\d+\s*$/.test(ver) ? "pinned" : "constraint", constraint: ver };
      const ref = (src.match(/[?&]ref=v?(\d+\.\d+\.\d+)/) || [])[1];
      if (ref) return { version: ref, how: "pinned", constraint: `ref=${ref}` };
    }
    return null;
  }

  /** files: [{ name, text }] → { version, how, file } または null。インストール済みの版を優先 */
  function detect(files) {
    let best = null;
    for (const f of files) {
      if (/(^|\/)modules\.json$/.test(f.name)) { const r = fromModulesJson(f.text); if (r) return Object.assign(r, { file: f.name }); }
    }
    for (const f of files) {
      if (/\.tf$/.test(f.name)) { const r = fromTerraform(f.text); if (r && !best) best = Object.assign(r, { file: f.name }); }
    }
    return best;
  }

  /**
   * 同梱のカタログの版の一覧から選ぶ。
   * exact：同じ版がある／older：それより古い中で最も新しいもの（既定値などが違う可能性）／newer：どれより古い版なので最も古いもの
   */
  function pick(available, version) {
    const want = semver(version);
    const list = available.map((v, i) => ({ v, i, s: semver(v) })).filter((x) => x.s).sort((a, b) => cmp(b.s, a.s));
    if (!want || !list.length) return null;
    const exact = list.find((x) => cmp(x.s, want) === 0);
    if (exact) return { index: exact.i, version: exact.v, match: "exact" };
    const lower = list.find((x) => cmp(x.s, want) < 0);
    if (lower) return { index: lower.i, version: lower.v, match: "older" };
    const oldest = list[list.length - 1];
    return { index: oldest.i, version: oldest.v, match: "newer" };
  }

  /** nac-aci モジュール本体の defaults/defaults.yaml か（利用者の defaults.nac.yaml と区別する） */
  // 見分け方：パスが .../defaults/defaults.yaml、または名前が defaults.yaml で値が非常に多い（利用者の defaults.nac.yaml は通常、変えたい値だけを書くため小さい）。
  // ファイル選択で 1 つだけ選ぶとフォルダ名が付かないため、後者で補う
  const leaves = (v, n = 0) => (isMap(v) ? Object.values(v).reduce((s, x) => s + leaves(x), n) : Array.isArray(v) ? n + 1 : n + 1);
  function isModuleDefaults(name, docs) {
    const d = docs.find((x) => isMap(x) && isMap(x.defaults) && isMap(x.defaults.apic));
    if (!d) return false;
    if (/(^|\/)defaults\/defaults\.ya?ml$/i.test(name)) return true;
    return /(^|\/)defaults\.ya?ml$/i.test(name) && leaves(d.defaults.apic) >= 300;
  }

  /** フォルダから読み込むファイルか。.terraform の中は版の情報とモジュールの既定値だけ読む */
  function wanted(path) {
    const p = String(path).replace(/\\/g, "/");
    if (/(^|\/)\.terraform\//.test(p)) return /(^|\/)\.terraform\/modules\/modules\.json$/.test(p) || /(^|\/)\.terraform\/modules\/[^/]+\/defaults\/defaults\.ya?ml$/.test(p);
    if (/(^|\/)\.git\//.test(p)) return false;
    return /\.ya?ml$/i.test(p) || /\.tf$/i.test(p) || /(^|\/)modules\.json$/.test(p);
  }

  /**
   * 既定値の確かさ（文書全体）：matched（版が合う、またはモジュールの defaults.yaml を読み込んだ）、
   * mismatch（利用者の版とカタログの版が違う）、unknown（利用者の版が分からない）。
   * detected は detect() の結果（無ければ null）。読み取りに失敗したら unknown にする（黙って matched にしない）
   */
  function defaultCertainty(detected, catalogVersion, hasModuleDefaults) {
    if (hasModuleDefaults) return "matched";
    if (!detected || !detected.version) return "unknown";
    return detected.version === catalogVersion ? "matched" : "mismatch";
  }

  // 版の状態の注意（画面のヘッダー、Excel、差分のレポートで同じ文を使う）。matched のときは空
  function defaultsNotice(state, catalogVersion, userVersion) {
    if (state === "mismatch") return I.t("既定値は nac-aci {c} のカタログのもので、使っている nac-aci {u} のものではありません。", { c: catalogVersion, u: userVersion });
    if (state === "unknown") return I.t("使っている nac-aci の版が分からないため、既定値は nac-aci {c} のカタログのものです。", { c: catalogVersion });
    return "";
  }

  const api = { detect, pick, isModuleDefaults, wanted, fromTerraform, fromModulesJson, defaultCertainty, defaultsNotice };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).version = api;
})(typeof window !== "undefined" ? window : globalThis);
