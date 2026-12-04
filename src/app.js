/* 画面の処理。変換・確認・Excel 出力の本体は nac.js / sheets.js / checks.js / xlsx.js にある。 */
(function () {
  "use strict";
  const { nac: N, model: M, sheets: S, checks: K, xlsx: X } = window.OMP;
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
  document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.id === b.dataset.tab));
  }));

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
  async function addFiles(items) {
    items = items.filter((x) => isYaml(x.name));
    if (!items.length) return toast("YAML ファイルがありませんでした");
    const read = await Promise.all(items.map((x) => x.file.text().then((text) => ({ name: x.name, text }), () => ({ name: x.name, error: true }))));
    for (const r of read) {
      if (r.error) { toast(`${r.name} を読み込めませんでした`); continue; }
      const src = { id: ++seq, name: r.name, text: r.text };
      parseSource(src);
      const i = sources.findIndex((s) => !s.paste && s.name === r.name);
      if (i >= 0) sources[i] = src; else sources.push(src); // 同じパスは差し替え（位置は保つ）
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
  async function onDrop(e) {
    e.preventDefault();
    const dt = e.dataTransfer;
    const entries = dt.items ? [...dt.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean) : [];
    if (entries.some((x) => x.isDirectory)) {
      const files = await entriesToFiles(entries);
      files.sort((a, b) => a.name.localeCompare(b.name));
      return addFiles(files);
    }
    addFiles([...dt.files].map((f) => ({ name: f.name, file: f })));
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
  document.addEventListener("drop", (e) => { if (!drop.contains(e.target)) onDrop(e); });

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
    const roleLabel = { data: "data", defaults: "defaults", "data+defaults": "data+defaults", unknown: "対象外", error: "エラー" };
    $("sources").innerHTML = sources.map((s, i) => `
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
  let sheets = [], checks = [], notes = [];
  const view = store.get("view", { tab: "tenant", group: "", sheet: "" });
  let filterText = "";

  function rebuild() {
    renderSources();
    if (!model) { setState("err", "NO CATALOG"); return; }
    const docs = sources.filter((s) => !s.error).flatMap((s) => s.docs.map((doc) => ({ doc, source: s.name })));
    const comb = N.combine(docs, (mp, item, i) => model.label(mp, item, i));
    const built = S.buildSheets(comb.apic, model, comb.defaults, { mask: opts.mask !== false, defaultColumns: opts.defaults !== false });
    sheets = built.sheets.concat(S.auxSheets(comb.defaults, comb.other, { mask: opts.mask !== false }, model));
    checks = K.checkAll(comb.apic, model, comb.events, built.unknown);
    notes = comb.otherKeys.length ? [`apic 以外の最上位キーは Other タブに出しています：${comb.otherKeys.join(", ")}`] : [];
    const total = sheets.reduce((n, s) => n + s.rows.length, 0);
    $("hdrFiles").textContent = `${sources.length} files`;
    $("hdrRows").textContent = `${total} rows`;
    $("hdrCatalog").textContent = `nac-aci ${model.version}`;
    const errs = sources.filter((s) => s.error).length;
    const ce = checks.filter((c) => c.level === "error").length, cw = checks.filter((c) => c.level === "warn").length;
    if (errs) setState("err", "YAML ERROR"); else if (ce) setState("err", `${ce} ISSUES`); else if (cw) setState("warn", `${cw} WARN`); else setState("", total ? "OK" : "READY");
    renderNav(); renderSheet(); renderChecks(); renderOutTable();
  }

  // タブ → グループ → シート
  function tabsOf() {
    const m = new Map();
    for (const s of sheets) {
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
    const visible = sheets.filter((s) => s.tab === view.tab && (!view.group || s.group === view.group));
    if (!visible.some((s) => s.id === view.sheet)) view.sheet = visible.length ? visible[0].id : "";
    store.set("view", view);
    $("tabsbar").innerHTML = order.filter((o) => o.id !== "other" || tabs.has("other")).map((o) =>
      `<button data-tabid="${o.id}" class="${o.id === view.tab ? "on" : ""}" ${tabs.has(o.id) ? "" : "disabled"}>${esc(o.label)}<b>${tabs.has(o.id) ? tabs.get(o.id).n : 0}</b></button>`).join("");
    $("groupbar").innerHTML = t ? [`<button data-group="" class="${view.group ? "" : "on"}">すべて<b>${t.n}</b></button>`]
      .concat([...t.groups.values()].map((g) => `<button data-group="${esc(g.id)}" class="${g.id === view.group ? "on" : ""}">${esc(g.label)}<b>${g.n}</b></button>`)).join("") : "";
    $("sheetbar").innerHTML = visible.map((s) =>
      `<button class="st${s.id === view.sheet ? " on" : ""}" data-sheet="${esc(s.id)}" title="${esc(s.path ? "apic." + s.path : s.title)}">${esc(s.title)} <b>${s.rows.length}</b></button>`).join("");
  }
  $("tabsbar").addEventListener("click", (e) => { const b = e.target.closest("[data-tabid]"); if (!b || b.disabled) return; view.tab = b.dataset.tabid; view.group = ""; view.sheet = ""; renderNav(); renderSheet(); });
  $("groupbar").addEventListener("click", (e) => { const b = e.target.closest("[data-group]"); if (!b) return; view.group = b.dataset.group; view.sheet = ""; renderNav(); renderSheet(); });
  $("sheetbar").addEventListener("click", (e) => { const b = e.target.closest("[data-sheet]"); if (!b) return; view.sheet = b.dataset.sheet; $("filter").value = filterText = ""; renderNav(); renderSheet(); });
  let filterTimer;
  $("filter").addEventListener("input", (e) => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { filterText = e.target.value.trim().toLowerCase(); renderSheet(); }, 150); });

  let renderToken = 0;
  function renderSheet() {
    const st = $("status");
    const s = sheets.find((x) => x.id === view.sheet);
    const errSrc = sources.filter((x) => x.error);
    $("sheetPath").textContent = s && s.path ? `apic.${s.path}` : "";
    if (!sources.length) {
      $("out").innerHTML = '<div class="empty"><b>NaC の YAML を読み込むと、ここにシートが表示されます</b>左のエリアにファイルやフォルダをドロップするか、内容を貼り付けてください。</div>';
      return setStatus(st, "YAML を読み込んでください。");
    }
    if (!s) {
      $("out").innerHTML = '<div class="empty"><b>シートにできるデータがありません</b><code>apic:</code> 以下の構造か確認してください。</div>';
      return setStatus(st, errSrc.length ? `YAML の構文エラーがあるファイルを除いて処理しました（${errSrc.length} 件）` : "0 行", errSrc.length ? "err" : "warn");
    }
    const rows = filterText ? s.rows.map((r, i) => [r, i]).filter(([r]) => r.some((c) => c.v.toLowerCase().includes(filterText))) : s.rows.map((r, i) => [r, i]);
    const token = ++renderToken;
    $("out").innerHTML = '<table class="grid"><thead><tr><th class="num">#</th>' + s.columns.map((c) => `<th>${esc(c.h)}</th>`).join("") + "</tr></thead><tbody></tbody></table>";
    $("out").scrollTop = 0;
    const tbody = $("out").querySelector("tbody");
    const base = `${s.title}：${filterText ? `${rows.length} / ` : ""}${s.rows.length} 行 × ${s.columns.length} 列` +
      (errSrc.length ? `\n構文エラーのファイルを除外しています（${errSrc.map((x) => x.name).join("、")}）` : "") + (notes.length ? "\n" + notes.join("\n") : "");
    const kind = errSrc.length ? "err" : "ok";
    const legend = () => st.insertAdjacentHTML("beforeend", '<span class="legend"><i>灰色斜体</i> ＝ 既定値</span>');
    const td = (c) => {
      const cls = [c.d ? "d" : "", c.k ? "k" : "", c.s ? "s" : "", c.t ? "t" : ""].filter(Boolean).join(" ");
      const v = c.child ? `<a class="child" data-child="${esc(c.child)}">${esc(c.v)}</a>` : esc(c.v);
      return `<td${cls ? ` class="${cls}"` : ""}>${v}</td>`;
    };
    let i = 0;
    const step = () => {
      if (token !== renderToken) return; // 別のシートに切り替わったら中止
      const end = Math.min(i + CHUNK_ROWS, rows.length);
      let html = "";
      for (; i < end; i++) html += `<tr data-row="${rows[i][1]}"><td class="num">${rows[i][1] + 1}</td>` + rows[i][0].map(td).join("") + "</tr>";
      tbody.insertAdjacentHTML("beforeend", html);
      if (i < rows.length) { setStatus(st, `${base}\n表示中… ${i} / ${rows.length} 行`, kind); legend(); requestAnimationFrame(step); }
      else { setStatus(st, base, kind); legend(); }
    };
    step();
  }
  // 件数のセルから子のシートへ移る（親の見出しで絞り込む）
  $("out").addEventListener("click", (e) => {
    const a = e.target.closest("[data-child]"); if (!a) return;
    const s = sheets.find((x) => x.id === view.sheet), child = sheets.find((x) => x.id === a.dataset.child);
    if (!s || !child) return;
    const row = s.rows[+a.closest("tr").dataset.row];
    const keyCell = row.find((c, j) => !s.columns[j].ctx && c.v !== "");
    view.tab = child.tab; view.group = ""; view.sheet = child.id;
    $("filter").value = filterText = keyCell ? keyCell.v.toLowerCase() : "";
    renderNav(); renderSheet();
  });

  $("copyTsv").addEventListener("click", async () => {
    const s = sheets.find((x) => x.id === view.sheet);
    if (!s || !s.rows.length) return toast("コピーするシートがありません");
    const t = S.toTsv(s);
    try { await navigator.clipboard.writeText(t); toast(`${s.title} をコピーしました（${s.rows.length} 行）`); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); toast(ok ? "コピーしました" : "コピーできませんでした"); }
  });

  function renderChecks() {
    const b = $("checkBadge");
    const ce = checks.filter((c) => c.level === "error").length, cw = checks.filter((c) => c.level === "warn").length;
    b.textContent = ce + cw; b.className = "badge" + (ce ? " err" : cw ? " warn" : "");
    const lv = { error: "要修正", warn: "要確認", info: "情報" };
    $("checks").innerHTML = checks.length ? checks.map((c) => `
      <details class="check ${c.level}" ${c.level === "error" ? "open" : ""}>
        <summary><span class="lv">${lv[c.level]}</span>${esc(c.title)}</summary>
        ${c.detail.length ? "<ul>" + c.detail.slice(0, 1000).map((d) => `<li>${esc(d)}</li>`).join("") + (c.detail.length > 1000 ? `<li>…ほか ${c.detail.length - 1000} 件</li>` : "") + "</ul>" : ""}
      </details>`).join("")
      : `<div class="empty"><b>${sources.length ? "指摘はありません" : "確認事項はありません"}</b>${sources.length ? "結合・キーの重複・参照切れ・Static Port（重複、VLAN Pool、AAEP）を確認しました。" : "YAML を読み込むと、参照切れや Static Port の重複などを確認します。"}</div>`;
  }

  // ---------- 表紙・出力 ----------
  const today = new Date().toISOString().slice(0, 10);
  const book = store.get("book", null) || { doc: { font: "Meiryo UI", version: "1.0" }, revisions: [["1.0", today, "初版作成", ""]], exclude: [], includeChecks: false };
  const saveBook = () => store.set("book", book);

  function renderBook() {
    document.querySelectorAll("[data-doc]").forEach((el) => { el.value = book.doc[el.dataset.doc] || (el.tagName === "SELECT" ? el.options[0].value : ""); });
    $("revTable").tBodies[0].innerHTML = book.revisions.map((r, i) => `<tr>${r.map((v, j) => `<td><input type="${j === 1 ? "date" : "text"}" data-r="${i}" data-c="${j}" value="${esc(v || "")}"></td>`).join("")}<td><button class="b icon" data-revdel="${i}">✕</button></td></tr>`).join("");
    $("incChecks").checked = !!book.includeChecks;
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

  $("exportXlsx").addEventListener("click", async () => {
    const st = $("outStatus");
    const out = sheets.filter((s) => s.rows.length && !book.exclude.includes(s.id));
    if (!out.length) return setStatus(st, "出力するシートがありません。YAML を読み込み、出力するシートを選んでください。", "err");
    try {
      setStatus(st, "Excel ファイルを作成しています…");
      await new Promise((r) => setTimeout(r, 30)); // 状態表示を先に描画する
      const wb = X.buildWorkbook(ExcelJS, { doc: book.doc, revisions: book.revisions, sheets: out, checks, includeChecks: book.includeChecks, legend: LEGEND,
        meta: { tool: `Oh My Params for NaC-ACI ${VERSION}`, catalog: model.version } });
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

  renderBook();
  rebuild();
  // テスト用（ブラウザのテストから状態を読む）
  window.OMP.app = { get sheets() { return sheets; }, get checks() { return checks; }, get sources() { return sources; } };
})();
