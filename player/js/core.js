// MASSAI VIDEO PLAYER | msingi: hifadhi, lugha, jukwaa (PC/simu), maboresho
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
const APP_VER = "1.0.0";
const APP_NAME = "MASSAI VIDEO PLAYER";
const UPD_DEF = "https://edwinmasai-collab.github.io/massai-mix/player/";
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = n => String(n).padStart(2, "0");
const fmtT = s => { s = Math.max(0, s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.floor(s % 60); return h ? h + ":" + p2(m) + ":" + p2(x) : m + ":" + p2(x); };
const hsize = b => !b ? "" : b < 1048576 ? (b / 1024).toFixed(0) + " KB" : b < 1073741824 ? (b / 1048576).toFixed(1) + " MB" : (b / 1073741824).toFixed(2) + " GB";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VID_RE = /\.(mp4|m4v|mkv|webm|mov|avi|wmv|asf|flv|f4v|3gp|3g2|ts|m2ts|mts|mpg|mpeg|mpe|vob|ogv|divx|xvid|rm|rmvb|dv|mxf|y4m|hevc|h264|h265)$/i;
const AUD_RE = /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|wma|amr|ape|aiff|aif|ac3|dts|mka|mid|midi)$/i;
const SUBF_RE = /\.(srt|vtt|ass|ssa|sub)$/i;
const isMedia = n => VID_RE.test(n) || AUD_RE.test(n);
const isAudioName = n => AUD_RE.test(n);

// ---------- settings that never crash (localStorage + memory + IndexedDB copy)
const _mem = {}; let _real = null; try { _real = window.localStorage; _real.getItem("x"); } catch (e) { _real = null; }
const LS = new Proxy({}, {
  get(_, k) { if (typeof k !== "string") return undefined; try { if (_real) { const v = _real.getItem(k); if (v !== null) return v; } } catch (e) {} return _mem[k]; },
  set(_, k, v) { _mem[k] = String(v); try { _real && _real.setItem(k, String(v)); } catch (e) {} saveSettingsSoon(); return true; },
  deleteProperty(_, k) { delete _mem[k]; try { _real && _real.removeItem(k); } catch (e) {} saveSettingsSoon(); return true; }
});
let _setT = null; function saveSettingsSoon() { clearTimeout(_setT); _setT = setTimeout(() => { const o = {}; try { for (let i = 0; _real && i < _real.length; i++) { const k = _real.key(i); if (k.startsWith("vp_")) o[k] = _real.getItem(k); } } catch (e) {} DB.put("kv", "__settings__", Object.assign(o, _mem)).catch(() => {}); }, 500); }

