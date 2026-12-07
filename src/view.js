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
   * changedOnly：変更のある行だけ。text：どれかのセルの値に含まれる（大文字と小文字を区別しない）。
   * cols：列の絞り込み（Excel のオートフィルタと同じ）
   */
  function filterRows(rows, { changedOnly = false, text = "", cols = null } = {}) {
    const q = String(text).trim().toLowerCase();
    let out = rows.map((r, i) => [r, i]);
    if (changedOnly) out = out.filter(([r]) => r.ds);
    if (q) out = out.filter(([r]) => r.some((c) => c.v.toLowerCase().includes(q)));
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

  const api = { BLANK, cellValues, filterRows, columnValues, searchSheets };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).view = api;
})(typeof window !== "undefined" ? window : globalThis);
