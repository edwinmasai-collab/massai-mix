// MASSAI MIX - DJ PLAYER | msingi: hifadhi, lugha, nenosiri, profaili, maboresho
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
const APP_VER = "2.9.4";
const UPD_DEF = "https://edwinmasai-collab.github.io/massai-mix/";
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const p2 = n => String(n).padStart(2, "0");
const fmtT = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ":" + p2(Math.floor(s % 60)); };
const hsize = b => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(0) + " KB" : b < 1073741824 ? (b / 1048576).toFixed(1) + " MB" : (b / 1073741824).toFixed(2) + " GB";

// ---------- settings storage that never crashes (memory + IndexedDB copy)
const _mem = {}; let _real = null; try { _real = window.localStorage; _real.getItem("x"); } catch (e) { _real = null; }
const LS = new Proxy({}, {
  get(_, k) { if (typeof k !== "string") return undefined; try { if (_real) { const v = _real.getItem(k); if (v !== null) return v; } } catch (e) {} return _mem[k]; },
  set(_, k, v) { _mem[k] = String(v); try { _real && _real.setItem(k, String(v)); } catch (e) {} saveSettingsSoon(); return true; },
  deleteProperty(_, k) { delete _mem[k]; try { _real && _real.removeItem(k); } catch (e) {} saveSettingsSoon(); return true; }
});
let _setT = null; function saveSettingsSoon() { clearTimeout(_setT); _setT = setTimeout(() => { DB.put("kv", "__settings__", Object.assign({}, _mem)).catch(() => {}); }, 400); }

// ---------- platform
const IS_PC = location.hostname === "127.0.0.1" && location.port === "47096";
const IS_APK = () => typeof window.MassaiAndroid !== "undefined";
const IS_PHONE = () => !IS_PC && (IS_APK() || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 600);
const MAX_DECKS = () => IS_PHONE() ? 2 : 4;

// ---------- language
let LANG = LS.mx_lang || "sw";
const L = (sw, en) => LANG === "en" ? en : sw;

