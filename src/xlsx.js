/*
 * ブック（表紙・改版履歴・目次・各シート・確認事項）を ExcelJS で組み立てる。
 * 既定値由来のセルは灰色の斜体にし、明示値と見分けられるようにする。
 * 書式の決定はこのファイルに閉じる（納品書式の変更はここだけ直せばよい）。
 */
(function (root) {
  "use strict";
  const I = typeof require !== "undefined" && typeof module !== "undefined" ? require("./i18n.js") : root.OMP.i18n;
  const { t } = I;

  const HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCE6F1" } };
  const LABEL_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
  const SECTION_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7EEF7" } };
  const THIN = { style: "thin", color: { argb: "FF808080" } };
  const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
  const DEFAULT_COLOR = "FF7F7F7F";
  // defaults.nac.yaml の値（AC-7-1 (b)）。灰色の斜体のまま、青みで見分ける
  const USER_DEFAULT_COLOR = "FF5B7290";
  // 別の要素の値が先に使われる、または使われるかが分からない既定値（AC-7-1 (c)）
  const INHERITED_COLOR = "FF9C7A00";
  // 既定値の版についての注意（AC-7-1 (d)）
  const NOTICE_COLOR = "FFC05A00";
  const EXCEL_MAX_CELL = 32767;
  const PREFIX = { tenant: "T-", fabric: "F-", other: "O-", get diagram() { return t("図-"); } };

  const styleRange = (ws, r1, c1, r2, c2, style) => {
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) Object.assign(ws.getCell(r, c), style);
  };
  const quoteSheet = (n) => "'" + n.replace(/'/g, "''") + "'";
  const width = (s) => Math.max(0, ...String(s).split("\n").map((l) => [...l].reduce((w, ch) => w + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0)));

  // シート名：31 文字以内・禁止文字なし・大文字小文字を区別せず一意
  function sheetName(sheet, used) {
    const pre = PREFIX[sheet.tab] || "O-";
    const segs = sheet.title.split(" / ");
    const cands = [segs.join("-"), segs.slice(-2).join("-"), segs.slice(-1).join("-")].map((t) => (pre + t).replace(/[\[\]:*?\/\\]/g, "_"));
    let base = cands.find((c) => c.length <= 31) || cands[cands.length - 1].slice(0, 31);
    const lower = new Set([...used].map((s) => s.toLowerCase()));
    let c = base, n = 2;
    while (lower.has(c.toLowerCase())) { const s = "(" + n++ + ")"; c = base.slice(0, 31 - s.length) + s; }
    used.add(c);
    return c;
  }

  const NOTICE_LONG = () => t("この文書は NaC（Network as Code）の YAML から自動で生成した参照用の資料です。この文書を編集しないでください。設定の正は YAML です。変更は YAML に対して行い、この文書は出力し直してください。");
  const NOTICE_SHORT = () => t("生成物：編集しないでください。設定の正は NaC の YAML です。");
  // ページの下部（印刷・PDF 化しても残るように）。& は Excel の書式記号なので、値の中の & は && にする
  function footerOf(font, meta) {
    const f = `&"${String(font).replace(/"/g, "")},Regular"&8`;
    const info = [meta.generated ? t("生成 {v}", { v: meta.generated }) : "", meta.source ? t("元データ {v}", { v: meta.source }) : ""].filter(Boolean).join("   ").replace(/&/g, "&&");
    return `&L${f}${NOTICE_SHORT()}${info ? "\n" + info : ""}&R${f}&P / &N`;
  }
  // シートの保護：誤って書き換えないためのもの（パスワードなし。校閲 > シート保護の解除で外せる）
  // 読むための操作（選択・コピー・列幅・フィルター）は残す
  const PROTECT = { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true, formatRows: true, autoFilter: true };

  function addCover(wb, doc, font, meta) {
    const ws = wb.addWorksheet(t("表紙"), { views: [{ showGridLines: false }] });
    ws.columns = [{ width: 4 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }];
    ws.mergeCells("B6:F6");
    Object.assign(ws.getCell("B6"), { value: doc.title || t("ACI パラメータシート"), font: { name: font, size: 20, bold: true }, alignment: { horizontal: "center", vertical: "middle" } });
    ws.getRow(6).height = 40;
    if (doc.project) {
      ws.mergeCells("B8:F8");
      Object.assign(ws.getCell("B8"), { value: doc.project, font: { name: font, size: 14 }, alignment: { horizontal: "center" } });
    }
    const items = [[t("顧客名"), doc.customer], [t("案件名"), doc.project], [t("文書番号"), doc.docNo], [t("版数"), doc.version], [t("作成日"), doc.date], [t("作成者"), doc.author], [t("作成会社"), doc.company]];
    items.forEach(([label, value], i) => {
      const r = 12 + i;
      ws.getCell(r, 2).value = label;
      ws.mergeCells(r, 3, r, 6);
      ws.getCell(r, 3).value = value || "";
      styleRange(ws, r, 2, r, 2, { fill: LABEL_FILL });
      styleRange(ws, r, 2, r, 6, { border: BORDER, font: { name: font, size: 11 }, alignment: { vertical: "middle" } });
      ws.getRow(r).height = 22;
    });
    // この文書の位置づけ：生成物であり、正は YAML（パラメータシートを運用させないため）
    ws.mergeCells("B20:F22");
    Object.assign(ws.getCell("B20"), {
      value: NOTICE_LONG(),
      font: { name: font, size: 10, bold: true, color: { argb: "FFC92A2A" } },
      alignment: { wrapText: true, vertical: "middle" },
      border: { top: { style: "medium", color: { argb: "FFC92A2A" } }, left: { style: "medium", color: { argb: "FFC92A2A" } }, bottom: { style: "medium", color: { argb: "FFC92A2A" } }, right: { style: "medium", color: { argb: "FFC92A2A" } } },
    });
    ws.getRow(20).height = 20; ws.getRow(21).height = 20; ws.getRow(22).height = 20;
    // 何から作ったかを残す（設計書と YAML・モジュールの版を突き合わせられるように）
    Object.assign(ws.getCell("B24"), { value: t("{tool}／データモデル：nac-aci {v}", { tool: meta.tool, v: meta.catalog }), font: { name: font, size: 9, color: { argb: DEFAULT_COLOR } } });
    if (meta.defaultsNotice) Object.assign(ws.getCell("B26"), { value: meta.defaultsNotice, font: { name: font, size: 9, color: { argb: NOTICE_COLOR } } });
    if (meta.generated || meta.source) Object.assign(ws.getCell("B25"), { value: [meta.generated ? t("生成日時：{v}", { v: meta.generated }) : "", meta.source ? t("元データ：{v}", { v: meta.source }) : ""].filter(Boolean).join("   "), font: { name: font, size: 9, color: { argb: DEFAULT_COLOR } } });
    ws.pageSetup = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
  }

  function addRevisions(wb, revisions, font) {
    const ws = wb.addWorksheet(t("改版履歴"), { views: [{ state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 10 }, { width: 14 }, { width: 60 }, { width: 16 }];
    Object.assign(ws.getCell("A1"), { value: t("改版履歴"), font: { name: font, size: 14, bold: true } });
    [t("版数"), t("改訂日"), t("改訂内容"), t("作成者")].forEach((h, i) => { ws.getRow(3).getCell(i + 1).value = h; });
    styleRange(ws, 3, 1, 3, 4, { fill: HEADER_FILL, border: BORDER, font: { name: font, size: 10, bold: true } });
    const rows = (revisions || []).filter((x) => x.some((v) => v)).concat([["", "", "", ""], ["", "", "", ""], ["", "", "", ""]]);
    rows.forEach((rev, i) => {
      rev.forEach((v, j) => { ws.getRow(4 + i).getCell(j + 1).value = v || ""; });
      styleRange(ws, 4 + i, 1, 4 + i, 4, { border: BORDER, font: { name: font, size: 10 }, alignment: { vertical: "top", wrapText: true } });
    });
  }

  function addToc(wb, entries, font, legend, legendUser, notice, legendInherited) {
    const ws = wb.addWorksheet(t("目次"), { views: [{ showGridLines: false }] });
    ws.columns = [{ width: 6 }, { width: 30 }, { width: 44 }, { width: 56 }, { width: 16 }, { width: 10 }];
    Object.assign(ws.getCell("A1"), { value: t("目次"), font: { name: font, size: 14, bold: true } });
    ["No.", t("シート"), t("内容"), t("データモデルのパス"), t("APIC クラス"), t("件数")].forEach((h, i) => { ws.getRow(3).getCell(i + 1).value = h; });
    styleRange(ws, 3, 1, 3, 6, { fill: HEADER_FILL, border: BORDER, font: { name: font, size: 10, bold: true } });
    let r = 4, no = 1, section = "";
    for (const e of entries) {
      const sec = `${e.tabLabel} › ${e.groupLabel}`;
      if (sec !== section) {
        section = sec;
        ws.mergeCells(r, 1, r, 6);
        Object.assign(ws.getCell(r, 1), { value: sec, fill: SECTION_FILL, border: BORDER, font: { name: font, size: 10, bold: true } });
        r++;
      }
      const row = ws.getRow(r);
      row.getCell(1).value = no++;
      // ExcelJS の hyperlink 指定は外部リンク扱いになるため、ブック内移動が確実な HYPERLINK 関数を使う
      const target = ("#" + quoteSheet(e.sheetName) + "!A1").replace(/"/g, '""');
      row.getCell(2).value = { formula: `HYPERLINK("${target}","${e.sheetName.replace(/"/g, '""')}")`, result: e.sheetName };
      row.getCell(3).value = e.title;
      row.getCell(4).value = e.path;
      row.getCell(5).value = e.apic || "";
      row.getCell(6).value = e.count;
      styleRange(ws, r, 1, r, 6, { border: BORDER, font: { name: font, size: 10 } });
      row.getCell(2).font = { name: font, size: 10, color: { argb: "FF0563C1" }, underline: true };
      r++;
    }
    r += 2;
    Object.assign(ws.getCell(r, 2), { value: t("凡例"), font: { name: font, size: 10, bold: true } });
    Object.assign(ws.getCell(r + 1, 2), { value: t("灰色斜体の値"), font: { name: font, size: 10, italic: true, color: { argb: DEFAULT_COLOR } } });
    Object.assign(ws.getCell(r + 1, 3), { value: legend, font: { name: font, size: 10 } });
    if (legendUser) {
      r++;
      Object.assign(ws.getCell(r + 1, 2), { value: t("青みの灰色斜体の値"), font: { name: font, size: 10, italic: true, color: { argb: USER_DEFAULT_COLOR } } });
      Object.assign(ws.getCell(r + 1, 3), { value: legendUser, font: { name: font, size: 10 } });
    }
    if (legendInherited) {
      r++;
      Object.assign(ws.getCell(r + 1, 2), { value: t("琥珀色斜体の値"), font: { name: font, size: 10, italic: true, color: { argb: INHERITED_COLOR } } });
      Object.assign(ws.getCell(r + 1, 3), { value: legendInherited, font: { name: font, size: 10 } });
    }
    Object.assign(ws.getCell(r + 2, 2), { value: "********", font: { name: font, size: 10 } });
    Object.assign(ws.getCell(r + 2, 3), { value: t("秘密の値（伏せ字で出力）"), font: { name: font, size: 10 } });
    if (notice) Object.assign(ws.getCell(r + 3, 2), { value: notice, font: { name: font, size: 10, color: { argb: NOTICE_COLOR } } });
  }

  function addDataSheet(wb, sheet, name, font, truncated, notice) {
    const HR = 3;
    const cols = sheet.columns;
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: HR, xSplit: 1 + cols.filter((c) => c.ctx).length }] });
    ws.columns = [{ width: 6 }].concat(cols.map((c, i) => ({
      width: Math.min(48, Math.max(8, width(c.h) + 2, ...sheet.rows.slice(0, 300).map((r) => width(r[i].v) + 2))),
    })));
    Object.assign(ws.getCell("A1"), { value: sheet.title, font: { name: font, size: 14, bold: true } });
    if (sheet.path) {
      const pathRun = { text: `apic.${sheet.path}`, font: { name: font, size: 9, color: { argb: DEFAULT_COLOR } } };
      // 版の注意はパスと同じセルに続けて書く（列幅に縛られず、凍結した見出しの上に常に見える）
      ws.getCell("A2").value = notice ? { richText: [pathRun, { text: "　" + notice, font: { name: font, size: 9, color: { argb: NOTICE_COLOR } } }] } : pathRun.text;
      if (!notice) ws.getCell("A2").font = pathRun.font;
    }

    const head = ws.getRow(HR);
    head.getCell(1).value = "No.";
    cols.forEach((c, i) => { head.getCell(i + 2).value = c.h; });
    styleRange(ws, HR, 1, HR, cols.length + 1, { fill: HEADER_FILL, border: BORDER, font: { name: font, size: 10, bold: true }, alignment: { vertical: "middle", horizontal: "center", wrapText: true } });

    const plain = { name: font, size: 10 };
    const ctxFont = { name: font, size: 10, bold: true };
    const dflt = { name: font, size: 10, italic: true, color: { argb: DEFAULT_COLOR } };
    const userDflt = { name: font, size: 10, italic: true, color: { argb: USER_DEFAULT_COLOR } };
    const inhDflt = { name: font, size: 10, italic: true, color: { argb: INHERITED_COLOR } };
    sheet.rows.forEach((r, i) => {
      const row = ws.getRow(HR + 1 + i);
      row.getCell(1).value = i + 1;
      r.forEach((c, j) => {
        const x = row.getCell(j + 2);
        if (c.n && c.v !== "" && isFinite(Number(c.v))) x.value = Number(c.v);
        else {
          // Excel の 1 セル上限を超える値は切り詰めるしかないため、件数を数えて出力時に知らせる（画面には全文が出る）
          if (c.v.length > EXCEL_MAX_CELL) truncated.push(t("{sheet} {n} 行目", { sheet: sheet.title, n: i + 1 }));
          x.value = c.v.length > EXCEL_MAX_CELL ? c.v.slice(0, EXCEL_MAX_CELL - 20) + t("…（以下省略）") : c.v;
        }
        // 先に使われる値がある既定値は、defaults.nac.yaml の値でも琥珀色にする（表示した値が実際と違いうるのは同じため）
        x.font = c.d ? (c.inh || c.cond ? inhDflt : c.src === "user" ? userDflt : dflt) : c.k ? ctxFont : plain;
        // メモは defaults.nac.yaml の値だけ（モジュールの既定値は数が多く、全部に印が付くと読みにくいため凡例で説明する）
        if (c.d) {
          const notes = [c.src === "user" ? t("既定値：defaults.nac.yaml") : "",
            c.inh ? t("別の要素の値が先に使われることがあります：{from}", { from: t(c.inh) }) : "",
            c.cond ? t("使われるかは、タグで書かれた条件の値によります。") : ""].filter(Boolean);
          if (notes.length) x.note = notes.join("\n");
        }
        x.border = BORDER;
        x.alignment = { vertical: "top", wrapText: true, horizontal: c.n ? "right" : "left" };
      });
      Object.assign(row.getCell(1), { font: plain, border: BORDER, alignment: { vertical: "top", horizontal: "right" } });
    });
    if (sheet.rows.length) ws.autoFilter = { from: { row: HR, column: 1 }, to: { row: HR + sheet.rows.length, column: cols.length + 1 } };
    ws.pageSetup = { paperSize: 8, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HR}:${HR}` };
  }

  // 論理構成図（画像）。YAML から作り直すもので、手で直すものではないことを明記する
  function addDiagram(wb, d, name, font, meta) {
    const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }] });
    Object.assign(ws.getCell("A1"), { value: t("論理構成図：Tenant {t}", { t: d.tenant }), font: { name: font, size: 14, bold: true } });
    Object.assign(ws.getCell("A2"), { value: t("YAML から自動生成（{tool}／nac-aci {v}）。変更は YAML で行い、出力し直してください。", { tool: meta.tool, v: meta.catalog }), font: { name: font, size: 9, color: { argb: DEFAULT_COLOR } } });
    const id = wb.addImage({ base64: d.base64, extension: "png" });
    ws.addImage(id, { tl: { col: 0, row: 3 }, ext: { width: d.width, height: d.height } });
    ws.pageSetup = { paperSize: 8, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }

  // 変更一覧（比較モードで出力）。変更前と変更後の値を並べる
  function addChanges(wb, changes, font, name) {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 8 }, { width: 34 }, { width: 46 }, { width: 24 }, { width: 30 }, { width: 30 }];
    Object.assign(ws.getCell("A1"), { value: t("変更一覧"), font: { name: font, size: 14, bold: true } });
    [t("種別"), t("シート"), t("行（キー）"), t("列"), t("変更前"), t("変更後")].forEach((h, i) => { ws.getRow(3).getCell(i + 1).value = h; });
    styleRange(ws, 3, 1, 3, 6, { fill: HEADER_FILL, border: BORDER, font: { name: font, size: 10, bold: true } });
    const label = { add: t("追加"), chg: t("変更"), del: t("削除") };
    const fill = { add: "FFE6F4EA", chg: "FFFDEBD9", del: "FFFBE3E3" };
    changes.forEach((c, i) => {
      const r = 4 + i;
      ws.getRow(r).values = [label[c.kind], c.title, c.rid, c.col, c.before, c.after];
      styleRange(ws, r, 1, r, 6, { border: BORDER, font: { name: font, size: 10 }, alignment: { vertical: "top", wrapText: true } });
      ws.getCell(r, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill[c.kind] } };
    });
    if (changes.length) ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + changes.length, column: 6 } };
  }

  function addChecks(wb, checks, font) {
    const ws = wb.addWorksheet(t("確認事項"));
    ws.columns = [{ width: 8 }, { width: 60 }, { width: 90 }];
    Object.assign(ws.getCell("A1"), { value: t("確認事項"), font: { name: font, size: 14, bold: true } });
    [t("区分"), t("内容"), t("対象")].forEach((h, i) => { ws.getRow(3).getCell(i + 1).value = h; });
    styleRange(ws, 3, 1, 3, 3, { fill: HEADER_FILL, border: BORDER, font: { name: font, size: 10, bold: true } });
    const label = { error: t("要修正"), warn: t("要確認"), info: t("情報") };
    let r = 4;
    for (const c of checks) {
      for (const d of (c.detail.length ? c.detail : [""])) {
        ws.getRow(r).values = [label[c.level], c.title, d];
        styleRange(ws, r, 1, r, 3, { border: BORDER, font: { name: font, size: 10 }, alignment: { vertical: "top", wrapText: true } });
        r++;
      }
    }
  }

  // book: { doc, revisions, sheets, checks, includeChecks, legend, protect, meta: { tool, catalog, generated, source } }
  function buildWorkbook(ExcelJS, book) {
    const sheets = book.sheets.filter((s) => s.rows.length);
    if (!sheets.length) throw new Error(t("出力するデータがありません。"));
    const truncated = [];
    const font = (book.doc && book.doc.font) || "Meiryo UI";
    const wb = new ExcelJS.Workbook();
    wb.creator = (book.doc && book.doc.author) || "";
    wb.created = new Date();
    const used = new Set([t("表紙"), t("改版履歴"), t("目次"), t("確認事項"), t("変更一覧")]);
    const changes = book.changes || null;
    const diagrams = (book.diagrams || []).map((d) => ({ d, n: sheetName({ tab: "diagram", title: d.tenant }, used) }));
    const named = sheets.map((s) => ({ s, n: sheetName(s, used) }));
    addCover(wb, book.doc || {}, font, book.meta || {});
    addRevisions(wb, book.revisions, font);
    const hasUser = named.some((x) => x.s.rows.some((r) => r.some((c) => c.d && c.src === "user" && !c.inh && !c.cond)));
    const hasInherited = named.some((x) => x.s.rows.some((r) => r.some((c) => c.d && (c.inh || c.cond))));
    addToc(wb, (changes ? [{ sheetName: t("変更一覧"), title: t("変更前との差分"), path: "", count: changes.length, tabLabel: "Review", groupLabel: t("変更一覧") }] : [])
      .concat(diagrams.map((x) => ({ sheetName: x.n, title: t("論理構成図（Tenant {t}）", { t: x.d.tenant }), path: "", count: "", tabLabel: "Diagram", groupLabel: t("論理構成図") })))
      .concat(named.map((x) => ({ sheetName: x.n, title: x.s.title, path: x.s.path ? `apic.${x.s.path}` : "", count: x.s.rows.length, apic: (x.s.apic || [])[0] || "", tabLabel: x.s.tabLabel, groupLabel: x.s.groupLabel }))), font, book.legend || "", hasUser ? book.legendUser || "" : "", (book.meta || {}).defaultsNotice || "", hasInherited ? book.legendInherited || "" : "");
    if (changes) addChanges(wb, changes, font, t("変更一覧"));
    diagrams.forEach((x) => addDiagram(wb, x.d, x.n, font, book.meta || {}));
    named.forEach((x) => addDataSheet(wb, x.s, x.n, font, truncated, (book.meta || {}).defaultsNotice || ""));
    if (book.includeChecks && book.checks && book.checks.length) addChecks(wb, book.checks, font);
    const footer = footerOf(font, book.meta || {});
    for (const ws of wb.worksheets || []) {
      ws.headerFooter = Object.assign({}, ws.headerFooter, { oddFooter: footer });
      if (book.protect !== false) ws.protect("", PROTECT);
    }
    wb.ompTruncated = truncated;
    return wb;
  }

  const api = { buildWorkbook, sheetName };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).xlsx = api;
})(typeof window !== "undefined" ? window : globalThis);
