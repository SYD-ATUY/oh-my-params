/*
 * 子のリストを親の行から見せる。
 * 子が 1〜3 行なら、親の件数のセルに件数の代わりに要約を出す。
 * 件数のセルにポインタを乗せると、子の行を小さな表で見せる（表示は app.js）。
 *
 * 子の行の親は、子の rid から最後の部分を除いた rid を持つ行（sheets.js が rid を「親の ctx＋親のラベル＋子のラベル」で作るため）。
 * diff.js を通った行には ds（"add" | "chg" | "del"）と、変更したセルの c.prev があるので、
 * 同じ行から変更前と変更後の両方の要約を作れる。
 */
(function (root) {
  "use strict";
  const SEP = "\u001f";
  const MAX_INLINE = 3;   // これより多いときは件数のまま
  const MAX_ITEM = 40;    // 要約の 1 項目あたりの文字数
  const MAX_POP_ROWS = 10;
  const MAX_POP_COLS = 6;
  const COUNT_COL = / \(#\)$/;

  /** シート id -> Map(親の rid -> 子の行)。親を持つのはリストのシートだけ */
  function index(sheets) {
    const out = new Map();
    for (const s of sheets) {
      if (s.kind !== "list") continue;
      const m = new Map();
      for (const r of s.rows) {
        if (!r.rid) continue;
        const parts = String(r.rid).split(SEP);
        if (parts.length < 2) continue;
        const p = parts.slice(0, -1).join(SEP);
        if (!m.has(p)) m.set(p, []);
        m.get(p).push(r);
      }
      out.set(s.id, m);
    }
    return out;
  }

  // 列 i の値。side が "before" なら変更前、"after" なら変更後
  const valueOf = (row, i, side) => {
    const c = row[i];
    if (!c) return "";
    return side === "before" && c.prev !== undefined ? String(c.prev) : String(c.v);
  };
  const cut = (s) => (s.length > MAX_ITEM ? s.slice(0, MAX_ITEM - 1) + "…" : s);

  /**
   * 子の 1 行を短い言葉にする。
   * 範囲（from / to）    -> "1–4000"（from と to が同じなら "4"）
   * name がある          -> name
   * それ以外             -> YAML に書かれた最初の 2 つの値を「列名=値」で（既定値と件数は除く）
   */
  function itemText(sheet, row, side) {
    const col = (h) => sheet.columns.findIndex((c) => c.h === h && !c.ctx);
    const f = col("from"), t = col("to");
    if (f >= 0 && valueOf(row, f, side) !== "") {
      const a = valueOf(row, f, side), b = t >= 0 ? valueOf(row, t, side) : "";
      return cut(b === "" || b === a ? a : `${a}–${b}`);
    }
    const n = col("name");
    if (n >= 0 && valueOf(row, n, side) !== "") return cut(valueOf(row, n, side));
    const parts = [];
    sheet.columns.forEach((c, i) => {
      if (parts.length >= 2 || c.ctx || COUNT_COL.test(c.h)) return;
      const cell = row[i];
      if (!cell || cell.d) return;
      const v = valueOf(row, i, side);
      if (v !== "") parts.push(`${c.h}=${v}`);   // 名前の無い行は列名を付けないと読めない（"101 1" より "node_id=101 port=1"）
    });
    return cut(parts.join(" "));
  }

  /**
   * 親の 1 行に対する子の要約。
   * text：項目をつないだもの。MAX_INLINE 行を超えるときは null（件数を出す）
   * prevText / prevCount：変更前の同じもの（変更が無ければ text / count と同じ）
   * changed：子の行に追加・削除・変更がある
   */
  function summary(sheet, rows) {
    rows = rows || [];
    const after = rows.filter((r) => r.ds !== "del"), before = rows.filter((r) => r.ds !== "add");
    const text = (rs, side) => (rs.length > MAX_INLINE ? null : rs.map((r) => itemText(sheet, r, side)).join(", "));
    return {
      count: after.length, text: text(after, "after"),
      prevCount: before.length, prevText: text(before, "before"),
      changed: rows.some((r) => !!r.ds),
    };
  }

  /** 親のセルに出す文字：要約、または要約が長すぎるときは件数 */
  const label = (text, count) => (text === null ? String(count) : text);

  /**
   * ポインタを乗せたときの小さな表の行と列。
   * 列：表示する行のどれかに YAML で書かれた値がある列（既定値・件数・親の列は除く）。最大 MAX_POP_COLS 列
   */
  function preview(sheet, rows) {
    rows = rows || [];
    const shown = rows.slice(0, MAX_POP_ROWS);
    const cols = [];
    sheet.columns.forEach((c, i) => {
      if (cols.length >= MAX_POP_COLS || c.ctx || COUNT_COL.test(c.h)) return;
      if (shown.some((r) => r[i] && !r[i].d && (String(r[i].v) !== "" || r[i].prev !== undefined))) cols.push(i);
    });
    return { columns: cols.map((i) => sheet.columns[i].h), rows: shown.map((r) => ({ ds: r.ds || "", cells: cols.map((i) => r[i] || { v: "", d: false }) })), more: rows.length - shown.length };
  }

  const api = { index, summary, label, preview, itemText, MAX_INLINE, MAX_POP_ROWS, MAX_POP_COLS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).childview = api;
})(typeof window !== "undefined" ? window : globalThis);
