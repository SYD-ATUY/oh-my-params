/*
 * モジュールのあいだで受け渡すデータの形（docs/specs/typecheck、要件 9 節）。
 * 型の検査（npm run typecheck、CI）でだけ読む。配布物には入らない。
 * 各モジュールは /** @typedef {import("../types/omp").Cell} Cell *\/ の形で参照する。
 */

// ---------- YAML と結合（src/nac.js） ----------

/** !env / !vault の値（解決せずに持つ。src/nac.js の Tag） */
export interface YamlTag {
  tag: string;
  value: unknown;
  toString(): string;
}

/** YAML の値 */
export type YamlValue = string | number | boolean | null | YamlTag | YamlValue[] | YamlMap;
export interface YamlMap { [key: string]: YamlValue }

/** 読み込む文書と、そのファイル名 */
export interface SourceDoc {
  doc: unknown;
  source: string;
}

/** 値を書いた場所（ファイル名と、1 始まりの行番号） */
export interface Origin {
  source: string | undefined;
  line: number | undefined;
}

/** 結合のときに見つけたこと（path は表示用、mpath はデータモデルのパス） */
export interface MergeEventBase {
  path: string;
  mpath: string;
  source?: string;
}
export interface MergeConflict extends MergeEventBase { before: string; after: string }
export interface MergeScalarDuplicate extends MergeEventBase { value: string }
export interface MergeShape extends MergeEventBase { before: string; after: string }
export interface MergeEvents {
  conflicts: MergeConflict[];
  duplicates: MergeEventBase[];
  scalarDuplicates: MergeScalarDuplicate[];
  shapes: MergeShape[];
}

/** リストの要素の見出し（model.label） */
export type LabelFn = (mpath: string, item: unknown, index: number) => unknown;

/** 結合の途中で使う記録の入れ物 */
export interface MergeLog extends MergeEvents {
  label: LabelFn;
}

/** 文書を結合した結果（src/nac.js の combine） */
export interface Combined {
  apic: YamlMap;
  defaults: YamlMap;
  other: YamlMap;
  otherKeys: string[];
  events: MergeEvents;
}

// ---------- カタログと overrides（src/model.js） ----------

/** カタログの属性 */
export interface CatalogAttr {
  default?: YamlValue;
  list?: boolean;
  /** nac-aci が YAML から読まない（defaults.yaml にあるだけ。要件 11 節）。シートの列にしない */
  unread?: boolean;
}

/** カタログのパス（list か map） */
export interface CatalogNode {
  kind: "list" | "map";
  attrs: Record<string, CatalogAttr>;
  key?: string[];
  apic?: string[];
}

/** catalog/nac-aci-<版>.json */
export interface Catalog {
  generator?: unknown;
  source: { version: string; [key: string]: unknown };
  nodes: Record<string, CatalogNode>;
}

/** 既定値が使われる条件（overrides.yaml の default_conditions） */
export interface DefaultCondition {
  when?: Record<string, YamlValue>;
  unless?: Record<string, YamlValue>;
  written_only?: boolean;
}

/** 別の要素の値が先に使われる既定値（overrides.yaml の default_inherited。文字列は from だけの省略形） */
export interface InheritedEntry {
  from?: string;
  default_key?: string;
  since?: string;
}

/** catalog/overrides.yaml（手で保守する補正） */
export interface Overrides {
  tabs?: Array<{ id: string; label: string; groups?: Array<{ id: string; label: string; match?: string[] }> }>;
  keys?: Record<string, string[]>;
  extra_attrs?: Record<string, string[]>;
  ignore_attrs?: Record<string, string[]>;
  secrets?: { attr_patterns?: string[]; paths?: string[]; except?: string[] };
  default_not_applicable?: Record<string, Record<string, string[]>>;
  default_conditions?: Record<string, Record<string, DefaultCondition>>;
  default_inherited?: Record<string, Record<string, string | InheritedEntry>>;
  references?: Reference[];
  apic_classes?: Record<string, string | string[]>;
  [key: string]: unknown;
}

