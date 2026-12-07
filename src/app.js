/* 画面の処理。変換・確認・Excel 出力の本体は nac.js / sheets.js / checks.js / xlsx.js にある。 */
(function () {
  "use strict";
  const { nac: N, model: M, sheets: S, checks: K, xlsx: X, diagram: D, guide: G, diff: Df, refs: Rf, childview: Cv, i18n: I } = window.OMP;
  const V = window.OMP.version;
  const T = I.t; // 翻訳（t は局所変数に使っている箇所があるため T）
  const CATALOGS = window.OMP_CATALOGS || [];
  const OVERRIDES = window.OMP_OVERRIDES || {};
  const VERSION = window.OMP_VERSION || "dev";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // 全行を表示する。数千行を一度に描くと画面が固まるため、一定行ずつ次のフレームで描き足す。
  const CHUNK_ROWS = 400;
  const LEGEND = () => T("YAML で省略された項目。nac-aci モジュールの既定値を表示しています。");
  const LEGEND_USER = () => T("YAML で省略された項目。defaults.nac.yaml の値を表示しています。");
  const LEGEND_INHERITED = () => T("YAML で省略された項目。別の要素の値（VLAN プールやノードの値など）が先に使われることがあります。");

  const store = {
    get(k, f) { try { const v = localStorage.getItem("nacs-" + k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem("nacs-" + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても動作は続ける */ } },
  };
  let toastTimer;
  const toast = (m) => { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2400); };
  const setStatus = (el, msg, kind) => { el.textContent = msg; el.className = "status" + (kind ? " " + kind : ""); };
  const setState = (kind, label) => { const h = $("hdrState"); h.textContent = label; h.className = "state" + (kind ? " " + kind : ""); };

  $("toolVersion").textContent = VERSION;

  // ---------- 言語（日本語 / English）----------
  // 静的な文言：最初に日本語の原文を控え、言語を変えるたびに訳を当てる。
  //   data-i18n の要素は中の HTML ごと、それ以外は文字列のノードと placeholder・title・aria-label を訳す。
  //   option（フォント名などの値）と data-no-i18n の要素は訳さない。
  const JA = /[\u3040-\u30ff\u4e00-\u9fff]/;
  const staticText = [];
  (function collect() {
    document.querySelectorAll("[data-i18n]").forEach((el) => staticText.push({ el, html: el.innerHTML.trim() }));
    const skip = (n) => n.closest && n.closest("[data-i18n], option, [data-no-i18n], script, style");
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (JA.test(n.nodeValue) && !skip(n.parentElement)) staticText.push({ node: n, text: n.nodeValue });
    document.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
      if (skip(el)) return;
      for (const a of ["placeholder", "title", "aria-label"]) if (el.hasAttribute(a) && JA.test(el.getAttribute(a))) staticText.push({ el, attr: a, text: el.getAttribute(a) });
    });
  })();
  function applyStatic() {
    for (const x of staticText) {
      if (x.html !== undefined) x.el.innerHTML = T(x.html);
      else if (x.attr) x.el.setAttribute(x.attr, T(x.text));
      else { const m = x.text.match(/^(\s*)([\s\S]*?)(\s*)$/); x.node.nodeValue = m[1] + T(m[2]) + m[3]; }
    }
    document.documentElement.lang = I.getLang();
    document.title = T("Oh My Params｜Network as Code（ACI）YAML からパラメータシート作成");
    document.querySelectorAll("[data-lang-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langSet === I.getLang())));
  }
  // URL の指定：?lang=en|ja（共有リンク用）、?demo（見本データ）、?demo=compare（見本の比較）
  const params = new URLSearchParams(location.search);
  const urlLang = params.get("lang");
  I.setLang(urlLang === "en" || urlLang === "ja" ? urlLang : store.get("lang", null) || I.detect(navigator.language));
  applyStatic();
  const showTab = (id) => {
    document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("on", x.dataset.tab === id));
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.id === id));
    if (id === "tabDiagram") renderDiagram();
    if (id === "tabGuide") renderGuide();
  };
  document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

  // ---------- データモデル（カタログ） ----------
  let catalogIdx = Math.max(0, CATALOGS.findIndex((c) => c.source.version === store.get("catalog", "")));
  if (CATALOGS.length > 1) {
    $("catalogRow").hidden = false;
    $("optCatalog").innerHTML = CATALOGS.map((c, i) => `<option value="${i}">nac-aci ${esc(c.source.version)}</option>`).join("");
    $("optCatalog").value = String(catalogIdx);
  }
  let model = CATALOGS.length ? new M.Model(CATALOGS[catalogIdx], OVERRIDES) : null;
  function useCatalog(i) { catalogIdx = i; model = new M.Model(CATALOGS[catalogIdx], OVERRIDES); $("optCatalog").value = String(catalogIdx); }
  $("optCatalog").addEventListener("change", (e) => {
    useCatalog(+e.target.value); store.set("catalog", model.version); rebuild();
  });
  // 読み込んだファイル（*.tf・modules.json）から nac-aci の版を読み取り、合うカタログを選ぶ。
  // 版の情報が変わったときだけ選び直す（その後に手で選んだカタログは尊重する）
  let detected = null, detectedKey = "";
  function applyDetectedVersion(list) {
    const d = V.detect(list.filter((s) => s.role === "version"));
    const key = d ? `${d.file}|${d.version}` : "";
    if (key === detectedKey) return;
    detectedKey = key; detected = null;
    if (!d) return;
    const p = V.pick(CATALOGS.map((c) => c.source.version), d.version);
    detected = Object.assign({}, d, { match: p ? p.match : null });
    if (p) useCatalog(p.index);
  }
  // 既定値の版についての注意（AC-7-1 (d)）。合っていれば空
  const defaultsNotice = () => V.defaultsNotice(V.defaultCertainty(detected, model.version, !!model.moduleDefaults), model.version, detected && detected.version);
  function versionNote() {
    if (!detected) return "";
    const how = { installed: T("インストール済み"), pinned: T("指定"), constraint: T("制約 {c}", { c: detected.constraint }) }[detected.how] || "";
    const base = T("nac-aci {v}（{file}・{how}）", { v: detected.version, file: detected.file, how });
    if (detected.match === "exact" && model.version === detected.version) return T("データモデル：{base} に合わせて表示しています。", { base });
    if (model.version !== detected.version && detected.match === "exact") return T("データモデル：{base} ですが、手で nac-aci {m} を選んでいます。", { base, m: model.version });
    return T("データモデル：{base} のカタログが同梱されていないため、nac-aci {m} で表示しています。既定値が違う可能性があります。モジュールの defaults/defaults.yaml を読み込むと、既定値はその版のものになります。", { base, m: model.version });
  }
  const opts = store.get("opts", { mask: true, defaults: true });
  $("optMask").checked = opts.mask !== false; $("optDefaults").checked = opts.defaults !== false;
  for (const id of ["optMask", "optDefaults"]) $(id).addEventListener("change", () => {
    opts.mask = $("optMask").checked; opts.defaults = $("optDefaults").checked; store.set("opts", opts); rebuild();
  });

  // ---------- 入力ソース（ファイル・フォルダ・貼り付け） ----------
  // YAML 本文はブラウザに保存しない（顧客の設定値を端末に残さないため）
  let sources = [];   // { id, name, text, docs, error, role, paste }  並び順＝結合順
  let planSources = []; // 変更想定（変更後）。sources（現在＝変更前）と同じ形
  let seq = 0;

  function parseSource(src) {
    // 版の情報（*.tf・modules.json）：YAML としては読まない
    if (/\.tf$/i.test(src.name) || /(^|\/)modules\.json$/.test(src.name)) {
      src.docs = []; src.error = null; src.role = "version";
      const d = V.detect([src]); src.note = d ? `nac-aci ${d.version}` : T("nac-aci の module が見つかりません");
      return;
    }
    try {
      src.docs = N.parseYaml(src.text, jsyaml); src.error = null; src.note = "";
      const hasData = src.docs.some((d) => d && d.apic), hasDef = src.docs.some((d) => d && d.defaults);
      src.role = V.isModuleDefaults(src.name, src.docs) ? "module-defaults" : hasData && hasDef ? "data+defaults" : hasDef ? "defaults" : hasData ? "data" : "unknown";
    } catch (e) {
      src.docs = []; src.role = "error";
      src.error = T("YAML の構文エラー：{msg}", { msg: e.message }) + (e.where ? T("（{line} 行目 {col} 文字目）", { line: e.where.line, col: e.where.column }) : "");
    }
  }

  // 言語を変えたとき、構文エラーの文言を作り直すため読み直す（本文は手元にあるので速い）
  const parseAll = () => sources.concat(planSources).forEach(parseSource);
  const isYaml = (n) => /\.ya?ml$/i.test(n);
  // items: [{ name, file }]。読み込みの終わる順ではなく、渡された順で並べる（結合順が結果を左右するため）
  // side: "current"（通常の入力＝現在）か "plan"（変更想定＝変更後）
  async function addFiles(items, side) {
    items = items.filter((x) => V.wanted(x.name));
    if (!items.length) return toast(T("YAML ファイルがありませんでした"));
    const list = side === "plan" ? planSources : sources;
    const read = await Promise.all(items.map((x) => x.file.text().then((text) => ({ name: x.name, text }), () => ({ name: x.name, error: true }))));
    for (const r of read) {
      if (r.error) { toast(T("{name} を読み込めませんでした", { name: r.name })); continue; }
      const src = { id: ++seq, name: r.name, text: r.text };
      parseSource(src);
      const i = list.findIndex((s) => !s.paste && s.name === r.name);
      if (i >= 0) list[i] = src; else list.push(src); // 同じパスは差し替え（位置は保つ）
    }
    rebuild();
  }
  // 見本データ（架空。tests/fixtures/sample と sample_v2）を読み込む：試すため・デモのため
  function addSample(list, side) {
    const target = side === "plan" ? planSources : sources;
    for (const f of list || []) {
      const src = { id: ++seq, name: `sample/${f.name}`, text: f.text };
      parseSource(src);
      const i = target.findIndex((s) => s.name === src.name);
      if (i >= 0) target[i] = src; else target.push(src);
    }
    rebuild();
  }
  $("loadSample").addEventListener("click", () => addSample(window.OMP_SAMPLE, "current"));
  $("loadSamplePlan").addEventListener("click", () => addSample(window.OMP_SAMPLE_PLAN, "plan"));
  // フォルダのドロップ：中の YAML をパスの昇順で（NaC の yaml_directories と同じ並び）
  async function entriesToFiles(entries) {
    const out = [];
    const walk = async (entry) => {
      if (entry.isFile) {
        const file = await new Promise((res, rej) => entry.file(res, rej));
        out.push({ name: entry.fullPath.replace(/^\//, ""), file });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        let batch;
        do { batch = await new Promise((res, rej) => reader.readEntries(res, rej)); for (const e of batch) await walk(e); } while (batch.length);
      }
    };
    for (const e of entries) await walk(e);
    return out;
  }
  async function onDrop(e, side) {
    e.preventDefault();
    const dt = e.dataTransfer;
    const entries = dt.items ? [...dt.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean) : [];
    if (entries.some((x) => x.isDirectory)) {
      const files = await entriesToFiles(entries);
      files.sort((a, b) => a.name.localeCompare(b.name));
      return addFiles(files, side);
    }
    addFiles([...dt.files].map((f) => ({ name: f.name, file: f })), side);
  }
  $("file").addEventListener("change", (e) => {
    addFiles([...e.target.files].map((f) => ({ name: f.webkitRelativePath || f.name, file: f })).sort((a, b) => a.name.localeCompare(b.name)));
    e.target.value = "";
  });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("over")));
  drop.addEventListener("drop", onDrop);
  document.addEventListener("dragover", (e) => e.preventDefault());
  document.addEventListener("drop", (e) => { if (!drop.contains(e.target) && !$("dropBase").contains(e.target)) onDrop(e); });
  // 変更想定（変更後）
  const dropBase = $("dropBase");
  ["dragenter", "dragover"].forEach((ev) => dropBase.addEventListener(ev, (e) => { e.preventDefault(); dropBase.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => dropBase.addEventListener(ev, () => dropBase.classList.remove("over")));
  dropBase.addEventListener("drop", (e) => { e.stopPropagation(); onDrop(e, "plan"); });
  $("fileBase").addEventListener("change", (e) => {
    addFiles([...e.target.files].map((f) => ({ name: f.webkitRelativePath || f.name, file: f })).sort((a, b) => a.name.localeCompare(b.name)), "plan");
    e.target.value = "";
  });
  $("clearBase").addEventListener("click", () => { planSources = []; rebuild(); });
  const cmp = store.get("compare", false);
  $("optCompare").checked = !!cmp;
  $("optCompare").addEventListener("change", (e) => { store.set("compare", e.target.checked); rebuild(); });
  $("sourcesBase").addEventListener("click", (e) => {
    const up = e.target.closest("[data-up]"), rm = e.target.closest("[data-rm]");
    if (up) { const i = planSources.findIndex((x) => x.id === +up.dataset.up); if (i > 0) [planSources[i - 1], planSources[i]] = [planSources[i], planSources[i - 1]]; return rebuild(); }
    if (rm) { planSources = planSources.filter((x) => x.id !== +rm.dataset.rm); rebuild(); }
  });

  let pasteTimer;
  $("paste").addEventListener("input", () => {
    clearTimeout(pasteTimer);
    pasteTimer = setTimeout(() => {
      const text = $("paste").value;
      const i = sources.findIndex((s) => s.paste);
      if (!text.trim()) { if (i >= 0) sources.splice(i, 1); return rebuild(); }
      const src = { id: ++seq, name: T("（貼り付け）"), text, paste: true };
      parseSource(src);
      if (i >= 0) sources[i] = src; else sources.push(src);
      rebuild();
    }, 300);
  });
  $("clearAll").addEventListener("click", () => { sources = []; $("paste").value = ""; rebuild(); });

  // ---------- INPUT ペインを左へ畳む（シートを広く表示する）。状態はブラウザに覚える ----------
  function setInputCollapsed(on) {
    $("tabConvert").classList.toggle("collapsed", on);
    $("openInput").hidden = !on;
    $("closeInput").setAttribute("aria-expanded", String(!on));
    $("openInput").setAttribute("aria-expanded", String(!on));
    store.set("inputCollapsed", on);
    updateRail();
  }
  // 畳んだ帯に、読み込んだファイルの数を出す（比較中は「現在 / 変更後」）
  function updateRail() {
    const n = sources.length, m = planSources.length;
    $("railCount").textContent = $("optCompare").checked ? `${n} / ${m}` : String(n);
    $("openInput").title = T("INPUT を開く") + "\n" + T("{n} ファイル", { n }) + ($("optCompare").checked ? "\n" + T("変更後：{n} ファイル", { n: m }) : "");
  }
  $("closeInput").addEventListener("click", () => setInputCollapsed(true));
  $("openInput").addEventListener("click", () => setInputCollapsed(false));
  setInputCollapsed(!!store.get("inputCollapsed", false));

  function renderSources() {
    updateRail();
    $("sources").innerHTML = sourceList(sources);
    $("baseBox").hidden = !$("optCompare").checked;
    $("sourcesBase").innerHTML = sourceList(planSources);
  }
  function sourceList(list) {
    const roleLabel = { data: "data", defaults: "defaults", "data+defaults": "data+defaults", "module-defaults": T("モジュールの既定値"), version: T("版の情報"), unknown: T("対象外"), error: T("エラー") };
    return list.map((s, i) => `
      <div class="src ${s.role === "defaults" ? "defaults" : ""} ${s.error ? "error" : ""}">
        <span class="dot"></span><span class="ord">${i + 1}</span><span class="name" title="${esc(s.name)}">${esc(s.name)}</span>
        <span class="chip">${roleLabel[s.role]}</span>
        <span><button class="b icon" data-up="${s.id}" title="${T("結合順を上げる")}" ${i ? "" : "disabled"}>▲</button><button class="b icon" data-rm="${s.id}" title="${T("外す")}">✕</button></span>
        ${s.error ? `<span class="err">${esc(s.error)}</span>` : s.role === "unknown" ? `<span class="err">${T("apic: も defaults: も含まれていません")}</span>` : s.note ? `<span class="note">${esc(s.note)}</span>` : ""}
      </div>`).join("");
  }
  $("sources").addEventListener("click", (e) => {
    const up = e.target.closest("[data-up]"), rm = e.target.closest("[data-rm]");
    if (up) { const i = sources.findIndex((x) => x.id === +up.dataset.up); if (i > 0) [sources[i - 1], sources[i]] = [sources[i], sources[i - 1]]; return rebuild(); }
    if (!rm) return;
    const s = sources.find((x) => x.id === +rm.dataset.rm);
    if (s && s.paste) $("paste").value = "";
    sources = sources.filter((x) => x.id !== +rm.dataset.rm); rebuild();
  });

  // ---------- 変換 ----------
  let sheets = [], checks = [], notes = [], apic = {}, lastDefaults = {};
  // 比較モード：display は画面に出すシート（比較中は変更の印付き）、sheets は変更後そのもの（Excel・ガイド用）
  // childIdx：子のシート id -> Map(親の rid -> 子の行)。sheetById：id -> シート
  let childIdx = new Map(), sheetById = new Map();
  let display = [], diffRes = null, checksDiff = null, baseApic = null, baseSheets = [];
  const comparing = () => $("optCompare").checked && planSources.some((x) => !x.error);
  const view = store.get("view", { tab: "tenant", group: "", sheet: "" });
  let filterText = "";

  function rebuild() {
    renderSources();
    if (!model) { setState("err", "NO CATALOG"); return; }
    // 比較中は、変更想定（変更後）のデータを表示・Excel・図・ガイドの対象にし、現在のデータを変更前として比べる
    const afterSrc = comparing() ? planSources : sources;
    // データモデルの版と、モジュール本体の既定値（比較中は変更後の側を優先し、無ければ現在の側）
    applyDetectedVersion(afterSrc.some((s) => s.role === "version") ? afterSrc : sources);
    const modDef = [afterSrc, sources].map((l) => l.find((s) => s.role === "module-defaults")).find(Boolean);
    model.setModuleDefaults(modDef ? modDef.docs.find((d) => d && d.defaults).defaults : null);
    const usable = (s) => !s.error && s.role !== "module-defaults";
    const docs = afterSrc.filter(usable).flatMap((s) => s.docs.map((doc) => ({ doc, source: s.name })));
    const comb = N.combine(docs, (mp, item, i) => model.label(mp, item, i));
    apic = comb.apic; lastDefaults = comb.defaults;
    const built = S.buildSheets(comb.apic, model, comb.defaults, { mask: opts.mask !== false, defaultColumns: opts.defaults !== false });
    sheets = built.sheets.concat(S.auxSheets(comb.defaults, comb.other, { mask: opts.mask !== false }, model));
    checks = K.checkAll(comb.apic, model, comb.events, built.unknown, comb.defaults);
    notes = comb.otherKeys.length ? [T("apic 以外の最上位キーは Other タブに出しています：{keys}", { keys: comb.otherKeys.join(", ") })] : [];
    if (versionNote()) notes.push(versionNote());
    if (modDef) notes.push(T("既定値：読み込んだモジュールの {file} を使っています（defaults.nac.yaml の値が優先）。", { file: modDef.name }));
    // 比較：現在（変更前）のデータでも同じ処理を行い、シートと確認事項を比べる
    diffRes = null; checksDiff = null; baseApic = null;
    if (comparing()) {
      const bdocs = sources.filter(usable).flatMap((s) => s.docs.map((doc) => ({ doc, source: s.name })));
      const bc = N.combine(bdocs, (mp, item, i) => model.label(mp, item, i));
      baseApic = bc.apic;
      const bb = S.buildSheets(bc.apic, model, bc.defaults, { mask: opts.mask !== false, defaultColumns: opts.defaults !== false });
      const bSheets = baseSheets = bb.sheets.concat(S.auxSheets(bc.defaults, bc.other, { mask: opts.mask !== false }, model));
      diffRes = Df.diffSheets(bSheets, sheets);
      checksDiff = Df.diffChecks(K.checkAll(bc.apic, model, bc.events, bb.unknown, bc.defaults), checks);
    }
    display = diffRes ? diffRes.sheets : sheets;
    childIdx = Cv.index(display); sheetById = new Map(display.map((x) => [x.id, x]));
    const nChanges = diffRes ? diffRes.changes.length : 0;
    $("hdrCompare").hidden = !diffRes;
    if (diffRes) $("hdrCompare").textContent = T("比較中：変更 {n} 行", { n: Object.values(diffRes.summary).reduce((n, x) => n + x.add + x.chg + x.del, 0) });
    $("changedOnlyBox").hidden = !diffRes;
    const total = sheets.reduce((n, s) => n + s.rows.length, 0);
    $("hdrFiles").textContent = `${afterSrc.length} files`;
    $("hdrRows").textContent = `${total} rows`;
    $("hdrCatalog").textContent = `nac-aci ${model.version}`;
    // 版が違うときに加えて、版が分からず同梱のカタログの既定値を使うときも警告する（AC-7-1）
    const dNotice = defaultsNotice();
    $("hdrCatalog").classList.toggle("warn", !!(dNotice || (detected && detected.version !== model.version)));
    $("hdrCatalog").title = [versionNote(), dNotice].filter(Boolean).join("\n") || T("シートの元にしたデータモデル（nac-aci モジュールの版）");
    const errs = sources.filter((s) => s.error).length;
    const ce = checks.filter((c) => c.level === "error").length, cw = checks.filter((c) => c.level === "warn").length;
    if (errs) setState("err", "YAML ERROR"); else if (ce) setState("err", `${ce} ISSUES`); else if (cw) setState("warn", `${cw} WARN`); else setState("", total ? "OK" : "READY");
    renderNav(); renderSheet(); renderChecks(); renderOutTable(); renderDiagramControls(); renderRefPanel();
    if ($("tabDiagram").classList.contains("on")) renderDiagram();
    if ($("tabGuide").classList.contains("on")) renderGuide();
  }

  // タブ → グループ → シート（比較中に「変更のみ」なら、変更のあるシートだけ）
  const changedOnly = () => !!diffRes && $("optChangedOnly").checked;
  const dsum = (s) => (s.diff ? s.diff.add + s.diff.chg + s.diff.del : 0);
  const navSheets = () => (changedOnly() ? display.filter((s) => dsum(s) > 0) : display);
  const dfx = (s) => (s.diff && dsum(s) ? `<span class="dfx">${s.diff.add ? `<span class="a">+${s.diff.add}</span>` : ""}${s.diff.chg ? `<span class="c">~${s.diff.chg}</span>` : ""}${s.diff.del ? `<span class="r">−${s.diff.del}</span>` : ""}</span>` : "");
  function tabsOf() {
    const m = new Map();
    for (const s of navSheets()) {
      if (!m.has(s.tab)) m.set(s.tab, { id: s.tab, label: s.tabLabel, groups: new Map(), n: 0 });
      const t = m.get(s.tab); t.n++;
      if (!t.groups.has(s.group)) t.groups.set(s.group, { id: s.group, label: s.groupLabel, n: 0 });
      t.groups.get(s.group).n++;
    }
    return m;
  }
  function renderNav() {
    const tabs = tabsOf();
    const order = (OVERRIDES.tabs || []).map((t) => ({ id: t.id, label: t.label })).concat([{ id: "other", label: "Other" }]);
    if (!tabs.has(view.tab)) view.tab = (order.find((t) => tabs.has(t.id)) || { id: "tenant" }).id;
    const t = tabs.get(view.tab);
    if (t && view.group && !t.groups.has(view.group)) view.group = "";
    const visible = navSheets().filter((s) => s.tab === view.tab && (!view.group || s.group === view.group));
    if (!visible.some((s) => s.id === view.sheet)) view.sheet = visible.length ? visible[0].id : "";
    store.set("view", view);
    $("tabsbar").innerHTML = order.filter((o) => o.id !== "other" || tabs.has("other")).map((o) =>
      `<button data-tabid="${o.id}" class="${o.id === view.tab ? "on" : ""}" ${tabs.has(o.id) ? "" : "disabled"}>${esc(o.label)}<b>${tabs.has(o.id) ? tabs.get(o.id).n : 0}</b></button>`).join("");
    $("groupbar").innerHTML = t ? [`<button data-group="" class="${view.group ? "" : "on"}">${T("すべて")}<b>${t.n}</b></button>`]
      .concat([...t.groups.values()].map((g) => `<button data-group="${esc(g.id)}" class="${g.id === view.group ? "on" : ""}">${esc(g.label)}<b>${g.n}</b></button>`)).join("") : "";
    // 閉じているときの選択欄：タブ内の全シートを、グループごとにまとめる
    const inTab = navSheets().filter((s) => s.tab === view.tab);
    const groups = [...new Set(inTab.map((s) => s.groupLabel))];
    $("sheetSelect").innerHTML = groups.map((g) => `<optgroup label="${esc(g)}">` + inTab.filter((s) => s.groupLabel === g).map((s) =>
      `<option value="${esc(s.id)}"${s.id === view.sheet ? " selected" : ""}>${esc(s.title)}（${s.rows.length}）${dsum(s) ? " *" : ""}</option>`).join("") + "</optgroup>").join("");
    applySheetPick();
    $("sheetbar").innerHTML = visible.map((s) =>
      `<button class="st${s.id === view.sheet ? " on" : ""}" data-sheet="${esc(s.id)}" title="${esc(s.path ? "apic." + s.path : s.title)}">${esc(s.title)} <b>${s.rows.length}</b>${dfx(s)}</button>`).join("");
  }
  $("tabsbar").addEventListener("click", (e) => { const b = e.target.closest("[data-tabid]"); if (!b || b.disabled) return; view.tab = b.dataset.tabid; view.group = ""; view.sheet = ""; renderNav(); renderSheet(); });
  $("groupbar").addEventListener("click", (e) => { const b = e.target.closest("[data-group]"); if (!b) return; view.group = b.dataset.group; view.sheet = ""; renderNav(); renderSheet(); });
  function applySheetPick() {
    const closed = !!view.collapsed;
    $("sheetPick").classList.toggle("closed", closed);
    $("sheetSelect").hidden = !closed;
    $("toggleSheets").textContent = (closed ? "▸ " : "▾ ") + T("シート一覧");
    $("toggleSheets").setAttribute("aria-expanded", String(!closed));
  }
  $("optChangedOnly").addEventListener("change", () => { renderNav(); renderSheet(); });
  $("toggleSheets").addEventListener("click", () => { view.collapsed = !view.collapsed; store.set("view", view); applySheetPick(); });
  $("sheetSelect").addEventListener("change", (e) => {
    const s = display.find((x) => x.id === e.target.value); if (!s) return;
    view.sheet = s.id; if (view.group && view.group !== s.group) view.group = "";
    $("filter").value = filterText = ""; colFilt = null; renderNav(); renderSheet();
  });
  $("sheetbar").addEventListener("click", (e) => { const b = e.target.closest("[data-sheet]"); if (!b) return; view.sheet = b.dataset.sheet; refSel = null; renderRefPanel(); $("filter").value = filterText = ""; colFilt = null; renderNav(); renderSheet(); });
  let filterTimer;
  $("filter").addEventListener("input", (e) => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { filterText = e.target.value.trim().toLowerCase(); renderSheet(); }, 150); });

  // ---------- 子のリスト：親の件数のセルに要約を出し、ポインタを乗せると子の行を見せる ----------
  const kidsOf = (childId, row) => ((childIdx.get(childId) || new Map()).get(row && row.rid) || []);
  function childTd(c, row) {
    const cs = sheetById.get(c.child);
    const sm = cs ? Cv.summary(cs, kidsOf(c.child, row)) : null;
    const now = sm ? Cv.label(sm.text, sm.count) : c.v, was = sm ? Cv.label(sm.prevText, sm.prevCount) : c.v;
    const shown = (t) => (t === "" ? T("（なし）") : t);
    // 項目の途中では折り返さない（"node_id=101" が "node_i / d=101" に割れると読めない）
    const items = (t) => esc(shown(t)).split(", ").map((x) => `<span class="nw">${x}</span>`).join(", ");
    const link = `<a class="child" data-child="${esc(c.child)}">${items(now)}</a>`;
    // 子の要約が変わった：変更前と変更後を並べる。要約に出ない列だけが変わった：印だけ付ける
    if (sm && sm.changed && was !== now) return `<td class="chg" title="${esc(T("変更前：{a}\n変更後：{b}", { a: shown(was), b: shown(now) }))}"><span class="was">${items(was)}</span><span class="now">${link}</span></td>`;
    if (sm && sm.changed) return `<td class="cc" title="${esc(T("子の行に変更があります"))}">${link}</td>`;
    return `<td>${link}</td>`;
  }
  const pop = document.createElement("div");
  pop.className = "childpop"; pop.hidden = true;
  document.body.appendChild(pop);
  function showChildPop(a) {
    const s = sheetById.get(view.sheet), cs = sheetById.get(a.dataset.child), tr = a.closest("tr");
    if (!s || !cs || !tr) return;
    const row = s.rows[+tr.dataset.row];
    const pv = Cv.preview(cs, kidsOf(cs.id, row));
    if (!pv.rows.length || !pv.columns.length) { pop.hidden = true; return; }
    const cell = (c) => {
      const v = c.v === "" ? "" : esc(c.v);
      return c.prev !== undefined ? `<td class="chg"><span class="was">${c.prev === "" ? T("（なし）") : esc(c.prev)}</span><span class="now">${c.v === "" ? T("（なし）") : v}</span></td>` : `<td>${v}</td>`;
    };
    pop.innerHTML = `<div class="hd">${esc(cs.title)}<span>${esc(String(row.rid || "").split("\u001f").join(" / "))}</span></div>` +
      `<table><thead><tr>${pv.columns.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>` +
      pv.rows.map((r) => `<tr${r.ds ? ` class="ds-${r.ds}"` : ""}>${r.cells.map(cell).join("")}</tr>`).join("") + "</tbody></table>" +
      `<div class="ft">${pv.more > 0 ? T("ほか {n} 行。", { n: pv.more }) : ""}${T("クリックで子のシートへ移動します")}</div>`;
    pop.hidden = false;
    const rc = a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(rc.left, innerWidth - w - 12)) + "px";
    pop.style.top = (rc.bottom + 6 + h > innerHeight - 8 ? Math.max(8, rc.top - h - 6) : rc.bottom + 6) + "px";
  }
  $("out").addEventListener("mouseover", (e) => { const a = e.target.closest("a.child"); if (a) showChildPop(a); });
  $("out").addEventListener("mouseout", (e) => { const a = e.target.closest("a.child"); if (a && !a.contains(e.relatedTarget)) pop.hidden = true; });
  $("out").addEventListener("scroll", () => { pop.hidden = true; });
  $("out").addEventListener("click", () => { pop.hidden = true; });

  // ---------- 参照の値から参照先へ：表のセルと参照の欄の両方で使う ----------
  // 列 j が参照（model.references() の from）なら、その参照先のパス。シートごとに一度だけ作る
  const refColsCache = new WeakMap();
  function refColsOf(s) {
    if (refColsCache.has(s)) return refColsCache.get(s);
    const m = new Map();
    if (s && s.kind === "list" && model) {
      const refs = new Map(model.references().map((r) => [r.from, r]));
      s.columns.forEach((c, j) => { if (!c.ctx) { const r = refs.get(`${s.path}.${c.h}`); if (r) m.set(j, [].concat(r.to)); } });
    }
    refColsCache.set(s, m);
    return m;
  }
  // 値（複数は改行区切り）を、参照先へ移るリンクにする
  const refLinks = (to, v, tenant) => String(v).split("\n").map((x) => (x === "" ? "" : `<a class="ref" data-goto="${esc(to.join("|"))}" data-name="${esc(x)}" data-tenant="${esc(tenant || "")}">${esc(x)}</a>`)).join("\n");
  /** 参照先の行へ移る。paths は候補のシート（| 区切り）。テナント内の参照は、同じテナントを先に、無ければ common を探す */
  function gotoObject(paths, name, tenant) {
    for (const t of tenant ? [tenant, "common", ""] : [""]) {
      for (const id of String(paths).split("|")) {
        const s = sheetById.get(id); if (!s) continue;
        const idx = s.rows.findIndex((r) => { const o = rowObject(s, r); return o.name === name && (!t || o.tenant === t || s.path === "tenants"); });
        if (idx < 0) continue;
        view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = ""; colFilt = null;
        refSel = { sheet: s.id, row: idx };
        renderNav(); renderSheet(); renderRefPanel();
        let tries = 0;
        const find = () => { const tr = $("out").querySelector(`tr[data-row="${idx}"]`); if (tr) { tr.scrollIntoView({ block: "center" }); renderSheetSel(); } else if (tries++ < 60) requestAnimationFrame(find); };
        find();
        return true;
      }
    }
    toast(T("参照先「{name}」は読み込んだ YAML にありません（APIC の既定のポリシーなど）", { name }));
    return false;
  }

  // ---------- 列の絞り込み（Excel のオートフィルタと同じ形）：見出しの ▼ から値を選ぶ ----------
  // colFilt：{ sheet, cols: Map(列番号 -> 表示する値の Set) }。別のシートに移ると解除（renderSheet で確認）
  let colFilt = null;
  const CF_BLANK = "\u0000blank";      // 空のセルを表す値
  const CF_MAX_VALUES = 1000;          // 一覧に出す値の数の上限
  // セルの値：改行で区切られた複数の値は別々に扱う（リストの値）
  const cfValues = (c) => { const v = c ? String(c.v) : ""; return v === "" ? [CF_BLANK] : v.split("\n"); };
  const colPass = (r, cols) => { for (const [j, set] of cols) if (!cfValues(r[j]).some((v) => set.has(v))) return false; return true; };
  const cfLabel = (v) => (v === CF_BLANK ? T("（空白）") : v);
  const cfPop = document.createElement("div");
  cfPop.className = "cfpop"; cfPop.hidden = true;
  document.body.appendChild(cfPop);
  let cfState = null; // { col, values: [[v, n]], checked: Set }
  function openColFilter(btn) {
    const s = sheetById.get(view.sheet); if (!s) return;
    const j = +btn.dataset.cf;
    // 値の一覧は、この列以外の絞り込みを通った行から作る（Excel と同じ）
    const others = new Map([...colFilt.cols].filter(([k]) => k !== j));
    let rows = s.rows;
    if (changedOnly()) rows = rows.filter((r) => r.ds);
    if (filterText) rows = rows.filter((r) => r.some((c) => c.v.toLowerCase().includes(filterText)));
    rows = rows.filter((r) => colPass(r, others));
    const counts = new Map();
    for (const r of rows) for (const v of new Set(cfValues(r[j]))) counts.set(v, (counts.get(v) || 0) + 1);
    const values = [...counts].sort((a, b) => (a[0] === CF_BLANK) - (b[0] === CF_BLANK) || a[0].localeCompare(b[0], undefined, { numeric: true }));
    const cur = colFilt.cols.get(j);
    cfState = { col: j, values, checked: new Set(cur ? values.map((x) => x[0]).filter((v) => cur.has(v)) : values.map((x) => x[0])) };
    cfPop.innerHTML = `<div class="hd">${esc(s.columns[j].h)}</div>
      <input type="search" class="q" placeholder="${esc(T("値を検索"))}" aria-label="${esc(T("値を検索"))}">
      <label class="all"><input type="checkbox" data-all> ${T("すべて選択")}</label>
      <div class="list"></div>
      <div class="ft"><button class="b" data-clear>${T("解除")}</button><span></span><button class="b" data-cancel>${T("キャンセル")}</button><button class="b primary" data-ok>OK</button></div>`;
    renderColFilterList();
    cfPop.hidden = false;
    const rc = btn.getBoundingClientRect(), w = cfPop.offsetWidth, h = cfPop.offsetHeight;
    cfPop.style.left = Math.max(8, Math.min(rc.left, innerWidth - w - 12)) + "px";
    cfPop.style.top = (rc.bottom + 4 + h > innerHeight - 8 ? Math.max(8, rc.top - h - 4) : rc.bottom + 4) + "px";
    cfPop.querySelector(".q").focus();
  }
  function renderColFilterList(fromSearch) {
    const q = cfPop.querySelector(".q").value.trim().toLowerCase();
    const shown = cfState.values.filter(([v]) => !q || cfLabel(v).toLowerCase().includes(q));
    // 検索を入れたら、一致した値をすべて選んだ状態にする（Excel と同じ）。検索を消したら元の選択に戻す
    if (fromSearch) { if (!cfState.saved) cfState.saved = new Set(cfState.checked); cfState.checked = q ? new Set(shown.map((x) => x[0])) : cfState.saved; if (!q) cfState.saved = null; }
    const list = shown.slice(0, CF_MAX_VALUES);
    cfPop.querySelector(".list").innerHTML = list.map(([v, n], i) => `<label><input type="checkbox" data-i="${cfState.values.findIndex((x) => x[0] === v)}"${cfState.checked.has(v) ? " checked" : ""}> <span class="${v === CF_BLANK ? "blank" : ""}">${esc(cfLabel(v))}</span><b>${n}</b></label>`).join("") +
      (shown.length > list.length ? `<div class="more">${T("ほか {n} 件。検索で絞り込んでください", { n: shown.length - list.length })}</div>` : "") +
      (shown.length ? "" : `<div class="more">${T("一致する値がありません")}</div>`);
    const all = cfPop.querySelector("[data-all]"), on = shown.filter(([v]) => cfState.checked.has(v)).length;
    all.checked = shown.length > 0 && on === shown.length; all.indeterminate = on > 0 && on < shown.length;
    cfState.shown = shown.map(([v]) => v);
  }
  const closeColFilter = () => { cfPop.hidden = true; cfState = null; };
  cfPop.addEventListener("input", (e) => { if (e.target.classList.contains("q")) renderColFilterList(true); });
  cfPop.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-all]")) { for (const v of cfState.shown) t.checked ? cfState.checked.add(v) : cfState.checked.delete(v); renderColFilterList(); return; }
    if (t.dataset.i !== undefined) { const v = cfState.values[+t.dataset.i][0]; t.checked ? cfState.checked.add(v) : cfState.checked.delete(v); renderColFilterList(); }
  });
  cfPop.addEventListener("click", (e) => {
    if (e.target.closest("[data-cancel]")) return closeColFilter();
    if (e.target.closest("[data-clear]")) { colFilt.cols.delete(cfState.col); closeColFilter(); return renderSheet(); }
    if (!e.target.closest("[data-ok]")) return;
    // 検索中に OK：検索に一致して選ばれている値だけを表示する（Excel と同じ）
    const q = cfPop.querySelector(".q").value.trim();
    const pick = new Set((q ? cfState.shown : cfState.values.map((x) => x[0])).filter((v) => cfState.checked.has(v)));
    if (!q && pick.size === cfState.values.length) colFilt.cols.delete(cfState.col);
    else colFilt.cols.set(cfState.col, pick);
    closeColFilter(); renderSheet();
  });
  cfPop.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeColFilter();
    if (e.key === "Enter" && e.target.classList.contains("q")) cfPop.querySelector("[data-ok]").click();
  });
  document.addEventListener("mousedown", (e) => { if (!cfPop.hidden && !cfPop.contains(e.target) && !e.target.closest("button.cf")) closeColFilter(); });
  $("colFilterClear").addEventListener("click", () => { if (colFilt) colFilt.cols.clear(); renderSheet(); });

  let renderToken = 0;
  function renderSheet() {
    const st = $("status");
    const s = display.find((x) => x.id === view.sheet);
    const errSrc = (comparing() ? sources.concat(planSources) : sources).filter((x) => x.error);
    $("sheetPath").textContent = s && s.path ? `apic.${s.path}${s.apic && s.apic.length ? `   APIC: ${s.apic[0]}` : ""}` : "";
    $("sheetPath").title = s && s.apic && s.apic.length > 1 ? T("APIC クラス：{c}（先頭が本体）", { c: s.apic.join(", ") }) : "";
    if (!sources.length) {
      $("out").innerHTML = `<div class="empty"><b>${T("NaC の YAML を読み込むと、ここにシートが表示されます")}</b>${T("左のエリアにファイルやフォルダをドロップするか、内容を貼り付けてください。")}</div>`;
      return setStatus(st, T("YAML を読み込んでください。"));
    }
    if (!s) {
      $("out").innerHTML = `<div class="empty"><b>${T("シートにできるデータがありません")}</b>${T("apic: 以下の構造か確認してください。")}</div>`;
      return setStatus(st, errSrc.length ? T("YAML の構文エラーがあるファイルを除いて処理しました（{n} 件）", { n: errSrc.length }) : T("{n} 行", { n: 0 }), errSrc.length ? "err" : "warn");
    }
    let rows = s.rows.map((r, i) => [r, i]);
    if (changedOnly()) rows = rows.filter(([r]) => r.ds);
    if (filterText) rows = rows.filter(([r]) => r.some((c) => c.v.toLowerCase().includes(filterText)));
    if (!colFilt || colFilt.sheet !== s.id) colFilt = { sheet: s.id, cols: new Map() };
    rows = rows.filter(([r]) => colPass(r, colFilt.cols));
    $("colFilterClear").hidden = !colFilt.cols.size;
    const token = ++renderToken;
    $("out").innerHTML = '<table class="grid"><thead><tr><th class="num">#</th>' + s.columns.map((c, j) => `<th>${esc(c.h)}${/ \(#\)$/.test(c.h) ? "" : `<button class="cf${colFilt.cols.has(j) ? " on" : ""}" data-cf="${j}" title="${esc(colFilt.cols.has(j) ? T("この列で絞り込み中（{n} 件の値）", { n: colFilt.cols.get(j).size }) : T("この列の値で絞り込む"))}" aria-label="${esc(T("この列の値で絞り込む"))}">▼</button>`}</th>`).join("") + "</tr></thead><tbody></tbody></table>";
    $("out").scrollTop = 0;
    const tbody = $("out").querySelector("tbody");
    const base = T("{title}：{shown}{rows} 行 × {cols} 列", { title: s.title, shown: filterText || changedOnly() || colFilt.cols.size ? `${rows.length} / ` : "", rows: s.rows.length, cols: s.columns.length }) +
      (s.diff ? "   " + T("変更：追加 {a}・変更 {c}・削除 {d}", { a: s.diff.add, c: s.diff.chg, d: s.diff.del }) + (s.onlyBefore ? T("（変更後には無いシート）") : "") : "") +
      (errSrc.length ? "\n" + T("構文エラーのファイルを除外しています（{files}）", { files: I.list(errSrc.map((x) => x.name)) }) : "") + (notes.length ? "\n" + notes.join("\n") : "");
    const kind = errSrc.length ? "err" : "ok";
    // defaults.nac.yaml の値が無ければ、青みの灰色の凡例は出さない
    const userLegend = sheets.some((x) => x.rows.some((r) => r.some((c) => c.d && c.src === "user" && !c.inh && !c.cond)));
    const inhLegend = sheets.some((x) => x.rows.some((r) => r.some((c) => c.d && (c.inh || c.cond))));
    const legend = () => st.insertAdjacentHTML("beforeend", `<span class="legend"><i>${T("灰色斜体")}</i> ＝ ${T("モジュールの既定値")}` +
      (userLegend ? `   <i class="u">${T("青みの灰色斜体")}</i> ＝ ${T("defaults.nac.yaml の値")}` : "") +
      (inhLegend ? `   <i class="i">${T("琥珀色斜体")}</i> ＝ ${T("別の要素の値が先に使われることがある既定値")}` : "") +
      (s.diff ? `   <span class="la">■ ${T("追加")}</span> <span class="lc">■ ${T("変更（上：変更前・下：変更後）")}</span> <span class="lr">■ ${T("削除")}</span>` : "") + "</span>");
    const refCols = refColsOf(s);
    const td = (c, row, j) => {
      if (c.child) return childTd(c, row);
      const cls = [c.d ? "d" : "", c.d && (c.inh || c.cond) ? "i" : c.d && c.src === "user" ? "u" : "", c.k ? "k" : "", c.s ? "s" : "", c.t ? "t" : "", c.prev !== undefined ? "chg" : ""].filter(Boolean).join(" ");
      let v = c.child ? `<a class="child" data-child="${esc(c.child)}">${esc(c.v)}</a>` : refCols.has(j) && !c.d && !c.s && !c.t ? refLinks(refCols.get(j), c.v, rowObject(s, row).tenant) : esc(c.v);
      // 変更したセル：変更前（取り消し線）と変更後を並べる
      if (c.prev !== undefined) v = `<span class="was">${c.prev === "" ? T("（なし）") : esc(c.prev)}</span><span class="now">${c.v === "" ? T("（なし）") : v}</span>`;
      const tip = c.prev !== undefined ? ` title="${esc(T("変更前：{a}\n変更後：{b}", { a: c.prev === "" ? T("（なし）") : c.prev, b: c.v === "" ? T("（なし）") : c.v }))}"`
        : c.d && (c.src === "user" || c.inh || c.cond) ? ` title="${esc([c.src === "user" ? T("既定値：defaults.nac.yaml") : ""].concat(defaultCautions(c)).filter(Boolean).join("\n"))}"` : "";
      return `<td${cls ? ` class="${cls}"` : ""}${tip}>${v}</td>`;
    };
    let i = 0;
    const step = () => {
      if (token !== renderToken) return; // 別のシートに切り替わったら中止
      const end = Math.min(i + CHUNK_ROWS, rows.length);
      let html = "";
      for (; i < end; i++) html += `<tr data-row="${rows[i][1]}"${rows[i][0].ds ? ` class="ds-${rows[i][0].ds}"` : ""}><td class="num">${rows[i][1] + 1}</td>` + rows[i][0].map((c, j) => td(c, rows[i][0], j)).join("") + "</tr>";
      tbody.insertAdjacentHTML("beforeend", html);
      if (i < rows.length) { setStatus(st, `${base}\n` + T("表示中… {i} / {n} 行", { i, n: rows.length }), kind); legend(); requestAnimationFrame(step); }
      else { setStatus(st, base, kind); legend(); }
    };
    step();
  }
  // ---------- 全シート検索：値・行の名前・列名の部分一致。結果から行へ移り、出どころも開く ----------
  const GS_MAX = 200;
  let gsHits = [], gsOn = 0, gsTimer = null;
  function globalSearch(q) {
    const out = []; let total = 0;
    q = q.toLowerCase();
    for (const s of display) {
      s.rows.forEach((r, ri) => {
        const ridHit = String(r.rid || "").toLowerCase().includes(q);
        let hitCol = -1;
        for (let ci = 0; ci < r.length; ci++) { const c = r[ci]; if (!s.columns[ci].ctx && !c.d && String(c.v).toLowerCase().includes(q)) { hitCol = ci; break; } }
        if (!ridHit && hitCol < 0) return;
        total++;
        if (out.length < GS_MAX) out.push({ sheet: s.id, title: s.title, row: ri, col: hitCol, label: String(r.rid || "").split("\u001f").join(" / "), colName: hitCol >= 0 ? s.columns[hitCol].h : "", value: hitCol >= 0 ? String(r[hitCol].v) : "" });
      });
    }
    return { hits: out, total };
  }
  const mark = (text, q) => { const t = String(text), i = t.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); };
  function renderGs() {
    const q = $("gsearch").value.trim(), box = $("gsRes");
    if (!q || !sources.length) { box.hidden = true; gsHits = []; return; }
    const { hits, total } = globalSearch(q);
    gsHits = hits; gsOn = 0;
    box.hidden = false;
    box.innerHTML = `<div class="hd">${total ? T("{n} 行", { n: total }) + (total > GS_MAX ? T("（先頭 {m} 行を表示）", { m: GS_MAX }) : "") + "   " + T("Enter で先頭へ／Esc で閉じる") : T("見つかりませんでした（既定値の列は対象外です）")}</div>` +
      hits.map((h, i) => `<a data-i="${i}"${i ? "" : ' class="on"'}><span class="sh">${esc(h.title)}</span><span class="rw">${mark(h.label, q)}</span><span class="cv">${h.colName ? `${esc(h.colName)} = ${mark(h.value, q)}` : T("（行の名前に一致）")}</span></a>`).join("");
  }
  function gotoHit(h) {
    if (!h) return;
    const s = display.find((x) => x.id === h.sheet); if (!s) return;
    view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = ""; colFilt = null;
    $("gsRes").hidden = true;
    refSel = { sheet: s.id, row: h.row, col: h.col >= 0 ? h.col : undefined };
    renderNav(); renderSheet(); renderRefPanel();
    // 大きいシートは分けて描画するので、行が現れるまで待つ
    let tries = 0;
    const find = () => { const tr = $("out").querySelector(`tr[data-row="${h.row}"]`); if (tr) { tr.scrollIntoView({ block: "center" }); renderSheetSel(); } else if (tries++ < 60) requestAnimationFrame(find); };
    find();
  }
  $("gsearch").addEventListener("input", () => { clearTimeout(gsTimer); gsTimer = setTimeout(renderGs, 200); });
  $("gsearch").addEventListener("focus", () => { if ($("gsearch").value.trim()) renderGs(); });
  $("gsearch").addEventListener("keydown", (e) => {
    const links = $("gsRes").querySelectorAll("a[data-i]");
    if (e.key === "Escape") { $("gsRes").hidden = true; return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!links.length) return; e.preventDefault();
      gsOn = (gsOn + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length;
      links.forEach((a, i) => a.classList.toggle("on", i === gsOn)); links[gsOn].scrollIntoView({ block: "nearest" }); return;
    }
    if (e.key === "Enter") { e.preventDefault(); gotoHit(gsHits[gsOn]); }
  });
  $("gsRes").addEventListener("mousedown", (e) => { const a = e.target.closest("a[data-i]"); if (a) { e.preventDefault(); gotoHit(gsHits[+a.dataset.i]); } });
  document.addEventListener("mousedown", (e) => { if (!e.target.closest(".gsearch")) $("gsRes").hidden = true; });

  // ---------- 行の詳細：参照先と影響範囲（この行を参照しているもの） ----------
  let refSel = null; // { sheet, row }
  function rowObject(s, r) {
    const parts = String(r.rid || "").split("\u001f");
    return { path: s.path, name: parts[parts.length - 1], tenant: s.path.startsWith("tenants") ? parts[0] : "" };
  }
  function renderRefPanel() {
    const p = $("refPanel");
    const s = display.find((x) => x.id === (refSel && refSel.sheet));
    if (!refSel || !s || !s.rows[refSel.row] || (s.kind !== "list" && refSel.col === undefined)) { p.hidden = true; return; }
    const r = s.rows[refSel.row], o = rowObject(s, r);
    const prov = refSel.col !== undefined ? provenanceHtml(s, r, refSel.col) : "";
    if (s.kind !== "list") {
      p.hidden = false;
      p.innerHTML = `<h3>${esc(T("{where}：{attr}", { where: s.title, attr: r.rid || "" }))}<button class="b icon x" data-close title="${T("閉じる")}">✕</button></h3>${prov}`;
      return;
    }
    const link = (path, name, tenant, text) => `<a data-goto="${esc(path)}" data-name="${esc(name)}" data-tenant="${esc(tenant || "")}">${esc(text || name)}</a>`;
    const tree = (nodes) => nodes.length ? "<ul>" + nodes.map((n) => `<li>${link(n.path, n.name, n.tenant, T("{where}：{attr}", { where: S.titleOf(n.path), attr: `${n.tenant && n.path !== "tenants" ? n.tenant + " / " : ""}${n.name}` }))}<span class="attr">${esc(n.attr)}</span>${tree(n.children)}</li>`).join("") + "</ul>" : "";
    const outs = Rf.referents(apic, model, o.path, o.name, o.tenant);
    const imp = Rf.impact(apic, model, o.path, o.name, o.tenant, 4);
    p.hidden = false;
    const none = `<div class="none">${T("なし（参照の表にある関係の範囲）")}</div>`;
    p.innerHTML = `<h3>${esc(T("{where}：{attr}", { where: s.title, attr: (o.tenant && o.path !== "tenants" ? o.tenant + " / " : "") + o.name }))}<button class="b icon x" data-close title="${T("閉じる")}">✕</button></h3>${prov}
      <h4>${T("参照先（この行が指しているもの）")}</h4>${outs.length ? "<ul>" + outs.map((x) => `<li>${esc(x.attr)}: ${link(x.to.join("|"), x.name, o.tenant, x.name)}</li>`).join("") + "</ul>" : none}
      <h4>${T("影響範囲（この行を参照しているもの・{n} 件）", { n: Rf.count(imp) })}</h4>${imp.length ? tree(imp) : none}
      <div class="none">${esc(T("参照の表（catalog/overrides.yaml）にある関係と、名前から推定したポリシーの関係だけを示しています。ほかにも参照しているものがある場合があります。"))}</div>`;
  }
  // 出どころ：その値を書いたファイルと行（複数あるときは上書きの順。最後が採用された値）
  // 既定値のセルの注意（AC-7-1 (c)）。Excel のメモ（src/xlsx.js）と同じ文
  const defaultCautions = (c) => [
    c.inh ? T("別の要素の値が先に使われることがあります：{from}", { from: T(c.inh) }) : "",
    c.cond ? T("使われるかは、タグで書かれた条件の値によります。") : ""].filter(Boolean);
  function provenanceHtml(s, r, col) {
    const c = s.columns[col]; if (!c) return "";
    const cell = r[col] || {};
    const head = `<h4>${esc(T("出どころ：{col} = {v}", { col: c.h, v: cell.v === "" ? T("（空）") : cell.v }))}</h4>`;
    const note = (s) => `<div class="none">${s}</div>`;
    if (c.ctx) return head + note(T("親の見出しの列です。親のシートの行で確認できます。"));
    if (r.ds === "del") return head + note(T("変更前のデータにだけある行です。"));
    if (cell.d) {
      // 既定値の出どころごとに言い分ける（AC-7-1）。同梱のカタログの値には、版の注意を添える。
      // 別の要素の値が先に使われる、または使われるかが分からない既定値には、その注意を続ける
      const caution = defaultCautions(cell).map((x) => note(esc(x))).join("");
      if (cell.src === "user") return head + note(esc(T("YAML に書かれていないため、defaults.nac.yaml の値を表示しています。"))) + caution;
      if (cell.src === "modfile") return head + note(esc(T("YAML に書かれていないため、読み込んだ nac-aci モジュールの defaults.yaml の既定値を表示しています。"))) + caution;
      const dNotice = defaultsNotice();
      return head + note(esc(T("YAML に書かれていないため、同梱のカタログ（nac-aci {v}）の既定値を表示しています。", { v: model.version }))) + (dNotice ? note(esc(dNotice)) : "") + caution;
    }
    // 比較中は表示用の行が作り直されているので、変更後のシートの同じ行から引く
    const afterSheet = sheets.find((x) => x.id === s.id) || s;
    const after = afterSheet.rows.find((x) => x.rid === r.rid) || r;
    // 行を示すかは S.provenanceLines が決める（秘密の値を含む行は示さない）
    const linesOf = (sh, row, srcList) => S.provenanceLines(sh, row, c.h, srcList, model, { mask: opts.mask !== false });
    const listHtml = (lst) => {
      if (!lst.length) return `<div class="none">${esc(T("出どころを特定できませんでした（件数の列・マージキー（<<）で入った値など）。"))}</div>`;
      const lineText = (x) => (x.text ? `<code>${esc(x.text)}</code>` : "");
      const hidden = lst.some((x) => x.hidden) ? `<div class="none">${esc(T("秘密の値を含むため、YAML の行は表示しません。"))}</div>` : "";
      return "<ul>" + lst.map((x, i) => `<li>${esc(x.source)}${x.line ? esc(T("：{n} 行目", { n: x.line })) : ""} ${lineText(x)}${lst.length > 1 ? (i === lst.length - 1 ? ` <b>${T("（採用）")}</b>` : ` <span class="attr">${T("上書きされた")}</span>`) : ""}</li>`).join("") + "</ul>" + hidden;
    };
    if (cell.prev === undefined) return head + listHtml(linesOf(afterSheet, after, comparing() ? planSources : sources));
    // 変更したセル：変更前（現在のデータ）と変更後（変更想定）を、それぞれの出どころと一緒に
    const bs = baseSheets.find((x) => x.id === s.id), br = bs && bs.rows.find((x) => x.rid === r.rid);
    const bIdx = bs ? bs.columns.findIndex((x) => x.h === c.h) : -1;
    const bCell = br && bIdx >= 0 ? br[bIdx] : null;
    const bList = br ? linesOf(bs, br, sources) : [];
    const show = (v) => (v === "" || v === undefined ? T("（なし）") : v);
    const dflt = `<div class="none">${T("既定値（YAML に書かれていない）")}</div>`;
    return `<h4>${esc(T("変更：{col}", { col: c.h }))}</h4><table class="cmpv">
      <tr><th>${T("変更前（現在）")}</th><td class="was">${esc(show(cell.prev))}</td><td>${bCell && bCell.d ? dflt : listHtml(bList)}</td></tr>
      <tr><th>${T("変更後（変更想定）")}</th><td class="now">${esc(show(cell.v))}</td><td>${cell.d ? dflt : listHtml(linesOf(afterSheet, after, planSources))}</td></tr>
    </table>`;
  }
  $("refPanel").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { refSel = null; renderRefPanel(); renderSheetSel(); return; }
    const a = e.target.closest("[data-goto]"); if (!a) return;
    if (!String(a.dataset.goto).split("|").some((id) => sheetById.has(id))) return toast(T("そのシートは表示中のデータにありません"));
    gotoObject(a.dataset.goto, a.dataset.name, a.dataset.tenant);
  });
  function renderSheetSel() {
    $("out").querySelectorAll("tr.sel").forEach((x) => x.classList.remove("sel"));
    if (refSel && refSel.sheet === view.sheet) { const tr = $("out").querySelector(`tr[data-row="${refSel.row}"]`); if (tr) tr.classList.add("sel"); }
  }
  // 件数のセルから子のシートへ移る（親の見出しで絞り込む）／行番号で詳細を開く
  $("out").addEventListener("click", (e) => {
    const cfb = e.target.closest("button.cf");
    if (cfb) { if (cfState && cfState.col === +cfb.dataset.cf && !cfPop.hidden) closeColFilter(); else openColFilter(cfb); return; }
    const ref = e.target.closest("a.ref[data-goto]");
    if (ref) { gotoObject(ref.dataset.goto, ref.dataset.name, ref.dataset.tenant); return; }
    const num = e.target.closest("td.num");
    if (num) { refSel = { sheet: view.sheet, row: +num.closest("tr").dataset.row }; renderRefPanel(); renderSheetSel(); return; }
    // データのセル：出どころ（と、その行の参照）を出す。件数のリンクは下の処理へ
    const cellTd = e.target.closest("td");
    if (cellTd && !e.target.closest("a.child") && cellTd.closest("tbody")) {
      const tr = cellTd.closest("tr");
      refSel = { sheet: view.sheet, row: +tr.dataset.row, col: cellTd.cellIndex - 1 };
      renderRefPanel(); renderSheetSel(); return;
    }
    const a = e.target.closest("[data-child]"); if (!a) return;
    const s = display.find((x) => x.id === view.sheet), child = display.find((x) => x.id === a.dataset.child);
    if (!s || !child) return;
    const row = s.rows[+a.closest("tr").dataset.row];
    const keyCell = row.find((c, j) => !s.columns[j].ctx && c.v !== "");
    view.tab = child.tab; view.group = ""; view.sheet = child.id;
    $("filter").value = filterText = keyCell ? keyCell.v.toLowerCase() : ""; colFilt = null;
    renderNav(); renderSheet();
  });

  $("copyTsv").addEventListener("click", async () => {
    const s = display.find((x) => x.id === view.sheet);
    if (!s || !s.rows.length) return toast(T("コピーするシートがありません"));
    const t = S.toTsv(s);
    try { await navigator.clipboard.writeText(t); toast(T("{title} をコピーしました（{n} 行）", { title: s.title, n: s.rows.length })); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); toast(ok ? T("コピーしました") : T("コピーできませんでした")); }
  });

  // ---------- 論理構成図 ----------
  const dg = store.get("diagram", { tenant: "", vrf: "", zoom: 0 }); // zoom 0 = 幅に合わせる
  const tenantNames = () => (Array.isArray(apic.tenants) ? apic.tenants.filter(N.isMap).map((t) => String(t.name)) : []);
  function renderDiagramControls() {
    const ts = tenantNames();
    if (!ts.includes(dg.tenant)) dg.tenant = ts[0] || "";
    $("dgTenant").innerHTML = ts.map((t) => `<option${t === dg.tenant ? " selected" : ""}>${esc(t)}</option>`).join("");
    const L = dg.tenant ? D.layoutTenant(apic, dg.tenant, {}) : null;
    const vs = L ? L.vrfs : [];
    if (dg.vrf && !vs.includes(dg.vrf)) dg.vrf = "";
    $("dgVrf").innerHTML = `<option value="">${T("すべて")}</option>` + vs.map((v) => `<option${v === dg.vrf ? " selected" : ""}>${esc(v)}</option>`).join("");
  }
  // 画面の配色をテーマから取る（Excel 用は D.LIGHT の白地）
  function themePalette() {
    const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim();
    return { bg: v("--panel"), ink: v("--strong"), sub: v("--muted"), line: v("--dim"), head: v("--muted"), vrf: v("--panel-2"), bd: v("--panel-2"), epg: v("--panel"),
      contract: v("--accent-bg"), l3out: v("--hover"), ext: v("--panel"), border: v("--line"), provider: v("--value"), consumer: v("--orange") || "#cb4b16", imported: v("--muted"), missing: v("--err-ink") };
  }
  let dgLayout = null;
  function renderDiagram() {
    const area = $("dgOutArea"), st = $("dgStatus");
    if (!dg.tenant) { area.innerHTML = ""; return setStatus(st, T("テナントのデータがありません。")); }
    dgLayout = D.layoutTenant(apic, dg.tenant, { vrf: dg.vrf });
    const mk = diffRes ? Df.diagramMarks(diffRes, dg.tenant) : null;
    area.innerHTML = D.renderSvg(dgLayout, themePalette(), { marks: mk ? mk.marks : null });
    applyZoom();
    const n = (k) => dgLayout.nodes.filter((x) => x.kind === k).length;
    setStatus(st, T("Tenant {t}{v}：VRF {vrf}・BD {bd}・EPG {epg}・Contract {con}・L3Out {l3}　箱をクリックするとシートの該当行へ移ります", { t: dg.tenant, v: dg.vrf ? ` / VRF ${dg.vrf}` : "", vrf: n("vrf"), bd: n("bd"), epg: n("epg"), con: n("contract"), l3: n("l3out") }) +
      (mk ? "\n" + T("比較：緑の枠＝追加、橙の枠＝変更") + (mk.removed.length ? T("／削除：{list}", { list: I.list(mk.removed.slice(0, 8)) }) + (mk.removed.length > 8 ? " " + T("ほか {n} 件", { n: mk.removed.length - 8 }) : "") : "") : ""), "ok");
    store.set("diagram", dg);
  }
  function applyZoom() {
    const svg = $("dgOutArea").querySelector("svg"); if (!svg || !dgLayout) return;
    const w = dg.zoom ? dgLayout.width * dg.zoom : Math.min(dgLayout.width, $("dgOutArea").clientWidth - 24);
    svg.style.width = w + "px"; svg.style.height = (dgLayout.height * w / dgLayout.width) + "px";
  }
  $("dgTenant").addEventListener("change", (e) => { dg.tenant = e.target.value; dg.vrf = ""; renderDiagramControls(); renderDiagram(); });
  $("dgVrf").addEventListener("change", (e) => { dg.vrf = e.target.value; renderDiagram(); });
  const curZoom = () => (dg.zoom || ($("dgOutArea").querySelector("svg") ? parseFloat($("dgOutArea").querySelector("svg").style.width) / dgLayout.width : 1));
  $("dgIn").addEventListener("click", () => { dg.zoom = Math.min(3, curZoom() * 1.25); applyZoom(); store.set("diagram", dg); });
  $("dgOut").addEventListener("click", () => { dg.zoom = Math.max(0.1, curZoom() / 1.25); applyZoom(); store.set("diagram", dg); });
  $("dgFit").addEventListener("click", () => { dg.zoom = 0; applyZoom(); store.set("diagram", dg); });
  window.addEventListener("resize", () => { if (!dg.zoom) applyZoom(); });
  $("dgSvg").addEventListener("click", () => {
    if (!dgLayout) return toast(T("保存する図がありません"));
    const svg = D.renderSvg(dgLayout, D.LIGHT);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a"); a.href = url; a.download = `logical_${dg.tenant}${dg.vrf ? "_" + dg.vrf : ""}.svg`.replace(/[\\/:*?"<>|]/g, "_");
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
  // 図の箱 → シートの該当行
  $("dgOutArea").addEventListener("click", (e) => {
    const g = e.target.closest(".node[data-path]"); if (!g) return;
    const s = sheets.find((x) => x.id === g.dataset.path); if (!s) return;
    view.tab = s.tab; view.group = ""; view.sheet = s.id;
    $("filter").value = filterText = g.dataset.key.toLowerCase();
    showTab("tabConvert"); renderNav(); renderSheet();
  });
  // SVG → PNG（Excel に貼るため）。Canvas の上限を超えないよう縮小する
  function svgToPng(svg, w, h) {
    const MAX = 16000, scale = Math.min(2, MAX / w, MAX / h);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve({ base64: c.toDataURL("image/png"), width: w, height: h });
      };
      img.onerror = () => reject(new Error(T("図を画像にできませんでした")));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }

  // ---------- ガイド ----------
  // YAML を読み込んでいないときは、同梱の架空データ（tests/fixtures/sample）でたどる
  let sampleApic = null;
  const sampleData = () => {
    if (!sampleApic) {
      const docs = (window.OMP_SAMPLE || []).flatMap((f) => N.parseYaml(f.text, jsyaml).map((doc) => ({ doc, source: f.name })));
      sampleApic = N.combine(docs).apic;
    }
    return sampleApic;
  };
  const gd = store.get("guide", { chapter: "access", step: 0, start: "" });
  let gdQuery = "";
  let gdBox = "";
  // apic: に何か書かれていれば、読み込んだデータを使う（tenants が無いデータでも）
  function guideApic() { return Object.keys(apic || {}).length ? { data: apic, sample: false } : { data: sampleData(), sample: true }; }
  function renderGuide() {
    const ch = G.CHAPTERS[gd.chapter] ? gd.chapter : (gd.chapter = "access");
    const def = G.CHAPTERS[ch];
    const { data, sample } = guideApic();
    $("gdChapters").innerHTML = Object.entries(G.CHAPTERS).map(([id, c]) => `<button class="b${id === ch ? " on" : ""}" data-ch="${id}">${esc(c.label)}</button>`).join("");
    $("gdSrc").innerHTML = sample ? T("<b>見本データ</b>で表示中") : T("読み込んだ YAML で表示中");
    const st = G.starts(data, ch);
    // 起点の検索：空白で区切った語をすべて含むもの（大文字小文字を区別しない）。数千件あるので表示は先頭だけ
    const MAX_HITS = 300;
    const terms = gdQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = terms.length ? st.filter((x) => { const l = x.label.toLowerCase(); return terms.every((t) => l.includes(t)); }) : st;
    if (!hits.some((x) => x.key === gd.start)) gd.start = hits.length ? hits[0].key : st.some((x) => x.key === gd.start) ? gd.start : st.length ? st[0].key : "";
    const shownHits = hits.slice(0, MAX_HITS);
    if (gd.start && !shownHits.some((x) => x.key === gd.start)) { const cur = st.find((x) => x.key === gd.start); if (cur) shownHits.unshift(cur); }
    $("gdStartLabel").textContent = T("起点：{s}", { s: def.start });
    $("gdStart").innerHTML = shownHits.map((x) => `<option value="${esc(x.key)}"${x.key === gd.start ? " selected" : ""}>${esc(x.label)}</option>`).join("") || `<option>${T("（データなし）")}</option>`;
    // 検索中は候補を数行見せて、そのまま選べるようにする
    if (terms.length && hits.length > 1) $("gdStart").size = Math.min(8, shownHits.length); else $("gdStart").removeAttribute("size");
    $("gdHits").textContent = terms.length ? (hits.length ? T("{n} 件一致", { n: hits.length }) + (hits.length > MAX_HITS ? T("（先頭 {m} 件を表示）", { m: MAX_HITS }) : "") : T("一致なし")) : T("{n} 件", { n: st.length });
    gd.step = Math.max(0, Math.min(gd.step, def.steps.length - 1));
    $("gdIntro").textContent = def.intro;
    // 見出しは全段、説明と YAML は選んでいる段だけ（一覧を短く保つため）
    $("gdSteps").innerHTML = def.steps.map((s, i) => `<li data-step="${i}" class="${i === gd.step ? "on" : i < gd.step ? "done" : ""}">
      <span class="n">${i + 1}</span><span class="h">${esc(s.head)}</span>
      ${i === gd.step ? `<p>${esc(s.text)}</p><code>${esc(s.yaml)}</code>` : ""}</li>`).join("");
    $("gdPos").textContent = `${gd.step + 1} / ${def.steps.length}`;
    const A = window.OMP.access, ud = sample ? null : lastDefaults;
    const ctx = { ports: A.portIndex(data, A.interfaceModes(data, model, ud)), autoPodProfiles: A.podProfilesAuto(data, model, ud) };
    const resolved = gd.start ? G.resolve(data, ch, gd.start, ctx) : null;
    $("gdArea").innerHTML = G.renderSvg(ch, gd.step, resolved);
    const of = (st) => (resolved ? Object.entries(resolved).filter(([, r]) => r.status === st).map(([k]) => def.boxes[k].title) : []);
    const miss = of("missing"), ng = of("ng");
    setStatus($("gdStatus"), T("{ch}：{boxes} を追加", { ch: def.label, boxes: I.list(def.steps[gd.step].show.map((k) => def.boxes[k].title)) }) +
      (miss.length ? "\n" + T("定義が見つからない（赤い点線）：{list}", { list: I.list(miss) }) : "") + (ng.length ? "\n" + T("条件を満たさない（赤い点線）：{list}", { list: I.list(ng) }) : ""), miss.length || ng.length ? "warn" : "ok");
    renderGuideInfo(resolved);
    store.set("guide", gd);
  }
  function renderGuideInfo(resolved) {
    const def = G.CHAPTERS[gd.chapter];
    const id = gdBox && def.boxes[gdBox] ? gdBox : def.steps[gd.step].show[0];
    const r = resolved && resolved[id];
    const b = Object.assign({}, def.boxes[id], (resolved && resolved[id + "_box"]) || {});
    const label = { ok: T("データにあり"), missing: T("参照しているが定義が見つからない"), ng: T("定義はあるが条件を満たさない"), unloaded: T("参照先のデータを読み込んでいない（別ファイルの可能性）"), absent: T("設定なし"), na: T("この起点では関係しない"), auto: T("NaC が自動で作成") };
    const sheet = b.sheet && sheets.find((x) => x.id === b.sheet);
    $("gdInfo").innerHTML = `<table>
      <tr><th>${T("オブジェクト")}</th><td>${esc(b.title)}</td></tr>
      <tr><th>APIC GUI</th><td>${esc(b.gui)}</td></tr>
      <tr><th>YAML</th><td>${esc(b.yaml)}</td></tr>
      <tr><th>${T("APIC クラス")}</th><td>${esc(model.apicClasses(b.sheet || "")[0] || "—")}</td></tr>
      <tr><th>${T("シート")}</th><td>${sheet ? `<a href="#" data-gsheet="${esc(sheet.id)}">${esc(sheet.title)}</a>` : b.sheet ? T("（データなし）") : "—"}</td></tr>
      ${r ? `<tr><th>${T("状態")}</th><td class="${r.status === "missing" || r.status === "ng" ? "miss" : ""}">${esc(label[r.status] || r.status)}${r.note ? esc(T("：{v}", { v: r.note })) : ""}</td></tr>
      <tr><th>${T("値")}</th><td>${r.items.map((it) => `${esc(it.label)}${it.lines.length ? `<br><span style="color:var(--muted)">${it.lines.map(esc).join("<br>")}</span>` : ""}`).join("<br>") || "—"}</td></tr>` : ""}
    </table>`;
  }
  $("gdChapters").addEventListener("click", (e) => { const b = e.target.closest("[data-ch]"); if (!b) return; gd.chapter = b.dataset.ch; gd.step = 0; gd.start = ""; gdBox = ""; gdQuery = $("gdSearch").value = ""; renderGuide(); });
  let gdSearchTimer;
  $("gdSearch").addEventListener("input", (e) => { clearTimeout(gdSearchTimer); gdSearchTimer = setTimeout(() => { gdQuery = e.target.value.trim(); renderGuide(); }, 200); });
  // ↓ キーで候補へ移る
  $("gdSearch").addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); $("gdStart").focus(); } });
  $("gdStart").addEventListener("change", (e) => { gd.start = e.target.value; renderGuide(); });
  $("gdSteps").addEventListener("click", (e) => { const li = e.target.closest("[data-step]"); if (!li) return; gd.step = +li.dataset.step; gdBox = ""; renderGuide(); });
  $("gdPrev").addEventListener("click", () => { gd.step--; gdBox = ""; renderGuide(); });
  $("gdNext").addEventListener("click", () => { gd.step++; gdBox = ""; renderGuide(); });
  $("gdAll").addEventListener("click", () => { gd.step = G.CHAPTERS[gd.chapter].steps.length - 1; gdBox = ""; renderGuide(); });
  $("gdArea").addEventListener("click", (e) => { const g = e.target.closest("[data-box]"); if (!g) return; gdBox = g.dataset.box; renderGuide(); });
  $("gdInfo").addEventListener("click", (e) => {
    const a = e.target.closest("[data-gsheet]"); if (!a) return; e.preventDefault();
    const s = sheets.find((x) => x.id === a.dataset.gsheet); if (!s) return;
    view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = ""; colFilt = null;
    showTab("tabConvert"); renderNav(); renderSheet();
  });

  function renderChecks() {
    const b = $("checkBadge");
    const ce = checks.filter((c) => c.level === "error").length, cw = checks.filter((c) => c.level === "warn").length;
    b.textContent = ce + cw; b.className = "badge" + (ce ? " err" : cw ? " warn" : "");
    const lv = { error: T("要修正"), warn: T("要確認"), info: T("情報") };
    // 比較中：変更で増えた明細に「新規」を付け、増えた指摘を先に開く。解消したものは最後にまとめる
    const cd = checksDiff;
    $("checksDiff").hidden = !cd;
    if (cd) $("checksDiff").innerHTML = T("この変更で <b>増えた指摘 {a} 件</b>・<b>解消した指摘 {r} 件</b>（変更前と比べて）", { a: cd.added, r: cd.removedCount });
    const list = cd ? cd.checks : checks;
    const newSet = (c) => new Set(c.newDetail || []);
    const body = list.map((c) => {
      const ns = newSet(c);
      const items = c.detail.slice(0, 1000).map((d) => `<li${ns.has(d) ? ` class="new" data-new="${T("新規")}"` : ""}>${esc(d)}</li>`).join("");
      const open = c.level === "error" || ns.size ? "open" : "";
      return `<details class="check ${c.level}" ${open}>
        <summary><span class="lv">${lv[c.level]}</span>${esc(c.title)}${ns.size ? T("（うち新規 {n} 件）", { n: ns.size }) : ""}</summary>
        ${c.detail.length ? "<ul>" + items + (c.detail.length > 1000 ? `<li>…${T("ほか {n} 件", { n: c.detail.length - 1000 })}</li>` : "") + "</ul>" : ""}
      </details>`;
    }).join("") + (cd && cd.resolved.length ? cd.resolved.map((r) => `<details class="check info resolved"><summary><span class="lv">${T("解消")}</span>${esc(I.count(r.title, r.detail.length))}</summary><ul>${r.detail.slice(0, 1000).map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>`).join("") : "");
    $("checks").innerHTML = body || `<div class="empty"><b>${sources.length ? T("指摘はありません") : T("確認事項はありません")}</b>${sources.length ? T("結合・キーの重複・参照切れ・Static Port（重複、VLAN Pool、AAEP）を確認しました。") : T("YAML を読み込むと、参照切れや Static Port の重複などを確認します。")}</div>`;
  }

  // ---------- 表紙・出力 ----------
  const today = new Date().toISOString().slice(0, 10);
  const book = store.get("book", null) || { doc: { font: "Meiryo UI", version: "1.0" }, revisions: [["1.0", today, T("初版作成"), ""]], exclude: [], includeChecks: false };
  const saveBook = () => store.set("book", book);

  function renderBook() {
    document.querySelectorAll("[data-doc]").forEach((el) => { el.value = book.doc[el.dataset.doc] || (el.tagName === "SELECT" ? el.options[0].value : ""); });
    $("revTable").tBodies[0].innerHTML = book.revisions.map((r, i) => `<tr>${r.map((v, j) => `<td><input type="${j === 1 ? "date" : "text"}" data-r="${i}" data-c="${j}" value="${esc(v || "")}"></td>`).join("")}<td><button class="b icon" data-revdel="${i}">✕</button></td></tr>`).join("");
    $("incChecks").checked = !!book.includeChecks;
    $("incDiagrams").checked = book.includeDiagrams !== false;
    $("optProtect").checked = book.protect !== false;
  }
  function renderOutTable() {
    let last = "";
    $("outTable").tBodies[0].innerHTML = sheets.map((s) => {
      const sec = `${s.tabLabel} › ${s.groupLabel}`;
      const head = sec !== last ? `<tr class="outgroup"><td colspan="3">${esc(sec)}</td></tr>` : "";
      last = sec;
      return head + `<tr><td><input type="checkbox" data-inc="${esc(s.id)}" ${book.exclude.includes(s.id) ? "" : "checked"}></td><td title="${esc(s.path ? "apic." + s.path : "")}">${esc(s.title)}</td><td>${T("{n} 行", { n: s.rows.length })}</td></tr>`;
    }).join("");
    $("maskNote").textContent = opts.mask === false ? T("⚠ 秘密の値を伏せない設定です。出力した Excel にパスワードや鍵がそのまま入ります。") : T("秘密の値（パスワード・鍵・SNMP コミュニティなど）は伏せ字で出力します。");
  }
  document.querySelectorAll("[data-doc]").forEach((el) => el.addEventListener("input", () => { book.doc[el.dataset.doc] = el.value; saveBook(); }));
  $("revTable").addEventListener("input", (e) => { const el = e.target; if (el.dataset.r !== undefined) { book.revisions[+el.dataset.r][+el.dataset.c] = el.value; saveBook(); } });
  $("revTable").addEventListener("click", (e) => { const b = e.target.closest("[data-revdel]"); if (b) { book.revisions.splice(+b.dataset.revdel, 1); saveBook(); renderBook(); } });
  $("revAdd").addEventListener("click", () => { book.revisions.push(["", today, "", book.doc.author || ""]); saveBook(); renderBook(); });
  $("outTable").addEventListener("change", (e) => {
    const id = e.target.dataset.inc; if (!id) return;
    book.exclude = book.exclude.filter((x) => x !== id).concat(e.target.checked ? [] : [id]); saveBook();
  });
  $("selAll").addEventListener("click", () => { book.exclude = []; saveBook(); renderOutTable(); });
  $("selNone").addEventListener("click", () => { book.exclude = sheets.map((s) => s.id); saveBook(); renderOutTable(); });
  $("incChecks").addEventListener("change", (e) => { book.includeChecks = e.target.checked; saveBook(); });
  $("incDiagrams").addEventListener("change", (e) => { book.includeDiagrams = e.target.checked; saveBook(); });
  $("optProtect").addEventListener("change", (e) => { book.protect = e.target.checked; saveBook(); });
  // 元データの識別子：結合順のファイル名と内容から SHA-256 を取り、先頭 12 桁を表紙とページ下部に残す
  async function sourceDigest(list) {
    const ok = list.filter((x) => !x.error);
    let tag = T("{n} ファイル", { n: ok.length });
    try {
      const enc = new TextEncoder();
      const buf = enc.encode(ok.map((x) => `${x.name}\u0000${x.text}\u0000`).join(""));
      const h = await crypto.subtle.digest("SHA-256", buf);
      tag += `／SHA-256 ${[...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12)}`;
    } catch (e) { /* file:// などで crypto.subtle が使えないときはファイル数だけ */ }
    return tag;
  }
  const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

  $("exportXlsx").addEventListener("click", async () => {
    const st = $("outStatus");
    const out = sheets.filter((s) => s.rows.length && !book.exclude.includes(s.id));
    if (!out.length) return setStatus(st, T("出力するシートがありません。YAML を読み込み、出力するシートを選んでください。"), "err");
    try {
      setStatus(st, T("Excel ファイルを作成しています…"));
      await new Promise((r) => setTimeout(r, 30)); // 状態表示を先に描画する
      const diagrams = [];
      if (book.includeDiagrams !== false) for (const t of tenantNames()) {
        const L = D.layoutTenant(apic, t, {});
        if (!L || !L.nodes.length) continue;
        const png = await svgToPng(D.renderSvg(L, D.LIGHT), L.width, L.height);
        diagrams.push({ tenant: t, ...png });
      }
      const wb = X.buildWorkbook(ExcelJS, { doc: book.doc, revisions: book.revisions, sheets: out, checks, includeChecks: book.includeChecks, legend: LEGEND(), legendUser: LEGEND_USER(), legendInherited: LEGEND_INHERITED(), diagrams, changes: diffRes ? diffRes.changes : null,
        protect: book.protect !== false,
        meta: { tool: `Oh My Params ${VERSION}`, catalog: model.version, defaultsNotice: defaultsNotice(), generated: stamp(), source: await sourceDigest(comparing() ? planSources : sources) } });
      const buf = await wb.xlsx.writeBuffer();
      const d = book.doc;
      const base = [d.docNo || d.title || T("ACI_パラメータシート"), d.version ? "v" + d.version : ""].filter(Boolean).join("_").replace(/[\\/:*?"<>|]/g, "_");
      const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a"); a.href = url; a.download = base + ".xlsx"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      const tr = wb.ompTruncated || [];
      setStatus(st, T("出力しました：{file}（{s} シート・{n} 行）", { file: `${base}.xlsx`, s: out.length, n: out.reduce((n, s) => n + s.rows.length, 0) }) +
        (tr.length ? "\n" + T("Excel の 1 セルの上限（32,767 文字）を超えたため切り詰めたセルがあります（{n} 件：{list}）。画面には全文が出ています。", { n: tr.length, list: I.list(tr.slice(0, 5)) + (tr.length > 5 ? "…" : "") }) : ""), tr.length ? "warn" : "ok");
    } catch (e) {
      setStatus(st, T("Excel 出力に失敗しました：{msg}", { msg: e.message || e }), "err");
    }
  });

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    document.querySelectorAll("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)));
    try { localStorage.setItem("nacs-theme", t); } catch (e) {}
  }
  document.querySelectorAll("[data-theme-set]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.themeSet)));
  applyTheme(document.documentElement.getAttribute("data-theme") || "dark");
  // テーマを変えたら図の配色も変える
  document.querySelectorAll("[data-theme-set]").forEach((b) => b.addEventListener("click", () => { if ($("tabDiagram").classList.contains("on")) renderDiagram(); }));

  // 言語を変えたら、静的な文言と、作り直す必要のある表示（シート名の一部・確認事項・ガイド・図）を更新する
  document.querySelectorAll("[data-lang-set]").forEach((b) => b.addEventListener("click", () => {
    I.setLang(b.dataset.langSet); store.set("lang", I.getLang());
    applyStatic(); parseAll(); renderBook(); rebuild();
    if ($("tabDiagram").classList.contains("on")) renderDiagram();
  }));

  renderBook();
  rebuild();
  if (params.has("demo")) {
    addSample(window.OMP_SAMPLE, "current");
    if (params.get("demo") === "compare") { $("optCompare").checked = true; addSample(window.OMP_SAMPLE_PLAN, "plan"); }
  }
  // テスト用（ブラウザのテストから状態を読む）
  window.OMP.app = { get sheets() { return sheets; }, get checks() { return checks; }, get sources() { return sources; }, get diagram() { return dgLayout; } };
})();