// ---------- platform: PC program (WebView2 + ffmpeg), Android app, or plain browser
const qs = new URLSearchParams(location.search);
if (qs.get("k")) try { sessionStorage.vp_k = qs.get("k"); } catch (e) {}
const HOST_KEY = (() => { try { return qs.get("k") || sessionStorage.vp_k || ""; } catch (e) { return qs.get("k") || ""; } })();
const IS_PC = location.hostname === "127.0.0.1" && location.port === "47097";
const IS_APK = () => typeof window.MassaiVideo !== "undefined";
const IS_PHONE = () => !IS_PC && (IS_APK() || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
const Host = {
  pc: IS_PC && !!(window.chrome && chrome.webview),
  send(o) { try { chrome.webview.postMessage(JSON.stringify(o)); } catch (e) {} },
  url(ep, o) { const u = new URLSearchParams(Object.assign({ k: HOST_KEY }, o)); return "/" + ep + "?" + u.toString(); },
  handlers: {},
  on(cmd, fn) { this.handlers[cmd] = fn; }
};
if (Host.pc) chrome.webview.addEventListener("message", e => { let m = e.data; try { if (typeof m === "string") m = JSON.parse(m); } catch (x) { return; } const f = m && Host.handlers[m.cmd]; if (f) f(m); });

// ---------- language
let LANG = LS.vp_lang || "sw";
const L = (sw, en) => LANG === "en" ? en : sw;

// ---------- IndexedDB: items (the library), blobs (videos kept inside the app), thumbs, kv
const DB = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { let r; try { r = indexedDB.open("massai_video", 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("items", { keyPath: "id" }); d.createObjectStore("blobs"); d.createObjectStore("thumbs"); d.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async tx(stores, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(stores, mode); fn(t); t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  async all(store) { const d = await this.open(); return this.req(d.transaction(store).objectStore(store).getAll()); },
  async get(store, k) { const d = await this.open(); return this.req(d.transaction(store).objectStore(store).get(k)); },
  put(store, k, v) { return this.tx([store], "readwrite", t => store === "items" ? t.objectStore(store).put(v) : t.objectStore(store).put(v, k)); },
  del(store, k) { return this.tx([store], "readwrite", t => t.objectStore(store).delete(k)); },
  putItems(list) { return this.tx(["items"], "readwrite", t => { const s = t.objectStore("items"); list.forEach(x => s.put(x)); }); },
  clear(store) { return this.tx([store], "readwrite", t => t.objectStore(store).clear()); }
};
async function loadSettings() { try { const v = await DB.get("kv", "__settings__"); if (v) for (const k in v) { let r = null; try { r = _real && _real.getItem(k); } catch (e) {} if (r === null && !(k in _mem)) _mem[k] = v[k]; } } catch (e) {} }

// ---------- toast / modal / progress / on-screen display
function toast(m, ms = 2400) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), ms); }
let _modClose = null;
function modal(title, html, wide) { $("modT").innerHTML = title; $("modB").innerHTML = html; $("mod").classList.toggle("wide", !!wide); $("mod").classList.add("on"); }
function closeModal() { $("mod").classList.remove("on"); $("modB").innerHTML = ""; if (_modClose) { const f = _modClose; _modClose = null; f(); } }
const modalOpen = () => $("mod").classList.contains("on");
document.addEventListener("click", e => { if (e.target.closest("[data-close]") || e.target === $("mod")) closeModal(); });
function prog(txt, p) { const e = $("prog"); if (txt == null) { e.classList.remove("on"); return; } e.classList.add("on"); $("progT").textContent = txt; $("progB").style.width = Math.round((p || 0) * 100) + "%"; }
function osd(txt, ms = 900) { const o = $("osd"); o.innerHTML = txt; o.classList.add("on"); clearTimeout(o._t); o._t = setTimeout(() => o.classList.remove("on"), ms); }

// ---------- owner
const DESIGNER = { name: "Edwin Brown Massai", copy: "Copyright © 2026. All rights reserved.", tag: "HATERS MAKE US PERFECT", wa: "+255 762 083 408", call: "+255 711 509 830", extra: "+255 502 256" };

// ---------- updates (Pokea Maboresho): same safe system as MASSAI MIX
const verN = v => String(v || 0).split(".").map(Number).reduce((a, x, i) => a + (x || 0) * Math.pow(1000, 3 - i), 0);
const Upd = { info: null,
  base() { let u = (LS.vp_upd || UPD_DEF).trim(); if (u && !/\/$/.test(u)) u += "/"; return u; },
  mark(on) { document.querySelectorAll(".updbtn").forEach(b => b.classList.toggle("has", !!on)); },
  async check(manual) {
    const u = this.base(); if (!navigator.onLine) { if (manual) toast("⚠ " + L("Hauko mtandaoni", "You are offline"), 3500); return; }
    if (manual) prog(L("Inatafuta maboresho...", "Checking for updates..."), 0.3);
    try { const r = await fetch(u + "version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw new Error(r.status); const j = await r.json(); LS.vp_updchk = Date.now(); prog();
      if (verN(j.version) > verN(APP_VER)) { this.info = j; this.mark(true); if (manual) this.show(); else toast("⬆ " + L("Maboresho mapya: ", "New update: ") + j.version, 5000); }
      else { this.info = null; this.mark(false); if (manual) modal("✔ " + L("Hakuna maboresho mapya", "No new updates"), `<p>${L("Unatumia toleo jipya", "You are on the latest version")}: <b>v${APP_VER}</b></p><div class="row end"><button class="btn" data-close>OK</button></div>`); } }
    catch (e) { prog(); if (manual) toast("⚠ " + L("Seva ya maboresho haikufikiwa", "Update server not reached"), 4000); }
  },
  show() { const j = this.info, sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    modal("⬆ " + L("Maboresho Mapya", "New Update"), `<div class="row"><img src="assets/icon-192.png" style="width:64px;border-radius:14px"><div><b style="font-size:19px">${APP_NAME} v${esc(j.version)}</b><div class="mu">${L("Toleo lako", "Your version")}: v${APP_VER}</div></div></div>
     ${j.notes && j.notes.length ? `<div class="notes">${esc([].concat(j.notes).join("\n"))}</div>` : ""}
     <p class="note">🔒 ${L("Orodha yako, video ulizohifadhi na mipangilio HAVIGUSWI. Maboresho yanabadilisha programu tu.", "Your playlist, saved videos and settings are NOT touched. Only the program is replaced.")}</p>
     <div class="row end"><button class="btn ghost" data-close>${L("Baadaye", "Later")}</button><button class="btn go" id="uGo">⬇ ${L("POKEA MABORESHO", "RECEIVE UPDATE")}</button></div>`);
    $("uGo").onclick = () => sw ? this.apply() : (closeModal(), toast(L("Fungua app kupitia APK/EXE au mtandaoni ili kupokea maboresho", "Open the app from the APK/EXE or online to receive updates"), 5000)); },
  async apply() { const j = this.info, u = this.base(), sw = navigator.serviceWorker.controller; closeModal(); prog(L("Inapakua maboresho...", "Downloading update..."), 0);
    let local = {}; try { const r = await fetch("version.json", { cache: "no-store" }); if (r.ok) (await r.json()).files.forEach(f => local[f.p] = f.h); } catch (e) {}
    const ch = new MessageChannel(); const res = await new Promise(res => { ch.port1.onmessage = e => { const m = e.data; if (m.t === "p") prog(L("Inapakua: ", "Downloading: ") + m.f + " (" + m.i + "/" + m.n + ")", m.i / m.n); else res(m); };
      sw.postMessage({ type: "update", base: u, ver: j.version, files: j.files, local }, [ch.port2]); setTimeout(() => res({ t: "err", e: "timeout" }), 15 * 60000); });
    prog(); if (res.t === "ok") modal("✔ " + L("Maboresho yamepokelewa", "Update received"), `<p>${APP_NAME} v${esc(j.version)} ${L("imewekwa.", "is installed.")}</p><div class="row end"><button class="btn go" onclick="location.reload()">↻ ${L("Fungua toleo jipya", "Open new version")}</button></div>`);
    else modal("✖ " + L("Haikukamilika", "Not completed"), `<p>${L("Hakuna kilichobadilika. Jaribu tena ukiwa na mtandao mzuri.", "Nothing changed. Try again with a better connection.")}</p>${res.e ? `<p class="mu" style="font-size:12px">${esc(String(res.e))}</p>` : ""}<div class="row end"><button class="btn" data-close>OK</button></div>`); },
  auto() { if (LS.vp_updauto === "0" || !navigator.onLine) return; if (Date.now() - (+LS.vp_updchk || 0) < 6 * 36e5) return; setTimeout(() => this.check(false), 6000); }
};
window.addEventListener("online", () => Upd.auto());
