/*
 * モジュールのあいだで受け渡すデータの形（docs/specs/typecheck、要件 9 節）。
 * 型の検査（npm run typecheck、CI）でだけ読む。配布物には入らない。
 * 各モジュールは /** @typedef {import("../types/omp").Cell} Cell *\/ の形で参照する。
 */

// ---------- シート（src/sheets.js が作り、view.js・diff.js・xlsx.js・app.js が読む） ----------

/** 既定値の出どころ：user＝defaults.nac.yaml、modfile＝モジュールの defaults.yaml、module＝同梱のカタログ */
export type DefaultSource = "user" | "modfile" | "module";

/** セル。v は表示する文字（伏せた値は ********） */
export interface Cell {
  v: string;
  /** 既定値で埋めた */
  d: boolean;
  /** 秘密の値で、伏せた */
  s?: boolean;
  /** 親の見出しの列（太字） */
  k?: boolean;
  /** 数値 */
  n?: boolean;
  /** YAML のタグ（!env など）の値 */
  t?: boolean;
  /** 既定値の出どころ（d のときだけ） */
  src?: DefaultSource;
  /** 別の要素の値が先に使われる既定値の、先に使われる値の説明（docs/specs/default-conditions） */
  inh?: string;
  /** 使われるかが、タグで書かれた条件の値で分からない既定値 */
  cond?: boolean;
  /** 子のリストの件数のセル：子のシートの id */
  child?: string;
  /** 比較中に変更したセルの、変更前の表示 */
  prev?: string;
}

/** 行。セルの配列に、行の名前と比較の印が付く */
export type Row = Cell[] & {
  /** 行の名前（親の名前から順に \u001f で区切る） */
  rid?: string;
  /** 比較中の印 */
  ds?: "add" | "chg" | "del";
};

/** 列 */
export interface Column {
  /** 見出し */
  h: string;
  /** 親の見出しの列 */
  ctx?: boolean;
}

/** シート */
export interface Sheet {
  id: string;
  title: string;
  /** データモデルのパス（apic. を除く）。設定のシートなどでは空 */
  path: string;
  kind?: string;
  tab: string;
  tabLabel: string;
  group: string;
  groupLabel: string;
  columns: Column[];
  rows: Row[];
}

// ---------- 画面の判断（src/view.js） ----------

/** 列の絞り込み：列番号 -> 表示する値（空のセルは view.js の BLANK） */
export type ColumnFilter = Map<number, Set<string>>;

/** 全シートの検索の 1 件 */
export interface SearchHit {
  sheet: string;
  title: string;
  row: number;
  /** 最初に一致した列（行の名前だけなら -1） */
  col: number;
  label: string;
  colName: string;
  value: string;
}

/** タブ（中にグループ） */
export interface TabInfo {
  id: string;
  label: string;
  n: number;
  groups: Map<string, { id: string; label: string; n: number }>;
}

/** 選んでいるタブ・グループ・シート */
export interface ViewPick {
  tab: string;
  group: string;
  sheet: string;
}

/** 参照の表の 1 件（overrides.yaml の references と、名前から分かるもの） */
export interface Reference {
  from: string;
  to: string | string[];
  scope?: string;
}

// ---------- ブラウザと Node の両方で読み込むための最小の宣言（@types/node は使わない） ----------

declare global {
  /** ブラウザ：モジュールの登録先（window.OMP.view など） */
  var OMP: Record<string, any> | undefined;
  /** Node：CommonJS の読み込み */
  function require(id: string): any;
  var module: { exports: any } | undefined;
}
