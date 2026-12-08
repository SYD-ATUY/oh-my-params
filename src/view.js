/*
 * 画面の判断（何を表示するか）。表示とイベントは app.js（docs/specs/ui-logic）。
 * DOM・localStorage・文言（T）は使わない。Node の試験から直接呼べるようにするため。
 *
 * シートの行は sheets.js の形：セル { v, d, ... } の配列で、rid（行の名前。親の名前と \u001f で区切る）と、
 * 比較中は ds（"add" | "chg" | "del"）を持つ。
 */
(function (root) {
  "use strict";
  const SEP = "\u001f";
  // 列の絞り込みで、空のセルを表す値（実際の値と重ならないように NUL で始める）
  const BLANK = "\u0000blank";

  /** 列の絞り込みで見るセルの値：改行で区切られた複数の値は別々に扱う（リストの値）。空なら BLANK */
  function cellValues(c) {
    const v = c ? String(c.v) : "";
    return v === "" ? [BLANK] : v.split("\n");
  }
  // cols：Map(列番号 -> 表示する値の Set)。どの列でも、値のどれかが選ばれていれば残す
  const passesColumns = (row, cols) => {
    for (const [j, set] of cols) if (!cellValues(row[j]).some((v) => set.has(v))) return false;
    return true;
  };

  /**
   * 表示する行を [行, 元の番号] で返す。
   * changedOnly：変更のある行だけ。cols：列の絞り込み（Excel のオートフィルタと同じ）。
   * 文字の絞り込みの欄はやめた（docs/specs/remove-sheet-filter）：子の件数のセルは画面の要約と値が違い、見えている文字で引っかからないため
   */
  function filterRows(rows, { changedOnly = false, cols = null } = {}) {
    let out = rows.map((r, i) => [r, i]);
    if (changedOnly) out = out.filter(([r]) => r.ds);
    if (cols && cols.size) out = out.filter(([r]) => passesColumns(r, cols));
    return out;
  }

  /** 列の値ごとの行数を [[値, 行数]] で返す。数字は数として並べ、空白は最後。1 行に同じ値が複数あっても 1 と数える */
  function columnValues(rows, col) {
    const counts = new Map();
    for (const r of rows) for (const v of new Set(cellValues(r[col]))) counts.set(v, (counts.get(v) || 0) + 1);
    return [...counts].sort((a, b) => (a[0] === BLANK) - (b[0] === BLANK) || a[0].localeCompare(b[0], undefined, { numeric: true }));
  }

  /**
   * 全シートの検索：行の名前（rid）か値の部分一致（大文字と小文字を区別しない）。
   * 見出しの列（ctx）と既定値のセルの値は見ない（既定値はどの行にもあり、一致が多すぎるため）。
   * 一致した行のうち先頭 max 行を hits に、全体の行数を total に返す。col は最初に一致した列（行の名前だけなら -1）
   */
  function searchSheets(sheets, q, max) {
    const hits = []; let total = 0;
    q = String(q).toLowerCase();
    for (const s of sheets) {
      s.rows.forEach((r, ri) => {
        const ridHit = String(r.rid || "").toLowerCase().includes(q);
        let col = -1;
        for (let ci = 0; ci < r.length; ci++) {
          const c = r[ci];
          if (!s.columns[ci].ctx && !c.d && String(c.v).toLowerCase().includes(q)) { col = ci; break; }
        }
        if (!ridHit && col < 0) return;
        total++;
        if (hits.length < max) {
          hits.push({ sheet: s.id, title: s.title, row: ri, col, label: String(r.rid || "").split(SEP).join(" / "),
            colName: col >= 0 ? s.columns[col].h : "", value: col >= 0 ? String(r[col].v) : "" });
        }
      });
    }
    return { hits, total };
  }

  /** タブごとのシートの数と、その中のグループ（出てきた順）。Map(タブ -> { id, label, n, groups: Map(グループ -> { id, label, n }) }) */
  function tabsOf(sheets) {
    const m = new Map();
    for (const s of sheets) {
      if (!m.has(s.tab)) m.set(s.tab, { id: s.tab, label: s.tabLabel, groups: new Map(), n: 0 });
      const t = m.get(s.tab); t.n++;
      if (!t.groups.has(s.group)) t.groups.set(s.group, { id: s.group, label: s.groupLabel, n: 0 });
      t.groups.get(s.group).n++;
    }
    return m;
  }

  /**
   * 選んでいるタブ・グループ・シートを、今あるシートに合わせて選び直す。
   * タブが無ければ order（タブの id の並び）で最初にあるタブ（1 つも無ければ "tenant"）、
   * グループが無ければ解除、シートが見えていなければ見えている最初のシート（無ければ ""）。
   * view は書き換えず、選び直した tab・group・sheet と、tabs（tabsOf）・visible（見えるシート）を返す
   */
  function settleView(view, sheets, order) {
    const tabs = tabsOf(sheets);
    const tab = tabs.has(view.tab) ? view.tab : order.find((id) => tabs.has(id)) || "tenant";
    const t = tabs.get(tab);
    const group = t && view.group && !t.groups.has(view.group) ? "" : view.group;
    const visible = sheets.filter((s) => s.tab === tab && (!group || s.group === group));
    const sheet = visible.some((s) => s.id === view.sheet) ? view.sheet : visible.length ? visible[0].id : "";
    return { tab, group, sheet, tabs, visible };
  }

  /** 行が表すもの：名前は rid の最後、テナントは tenants の下のシートなら rid の先頭 */
  function rowObject(s, r) {
    const parts = String(r.rid || "").split(SEP);
    return { path: s.path, name: parts[parts.length - 1], tenant: s.path.startsWith("tenants") ? parts[0] : "" };
  }

  /**
   * 参照先の行を探す。paths は候補のシートの id（| 区切り、先にあるものから）。
   * テナント内の参照は、同じテナント、common、テナントを問わない、の順に探す。テナントの一覧のシートは名前だけで探す。
   * 見つかれば { sheet, row }（row は行の番号）、無ければ null
   */
  function findObject(sheetById, paths, name, tenant) {
    for (const t of tenant ? [tenant, "common", ""] : [""]) {
      for (const id of String(paths).split("|")) {
        const s = sheetById.get(id); if (!s) continue;
        const row = s.rows.findIndex((r) => { const o = rowObject(s, r); return o.name === name && (!t || o.tenant === t || s.path === "tenants"); });
        if (row >= 0) return { sheet: s, row };
      }
    }
    return null;
  }

  /** 一覧のシートで、参照の表（model.references()）の参照元にあたる列。Map(列番号 -> 参照先のパスの配列)。見出しの列は除く */
  function refColumns(s, model) {
    const m = new Map();
    if (!s || s.kind !== "list" || !model) return m;
    const refs = new Map(model.references().map((r) => [r.from, r]));
    s.columns.forEach((c, j) => { if (!c.ctx) { const r = refs.get(`${s.path}.${c.h}`); if (r) m.set(j, [].concat(r.to)); } });
    return m;
  }

  /**
   * 子の件数のリンクから移るときの、子のシートの列の絞り込み。子のシートの見出しの列は、親の見出しの列に親の名前を
   * 足したもので、親の rid の各部分と順に対応する（前提 H1）。完全一致なので、前方が同じ別の親（BD-WEB と BD-WEB2）の子は残らない
   */
  function childFilter(parentRow, childSheet) {
    const parts = String(parentRow.rid || "").split(SEP), cols = new Map();
    childSheet.columns.forEach((c, j) => { if (c.ctx && cols.size < parts.length) cols.set(j, new Set([parts[cols.size]])); });
    return cols;
  }

  /** 論理構成図の箱から移るときの列の絞り込み：tenant と name の列（無い列には掛けない） */
  function nameFilter(sheet, tenant, name) {
    const cols = new Map();
    sheet.columns.forEach((c, j) => {
      if (c.h === "tenant") cols.set(j, new Set([tenant]));
      else if (c.h === "name") cols.set(j, new Set([name]));
    });
    return cols;
  }

  const api = { BLANK, cellValues, filterRows, columnValues, searchSheets, tabsOf, settleView, rowObject, findObject, refColumns, childFilter, nameFilter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).view = api;
})(typeof window !== "undefined" ? window : globalThis);