/** 既定値と、その出どころ（model.defaultOf） */
export interface DefaultValue {
  v: YamlValue;
  src: DefaultSource;
}

/** シートを置くタブとグループ（model.place） */
export interface Placement {
  prefix?: string;
  order: number;
  tab: string;
  tabLabel: string;
  group: string;
  groupLabel: string;
}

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
  /** 伏せたセルの、比べるための元の値（JSON。列挙されない属性で、表示・Excel には乗らない） */
  cmp?: string;
}

/** 行。セルの配列に、行の名前と比較の印が付く */
export type Row = Cell[] & {
  /** 行の名前（親の名前から順に \u001f で区切る） */
  rid?: string;
  /** 比較中の印（変更の無い行は ""） */
  ds?: "add" | "chg" | "del" | "";
  /** 値の出どころを引くための元の map と、設定の行の属性名（列挙されない属性） */
  src?: { obj: unknown; key?: string };
};

/** 列 */
export interface Column {
  /** 見出し */
  h: string;
  /** 親の見出しの列 */
  ctx?: boolean;
  /** 比較中：変更前にだけある列 */
  gone?: boolean;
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
  /** APIC のクラス（一覧のシート。先頭が本体） */
  apic?: string[];
  /** 比較中：行の追加・変更・削除の数 */
  diff?: ChangeCount;
  /** 比較中：変更前にだけあるシート */
  onlyBefore?: boolean;
}

/** 組み立て中のシート（src/sheets.js の buildSheets の中だけ）。最後に Sheet になる */
export interface SheetDraft extends Omit<Sheet, "columns" | "rows"> {
  ctx: string[];
  explicit: string[];
  dflt: string[];
  rows: Array<{ ctx: unknown[]; row: Map<string, Cell>; rid: string; src?: unknown; srcKey?: string }>;
  columns?: Column[];
  _i?: number;
  _o?: number;
}

/** カタログに無い属性（buildSheets の unknown） */
export interface UnknownAttr {
  path: string;
  attr: string;
  where: string;
}

// ---------- 比較（src/diff.js） ----------

export interface ChangeCount {
  add: number;
  chg: number;
  del: number;
}

/** 変更の一覧の 1 件 */
export interface Change {
  sheet: string;
  title: string;
  rid: string;
  kind: "add" | "chg" | "del";
  col: string;
  before: string;
  after: string;
}

/** シートの比較の結果 */
export interface SheetDiff {
  sheets: Sheet[];
  summary: Record<string, ChangeCount>;
  changes: Change[];
}

/** 確認事項（src/checks.js）のうち、比較で使う部分 */
export interface Check {
  id: string;
  level: string;
  title: string;
  name?: string;
  detail: string[];
}

/** 確認事項の比較の結果 */
export interface CheckDiff {
  checks: Array<Check & { isNew: boolean; newDetail: string[] }>;
  resolved: Array<{ level: string; title: string; detail: string[] }>;
  added: number;
  removedCount: number;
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
  /** 参照元の属性のパス。組の参照（要件 10 節）では、組になる属性の並び（参照先の行の名前の順） */
  from: string | string[];
  /** 組の参照：参照元の要素のパス */
  at?: string;
  /** 組の参照：書かれていない部分を補うリスト（参照元の親） */
  fill?: Record<string, string>;
  to: string | string[];
  scope?: string;
  /** 名前から推定した参照（参照切れの確認には使わない） */
  inferred?: boolean;
  /** false：参照切れの確認に使わない（要件 10 節で足した参照） */
  check?: boolean;
  /** その版より古いカタログでは使わない */
  since?: string;
}

// ---------- ブラウザと Node の両方で読み込むための最小の宣言（@types/node は使わない） ----------

declare global {
  /** ブラウザ：モジュールの登録先（window.OMP.view など） */
  var OMP: Record<string, any> | undefined;
  /** Node：CommonJS の読み込み */
  function require(id: string): any;
  var module: { exports: any } | undefined;
}
