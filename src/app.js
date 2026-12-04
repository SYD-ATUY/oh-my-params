/* 画面の処理。変換・確認・Excel 出力の本体は nac.js / sheets.js / checks.js / xlsx.js にある。 */
(function () {
  "use strict";
  const { nac: N, model: M, sheets: S, checks: K, xlsx: X, diagram: D, guide: G, diff: Df, refs: Rf } = window.OMP;
  const CATALOGS = window.OMP_CATALOGS || [];
  const OVERRIDES = window.OMP_OVERRIDES || {};
  const VERSION = window.OMP_VERSION || "dev";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // 全行を表示する。数千行を一度に描くと画面が固まるため、一定行ずつ次のフレームで描き足す。
  const CHUNK_ROWS = 400;
  const LEGEND = "YAML で省略された項目。NaC の既定値（defaults.nac.yaml を読み込んだ場合はその値）を表示しています。";

  const store = {
    get(k, f) { try { const v = localStorage.getItem("nacs-" + k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem("nacs-" + k, JSON.stringify(v)); } catch (e) { /* 保存できなくても動作は続ける */ } },
  };
  let toastTimer;
  const toast = (m) => { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2400); };
  const setStatus = (el, msg, kind) => { el.textContent = msg; el.className = "status" + (kind ? " " + kind : ""); };
  const setState = (kind, label) => { const h = $("hdrState"); h.textContent = label; h.className = "state" + (kind ? " " + kind : ""); };

  $("toolVersion").textContent = VERSION;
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
  $("optCatalog").addEventListener("change", (e) => {
    catalogIdx = +e.target.value; model = new M.Model(CATALOGS[catalogIdx], OVERRIDES); store.set("catalog", model.version); rebuild();
  });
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
    try {
      src.docs = N.parseYaml(src.text, jsyaml); src.error = null;
      const hasData = src.docs.some((d) => d && d.apic), hasDef = src.docs.some((d) => d && d.defaults);
      src.role = hasData && hasDef ? "data+defaults" : hasDef ? "defaults" : hasData ? "data" : "unknown";
    } catch (e) {
      src.docs = []; src.role = "error";
      src.error = "YAML の構文エラー：" + e.message + (e.where ? `（${e.where.line} 行目 ${e.where.column} 文字目）` : "");
    }
  }

  const isYaml = (n) => /\.ya?ml$/i.test(n);
  // items: [{ name, file }]。読み込みの終わる順ではなく、渡された順で並べる（結合順が結果を左右するため）
  // side: "current"（通常の入力＝現在）か "plan"（変更想定＝変更後）
  async function addFiles(items, side) {
    items = items.filter((x) => isYaml(x.name));
    if (!items.length) return toast("YAML ファイルがありませんでした");
    const list = side === "plan" ? planSources : sources;
    const read = await Promise.all(items.map((x) => x.file.text().then((text) => ({ name: x.name, text }), () => ({ name: x.name, error: true }))));
    for (const r of read) {
      if (r.error) { toast(`${r.name} を読み込めませんでした`); continue; }
      const src = { id: ++seq, name: r.name, text: r.text };
      parseSource(src);
      const i = list.findIndex((s) => !s.paste && s.name === r.name);
      if (i >= 0) list[i] = src; else list.push(src); // 同じパスは差し替え（位置は保つ）
    }
    rebuild();
  }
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
      const src = { id: ++seq, name: "（貼り付け）", text, paste: true };
      parseSource(src);
      if (i >= 0) sources[i] = src; else sources.push(src);
      rebuild();
    }, 300);
  });
  $("clearAll").addEventListener("click", () => { sources = []; $("paste").value = ""; rebuild(); });

  function renderSources() {
    $("sources").innerHTML = sourceList(sources);
    $("baseBox").hidden = !$("optCompare").checked;
    $("sourcesBase").innerHTML = sourceList(planSources);
  }
  function sourceList(list) {
    const roleLabel = { data: "data", defaults: "defaults", "data+defaults": "data+defaults", unknown: "対象外", error: "エラー" };
    return list.map((s, i) => `
      <div class="src ${s.role === "defaults" ? "defaults" : ""} ${s.error ? "error" : ""}">
        <span class="dot"></span><span class="ord">${i + 1}</span><span class="name" title="${esc(s.name)}">${esc(s.name)}</span>
        <span class="chip">${roleLabel[s.role]}</span>
        <span><button class="b icon" data-up="${s.id}" title="結合順を上げる" ${i ? "" : "disabled"}>▲</button><button class="b icon" data-rm="${s.id}" title="外す">✕</button></span>
        ${s.error ? `<span class="err">${esc(s.error)}</span>` : s.role === "unknown" ? `<span class="err">apic: も defaults: も含まれていません</span>` : ""}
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
  let display = [], diffRes = null, checksDiff = null, baseApic = null, baseSheets = [];
  const comparing = () => $("optCompare").checked && planSources.some((x) => !x.error);
  const view = store.get("view", { tab: "tenant", group: "", sheet: "" });
  let filterText = "";

  function rebuild() {
    renderSources();
    if (!model) { setState("err", "NO CATALOG"); return; }
    // 比較中は、変更想定（変更後）のデータを表示・Excel・図・ガイドの対象にし、現在のデータを変更前として比べる
    const afterSrc = comparing() ? planSources : sources;
    const docs = afterSrc.filter((s) => !s.error).flatMap((s) => s.docs.map((doc) => ({ doc, source: s.name })));
    const comb = N.combine(docs, (mp, item, i) => model.label(mp, item, i));
    apic = comb.apic; lastDefaults = comb.defaults;
    const built = S.buildSheets(comb.apic, model, comb.defaults, { mask: opts.mask !== false, defaultColumns: opts.defaults !== false });
    sheets = built.sheets.concat(S.auxSheets(comb.defaults, comb.other, { mask: opts.mask !== false }, model));
    checks = K.checkAll(comb.apic, model, comb.events, built.unknown, comb.defaults);
    notes = comb.otherKeys.length ? [`apic 以外の最上位キーは Other タブに出しています：${comb.otherKeys.join(", ")}`] : [];
    // 比較：現在（変更前）のデータでも同じ処理を行い、シートと確認事項を比べる
    diffRes = null; checksDiff = null; baseApic = null;
    if (comparing()) {
      const bdocs = sources.filter((s) => !s.error).flatMap((s) => s.docs.map((doc) => ({ doc, source: s.name })));
      const bc = N.combine(bdocs, (mp, item, i) => model.label(mp, item, i));
      baseApic = bc.apic;
      const bb = S.buildSheets(bc.apic, model, bc.defaults, { mask: opts.mask !== false, defaultColumns: opts.defaults !== false });
      const bSheets = baseSheets = bb.sheets.concat(S.auxSheets(bc.defaults, bc.other, { mask: opts.mask !== false }, model));
      diffRes = Df.diffSheets(bSheets, sheets);
      checksDiff = Df.diffChecks(K.checkAll(bc.apic, model, bc.events, bb.unknown, bc.defaults), checks);
    }
    display = diffRes ? diffRes.sheets : sheets;
    const nChanges = diffRes ? diffRes.changes.length : 0;
    $("hdrCompare").hidden = !diffRes;
    if (diffRes) $("hdrCompare").textContent = `比較中：変更 ${Object.values(diffRes.summary).reduce((n, x) => n + x.add + x.chg + x.del, 0)} 行`;
    $("changedOnlyBox").hidden = !diffRes;
    const total = sheets.reduce((n, s) => n + s.rows.length, 0);
    $("hdrFiles").textContent = `${afterSrc.length} files`;
    $("hdrRows").textContent = `${total} rows`;
    $("hdrCatalog").textContent = `nac-aci ${model.version}`;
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
    $("groupbar").innerHTML = t ? [`<button data-group="" class="${view.group ? "" : "on"}">すべて<b>${t.n}</b></button>`]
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
    $("toggleSheets").textContent = closed ? "▸ シート一覧" : "▾ シート一覧";
    $("toggleSheets").setAttribute("aria-expanded", String(!closed));
  }
  $("optChangedOnly").addEventListener("change", () => { renderNav(); renderSheet(); });
  $("toggleSheets").addEventListener("click", () => { view.collapsed = !view.collapsed; store.set("view", view); applySheetPick(); });
  $("sheetSelect").addEventListener("change", (e) => {
    const s = display.find((x) => x.id === e.target.value); if (!s) return;
    view.sheet = s.id; if (view.group && view.group !== s.group) view.group = "";
    $("filter").value = filterText = ""; renderNav(); renderSheet();
  });
  $("sheetbar").addEventListener("click", (e) => { const b = e.target.closest("[data-sheet]"); if (!b) return; view.sheet = b.dataset.sheet; refSel = null; renderRefPanel(); $("filter").value = filterText = ""; renderNav(); renderSheet(); });
  let filterTimer;
  $("filter").addEventListener("input", (e) => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { filterText = e.target.value.trim().toLowerCase(); renderSheet(); }, 150); });

  let renderToken = 0;
  function renderSheet() {
    const st = $("status");
    const s = display.find((x) => x.id === view.sheet);
    const errSrc = (comparing() ? sources.concat(planSources) : sources).filter((x) => x.error);
    $("sheetPath").textContent = s && s.path ? `apic.${s.path}${s.apic && s.apic.length ? `　APIC: ${s.apic[0]}` : ""}` : "";
    $("sheetPath").title = s && s.apic && s.apic.length > 1 ? `APIC クラス：${s.apic.join(", ")}（先頭が本体）` : "";
    if (!sources.length) {
      $("out").innerHTML = '<div class="empty"><b>NaC の YAML を読み込むと、ここにシートが表示されます</b>左のエリアにファイルやフォルダをドロップするか、内容を貼り付けてください。</div>';
      return setStatus(st, "YAML を読み込んでください。");
    }
    if (!s) {
      $("out").innerHTML = '<div class="empty"><b>シートにできるデータがありません</b><code>apic:</code> 以下の構造か確認してください。</div>';
      return setStatus(st, errSrc.length ? `YAML の構文エラーがあるファイルを除いて処理しました（${errSrc.length} 件）` : "0 行", errSrc.length ? "err" : "warn");
    }
    let rows = s.rows.map((r, i) => [r, i]);
    if (changedOnly()) rows = rows.filter(([r]) => r.ds);
    if (filterText) rows = rows.filter(([r]) => r.some((c) => c.v.toLowerCase().includes(filterText)));
    const token = ++renderToken;
    $("out").innerHTML = '<table class="grid"><thead><tr><th class="num">#</th>' + s.columns.map((c) => `<th>${esc(c.h)}</th>`).join("") + "</tr></thead><tbody></tbody></table>";
    $("out").scrollTop = 0;
    const tbody = $("out").querySelector("tbody");
    const base = `${s.title}：${filterText || changedOnly() ? `${rows.length} / ` : ""}${s.rows.length} 行 × ${s.columns.length} 列` +
      (s.diff ? `　変更：追加 ${s.diff.add}・変更 ${s.diff.chg}・削除 ${s.diff.del}${s.onlyBefore ? "（変更後には無いシート）" : ""}` : "") +
      (errSrc.length ? `\n構文エラーのファイルを除外しています（${errSrc.map((x) => x.name).join("、")}）` : "") + (notes.length ? "\n" + notes.join("\n") : "");
    const kind = errSrc.length ? "err" : "ok";
    const legend = () => st.insertAdjacentHTML("beforeend", '<span class="legend"><i>灰色斜体</i> ＝ 既定値' +
      (s.diff ? '　<span class="la">■ 追加</span> <span class="lc">■ 変更（上：変更前・下：変更後）</span> <span class="lr">■ 削除</span>' : "") + "</span>");
    const td = (c) => {
      const cls = [c.d ? "d" : "", c.k ? "k" : "", c.s ? "s" : "", c.t ? "t" : "", c.prev !== undefined ? "chg" : ""].filter(Boolean).join(" ");
      let v = c.child ? `<a class="child" data-child="${esc(c.child)}">${esc(c.v)}</a>` : esc(c.v);
      // 変更したセル：変更前（取り消し線）と変更後を並べる
      if (c.prev !== undefined) v = `<span class="was">${c.prev === "" ? "（なし）" : esc(c.prev)}</span><span class="now">${c.v === "" ? "（なし）" : v}</span>`;
      const tip = c.prev !== undefined ? ` title="${esc(`変更前：${c.prev === "" ? "（なし）" : c.prev}\n変更後：${c.v === "" ? "（なし）" : c.v}`)}"` : "";
      return `<td${cls ? ` class="${cls}"` : ""}${tip}>${v}</td>`;
    };
    let i = 0;
    const step = () => {
      if (token !== renderToken) return; // 別のシートに切り替わったら中止
      const end = Math.min(i + CHUNK_ROWS, rows.length);
      let html = "";
      for (; i < end; i++) html += `<tr data-row="${rows[i][1]}"${rows[i][0].ds ? ` class="ds-${rows[i][0].ds}"` : ""}><td class="num">${rows[i][1] + 1}</td>` + rows[i][0].map(td).join("") + "</tr>";
      tbody.insertAdjacentHTML("beforeend", html);
      if (i < rows.length) { setStatus(st, `${base}\n表示中… ${i} / ${rows.length} 行`, kind); legend(); requestAnimationFrame(step); }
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
    box.innerHTML = `<div class="hd">${total ? `${total} 行${total > GS_MAX ? `（先頭 ${GS_MAX} 行を表示）` : ""}　Enter で先頭へ／Esc で閉じる` : "見つかりませんでした（既定値の列は対象外です）"}</div>` +
      hits.map((h, i) => `<a data-i="${i}"${i ? "" : ' class="on"'}><span class="sh">${esc(h.title)}</span><span class="rw">${mark(h.label, q)}</span><span class="cv">${h.colName ? `${esc(h.colName)} = ${mark(h.value, q)}` : "（行の名前に一致）"}</span></a>`).join("");
  }
  function gotoHit(h) {
    if (!h) return;
    const s = display.find((x) => x.id === h.sheet); if (!s) return;
    view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = "";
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
      p.innerHTML = `<h3>${esc(s.title)}：${esc(r.rid || "")}<button class="b icon x" data-close title="閉じる">✕</button></h3>${prov}`;
      return;
    }
    const link = (path, name, tenant, text) => `<a data-goto="${esc(path)}" data-name="${esc(name)}" data-tenant="${esc(tenant || "")}">${esc(text || name)}</a>`;
    const tree = (nodes) => nodes.length ? "<ul>" + nodes.map((n) => `<li>${link(n.path, n.name, n.tenant, `${S.titleOf(n.path)}：${n.tenant && n.path !== "tenants" ? n.tenant + " / " : ""}${n.name}`)}<span class="attr">${esc(n.attr)}</span>${tree(n.children)}</li>`).join("") + "</ul>" : "";
    const outs = Rf.referents(apic, model, o.path, o.name, o.tenant);
    const imp = Rf.impact(apic, model, o.path, o.name, o.tenant, 4);
    p.hidden = false;
    p.innerHTML = `<h3>${esc(s.title)}：${esc(o.tenant && o.path !== "tenants" ? o.tenant + " / " : "")}${esc(o.name)}<button class="b icon x" data-close title="閉じる">✕</button></h3>${prov}
      <h4>参照先（この行が指しているもの）</h4>${outs.length ? "<ul>" + outs.map((x) => `<li>${esc(x.attr)}：${link(x.to[0], x.name, o.tenant, x.name)}</li>`).join("") + "</ul>" : '<div class="none">なし（参照の表にある関係の範囲）</div>'}
      <h4>影響範囲（この行を参照しているもの・${Rf.count(imp)} 件）</h4>${imp.length ? tree(imp) : '<div class="none">なし（参照の表にある関係の範囲）</div>'}`;
  }
  // 出どころ：その値を書いたファイルと行（複数あるときは上書きの順。最後が採用された値）
  function provenanceHtml(s, r, col) {
    const c = s.columns[col]; if (!c) return "";
    const cell = r[col] || {};
    const head = `<h4>出どころ：${esc(c.h)} = ${esc(cell.v === "" ? "（空）" : cell.v)}</h4>`;
    if (c.ctx) return head + '<div class="none">親の見出しの列です。親のシートの行で確認できます。</div>';
    if (r.ds === "del") return head + '<div class="none">変更前のデータにだけある行です。</div>';
    if (cell.d) return head + '<div class="none">YAML に書かれていないため、既定値を表示しています（defaults.nac.yaml またはデータモデルの既定値）。</div>';
    // 比較中は表示用の行が作り直されているので、変更後のシートの同じ行から引く
    const after = (sheets.find((x) => x.id === s.id) || { rows: [] }).rows.find((x) => x.rid === r.rid) || r;
    const list = S.originOfCell(after, c.h);
    const listHtml = (lst, srcList) => {
      if (!lst.length) return '<div class="none">出どころを特定できませんでした（件数の列・マージキー（&lt;&lt;）で入った値など）。</div>';
      const lineText = (src, line) => { const f = srcList.find((x) => x.name === src); const t = f && line ? String(f.text).split(/\r?\n/)[line - 1] : ""; return t ? `<code>${esc(t.trim().slice(0, 120))}</code>` : ""; };
      return "<ul>" + lst.map((x, i) => `<li>${esc(x.source)}${x.line ? `：${x.line} 行目` : ""} ${lineText(x.source, x.line)}${lst.length > 1 ? (i === lst.length - 1 ? ' <b>（採用）</b>' : ' <span class="attr">上書きされた</span>') : ""}</li>`).join("") + "</ul>";
    };
    if (cell.prev === undefined) return head + listHtml(list, comparing() ? planSources : sources);
    // 変更したセル：変更前（現在のデータ）と変更後（変更想定）を、それぞれの出どころと一緒に
    const bs = baseSheets.find((x) => x.id === s.id), br = bs && bs.rows.find((x) => x.rid === r.rid);
    const bIdx = bs ? bs.columns.findIndex((x) => x.h === c.h) : -1;
    const bCell = br && bIdx >= 0 ? br[bIdx] : null;
    const bList = br ? S.originOfCell(br, c.h) : [];
    const show = (v) => (v === "" || v === undefined ? "（なし）" : v);
    return `<h4>変更：${esc(c.h)}</h4><table class="cmpv">
      <tr><th>変更前（現在）</th><td class="was">${esc(show(cell.prev))}</td><td>${bCell && bCell.d ? '<div class="none">既定値（YAML に書かれていない）</div>' : listHtml(bList, sources)}</td></tr>
      <tr><th>変更後（変更想定）</th><td class="now">${esc(show(cell.v))}</td><td>${cell.d ? '<div class="none">既定値（YAML に書かれていない）</div>' : listHtml(list, planSources)}</td></tr>
    </table>`;
  }
  $("refPanel").addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { refSel = null; renderRefPanel(); renderSheetSel(); return; }
    const a = e.target.closest("[data-goto]"); if (!a) return;
    const s = display.find((x) => x.id === a.dataset.goto); if (!s) return toast("そのシートは表示中のデータにありません");
    // 移動先の行を探して選択する（見出しが一致する行）
    const idx = s.rows.findIndex((r) => { const o = rowObject(s, r); return o.name === a.dataset.name && (!a.dataset.tenant || o.tenant === a.dataset.tenant || s.path === "tenants"); });
    view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = "";
    refSel = idx >= 0 ? { sheet: s.id, row: idx } : null;
    renderNav(); renderSheet(); renderRefPanel();
    if (idx >= 0) setTimeout(() => { const tr = $("out").querySelector(`tr[data-row="${idx}"]`); if (tr) tr.scrollIntoView({ block: "center" }); renderSheetSel(); }, 60);
  });
  function renderSheetSel() {
    $("out").querySelectorAll("tr.sel").forEach((x) => x.classList.remove("sel"));
    if (refSel && refSel.sheet === view.sheet) { const tr = $("out").querySelector(`tr[data-row="${refSel.row}"]`); if (tr) tr.classList.add("sel"); }
  }
  // 件数のセルから子のシートへ移る（親の見出しで絞り込む）／行番号で詳細を開く
  $("out").addEventListener("click", (e) => {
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
    $("filter").value = filterText = keyCell ? keyCell.v.toLowerCase() : "";
    renderNav(); renderSheet();
  });

  $("copyTsv").addEventListener("click", async () => {
    const s = display.find((x) => x.id === view.sheet);
    if (!s || !s.rows.length) return toast("コピーするシートがありません");
    const t = S.toTsv(s);
    try { await navigator.clipboard.writeText(t); toast(`${s.title} をコピーしました（${s.rows.length} 行）`); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); toast(ok ? "コピーしました" : "コピーできませんでした"); }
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
    $("dgVrf").innerHTML = `<option value="">すべて</option>` + vs.map((v) => `<option${v === dg.vrf ? " selected" : ""}>${esc(v)}</option>`).join("");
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
    if (!dg.tenant) { area.innerHTML = ""; return setStatus(st, "テナントのデータがありません。"); }
    dgLayout = D.layoutTenant(apic, dg.tenant, { vrf: dg.vrf });
    const mk = diffRes ? Df.diagramMarks(diffRes, dg.tenant) : null;
    area.innerHTML = D.renderSvg(dgLayout, themePalette(), { marks: mk ? mk.marks : null });
    applyZoom();
    const n = (k) => dgLayout.nodes.filter((x) => x.kind === k).length;
    setStatus(st, `Tenant ${dg.tenant}${dg.vrf ? ` / VRF ${dg.vrf}` : ""}：VRF ${n("vrf")}・BD ${n("bd")}・EPG ${n("epg")}・Contract ${n("contract")}・L3Out ${n("l3out")}　箱をクリックするとシートの該当行へ移ります` +
      (mk ? `\n比較：緑の枠＝追加、橙の枠＝変更${mk.removed.length ? `／削除：${mk.removed.slice(0, 8).join("、")}${mk.removed.length > 8 ? ` ほか ${mk.removed.length - 8} 件` : ""}` : ""}` : ""), "ok");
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
    if (!dgLayout) return toast("保存する図がありません");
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
      img.onerror = () => reject(new Error("図を画像にできませんでした"));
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
    $("gdSrc").innerHTML = sample ? "<b>見本データ</b>で表示中" : "読み込んだ YAML で表示中";
    const st = G.starts(data, ch);
    // 起点の検索：空白で区切った語をすべて含むもの（大文字小文字を区別しない）。数千件あるので表示は先頭だけ
    const MAX_HITS = 300;
    const terms = gdQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = terms.length ? st.filter((x) => { const l = x.label.toLowerCase(); return terms.every((t) => l.includes(t)); }) : st;
    if (!hits.some((x) => x.key === gd.start)) gd.start = hits.length ? hits[0].key : st.some((x) => x.key === gd.start) ? gd.start : st.length ? st[0].key : "";
    const shownHits = hits.slice(0, MAX_HITS);
    if (gd.start && !shownHits.some((x) => x.key === gd.start)) { const cur = st.find((x) => x.key === gd.start); if (cur) shownHits.unshift(cur); }
    $("gdStartLabel").textContent = `起点：${def.start}`;
    $("gdStart").innerHTML = shownHits.map((x) => `<option value="${esc(x.key)}"${x.key === gd.start ? " selected" : ""}>${esc(x.label)}</option>`).join("") || "<option>（データなし）</option>";
    // 検索中は候補を数行見せて、そのまま選べるようにする
    if (terms.length && hits.length > 1) $("gdStart").size = Math.min(8, shownHits.length); else $("gdStart").removeAttribute("size");
    $("gdHits").textContent = terms.length ? (hits.length ? `${hits.length} 件一致${hits.length > MAX_HITS ? `（先頭 ${MAX_HITS} 件を表示）` : ""}` : "一致なし") : `${st.length} 件`;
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
    setStatus($("gdStatus"), `${def.label}：${def.steps[gd.step].show.map((k) => def.boxes[k].title).join("、")} を追加` +
      (miss.length ? `\n定義が見つからない（赤い点線）：${miss.join("、")}` : "") + (ng.length ? `\n条件を満たさない（赤い点線）：${ng.join("、")}` : ""), miss.length || ng.length ? "warn" : "ok");
    renderGuideInfo(resolved);
    store.set("guide", gd);
  }
  function renderGuideInfo(resolved) {
    const def = G.CHAPTERS[gd.chapter];
    const id = gdBox && def.boxes[gdBox] ? gdBox : def.steps[gd.step].show[0];
    const r = resolved && resolved[id];
    const b = Object.assign({}, def.boxes[id], (resolved && resolved[id + "_box"]) || {});
    const label = { ok: "データにあり", missing: "参照しているが定義が見つからない", ng: "定義はあるが条件を満たさない", unloaded: "参照先のデータを読み込んでいない（別ファイルの可能性）", absent: "設定なし", na: "この起点では関係しない", auto: "NaC が自動で作成" };
    const sheet = b.sheet && sheets.find((x) => x.id === b.sheet);
    $("gdInfo").innerHTML = `<table>
      <tr><th>オブジェクト</th><td>${esc(b.title)}</td></tr>
      <tr><th>APIC GUI</th><td>${esc(b.gui)}</td></tr>
      <tr><th>YAML</th><td>${esc(b.yaml)}</td></tr>
      <tr><th>APIC クラス</th><td>${esc(model.apicClasses(b.sheet || "")[0] || "—")}</td></tr>
      <tr><th>シート</th><td>${sheet ? `<a href="#" data-gsheet="${esc(sheet.id)}">${esc(sheet.title)}</a>` : b.sheet ? "（データなし）" : "—"}</td></tr>
      ${r ? `<tr><th>状態</th><td class="${r.status === "missing" || r.status === "ng" ? "miss" : ""}">${esc(label[r.status] || r.status)}${r.note ? `：${esc(r.note)}` : ""}</td></tr>
      <tr><th>値</th><td>${r.items.map((it) => `${esc(it.label)}${it.lines.length ? `<br><span style="color:var(--muted)">${it.lines.map(esc).join("<br>")}</span>` : ""}`).join("<br>") || "—"}</td></tr>` : ""}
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
    view.tab = s.tab; view.group = ""; view.sheet = s.id; $("filter").value = filterText = "";
    showTab("tabConvert"); renderNav(); renderSheet();
  });

  function renderChecks() {
    const b = $("checkBadge");
    const ce = checks.filter((c) => c.level === "error").length, cw = checks.filter((c) => c.level === "warn").length;
    b.textContent = ce + cw; b.className = "badge" + (ce ? " err" : cw ? " warn" : "");
    const lv = { error: "要修正", warn: "要確認", info: "情報" };
    // 比較中：変更で増えた明細に「新規」を付け、増えた指摘を先に開く。解消したものは最後にまとめる
    const cd = checksDiff;
    $("checksDiff").hidden = !cd;
    if (cd) $("checksDiff").innerHTML = `この変更で <b>増えた指摘 ${cd.added} 件</b>・<b>解消した指摘 ${cd.removedCount} 件</b>（変更前と比べて）`;
    const list = cd ? cd.checks : checks;
    const newSet = (c) => new Set(c.newDetail || []);
    const body = list.map((c) => {
      const ns = newSet(c);
      const items = c.detail.slice(0, 1000).map((d) => `<li${ns.has(d) ? ' class="new"' : ""}>${esc(d)}</li>`).join("");
      const open = c.level === "error" || ns.size ? "open" : "";
      return `<details class="check ${c.level}" ${open}>
        <summary><span class="lv">${lv[c.level]}</span>${esc(c.title)}${ns.size ? `（うち新規 ${ns.size} 件）` : ""}</summary>
        ${c.detail.length ? "<ul>" + items + (c.detail.length > 1000 ? `<li>…ほか ${c.detail.length - 1000} 件</li>` : "") + "</ul>" : ""}
      </details>`;
    }).join("") + (cd && cd.resolved.length ? cd.resolved.map((r) => `<details class="check info resolved"><summary><span class="lv">解消</span>${esc(r.title)}（${r.detail.length} 件）</summary><ul>${r.detail.slice(0, 1000).map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>`).join("") : "");
    $("checks").innerHTML = body || `<div class="empty"><b>${sources.length ? "指摘はありません" : "確認事項はありません"}</b>${sources.length ? "結合・キーの重複・参照切れ・Static Port（重複、VLAN Pool、AAEP）を確認しました。" : "YAML を読み込むと、参照切れや Static Port の重複などを確認します。"}</div>`;
  }

  // ---------- 表紙・出力 ----------
  const today = new Date().toISOString().slice(0, 10);
  const book = store.get("book", null) || { doc: { font: "Meiryo UI", version: "1.0" }, revisions: [["1.0", today, "初版作成", ""]], exclude: [], includeChecks: false };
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
      return head + `<tr><td><input type="checkbox" data-inc="${esc(s.id)}" ${book.exclude.includes(s.id) ? "" : "checked"}></td><td title="${esc(s.path ? "apic." + s.path : "")}">${esc(s.title)}</td><td>${s.rows.length} 行</td></tr>`;
    }).join("");
    $("maskNote").textContent = opts.mask === false ? "⚠ 秘密の値を伏せない設定です。出力した Excel にパスワードや鍵がそのまま入ります。" : "秘密の値（パスワード・鍵・SNMP コミュニティなど）は伏せ字で出力します。";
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
    let tag = `${ok.length} ファイル`;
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
    if (!out.length) return setStatus(st, "出力するシートがありません。YAML を読み込み、出力するシートを選んでください。", "err");
    try {
      setStatus(st, "Excel ファイルを作成しています…");
      await new Promise((r) => setTimeout(r, 30)); // 状態表示を先に描画する
      const diagrams = [];
      if (book.includeDiagrams !== false) for (const t of tenantNames()) {
        const L = D.layoutTenant(apic, t, {});
        if (!L || !L.nodes.length) continue;
        const png = await svgToPng(D.renderSvg(L, D.LIGHT), L.width, L.height);
        diagrams.push({ tenant: t, ...png });
      }
      const wb = X.buildWorkbook(ExcelJS, { doc: book.doc, revisions: book.revisions, sheets: out, checks, includeChecks: book.includeChecks, legend: LEGEND, diagrams, changes: diffRes ? diffRes.changes : null,
        protect: book.protect !== false,
        meta: { tool: `Oh My Params for NaC-ACI ${VERSION}`, catalog: model.version, generated: stamp(), source: await sourceDigest(comparing() ? planSources : sources) } });
      const buf = await wb.xlsx.writeBuffer();
      const d = book.doc;
      const base = [d.docNo || d.title || "ACI_パラメータシート", d.version ? "v" + d.version : ""].filter(Boolean).join("_").replace(/[\\/:*?"<>|]/g, "_");
      const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a"); a.href = url; a.download = base + ".xlsx"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      const tr = wb.ompTruncated || [];
      setStatus(st, `出力しました：${base}.xlsx（${out.length} シート・${out.reduce((n, s) => n + s.rows.length, 0)} 行）` +
        (tr.length ? `\nExcel の 1 セルの上限（32,767 文字）を超えたため切り詰めたセルがあります（${tr.length} 件：${tr.slice(0, 5).join("、")}${tr.length > 5 ? " ほか" : ""}）。画面には全文が出ています。` : ""), tr.length ? "warn" : "ok");
    } catch (e) {
      setStatus(st, "Excel 出力に失敗しました：" + (e.message || e), "err");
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

  renderBook();
  rebuild();
  // テスト用（ブラウザのテストから状態を読む）
  window.OMP.app = { get sheets() { return sheets; }, get checks() { return checks; }, get sources() { return sources; }, get diagram() { return dgLayout; } };
})();