// ---------- IndexedDB: tracks (meta), blobs (audio/pictures), kv (settings/profile)
const DB = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { let r; try { r = indexedDB.open("massai_mix", 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("tracks", { keyPath: "id" }); d.createObjectStore("blobs"); d.createObjectStore("kv"); d.createObjectStore("sounds", { keyPath: "id" }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async tx(stores, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(stores, mode); fn(t); t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  async all(store) { const d = await this.open(); return this.req(d.transaction(store).objectStore(store).getAll()); },
  async get(store, k) { const d = await this.open(); return this.req(d.transaction(store).objectStore(store).get(k)); },
  put(store, k, v) { return this.tx([store], "readwrite", t => store === "tracks" || store === "sounds" ? t.objectStore(store).put(v) : t.objectStore(store).put(v, k)); },
  del(store, k) { return this.tx([store], "readwrite", t => t.objectStore(store).delete(k)); },
  blob(id) { return this.get("blobs", id); },
  async addTrack(meta, blob) { return this.tx(["tracks", "blobs"], "readwrite", t => { t.objectStore("tracks").put(meta); t.objectStore("blobs").put(blob, meta.id); }); },
  async delTrack(id) { return this.tx(["tracks", "blobs"], "readwrite", t => { t.objectStore("tracks").delete(id); t.objectStore("blobs").delete(id); t.objectStore("blobs").delete(id + "#pcm"); }); }
};
async function loadSettings() { try { const v = await DB.get("kv", "__settings__"); if (v) for (const k in v) if (!(k in _mem)) { let r = null; try { r = _real && _real.getItem(k); } catch (e) {} if (r === null) _mem[k] = v[k]; } } catch (e) {} }

// ---------- toast / modal / progress
function toast(m, ms = 2400) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), ms); }
let _modClose = null;
function modal(title, html, wide) { $("modT").innerHTML = title; $("modB").innerHTML = html; $("mod").classList.toggle("wide", !!wide); $("mod").classList.add("on"); }
function closeModal() { $("mod").classList.remove("on"); $("modB").innerHTML = ""; if (_modClose) { const f = _modClose; _modClose = null; f(); } }
document.addEventListener("click", e => { if (e.target.closest("[data-close]") || e.target === $("mod")) closeModal(); });
function prog(txt, p) { const e = $("prog"); if (txt == null) { e.classList.remove("on"); return; } e.classList.add("on"); $("progT").textContent = txt; $("progB").style.width = Math.round((p || 0) * 100) + "%"; }

// ---------- password (default ".")
const PW = () => LS.mx_pw || ".";
function askPw(why) { return new Promise(res => {
  modal("🔒 " + L("Nenosiri", "Password"), `<p style="margin-top:0">${esc(why || L("Weka nenosiri kuendelea", "Enter the password to continue"))}</p><input class="in" type="password" id="pwIn" autocomplete="off" placeholder="••••"><div class="row end" style="margin-top:12px"><button class="btn ghost" data-close>${L("Ghairi", "Cancel")}</button><button class="btn" id="pwOk">OK</button></div>`);
  let done = false; const fin = v => { if (done) return; done = true; res(v); };
  _modClose = () => fin(false);
  const ok = () => { if ($("pwIn").value === PW()) { _modClose = null; closeModal(); fin(true); } else { toast("✖ " + L("Nenosiri si sahihi", "Wrong password")); $("pwIn").value = ""; $("pwIn").focus(); } };
  $("pwOk").onclick = ok; $("pwIn").onkeydown = e => { if (e.key === "Enter") ok(); }; setTimeout(() => $("pwIn") && $("pwIn").focus(), 50);
}); }

// ---------- designer (fixed) + user profile (editable)
const DESIGNER = { name: "Edwin Brown Massai", copy: "Copyright © 2026. All rights reserved.", tag: "HATERS MAKE US PERFECT", wa: "+255 762 083 408", call: "+255 711 509 830", extra: "+255 502 256" };
let PROFILE = { name: "", dj: "DJ MASSAI", city: "", slogan: "", photo: null }, photoURL = "assets/icon-192.png";
async function loadProfile() { try { const p = await DB.get("kv", "__profile__"); if (p) PROFILE = Object.assign(PROFILE, p); const ph = await DB.get("kv", "__photo__"); if (ph) photoURL = URL.createObjectURL(ph); } catch (e) {} }
async function saveProfile(photo) { await DB.put("kv", "__profile__", Object.assign({}, PROFILE)); if (photo) await DB.put("kv", "__photo__", photo); if (photo === null) await DB.del("kv", "__photo__"); }

// ---------- updates (Pokea Maboresho) - same safe system as MASSAI ARCHIVE PRO
const verN = v => String(v || 0).split(".").map(Number).reduce((a, x, i) => a + (x || 0) * Math.pow(1000, 3 - i), 0);
const Upd = { info: null,
  base() { let u = (LS.mx_upd || UPD_DEF).trim(); if (u && !/\/$/.test(u)) u += "/"; return u; },
  mark(on) { document.querySelectorAll(".updbtn").forEach(b => b.classList.toggle("has", !!on)); },
  async check(manual) {
    const u = this.base(); if (!navigator.onLine) { if (manual) toast("⚠ " + L("Hauko mtandaoni", "You are offline"), 3500); return; }
    if (manual) prog(L("Inatafuta maboresho...", "Checking for updates..."), 0.3);
    try { const rg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (rg) rg.update().catch(() => {}); } catch (e) {}   // programu yenyewe (service worker) ijisasishe pia
    try { const r = await fetch(u + "version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw new Error(r.status); const j = await r.json(); LS.mx_updchk = Date.now(); prog();
      if (verN(j.version) > verN(APP_VER)) { this.info = j; this.mark(true); if (manual) this.show(); else toast("⬆ " + L("Maboresho mapya: ", "New update: ") + j.version, 5000); }
      else { this.info = null; this.mark(false); if (manual) modal("✔ " + L("Hakuna maboresho mapya", "No new updates"), `<p>${L("Unatumia toleo jipya", "You are on the latest version")}: <b>v${APP_VER}</b></p><div class="row end"><button class="btn" data-close>OK</button></div>`); } }
    catch (e) { prog(); if (manual) toast("⚠ " + L("Seva ya maboresho haikufikiwa", "Update server not reached"), 4000); }
  },
  worker: async function () { if (!("serviceWorker" in navigator)) return null; let w = navigator.serviceWorker.controller; if (w) return w; try { const rg = await navigator.serviceWorker.getRegistration(); w = rg && (rg.active || rg.waiting || rg.installing); } catch (e) {} return w || null; },
  show() { const j = this.info;
    modal("⬆ " + L("Maboresho Mapya", "New Update"), `<div class="row"><img src="assets/icon-192.png" style="width:64px;border-radius:14px"><div><b style="font-size:19px">MASSAI MIX v${esc(j.version)}</b><div class="mu">${L("Toleo lako", "Your version")}: v${APP_VER}</div></div></div>
     ${j.notes && j.notes.length ? `<div class="notes">${esc([].concat(j.notes).join("\n"))}</div>` : ""}
     <p class="note">🔒 ${L("Nyimbo zako, sauti, profaili na mipangilio HAVIGUSWI. Maboresho yanabadilisha programu tu.", "Your songs, sounds, profile and settings are NOT touched. Only the program is replaced.")}</p>
     <div class="row end"><button class="btn ghost" data-close>${L("Baadaye", "Later")}</button><button class="btn go" id="uGo">⬇ ${L("POKEA MABORESHO", "RECEIVE UPDATE")}</button></div>`);
    $("uGo").onclick = () => this.apply(); },
  async apply() { const j = this.info, u = this.base(), sw = await this.worker();
    if (!sw) { closeModal(); try { window.open("https://github.com/edwinmasai-collab/massai-mix/releases", "_blank"); } catch (e) {} toast(L("Ninafungua ukurasa wa maboresho kwenye kivinjari...", "Opening the updates page in your browser..."), 5000); return; }
    closeModal(); prog(L("Inapakua maboresho...", "Downloading update..."), 0);
    let local = {}; try { const r = await fetch("version.json", { cache: "no-store" }); if (r.ok) (await r.json()).files.forEach(f => local[f.p] = f.h); } catch (e) {}
    const ch = new MessageChannel(); const res = await new Promise(res => { ch.port1.onmessage = e => { const m = e.data; if (m.t === "p") prog(L("Inapakua: ", "Downloading: ") + m.f + " (" + m.i + "/" + m.n + ")", m.i / m.n); else res(m); };
      sw.postMessage({ type: "update", base: u, ver: j.version, files: j.files, local }, [ch.port2]); setTimeout(() => res({ t: "err", e: "timeout" }), 15 * 60000); });
    prog(); if (res.t === "ok") { modal("✔ " + L("Maboresho yamepokelewa", "Update received"), `<p>MASSAI MIX v${esc(j.version)} ${L("imewekwa. Nyimbo zako ziko salama.", "is installed. Your songs are safe.")}</p><div class="row end"><button class="btn go" onclick="location.reload()">↻ ${L("Fungua toleo jipya", "Open new version")}</button></div>`); }
    else modal("✖ " + L("Haikukamilika", "Not completed"), `<p>${L("Hakuna kilichobadilika. Jaribu tena ukiwa na mtandao mzuri.", "Nothing changed. Try again with a better connection.")}</p>${res.e ? `<p class="mu" style="font-size:12px">${L("Faili lililoshindwa", "File that failed")}: ${esc(String(res.e))}</p>` : ""}<div class="row end"><button class="btn" data-close>OK</button></div>`); },
  auto() { if (LS.mx_updauto === "0" || !navigator.onLine) return; if (Date.now() - (+LS.mx_updchk || 0) < 6 * 36e5) return; setTimeout(() => this.check(false), 5000); }
};
window.addEventListener("online", () => Upd.auto());
// toleo jipya la programu likiingia lenyewe (service worker mpya), mwambie mtumiaji afungue upya
if ("serviceWorker" in navigator) { const had = !!navigator.serviceWorker.controller; let shown = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || shown) return; shown = true;
    try { modal("⬆ " + L("Toleo jipya limeingia", "New version installed"), `<p>${L("MASSAI MIX imesasishwa. Fungua upya ili uanze kulitumia. Nyimbo zako ziko salama.", "MASSAI MIX was updated. Reopen to start using it. Your songs are safe.")}</p><div class="row end"><button class="btn ghost" data-close>${L("Baadaye", "Later")}</button><button class="btn go" onclick="location.reload()">↻ ${L("Fungua upya", "Reopen")}</button></div>`); } catch (e) {} }); }
