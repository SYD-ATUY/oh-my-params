/*
 * 画面・確認事項・ガイド・Excel の文言の切り替え（日本語 / English）。
 * gettext と同じ考え方で、日本語の文をそのままキーにする：t("{n} 行", { n }) → "{n} rows"。
 * 英訳は src/i18n-en.js。訳が無い文は日本語のまま出す（tests/run.js が訳の漏れを検出する）。
 */
(function (root) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const EN = node ? require("./i18n-en.js") : (root.OMP && root.OMP.i18nEn) || {};
  let lang = "ja";

  function fill(s, v) {
    return v ? s.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(v, k) ? String(v[k]) : m)) : s;
  }
  /** 文言を今の言語にする。s は日本語の文（{name} が差し込み位置） */
  function t(s, v) {
    const r = lang === "en" && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s;
    return fill(r, v);
  }
  /** 列挙の区切り（日本語は「、」、英語は ", "） */
  const list = (a) => [...a].join(lang === "en" ? ", " : "、");
  /** 件数付きの見出し */
  const count = (title, n) => t("{title}（{n} 件）", { title, n });
  function setLang(l) { lang = l === "en" ? "en" : "ja"; }
  const getLang = () => lang;
  /** ブラウザの言語から既定を決める：日本語なら ja、それ以外は en */
  const detect = (navLang) => (/^ja\b/i.test(String(navLang || "")) ? "ja" : "en");

  const api = { t, list, count, setLang, getLang, detect, EN };
  if (node && module.exports) module.exports = api;
  else (root.OMP = root.OMP || {}).i18n = api;
})(typeof window !== "undefined" ? window : globalThis);
