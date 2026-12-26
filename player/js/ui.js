// MASSAI VIDEO PLAYER - mwonekano: orodha, historia, menyu, ishara za vidole, kibodi, PC na Android
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";

// ================================================================ library (everything ever opened)
const Lib = {
  items: new Map(), files: new Map(), sideSubs: new Map(), thumbs: new Map(),
  async load() { try { (await DB.all("items")).forEach(it => this.items.set(it.id, it)); } catch (e) {} },
  get(id) { return this.items.get(id); },
  save(it) { if (!it) return; this.items.set(it.id, it); const c = Object.assign({}, it); if (c.probe && JSON.stringify(c.probe).length > 60000) delete c.probe; DB.put("items", null, c).catch(() => {}); },
  remove(id) { this.items.delete(id); this.files.delete(id); DB.del("items", id).catch(() => {}); DB.del("blobs", id).catch(() => {}); DB.del("thumbs", id).catch(() => {}); DB.del("kv", "subs:" + id).catch(() => {}); },
  mk(o) { const old = this.items.get(o.id); const it = Object.assign({ added: Date.now(), last: 0 }, old || {}, o); this.items.set(it.id, it); return it; },
  base: n => String(n || "").replace(/\.[^.\\/]+$/, "").toLowerCase(),
  // files picked in the browser / phone (File objects)
  addFiles(list) {
    const all = [...list], media = all.filter(f => isMedia(f.name) || /^(video|audio)\//.test(f.type)), subs = all.filter(f => SUBF_RE.test(f.name));
    const out = media.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true })).map(f => {
      const id = "f:" + f.name + "|" + f.size + "|" + (f.lastModified || 0);
      const it = this.mk({ id, kind: this.items.get(id) && this.items.get(id).kind === "kept" ? "kept" : "file", name: f.name, size: f.size, mtime: f.lastModified, folder: (f.webkitRelativePath || "").split("/").slice(0, -1).join("/"), audio: isAudioName(f.name) || /^audio\//.test(f.type) });
      this.files.set(id, f); return it; });
    for (const s of subs) { const b = this.base(s.name).replace(/\.(eng|en|swa|sw|fre|fr|ara|ar|por|pt|spa|es|und|forced|sdh)$/i, ""); const m = out.find(it => this.base(it.name) === b) || (out.length === 1 ? out[0] : null);
      if (m) { const a = this.sideSubs.get(m.id) || []; if (!a.some(x => x.name === s.name)) a.push(s); this.sideSubs.set(m.id, a); } else if (P.item) Subs2.addFile(s); }
    out.forEach(it => this.save(it)); return out;
  },
  addPC(list) { return list.filter(f => isMedia(f.path)).map(f => { const it = this.mk({ id: "p:" + f.path.toLowerCase(), kind: "pc", path: f.path, name: f.name || f.path.split(/[\\/]/).pop(), size: f.size, mtime: f.mtime, folder: f.path.split(/[\\/]/).slice(-2, -1)[0] || "", audio: isAudioName(f.path) }); this.save(it); return it; }); },
  addDroid(list) { return list.map(f => { const it = this.mk({ id: "a:" + (f.id || f.uri), kind: "android", uri: f.uri, mid: f.id, name: f.name, size: f.size, dur: f.dur ? f.dur / 1000 : 0, folder: f.folder || "", w: f.w, h: f.h, audio: !!f.audio || isAudioName(f.name || "") }); this.save(it); return it; }); },
  addURL(u) { const nm = decodeURIComponent(u.split("?")[0].split("/").pop() || u) || u; const it = this.mk({ id: "u:" + u, kind: "url", url: u, name: nm, audio: isAudioName(nm) }); this.save(it); return it; },
  available(it) { return it.kind === "pc" ? Host.pc : it.kind === "android" ? IS_APK() : it.kind === "file" ? this.files.has(it.id) : true; },
  async keep(it) { const f = this.files.get(it.id); if (!f) return toast(L("Faili hili halipo wazi kwa sasa", "This file is not open right now"));
    prog(L("Inahifadhi ndani ya app... ", "Saving inside the app... ") + hsize(f.size), 0.5);
    try { await DB.put("blobs", it.id, f); it.kind = "kept"; this.save(it); prog(); toast("💾 " + L("Imehifadhiwa ndani ya app: itafunguka hata ukifunga", "Saved inside the app: it will open even after closing")); Panel.render(); }
    catch (e) { prog(); toast("✖ " + L("Nafasi haitoshi kuhifadhi video hii", "Not enough space to save this video"), 4000); } },
  // thumbnails
  async thumb(it) {
    if (this.thumbs.has(it.id)) return this.thumbs.get(it.id);
    const at = it.dur ? Math.min(it.dur * 0.12, 120) : 8; let u = null;
    if (it.audio) return null;
    if (it.kind === "pc") u = Host.url("thumb", { p: it.path, t: at.toFixed(1), w: 320 });
    else if (it.kind === "android") u = Droid.thumb(it);
    else { try { const d = await DB.get("thumbs", it.id); if (d) u = d; } catch (e) {}
      if (!u && (it.kind === "kept" || this.files.has(it.id))) u = await Thumbs.make(it, at); }
    this.thumbs.set(it.id, u); return u;
  }
};

// grabs a picture from a browser-playable video (one at a time, in the background)
const Thumbs = { q: Promise.resolve(),
  make(it, at) { return this.q = this.q.then(() => new Promise(async res => {
    let src = null; try { const f = it.kind === "kept" ? await DB.get("blobs", it.id) : Lib.files.get(it.id); if (!f) return res(null); src = URL.createObjectURL(f); } catch (e) { return res(null); }
    const v = document.createElement("video"); v.muted = true; v.preload = "metadata"; v.src = src; let done = false;
    const fin = u => { if (done) return; done = true; try { URL.revokeObjectURL(src); } catch (e) {} v.removeAttribute("src"); v.load(); if (u) DB.put("thumbs", it.id, u).catch(() => {}); res(u); };
    v.onloadedmetadata = () => { if (!it.dur && isFinite(v.duration)) { it.dur = v.duration; Lib.save(it); } try { v.currentTime = Math.min(at, (v.duration || 20) * 0.5); } catch (e) { fin(null); } };
    v.onseeked = () => { try { if (!v.videoWidth) return fin(null); const c = document.createElement("canvas"); c.width = 320; c.height = Math.round(320 * v.videoHeight / v.videoWidth); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); fin(c.toDataURL("image/jpeg", 0.72)); } catch (e) { fin(null); } };
    v.onerror = () => fin(null); setTimeout(() => fin(null), 9000); }).catch(() => null)); }
};

// ================================================================ the play queue
const Queue = {
  ids: [], cur: -1, played: new Set(),
  load() { try { this.ids = JSON.parse(LS.vp_queue || "[]").filter(id => Lib.items.has(id)); } catch (e) { this.ids = []; } },
  persist() { LS.vp_queue = JSON.stringify(this.ids.slice(0, 3000)); },
  set(items, start) { this.ids = items.map(i => i.id); this.cur = -1; this.played.clear(); this.persist(); if (start != null) this.play(start); Panel.render(); },
  add(items, playFirst) { const fresh = items.filter(i => !this.ids.includes(i.id)); this.ids.push(...fresh.map(i => i.id)); this.persist(); Panel.render(); if (playFirst && items[0]) this.play(this.ids.indexOf(items[0].id)); },
  remove(id) { const i = this.ids.indexOf(id); if (i < 0) return; this.ids.splice(i, 1); if (i < this.cur) this.cur--; this.persist(); Panel.render(); },
  move(from, to) { if (from === to) return; const curId = this.ids[this.cur]; const [x] = this.ids.splice(from, 1); this.ids.splice(to, 0, x); this.cur = this.ids.indexOf(curId); this.persist(); Panel.render(); },
  clear() { this.ids = []; this.cur = -1; this.persist(); Panel.render(); },
  async play(i, at) { const id = this.ids[i]; const it = Lib.get(id); if (!it) return;
    if (!Lib.available(it)) { if (it.kind === "file") { toast(L("Chagua faili hili tena: ", "Pick this file again: ") + it.name, 4000); return UI.openFiles(); } return toast(L("Faili hili linafunguka kwenye kifaa lilipotoka tu", "This file only opens on the device it came from"), 4000); }
    this.cur = i; this.played.add(id); Panel.render(); await P.open(it, at); },
  playItem(it, list, at) { const L2 = list && list.length ? list : [it]; if (!this.ids.includes(it.id) || (list && list.length)) this.set(L2); this.play(this.ids.indexOf(it.id), at); },
  next(auto) { if (!this.ids.length) return; let n;
    if (P.shuffle) { const left = this.ids.map((x, i) => i).filter(i => !this.played.has(this.ids[i])); if (!left.length) { if (P.loop !== "all" && auto) return this.finish(); this.played.clear(); n = Math.floor(Math.random() * this.ids.length); } else n = left[Math.floor(Math.random() * left.length)]; }
    else { n = this.cur + 1; if (n >= this.ids.length) { if (P.loop === "all" || !auto) n = 0; else return this.finish(); } }
    this.play(n, 0); },
  prev() { if (P.time() > 4) return P.seek(0); const n = this.cur - 1 < 0 ? this.ids.length - 1 : this.cur - 1; if (n >= 0) this.play(n, 0); },
  finish() { osd("✔ " + L("Orodha imeisha", "Playlist finished"), 2000); UI.state(); }
};

// ================================================================ Android helpers (the APK)
const Droid = {
  H: "https://massai.media/",
  url(it) { return this.H + "c/" + encodeURIComponent(it.uri); },
  thumb(it) { return it.mid ? this.H + "t/" + encodeURIComponent(it.mid) + (it.audio ? "?a=1" : "") : null; },
  remoteBlob(it) { const url = this.url(it), size = it.size || 0;
    return { size, slice(a, b) { return { arrayBuffer: async () => { const r = await fetch(url, { headers: { Range: "bytes=" + a + "-" + (Math.min(b, size) - 1) } }); return r.arrayBuffer(); } }; } }; },
  scan() { return new Promise(res => { if (!IS_APK() || !MassaiVideo.scan) return res([]); window.onMassaiScan = j => { try { res(typeof j === "string" ? JSON.parse(j) : j || []); } catch (e) { res([]); } }; MassaiVideo.scan(); setTimeout(() => res(null), 60000); }); },
  call(fn, ...a) { try { if (IS_APK() && MassaiVideo[fn]) return MassaiVideo[fn](...a); } catch (e) {} return null; }
};

// ================================================================ side panel (queue / history / phone)
const Panel = {
  tab: "q", folder: null, droid: null,
  open(tab) { if (tab) this.tab = tab; $("side").classList.add("on"); document.querySelectorAll(".tab[data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === this.tab)); this.render(); },
  close() { $("side").classList.remove("on"); },
  toggle() { $("side").classList.contains("on") ? this.close() : this.open(); },
  row(it, i, extra) { const p = it.dur && it.last ? Math.min(100, it.last / it.dur * 100) : it.done ? 100 : 0, cur = P.item && P.item.id === it.id;
    return `<div class="it ${cur ? "cur" : ""}" data-id="${esc(it.id)}" data-i="${i}" draggable="${this.tab === "q"}"><div class="th" data-th="${esc(it.id)}">${it.audio ? "🎵" : "🎬"}${it.dur ? `<span class="dl">${fmtT(it.dur)}</span>` : ""}${p ? `<div class="bar"><i style="width:${p}%"></i></div>` : ""}</div>
      <div class="tx"><b title="${esc(it.name)}">${cur ? "▶ " : ""}${esc(it.name.replace(/\.[^.]+$/, ""))}</b><small>${[it.kind === "kept" ? "💾" : "", (it.name.match(/\.([^.]+)$/) || [, ""])[1].toUpperCase(), it.w ? it.h + "p" : "", hsize(it.size), extra || ""].filter(Boolean).join(" · ")}</small></div>
      <button class="x" data-x="${esc(it.id)}" title="${L("Ondoa", "Remove")}">✕</button></div>`; },
  async render() { if (!$("side").classList.contains("on")) return UI.recent(); const q = ($("srch").value || "").toLowerCase(), list = $("list"), f = $("sfoot");
    const m = it => !q || it.name.toLowerCase().includes(q) || (it.folder || "").toLowerCase().includes(q);
    if (this.tab === "q") { const arr = Queue.ids.map(id => Lib.get(id)).filter(Boolean);
      list.innerHTML = arr.length ? arr.map((it, i) => m(it) ? this.row(it, i) : "").join("") : `<div class="empty">${L("Orodha iko tupu.<br>Fungua video au folda ili kuanza.", "The playlist is empty.<br>Open videos or a folder to start.")}</div>`;
      f.innerHTML = `<button class="hb" id="pfAdd">＋ ${L("Ongeza", "Add")}</button><button class="hb" id="pfM3u">💾 M3U</button><button class="hb" id="pfClr">🗑 ${L("Futa orodha", "Clear")}</button>`;
      $("pfAdd").onclick = () => UI.openFiles(true); $("pfClr").onclick = () => { if (confirm(L("Futa orodha yote? (faili zako hazifutwi)", "Clear the whole playlist? (your files are not deleted)"))) Queue.clear(); }; $("pfM3u").onclick = () => UI.exportM3U(); }
    else if (this.tab === "h") { const arr = [...Lib.items.values()].filter(it => it.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 300);
      list.innerHTML = arr.length ? arr.map((it, i) => m(it) ? this.row(it, i, new Date(it.lastPlayed).toLocaleDateString()) : "").join("") : `<div class="empty">${L("Hakuna historia bado.", "No history yet.")}</div>`;
      f.innerHTML = `<button class="hb" id="pfHc">🗑 ${L("Futa historia", "Clear history")}</button>`;
      $("pfHc").onclick = () => { if (!confirm(L("Futa historia yote na sehemu ulizoishia?", "Clear all history and resume points?"))) return; for (const it of Lib.items.values()) { it.lastPlayed = 0; it.last = 0; it.done = false; Lib.save(it); } this.render(); }; }
    else if (this.tab === "p") { if (!this.droid) { list.innerHTML = `<div class="empty">⏳ ${L("Inatafuta video kwenye simu...", "Looking for videos on the phone...")}</div>`; f.innerHTML = ""; return; }
      const items = this.droid.map(id => Lib.get(id)).filter(Boolean);
      if (!this.folder) { const g = {}; items.forEach(it => { const k = it.folder || L("Nyingine", "Other"); (g[k] = g[k] || []).push(it); });
        const ks = Object.keys(g).sort((a, b) => g[b].length - g[a].length);
        list.innerHTML = q ? items.filter(m).map((it, i) => this.row(it, i)).join("") : ks.map(k => `<div class="it fold" data-fold="${esc(k)}"><div class="th">📁</div><div class="tx"><b>${esc(k)}</b><small>${g[k].length} ${L("video", "videos")}</small></div></div>`).join("") || `<div class="empty">${L("Hakuna video zilizopatikana kwenye simu.", "No videos found on the phone.")}</div>`; }
      else { const arr = items.filter(it => (it.folder || L("Nyingine", "Other")) === this.folder);
        list.innerHTML = `<div class="it fold" data-up="1"><div class="th">⬅</div><div class="tx"><b>${esc(this.folder)}</b><small>${L("Rudi kwenye folda zote", "Back to all folders")}</small></div></div>` + arr.map((it, i) => m(it) ? this.row(it, i) : "").join(""); }
      f.innerHTML = `<button class="hb" id="pfRs">↻ ${L("Tafuta upya", "Rescan")}</button>`; $("pfRs").onclick = () => UI.phone(true); }
    this.thumbsIn(list);
  },
  thumbsIn(root) { const els = [...root.querySelectorAll("[data-th]")]; const io = this._io || (this._io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const it = Lib.get(e.target.dataset.th); if (!it) return; const u = await Lib.thumb(it); if (u) { e.target.style.backgroundImage = `url("${u}")`; e.target.classList.add("img"); } }), { root: null, rootMargin: "200px" }));
    els.forEach(el => { const it = Lib.get(el.dataset.th), u = it && Lib.thumbs.get(it.id); if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add("img"); } else io.observe(el); }); },
  list() { if (this.tab === "q") return Queue.ids.map(id => Lib.get(id)).filter(Boolean);
    if (this.tab === "h") return [...Lib.items.values()].filter(it => it.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed);
    const items = (this.droid || []).map(id => Lib.get(id)).filter(Boolean); return this.folder ? items.filter(it => (it.folder || L("Nyingine", "Other")) === this.folder) : items; }
};

// ================================================================ the user interface
const UI = {
  hideT: null,
  init() {
    $("verS").textContent = "v" + APP_VER; this.lang();
    if (Host.pc || IS_APK()) $("bExit").style.display = "";
    if (IS_APK()) { $("bPhone").style.display = ""; $("hPhone").style.display = ""; $("tabP").style.display = ""; }
    if (document.pictureInPictureEnabled && !IS_PHONE()) $("cPip").style.display = "";
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    on("bOpen", () => this.openFiles()); on("hOpen", () => this.openFiles()); on("bFolder", () => this.openFolder()); on("hFolder", () => this.openFolder());
    on("bPhone", () => this.phone()); on("hPhone", () => this.phone()); on("bUrl", () => this.openURL()); on("hUrl", () => this.openURL());
    on("bList", () => Panel.toggle()); on("sideX", () => Panel.close()); on("bSet", () => Menus.settings()); on("bUpd", () => Upd.check(true));
    on("bLang", () => { LANG = LANG === "sw" ? "en" : "sw"; LS.vp_lang = LANG; this.lang(); Panel.render(); this.state(); });
    on("bExit", () => this.exit()); on("logo", () => Menus.about());
    on("cPlay", () => P.toggle()); on("cPrev", () => Queue.prev()); on("cNext", () => Queue.next()); on("cB10", () => P.skip(-10)); on("cF10", () => P.skip(10)); on("cStop", () => P.stop());
    on("cMute", () => P.mute()); on("cRate", () => Menus.speed()); on("cCC", () => Menus.subs()); on("cAud", () => Menus.audio()); on("cPic", () => Menus.picture()); on("cMore", () => Menus.more());
    on("cLoop", () => { const o = ["all", "one", "none"]; P.loop = o[(o.indexOf(P.loop) + 1) % 3]; LS.vp_loop = P.loop; osd({ all: "🔁 " + L("Rudia orodha", "Repeat all"), one: "🔂 " + L("Rudia hii", "Repeat one"), none: "➡ " + L("Bila kurudia", "No repeat") }[P.loop]); this.state(); });
    on("cShuf", () => { P.shuffle = !P.shuffle; LS.vp_shuf = P.shuffle ? "1" : "0"; Queue.played.clear(); osd("🔀 " + (P.shuffle ? L("Changanya: ON", "Shuffle: ON") : L("Changanya: OFF", "Shuffle: OFF"))); this.state(); });
    on("cPip", () => { if (document.pictureInPictureElement) document.exitPictureInPicture(); else P.v.requestPictureInPicture().catch(() => toast("PiP ✖")); });
    on("cFull", () => this.full()); on("cBack", () => { if (this.isFull()) this.full(false); else { P.v.pause(); this.home(); } });
    on("lockb", () => { $("stage").classList.add("locked"); toast("🔒 " + L("Skrini imefungwa. Bofya 🔓 kufungua", "Screen locked. Tap 🔓 to unlock")); });
    on("unlock", () => $("stage").classList.remove("locked"));
    on("rnStart", () => { P.seek(0); $("rnote").classList.remove("on"); });
    $("vol").oninput = e => P.setVol(+e.target.value, true);
    $("inFiles").onchange = e => { this.gotFiles(e.target.files, this._addOnly); e.target.value = ""; };
    $("inFolder").onchange = e => { this.gotFiles(e.target.files); e.target.value = ""; };
    $("inSub").onchange = e => { if (e.target.files[0]) Subs2.addFile(e.target.files[0]); e.target.value = ""; };
    $("srch").oninput = () => Panel.render();
    document.querySelectorAll(".tab[data-tab]").forEach(b => b.onclick = () => { Panel.tab = b.dataset.tab; Panel.folder = null; if (b.dataset.tab === "p" && !Panel.droid) this.phone(); Panel.open(); });
    $("list").addEventListener("click", e => { const x = e.target.closest("[data-x]"); if (x) { e.stopPropagation(); const id = x.dataset.x; if (Panel.tab === "q") Queue.remove(id); else if (Panel.tab === "h") { const it = Lib.get(id); it.lastPlayed = 0; Lib.save(it); Panel.render(); } return; }
      const fo = e.target.closest("[data-fold]"); if (fo) { Panel.folder = fo.dataset.fold; Panel.render(); $("list").scrollTop = 0; return; }
      if (e.target.closest("[data-up]")) { Panel.folder = null; Panel.render(); return; }
      const r = e.target.closest(".it[data-id]"); if (!r) return; const it = Lib.get(r.dataset.id);
      if (Panel.tab === "q") Queue.play(+r.dataset.i); else Queue.playItem(it, Panel.tab === "p" ? Panel.list() : null);
      if (IS_PHONE()) Panel.close(); });
    $("list").addEventListener("contextmenu", e => { const r = e.target.closest(".it[data-id]"); if (!r) return; e.preventDefault(); Menus.item(Lib.get(r.dataset.id)); });
    this.dragList(); this.seekbar(); this.dropZone(); Gest.init(); Keys.init();
    const st = $("stage"); st.addEventListener("mousemove", () => this.poke()); st.addEventListener("mouseleave", () => { if (P.playing()) this.hideSoon(200); });
    $("ctl").addEventListener("mouseenter", () => { this._overCtl = true; this.poke(); }); $("ctl").addEventListener("mouseleave", () => { this._overCtl = false; this.poke(); });
    document.addEventListener("fullscreenchange", () => { document.body.classList.toggle("full", this.isFull()); setTimeout(() => P.layout(), 60); if (!this.isFull()) Droid.call("fullscreen", false); });
    window.massaiBack = () => { if (modalOpen()) { closeModal(); return "ok"; } if ($("side").classList.contains("on") && IS_PHONE()) { Panel.close(); return "ok"; } if (this.isFull()) { this.full(false); return "ok"; } if (P.item && !$("stage").classList.contains("noitem")) { P.v.pause(); this.home(); return "ok"; } return "exit"; };
    window.addEventListener("beforeunload", () => P.saveSpot(true));
    document.addEventListener("visibilitychange", () => { if (document.hidden) P.saveSpot(true); });
    this.viz(); Subs2.style(); this.state();
  },
  lang() { const T = { open: ["Fungua", "Open"], folder: ["Folda", "Folder"], phone: ["Video za simu", "Phone videos"], phone2: ["Simu", "Phone"], list: ["Orodha", "Playlist"], hist: ["Historia", "History"], tag: ["Cheza video na sauti za aina zote · bila mtandao · subtitle · HD", "Play every kind of video and audio · offline · subtitles · HD"], drop: ["Buruta video au folda hapa, au chagua:", "Drag videos or a folder here, or choose:"], openv: ["Fungua video", "Open videos"], openf: ["Fungua folda", "Open a folder"], url: ["Kiungo (URL)", "Link (URL)"], fromstart: ["Anza mwanzo", "Start over"] };
    document.querySelectorAll("[data-l]").forEach(e => { const t = T[e.dataset.l]; if (t) e.textContent = LANG === "en" ? t[1] : t[0]; });
    $("bLang").textContent = LANG.toUpperCase(); $("srch").placeholder = "🔍 " + L("Tafuta...", "Search..."); document.documentElement.lang = LANG; },

  // ---------------------------------------------------------------- opening things
  openFiles(addOnly) { this._addOnly = !!addOnly; if (Host.pc) return Host.send({ cmd: "open", add: !!addOnly }); $("inFiles").click(); },
  openFolder() { if (Host.pc) return Host.send({ cmd: "folder" }); $("inFolder").click(); },
  gotFiles(fl, addOnly) { const items = Lib.addFiles(fl); if (!items.length) { if ([...fl].some(f => SUBF_RE.test(f.name))) return; return toast(L("Hakuna video wala sauti kwenye ulichochagua", "No video or audio in what you chose"), 3500); } this.addItems(items, addOnly); },
  addItems(items, addOnly) { if (!items.length) return;
    if (addOnly || (P.item && P.playing() && LS.vp_openmode === "add")) { Queue.add(items); toast("＋ " + items.length + L(" zimeongezwa kwenye orodha", " added to the playlist")); }
    else { Queue.set(items, 0); }
    if (items.length > 1) toast("🎬 " + items.length + L(" kwenye orodha", " in the playlist")); },
  openURL() { modal("🔗 " + L("Fungua kiungo (URL)", "Open a link (URL)"), `<p class="mu" style="margin-top:0">${L("Weka kiungo cha video au sauti (mp4, webm, m3u8, mp3...)", "Enter a video or audio link (mp4, webm, m3u8, mp3...)")}${Host.pc ? L(". Kwenye PC aina nyingi zaidi zinafunguka kwa ffmpeg (HLS, RTMP, RTSP).", ". On PC many more types open through ffmpeg (HLS, RTMP, RTSP).") : ""}</p><input class="in" id="uIn" placeholder="https://..." autocomplete="off"><div class="row end"><button class="btn ghost" data-close>${L("Ghairi", "Cancel")}</button><button class="btn go" id="uOk">▶ ${L("Cheza", "Play")}</button></div>`);
    const go = () => { const u = $("uIn").value.trim(); if (!/^(https?|rtmp|rtsp|rtp|udp|mms|srt):\/\//i.test(u)) return toast(L("Kiungo si sahihi", "Invalid link")); closeModal(); const it = Lib.addURL(u);
      if (Host.pc && !/^https?:/i.test(u)) { it.probe = { streams: [{ codec_type: "video", codec_name: "x" }] }; } Queue.playItem(it); };
    $("uOk").onclick = go; $("uIn").onkeydown = e => { if (e.key === "Enter") go(); }; setTimeout(() => $("uIn").focus(), 60); },
  async phone(force) { if (!IS_APK()) return toast(L("Inapatikana kwenye app ya simu (APK)", "Available in the phone app (APK)"));
    Panel.tab = "p"; Panel.folder = null; if (force) Panel.droid = null; Panel.open("p"); if (Panel.droid && !force) return;
    const list = await Droid.scan(); if (list == null) { Panel.droid = []; toast(L("Ruhusa ya kusoma video haikutolewa", "Permission to read videos was not given"), 4500); }
    else Panel.droid = Lib.addDroid(list).map(i => i.id); Panel.render(); },
  exportM3U() { const arr = Queue.ids.map(id => Lib.get(id)).filter(Boolean); if (!arr.length) return toast(L("Orodha iko tupu", "The playlist is empty"));
    const txt = "#EXTM3U\n" + arr.map(it => `#EXTINF:${Math.round(it.dur || -1)},${it.name}\n${it.path || it.url || it.name}`).join("\n") + "\n";
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "audio/x-mpegurl" })); a.download = "MASSAI_orodha.m3u"; document.body.appendChild(a); a.click(); a.remove(); },
  dropZone() { const st = $("stage"), dz = $("drop");
    const over = e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); dz.classList.add("over"); } };
    st.addEventListener("dragover", over); st.addEventListener("dragleave", e => { if (e.target === st || e.target === dz) dz.classList.remove("over"); });
    st.addEventListener("drop", async e => { e.preventDefault(); dz.classList.remove("over"); const fl = e.dataTransfer.files; if (!fl || !fl.length) return;
      if (Host.pc && chrome.webview.postMessageWithAdditionalObjects) { try { chrome.webview.postMessageWithAdditionalObjects(JSON.stringify({ cmd: "drop" }), fl); return; } catch (x) {} }
      const items = e.dataTransfer.items ? await this.walkDrop(e.dataTransfer.items) : [...fl]; this.gotFiles(items.length ? items : fl); }); },
  async walkDrop(items) { const out = [], ents = [...items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    const walk = async (en, path) => { if (en.isFile) await new Promise(r => en.file(f => { try { Object.defineProperty(f, "webkitRelativePath", { value: path + f.name }); } catch (e) {} out.push(f); r(); }, r));
      else if (en.isDirectory) { const rd = en.createReader(); let batch; do { batch = await new Promise(r => rd.readEntries(r, () => r([]))); for (const c of batch) await walk(c, path + en.name + "/"); } while (batch.length); } };
    for (const en of ents) await walk(en, ""); return out; },

  // ---------------------------------------------------------------- screens
  home() { $("stage").classList.add("noitem"); $("stage").classList.add("ctlon"); this.recent(); this.state(); },
  nowPlaying(it) { const st = $("stage"); st.classList.remove("noitem"); $("ttl").innerHTML = esc(it.name.replace(/\.[^.]+$/, "")) + (Queue.ids.length > 1 ? `<small>${Queue.cur + 1} / ${Queue.ids.length}</small>` : ""); $("artT").textContent = it.name.replace(/\.[^.]+$/, ""); document.title = it.name + " – " + APP_NAME; $("rnote").classList.remove("on");
    this.audioMode(!!it.audio); this.poke(); Panel.render(); },
  audioMode(on) { $("stage").classList.toggle("audio", !!on); if (on) P.graph(); },
  spin(on) { $("stage").classList.toggle("spin", !!on); },
  resumeNote(t) { $("rnT").textContent = "⏯ " + L("Inaendelea kutoka ", "Resuming from ") + fmtT(t); $("rnote").classList.add("on"); clearTimeout(this._rn); this._rn = setTimeout(() => $("rnote").classList.remove("on"), 6000); },
  async recent() { const el = $("recent"); if (!el) return; const arr = [...Lib.items.values()].filter(it => it.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 24);
    if (!arr.length) { el.innerHTML = ""; return; }
    el.innerHTML = `<h3>⏯ ${L("ENDELEA KUTAZAMA", "CONTINUE WATCHING")}</h3><div class="grid">${arr.map(it => { const p = it.dur && it.last ? Math.min(100, it.last / it.dur * 100) : it.done ? 100 : 0;
      return `<div class="card" data-rid="${esc(it.id)}"><div class="th" data-th="${esc(it.id)}">${it.audio ? "🎵" : "🎬"}${it.dur ? `<span class="dl">${fmtT(it.dur)}</span>` : ""}${p ? `<div class="bar"><i style="width:${p}%"></i></div>` : ""}</div><div class="nm">${esc(it.name.replace(/\.[^.]+$/, ""))}<small>${it.last > 5 && !it.done ? L("Ulifika ", "Stopped at ") + fmtT(it.last) : it.done ? "✔ " + L("Umemaliza", "Watched") : hsize(it.size)}${Lib.available(it) ? "" : " · " + L("chagua tena", "pick again")}</small></div></div>`; }).join("")}</div>`;
    el.querySelectorAll("[data-rid]").forEach(c => c.onclick = () => { const it = Lib.get(c.dataset.rid); if (!Lib.available(it)) { toast(L("Chagua faili hili tena: ", "Pick this file again: ") + it.name, 4000); return this.openFiles(); } Queue.playItem(it); });
    Panel.thumbsIn(el); },

  // ---------------------------------------------------------------- controls state
  poke() { $("stage").classList.add("ctlon"); clearTimeout(this.hideT); if (P.playing() && !this._overCtl && !modalOpen()) this.hideT = setTimeout(() => $("stage").classList.remove("ctlon"), 2800); },
  hideSoon(ms) { clearTimeout(this.hideT); this.hideT = setTimeout(() => { if (P.playing() && !this._overCtl) $("stage").classList.remove("ctlon"); }, ms); },
  state() { const v = P.v; if (!v) return; const pl = P.playing();
    $("cPlay").textContent = pl ? "⏸" : "▶"; $("cMute").textContent = P.muted || P.vol === 0 ? "🔇" : P.vol > 100 ? "📢" : "🔊";
    $("vol").value = P.muted ? 0 : P.vol; $("volN").textContent = (P.muted ? 0 : P.vol) + "%"; $("cRate").textContent = P.rate + "×";
    $("cLoop").textContent = P.loop === "one" ? "🔂" : "🔁"; $("cLoop").classList.toggle("on", P.loop !== "none"); $("cShuf").classList.toggle("on", P.shuffle);
    $("cCC").classList.toggle("on", Subs2.sel >= 0 && LS.vp_subon !== "0"); $("cAud").classList.toggle("on", LS.vp_eqon === "1" || LS.vp_night === "1" || P.vol > 100);
    const p = P.pic; $("cPic").classList.toggle("on", p.zoom !== 1 || p.rot || p.flipH || p.flipV || p.aspect !== "fit" || p.bri !== 100 || p.con !== 100 || p.sat !== 100 || !!p.hue);
    $("cMore").classList.toggle("on", !!P.ab || !!Sleep.at || Sleep.endOfItem);
    if (pl) this.poke(); else { clearTimeout(this.hideT); $("stage").classList.add("ctlon"); }
    if (navigator.mediaSession) try { navigator.mediaSession.playbackState = pl ? "playing" : "paused"; } catch (e) {}
    if (IS_APK() && P.item) { Droid.call("keepOn", pl); const bg = pl && LS.vp_bg === "1"; if (bg !== this._bg) { this._bg = bg; Droid.call("media", bg, P.item.name); } }
    this.tick(); },
  tick(forceT) { const t = forceT != null ? forceT : (P._seekT && P.mode === "stream" ? P._pendingSeek : P.time()), d = P.dur();
    if (!this._drag) { $("sFill").style.width = (d ? clamp(t / d, 0, 1) * 100 : 0) + "%"; $("sKnob").style.left = (d ? clamp(t / d, 0, 1) * 100 : 0) + "%"; $("tCur").textContent = fmtT(t); }
    $("tDur").textContent = LS.vp_remain === "1" && d ? "-" + fmtT(d - t) : fmtT(d);
    const v = P.v; let buf = 0; try { if (v.buffered.length) buf = (P.mode === "stream" ? P.base : 0) + v.buffered.end(v.buffered.length - 1); } catch (e) {} $("sBuf").style.width = (d ? clamp(buf / d, 0, 1) * 100 : 0) + "%";
    const ab = P.ab, sab = $("sAB"); if (ab && d) { sab.style.display = "block"; sab.style.left = ab.a / d * 100 + "%"; sab.style.width = ((ab.b != null ? ab.b : t) - ab.a) / d * 100 + "%"; } else sab.style.display = "none";
    Subs2.render(); },
  aspectName(a) { return { fit: L("Kawaida", "Fit"), fill: L("Jaza (kata)", "Fill (crop)"), stretch: L("Vuta", "Stretch") }[a] || a; },
  seekbar() { const s = $("seek"), pv = $("sPrev"); let pT = 0, pTimer = null;
    const at = x => { const r = s.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1); };
    const show = x => { const d = P.dur(); if (!d) return; const f = at(x), t = f * d; s.classList.add("show"); const r = s.getBoundingClientRect(); pv.style.left = clamp(f * r.width, 100, r.width - 100) + "px"; pv.querySelector("span").textContent = fmtT(t);
      const pi = pv.querySelector(".pi"); const it = P.item; if (it && it.audio) { pi.classList.add("noimg"); return; }
      if (Math.abs(t - pT) < Math.max(2, d / 300)) return; pT = t; clearTimeout(pTimer); pTimer = setTimeout(() => Preview.get(t).then(u => { if (u) { pi.classList.remove("noimg"); pi.style.backgroundImage = `url("${u}")`; } else pi.classList.add("noimg"); }), 90); };
    s.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || this._drag) show(e.clientX); if (this._drag) { const d = P.dur(); $("sFill").style.width = at(e.clientX) * 100 + "%"; $("sKnob").style.left = at(e.clientX) * 100 + "%"; $("tCur").textContent = fmtT(at(e.clientX) * d); } });
    s.addEventListener("pointerleave", () => { if (!this._drag) s.classList.remove("show"); });
    s.addEventListener("pointerdown", e => { if (!P.item) return; this._drag = true; s.classList.add("drag"); s.setPointerCapture(e.pointerId); show(e.clientX); $("sFill").style.width = at(e.clientX) * 100 + "%"; });
    const up = e => { if (!this._drag) return; this._drag = false; s.classList.remove("drag", "show"); P.seek(at(e.clientX) * P.dur()); this.poke(); };
    s.addEventListener("pointerup", up); s.addEventListener("pointercancel", () => { this._drag = false; s.classList.remove("drag", "show"); }); },
  dragList() { const L1 = $("list"); let from = -1;
    L1.addEventListener("dragstart", e => { const r = e.target.closest(".it[data-i]"); if (!r || Panel.tab !== "q") return; from = +r.dataset.i; r.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; });
    L1.addEventListener("dragover", e => { const r = e.target.closest(".it[data-i]"); if (from < 0 || !r) return; e.preventDefault(); L1.querySelectorAll(".over").forEach(x => x.classList.remove("over")); r.classList.add("over"); });
    L1.addEventListener("drop", e => { const r = e.target.closest(".it[data-i]"); if (from < 0 || !r) return; e.preventDefault(); Queue.move(from, +r.dataset.i); from = -1; });
    L1.addEventListener("dragend", () => { from = -1; L1.querySelectorAll(".drag,.over").forEach(x => x.classList.remove("drag", "over")); }); },
  isFull() { return !!document.fullscreenElement || document.body.classList.contains("full"); },
  full(on) { const want = on == null ? !this.isFull() : on;
    if (want) { const el = document.documentElement; (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).catch(() => {}); document.body.classList.add("full");
      Droid.call("fullscreen", true); const it = P.item; if (IS_APK() && it && it.w && it.h) Droid.call("orient", it.w >= it.h ? "land" : "port"); }
    else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); document.body.classList.remove("full"); Droid.call("fullscreen", false); Droid.call("orient", "auto"); }
    setTimeout(() => P.layout(), 80); },
  exit() { P.saveSpot(true); if (IS_APK()) return Droid.call("exit"); if (Host.pc) { Host.send({ cmd: "exit" }); return; } window.close(); },
  viz() { const c = $("viz"), g = c.getContext("2d");
    const draw = () => { requestAnimationFrame(draw); if (!$("stage").classList.contains("audio") || !P.an || document.hidden) return;
      const W = c.width = c.clientWidth * (devicePixelRatio || 1), H = c.height = c.clientHeight * (devicePixelRatio || 1); const n = 64, d = new Uint8Array(P.an.frequencyBinCount); P.an.getByteFrequencyData(d);
      g.clearRect(0, 0, W, H); const bw = W / n; for (let i = 0; i < n; i++) { const v = d[1 + Math.floor(Math.pow(i / n, 1.8) * d.length * 0.72)] / 255, h = Math.max(2, v * v * H * 0.95);
        const gr = g.createLinearGradient(0, H - h, 0, H); gr.addColorStop(0, "#ffd21f"); gr.addColorStop(0.5, "#ff2d46"); gr.addColorStop(1, "rgba(255,45,70,.1)"); g.fillStyle = gr; g.fillRect(i * bw + bw * 0.15, H - h, bw * 0.7, h); } };
    draw(); }
};

// seek-bar preview pictures: ffmpeg on PC, a hidden second video elsewhere
const Preview = { v: null, cache: new Map(), busy: null,
  async get(t) { const it = P.item; if (!it) return null; const k = it.id + "@" + Math.round(t / 2);
    if (this.cache.has(k)) return this.cache.get(k);
    let u = null;
    if (it.kind === "pc" || (Host.pc && it.kind === "url")) u = Host.url("thumb", { p: it.path || it.url, t: t.toFixed(1), w: 240 });
    else if (P.mode === "direct" && it.kind !== "url") u = await this.grab(t);
    if (this.cache.size > 300) this.cache.clear(); this.cache.set(k, u); return u; },
  grab(t) { return new Promise(res => { try {
      if (!this.v || this.v._src !== P.v.currentSrc) { this.v = document.createElement("video"); this.v.muted = true; this.v.preload = "auto"; if (P.v.crossOrigin) this.v.crossOrigin = "anonymous"; this.v.src = P.v.currentSrc; this.v._src = P.v.currentSrc; }
      const v = this.v; let done = false; const fin = u => { if (done) return; done = true; v.onseeked = null; res(u); };
      v.onseeked = () => { try { const c = document.createElement("canvas"); c.width = 240; c.height = Math.round(240 * (v.videoHeight || 9) / (v.videoWidth || 16)); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); fin(c.toDataURL("image/jpeg", 0.6)); } catch (e) { fin(null); } };
      v.currentTime = t; setTimeout(() => fin(null), 1500); } catch (e) { res(null); } }); }
};

// ================================================================ menus
const Menus = {
  speed() { const R = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
    modal("⏱ " + L("Kasi ya kucheza", "Playback speed"), `<div class="row">${R.map(r => `<button class="btn sm ${P.rate === r ? "on" : ""}" data-r="${r}">${r}×</button>`).join("")}</div>
      <div class="sl" style="margin-top:14px"><span>${L("Kasi maalum", "Custom")}</span><input type="range" id="rS" min="0.25" max="4" step="0.05" value="${P.rate}"><b id="rN">${P.rate}×</b></div>
      <label class="chk"><input type="checkbox" id="rPitch" ${P.v.preservesPitch !== false ? "checked" : ""}> ${L("Sauti ibaki ya kawaida (isiwe nyembamba)", "Keep normal voice pitch")}</label>
      <p class="note">⌨ [ ${L("punguza", "slower")} · ] ${L("ongeza", "faster")} · = ${L("kawaida", "normal")}</p><div class="row end"><button class="btn" data-close>OK</button></div>`);
    $("modB").querySelectorAll("[data-r]").forEach(b => b.onclick = () => { P.setRate(+b.dataset.r); this.speed(); });
    $("rS").oninput = e => { P.setRate(+e.target.value); $("rN").textContent = P.rate + "×"; };
    $("rPitch").onchange = e => { P.v.preservesPitch = e.target.checked; }; },

  subs() { const T = Subs2.tracks, g = k => LS["vp_s" + k];
    modal("💬 SUBTITLE", `
      <label class="chk"><input type="checkbox" id="sOn" ${LS.vp_subon !== "0" ? "checked" : ""}> ${L("Onyesha subtitle", "Show subtitles")}</label>
      <label class="fl">${L("CHAGUA SUBTITLE", "CHOOSE SUBTITLE")}</label>
      <div style="display:flex;flex-direction:column;gap:6px"><button class="btn sm ${Subs2.sel < 0 ? "on" : "ghost"}" data-ss="-1" style="text-align:left">✕ ${L("Hakuna", "None")}</button>
      ${T.map((t, i) => `<button class="btn sm ${Subs2.sel === i ? "on" : "ghost"}" data-ss="${i}" style="text-align:left">${Subs2.sel === i ? "✔ " : ""}${esc(t.label)}${t.img ? " <small class='mu'>(" + L("picha", "picture") + ")</small>" : ""}${t.cues ? ` <small class="mu">(${t.cues.length})</small>` : ""}</button>`).join("")}</div>
      <div class="row" style="margin-top:10px"><button class="btn sm" id="sFile">＋ ${L("Pakia faili (.srt .vtt .ass)", "Load file (.srt .vtt .ass)")}</button>${P.item && /\.mkv$/i.test(P.item.name) && P.item.kind !== "pc" ? `<button class="btn sm ghost" id="sScan">🔎 ${L("Tafuta ndani ya MKV", "Search inside MKV")}</button>` : ""}</div>
      <label class="fl">${L("KUCHELEWESHA / KUWAHISHA", "DELAY")} (G / H)</label>
      <div class="row"><button class="btn sm ghost" data-sd="-1">−1s</button><button class="btn sm ghost" data-sd="-0.1">−0.1</button><b id="sDl" style="min-width:64px;text-align:center">${Subs2.delay.toFixed(1)}s</b><button class="btn sm ghost" data-sd="0.1">+0.1</button><button class="btn sm ghost" data-sd="1">+1s</button><button class="btn sm ghost" data-sd="0">0</button></div>
      <label class="fl">${L("MTINDO WA MAANDISHI", "TEXT STYLE")}</label>
      <div class="grid2"><div><span class="mu">${L("Herufi", "Font")}</span><select class="in" id="sF">${[["sans", "Kawaida (Sans)"], ["serif", "Serif"], ["round", L("Mviringo", "Rounded")], ["mono", "Mono"], ["bold", L("Nzito (Impact)", "Heavy (Impact)")]].map(([k, n]) => `<option value="${k}" ${(g("font") || "sans") === k ? "selected" : ""}>${n}</option>`).join("")}</select></div>
       <div><span class="mu">${L("Rangi", "Color")}</span><div class="row">${["#ffffff", "#ffd21f", "#7cf3ff", "#9dff8a", "#ff9ad5"].map(c => `<button class="btn sm ${(g("color") || "#ffffff") === c ? "on" : "ghost"}" data-sc="${c}" style="width:34px;height:30px;padding:0;background:${c}"></button>`).join("")}<input type="color" id="sCc" value="${g("color") || "#ffffff"}" style="width:34px;height:30px;border:0;background:none"></div></div></div>
      <div class="sl"><span>${L("Ukubwa", "Size")}</span><input type="range" id="sZ" min="2.5" max="10" step="0.25" value="${g("size") || 5}"><b id="sZn">${g("size") || 5}</b></div>
      <div class="sl"><span>${L("Mandharinyuma", "Background")}</span><input type="range" id="sB" min="0" max="100" step="5" value="${g("bg") || 35}"><b id="sBn">${g("bg") || 35}%</b></div>
      <div class="sl"><span>${L("Urefu kutoka chini", "Height")}</span><input type="range" id="sP" min="2" max="40" step="1" value="${g("pos") || 7}"><b id="sPn">${g("pos") || 7}%</b></div>
      <label class="chk"><input type="checkbox" id="sBold" ${g("bold") === "1" ? "checked" : ""}> ${L("Herufi nzito", "Bold")}</label>
      <label class="chk"><input type="checkbox" id="sEdge" ${g("edge") !== "0" ? "checked" : ""}> ${L("Kivuli kuzunguka herufi", "Outline / shadow")}</label>
      <div class="subprev"><span><i>${L("Hivi ndivyo subtitle itakavyoonekana", "This is how subtitles will look")}</i></span></div>
      <div class="row end"><button class="btn" data-close>OK</button></div>`, true);
    const B = $("modB"), set = (k, v) => { LS["vp_s" + k] = v; Subs2.style(); };
    B.querySelectorAll("[data-ss]").forEach(b => b.onclick = async () => { LS.vp_subon = "1"; await Subs2.select(+b.dataset.ss); this.subs(); });
    B.querySelectorAll("[data-sd]").forEach(b => b.onclick = () => { const d = +b.dataset.sd; Subs2.delay = d === 0 ? 0 : Math.round((Subs2.delay + d) * 10) / 10; $("sDl").textContent = Subs2.delay.toFixed(1) + "s"; Subs2.persist(); Subs2.render(true); });
    B.querySelectorAll("[data-sc]").forEach(b => b.onclick = () => { set("color", b.dataset.sc); this.subs(); });
    $("sCc").oninput = e => set("color", e.target.value); $("sF").onchange = e => set("font", e.target.value);
    $("sZ").oninput = e => { set("size", e.target.value); $("sZn").textContent = e.target.value; }; $("sB").oninput = e => { set("bg", e.target.value); $("sBn").textContent = e.target.value + "%"; };
    $("sP").oninput = e => { set("pos", e.target.value); $("sPn").textContent = e.target.value + "%"; };
    $("sBold").onchange = e => set("bold", e.target.checked ? "1" : "0"); $("sEdge").onchange = e => set("edge", e.target.checked ? "1" : "0");
    $("sOn").onchange = e => { LS.vp_subon = e.target.checked ? "1" : "0"; Subs2.render(true); UI.state(); };
    $("sFile").onclick = () => { closeModal(); $("inSub").click(); };
    if ($("sScan")) $("sScan").onclick = () => { closeModal(); Subs2.scanMKV(P.item.kind === "android" ? Droid.remoteBlob(P.item) : Lib.files.get(P.item.id), false); }; },

  audio() { const st = P.probe && P.probe.streams ? P.probe.streams.filter(s => s.codec_type === "audio") : [], cur = P.plan && P.plan.a != null ? P.plan.a : 0, vals = P.eqVals();
    modal("🎚 " + L("Sauti", "Audio"), `
      ${st.length > 1 ? `<label class="fl">${L("LUGHA / NYIMBO ZA SAUTI", "AUDIO TRACKS")}</label><div style="display:flex;flex-direction:column;gap:6px">${st.map((s, i) => { const tg = s.tags || {}; return `<button class="btn sm ${cur === i ? "on" : "ghost"}" data-at="${i}" style="text-align:left">${cur === i ? "✔ " : ""}${esc([tg.title, LANGS[tg.language] != null ? LANGS[tg.language] : tg.language].filter(Boolean).join(" - ") || L("Sauti ", "Audio ") + (i + 1))} <small class="mu">${esc(s.codec_name || "")} ${s.channels ? s.channels + "ch" : ""}</small></button>`; }).join("")}</div>` : ""}
      <div class="sl" style="margin-top:12px"><span>${L("Sauti (hadi 200%)", "Volume (up to 200%)")}</span><input type="range" id="aV" min="0" max="200" value="${P.vol}"><b id="aVn">${P.vol}%</b></div>
      <label class="chk"><input type="checkbox" id="aN" ${LS.vp_night === "1" ? "checked" : ""}> 🌙 ${L("Sauti ya usiku: maneno yasikike, milio mikubwa ipungue", "Night mode: clear voices, loud bangs reduced")}</label>
      <label class="chk"><input type="checkbox" id="aE" ${LS.vp_eqon === "1" ? "checked" : ""}> ${L("Washa Equalizer (EQ)", "Enable equalizer")}</label>
      <div class="row">${Object.keys(EQ_PRE).map(k => `<button class="btn sm ghost" data-ep="${k}">${{ flat: L("Sawa", "Flat"), bass: "Bass", voice: L("Maneno", "Voice"), movie: L("Filamu", "Movie"), music: L("Muziki", "Music"), treble: "Treble", night: L("Usiku", "Night") }[k]}</button>`).join("")}</div>
      <div class="eq">${EQ_F.map((f, i) => `<div><input type="range" min="-12" max="12" step="1" value="${vals[i]}" data-eq="${i}"><small>${f >= 1000 ? f / 1000 + "k" : f}</small></div>`).join("")}</div>
      <p class="note">${L("Sauti juu ya 100% na EQ zinatumia injini ya sauti ya app.", "Volume above 100% and EQ use the app's audio engine.")}</p>
      <div class="row end"><button class="btn" data-close>OK</button></div>`, true);
    const B = $("modB");
    B.querySelectorAll("[data-at]").forEach(b => b.onclick = () => { if (!Host.pc) return; const a = +b.dataset.at; P.plan = Object.assign({}, P.plan, { mode: "stream", v: P.plan && P.plan.v === "enc" ? "enc" : "copy", a }); P.stream(P.time()); closeModal(); osd("🎧 " + b.textContent.trim()); });
    $("aV").oninput = e => { P.setVol(+e.target.value, true); $("aVn").textContent = P.vol + "%"; };
    $("aN").onchange = e => { LS.vp_night = e.target.checked ? "1" : "0"; if (P.graph()) P.applyNight(); UI.state(); };
    $("aE").onchange = e => { LS.vp_eqon = e.target.checked ? "1" : "0"; if (P.graph()) P.applyEQ(); UI.state(); };
    B.querySelectorAll("[data-eq]").forEach(s => s.oninput = () => { const v = P.eqVals(); v[+s.dataset.eq] = +s.value; LS.vp_eq = JSON.stringify(v); LS.vp_eqon = "1"; $("aE").checked = true; if (P.graph()) P.applyEQ(); });
    B.querySelectorAll("[data-ep]").forEach(b => b.onclick = () => { LS.vp_eq = JSON.stringify(EQ_PRE[b.dataset.ep]); LS.vp_eqon = "1"; if (P.graph()) P.applyEQ(); this.audio(); }); },

  picture() { const p = P.pic;
    modal("🎨 " + L("Picha", "Picture"), `
      <label class="fl">${L("UWIANO / UKUBWA", "ASPECT")} (A)</label>
      <div class="row">${["fit", "fill", "stretch", "16:9", "4:3", "21:9", "1:1", "9:16"].map(a => `<button class="btn sm ${p.aspect === a ? "on" : "ghost"}" data-as="${a}">${UI.aspectName(a)}</button>`).join("")}</div>
      <div class="sl"><span>Zoom (Z)</span><input type="range" id="pZ" min="0.5" max="4" step="0.05" value="${p.zoom}"><b id="pZn">${Math.round(p.zoom * 100)}%</b></div>
      <label class="fl">${L("KUZUNGUSHA", "ROTATE")} (R)</label>
      <div class="row">${[0, 90, 180, 270].map(r => `<button class="btn sm ${p.rot === r ? "on" : "ghost"}" data-rt="${r}">${r}°</button>`).join("")}<button class="btn sm ${p.flipH ? "on" : "ghost"}" id="pFh">⇋ ${L("Geuza kushoto-kulia", "Mirror")}</button><button class="btn sm ${p.flipV ? "on" : "ghost"}" id="pFv">⇅ ${L("Pindua juu-chini", "Flip")}</button></div>
      <label class="fl">${L("RANGI NA MWANGA", "COLOR & LIGHT")}</label>
      <div class="sl"><span>${L("Mwanga", "Brightness")}</span><input type="range" id="pB" min="30" max="200" value="${p.bri}"><b id="pBn">${p.bri}%</b></div>
      <div class="sl"><span>${L("Utofauti", "Contrast")}</span><input type="range" id="pC" min="30" max="200" value="${p.con}"><b id="pCn">${p.con}%</b></div>
      <div class="sl"><span>${L("Rangi", "Saturation")}</span><input type="range" id="pS" min="0" max="250" value="${p.sat}"><b id="pSn">${p.sat}%</b></div>
      <div class="sl"><span>${L("Rangi (hue)", "Hue")}</span><input type="range" id="pH" min="-180" max="180" value="${p.hue}"><b id="pHn">${p.hue}°</b></div>
      <div class="row end"><button class="btn ghost" id="pR">↺ ${L("Rudisha yote", "Reset all")}</button><button class="btn" data-close>OK</button></div>`, true);
    const B = $("modB"), redo = () => { P.applyFilter(); UI.state(); };
    B.querySelectorAll("[data-as]").forEach(b => b.onclick = () => { p.aspect = b.dataset.as; redo(); this.picture(); });
    B.querySelectorAll("[data-rt]").forEach(b => b.onclick = () => { p.rot = +b.dataset.rt; redo(); this.picture(); });
    $("pFh").onclick = () => { p.flipH = !p.flipH; redo(); this.picture(); }; $("pFv").onclick = () => { p.flipV = !p.flipV; redo(); this.picture(); };
    $("pZ").oninput = e => { p.zoom = +e.target.value; $("pZn").textContent = Math.round(p.zoom * 100) + "%"; P.layout(); UI.state(); };
    [["pB", "bri", "%"], ["pC", "con", "%"], ["pS", "sat", "%"], ["pH", "hue", "°"]].forEach(([id, k, u]) => $(id).oninput = e => { p[k] = +e.target.value; $(id + "n").textContent = p[k] + u; redo(); });
    $("pR").onclick = () => { Object.assign(p, { zoom: 1, aspect: "fit", rot: 0, flipH: false, flipV: false, bri: 100, con: 100, sat: 100, hue: 0, panX: 0, panY: 0 }); redo(); this.picture(); }; },

  more() { const ab = P.ab;
    modal("⋯ " + L("Zaidi", "More"), `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button class="btn" id="mShot">📸 ${L("Piga picha ya skrini", "Screenshot")}</button>
      <button class="btn ${ab ? "on" : ""}" id="mAB">🔁 A-B ${ab ? (ab.b != null ? fmtT(ab.a) + "–" + fmtT(ab.b) : "A=" + fmtT(ab.a)) : L("(rudia sehemu)", "(repeat part)")}</button>
      <button class="btn" id="mStepB">|◀ ${L("Fremu nyuma", "Frame back")}</button><button class="btn" id="mStepF">▶| ${L("Fremu mbele", "Frame forward")}</button>
      <button class="btn" id="mJump">⤵ ${L("Ruka hadi muda...", "Jump to time...")}</button><button class="btn" id="mInfo">ℹ ${L("Taarifa za faili", "File info")}</button>
      <button class="btn" id="mLoop">${P.loop === "one" ? "🔂" : "🔁"} ${{ all: L("Rudia orodha", "Repeat all"), one: L("Rudia hii", "Repeat one"), none: L("Bila kurudia", "No repeat") }[P.loop]}</button>
      <button class="btn ${P.shuffle ? "on" : ""}" id="mShuf">🔀 ${L("Changanya", "Shuffle")}</button>
      <button class="btn" id="mList">☰ ${L("Orodha", "Playlist")}</button><button class="btn" id="mKeys">⌨ ${L("Njia za mkato", "Shortcuts")}</button>
      ${P.item && P.item.kind === "file" ? `<button class="btn" id="mKeep">💾 ${L("Hifadhi ndani ya app", "Keep inside the app")}</button>` : ""}
      </div><label class="fl">🌙 ${L("KIPIMA MUDA CHA KUZIMA", "SLEEP TIMER")}${Sleep.at ? " · " + fmtT((Sleep.at - Date.now()) / 1000) : Sleep.endOfItem ? " · " + L("mwisho wa video", "end of video") : ""}</label>
      <div class="row">${[0, 15, 30, 45, 60, 90].map(m => `<button class="btn sm ghost" data-sl="${m}">${m ? m + L(" dk", " min") : L("Zima", "Off")}</button>`).join("")}<button class="btn sm ghost" data-sl="end">${L("Video ikiisha", "End of video")}</button></div>
      <div class="row end"><button class="btn" data-close>OK</button></div>`);
    const c = (id, f) => { const e = $(id); if (e) e.onclick = () => { closeModal(); f(); }; };
    c("mShot", () => P.shot()); c("mAB", () => P.setAB()); c("mStepB", () => P.step(-1)); c("mStepF", () => P.step(1)); c("mInfo", () => this.info()); c("mKeys", () => this.keys()); c("mList", () => Panel.open("q"));
    c("mLoop", () => $("cLoop").click()); c("mShuf", () => $("cShuf").click()); c("mKeep", () => Lib.keep(P.item));
    c("mJump", () => { const s = prompt(L("Weka muda (mfano 1:23:45 au 12:30)", "Enter a time (e.g. 1:23:45 or 12:30)"), fmtT(P.time())); if (!s) return; const t = s.split(":").reverse().reduce((a, x, i) => a + (+x || 0) * Math.pow(60, i), 0); P.seek(t); });
    $("modB").querySelectorAll("[data-sl]").forEach(b => b.onclick = () => { closeModal(); Sleep.set(b.dataset.sl === "end" ? "end" : +b.dataset.sl); }); },

  info() { const it = P.item; if (!it) return; const v = P.v, pr = P.probe, rows = [[L("Jina", "Name"), it.name], [L("Mahali", "Location"), it.path || it.url || it.folder || "—"], [L("Ukubwa", "Size"), hsize(it.size) || "—"], [L("Urefu", "Duration"), fmtT(P.dur())], [L("Picha", "Picture"), v.videoWidth ? v.videoWidth + " × " + v.videoHeight : "—"], [L("Njia ya kucheza", "Playback"), P.mode === "stream" ? "ffmpeg (" + (P.plan.v === "copy" ? L("bila kubadilisha picha", "video copied") : L("inabadilishwa", "converted")) + ")" : L("Moja kwa moja", "Direct")]];
    if (pr && pr.streams) pr.streams.forEach(s => rows.push([{ video: "🎬 Video", audio: "🔊 " + L("Sauti", "Audio"), subtitle: "💬 Subtitle" }[s.codec_type] || s.codec_type, [s.codec_long_name || s.codec_name, s.width ? s.width + "×" + s.height : "", s.r_frame_rate && s.codec_type === "video" ? (eval(s.r_frame_rate) || 0).toFixed(2) + " fps" : "", s.channels ? s.channels + " ch" : "", s.sample_rate ? s.sample_rate + " Hz" : "", s.tags && s.tags.language || ""].filter(Boolean).join(" · ")]));
    if (pr && pr.format && pr.format.bit_rate) rows.push(["Bitrate", Math.round(pr.format.bit_rate / 1000) + " kb/s"]);
    modal("ℹ " + L("Taarifa za faili", "File info"), `<table class="info">${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</table><div class="row end"><button class="btn" data-close>OK</button></div>`, true); },

  keys() { const K = [["Space / K", L("Cheza / simamisha", "Play / pause")], ["← →", L("Rudi / songa sekunde 5", "Back / forward 5 s")], ["J / L", "−10s / +10s"], ["Ctrl + ← →", "−60s / +60s"], ["↑ ↓", L("Sauti juu / chini", "Volume up / down")], ["M", L("Kimya", "Mute")], ["F / " + L("bofya mara 2", "double-click"), L("Skrini nzima", "Fullscreen")], ["N / P", L("Inayofuata / iliyopita", "Next / previous")], ["[ ] =", L("Kasi: punguza / ongeza / kawaida", "Speed: slower / faster / normal")], ["S / V", L("Badili subtitle / washa-zima", "Cycle subtitles / on-off")], ["G / H", L("Subtitle: wahisha / chelewesha", "Subtitle delay − / +")], ["A / Z / R", L("Uwiano / zoom / zungusha", "Aspect / zoom / rotate")], [", .", L("Fremu nyuma / mbele", "Frame back / forward")], ["B", "A-B " + L("rudia sehemu", "repeat")], ["0 – 9", L("Ruka 0% – 90%", "Jump to 0% – 90%")], ["Ctrl + O", L("Fungua video", "Open videos")], ["Ctrl + Shift + O", L("Fungua folda", "Open a folder")], ["Shift + S", L("Picha ya skrini", "Screenshot")], ["I", L("Taarifa za faili", "File info")], ["T", L("Muda uliobaki / jumla", "Remaining / total time")], ["Esc", L("Toka skrini nzima", "Exit fullscreen")]];
    modal("⌨ " + L("Njia za mkato", "Keyboard shortcuts"), `<div class="kbd">${K.map(k => `<b>${esc(k[0])}</b><span>${esc(k[1])}</span>`).join("")}</div>${IS_PHONE() ? `<p class="note">📱 ${L("Simu: gusa mara 2 kushoto/kulia = ±10s · telezesha juu/chini kushoto = mwanga, kulia = sauti · telezesha kando = kusogeza · bana = zoom · bonyeza kwa muda = kasi 2×", "Phone: double-tap left/right = ±10 s · swipe up/down left = brightness, right = volume · swipe sideways = seek · pinch = zoom · long-press = 2× speed")}</p>` : ""}<div class="row end"><button class="btn" data-close>OK</button></div>`, true); },

  item(it) { if (!it) return; modal("🎬 " + esc(it.name), `<div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn" id="iPlay">▶ ${L("Cheza", "Play")}</button><button class="btn" id="iNext">⏭ ${L("Cheza baada ya hii", "Play next")}</button>
      ${it.kind === "file" ? `<button class="btn" id="iKeep">💾 ${L("Hifadhi ndani ya app", "Keep inside the app")}</button>` : ""}
      <button class="btn" id="iRes">↺ ${L("Anza upya (futa ulipoishia)", "Reset resume point")}</button>
      <button class="btn" id="iDel">🗑 ${L("Ondoa kwenye app", "Remove from the app")}</button></div><div class="row end"><button class="btn ghost" data-close>${L("Funga", "Close")}</button></div>`);
    const c = (id, f) => { const e = $(id); if (e) e.onclick = () => { closeModal(); f(); }; };
    c("iPlay", () => Queue.playItem(it, Panel.tab === "q" ? null : Panel.list())); c("iKeep", () => Lib.keep(it)); c("iRes", () => { it.last = 0; it.done = false; Lib.save(it); Panel.render(); });
    c("iNext", () => { Queue.remove(it.id); Queue.ids.splice(Queue.cur + 1, 0, it.id); Queue.persist(); Panel.render(); toast("⏭ " + it.name); });
    c("iDel", () => { Queue.remove(it.id); Lib.remove(it.id); Panel.render(); }); },

  settings() { const s = (k, d) => LS[k] || d;
    modal("⚙ " + L("Mipangilio", "Settings"), `
      <label class="fl">${L("LUGHA", "LANGUAGE")}</label><div class="row"><button class="btn sm ${LANG === "sw" ? "on" : "ghost"}" data-lg="sw">Kiswahili</button><button class="btn sm ${LANG === "en" ? "on" : "ghost"}" data-lg="en">English</button></div>
      <label class="fl">${L("KUENDELEA ULIPOISHIA", "RESUME PLAYBACK")}</label><div class="row">${[["auto", L("Endelea moja kwa moja", "Resume automatically")], ["off", L("Anza mwanzo daima", "Always start over")]].map(([k, n]) => `<button class="btn sm ${s("vp_resume", "auto") === k ? "on" : "ghost"}" data-rs="${k}">${n}</button>`).join("")}</div>
      <label class="chk"><input type="checkbox" id="stNext" ${LS.vp_autonext !== "0" ? "checked" : ""}> ${L("Cheza inayofuata yenyewe video ikiisha", "Play the next item automatically")}</label>
      <label class="chk"><input type="checkbox" id="stSub" ${LS.vp_subauto !== "0" ? "checked" : ""}> ${L("Washa subtitle zenyewe zikipatikana", "Turn on subtitles automatically when found")}</label>
      <label class="chk"><input type="checkbox" id="stRem" ${LS.vp_remain === "1" ? "checked" : ""}> ${L("Onyesha muda uliobaki badala ya jumla", "Show remaining time instead of total")}</label>
      <label class="chk"><input type="checkbox" id="stAdd" ${LS.vp_openmode === "add" ? "checked" : ""}> ${L("Video mpya ziongezwe mwisho wa orodha (badala ya kuanza upya)", "Add newly opened videos to the end of the playlist")}</label>
      ${IS_APK() ? `<label class="chk"><input type="checkbox" id="stBg" ${LS.vp_bg === "1" ? "checked" : ""}> ${L("Endelea kucheza sauti ukitoka kwenye app", "Keep playing sound when leaving the app")}</label>` : ""}
      ${Host.pc ? `<label class="fl">${L("UBORA WA KUBADILISHA (AVI, WMV, FLV...)", "CONVERSION QUALITY (AVI, WMV, FLV...)")}</label><div class="row">${[["auto", L("Kawaida (1080p)", "Normal (1080p)")], ["fast", L("Haraka (720p, PC dhaifu)", "Fast (720p, weak PC)")], ["high", L("Juu kabisa", "Highest")]].map(([k, n]) => `<button class="btn sm ${s("vp_txq", "auto") === k ? "on" : "ghost"}" data-tq="${k}">${n}</button>`).join("")}</div>
        <label class="chk"><input type="checkbox" id="stAssoc"> ${L("Fanya MASSAI VIDEO PLAYER ionekane kwenye 'Open with' ya Windows", "Show MASSAI VIDEO PLAYER in Windows 'Open with'")}</label>` : ""}
      <label class="fl">${L("MABORESHO", "UPDATES")}</label>
      <label class="chk"><input type="checkbox" id="stUpd" ${LS.vp_updauto !== "0" ? "checked" : ""}> ${L("Tafuta maboresho yenyewe (kila saa 6)", "Check for updates automatically (every 6 h)")}</label>
      <div class="row"><button class="btn sm" id="stChk">⟳ ${L("Tafuta sasa", "Check now")}</button><span class="mu">v${APP_VER}</span></div>
      <label class="fl">${L("DATA", "DATA")}</label>
      <div class="row"><button class="btn sm ghost" id="stClr">🗑 ${L("Futa historia na orodha zote", "Clear all history and playlists")}</button><button class="btn sm ghost" id="stKept">💾 ${L("Video zilizohifadhiwa ndani", "Videos kept inside")}</button></div>
      <div class="row end"><button class="btn ghost" id="stAbout">ℹ ${L("Kuhusu", "About")}</button><button class="btn" data-close>OK</button></div>`, true);
    const B = $("modB"), ck = (id, f) => { const e = $(id); if (e) e.onchange = () => f(e.checked); };
    B.querySelectorAll("[data-lg]").forEach(b => b.onclick = () => { LANG = b.dataset.lg; LS.vp_lang = LANG; UI.lang(); UI.state(); UI.recent(); this.settings(); });
    B.querySelectorAll("[data-rs]").forEach(b => b.onclick = () => { LS.vp_resume = b.dataset.rs; this.settings(); });
    B.querySelectorAll("[data-tq]").forEach(b => b.onclick = () => { LS.vp_txq = b.dataset.tq; this.settings(); });
    ck("stNext", v => LS.vp_autonext = v ? "1" : "0"); ck("stSub", v => LS.vp_subauto = v ? "1" : "0"); ck("stRem", v => { LS.vp_remain = v ? "1" : "0"; UI.tick(); });
    ck("stAdd", v => LS.vp_openmode = v ? "add" : "new"); ck("stBg", v => LS.vp_bg = v ? "1" : "0"); ck("stUpd", v => LS.vp_updauto = v ? "1" : "0");
    ck("stAssoc", v => { if (v) { Host.send({ cmd: "assoc" }); toast("✔ " + L("Sasa bofya kulia video yoyote → Open with → MASSAI VIDEO PLAYER", "Now right-click any video → Open with → MASSAI VIDEO PLAYER"), 6000); } });
    $("stChk").onclick = () => { closeModal(); Upd.check(true); }; $("stAbout").onclick = () => this.about();
    $("stClr").onclick = async () => { if (!confirm(L("Futa historia, orodha na sehemu ulizoishia? Video zilizohifadhiwa ndani hazifutwi.", "Clear history, playlists and resume points? Videos kept inside are not deleted."))) return; for (const it of [...Lib.items.values()]) if (it.kind !== "kept") Lib.remove(it.id); Queue.clear(); closeModal(); UI.home(); toast("✔"); };
    $("stKept").onclick = () => { const k = [...Lib.items.values()].filter(i => i.kind === "kept"); if (!k.length) return toast(L("Hakuna video zilizohifadhiwa ndani", "No videos kept inside")); closeModal(); Queue.set(k); Panel.open("q"); }; },

  about() { modal("ℹ " + APP_NAME, `<div class="row" style="align-items:center"><img src="assets/icon-192.png" style="width:84px;border-radius:20px"><div><b style="font:400 24px Anton,Impact,sans-serif">MASSAI <span style="color:var(--ac)">VIDEO</span> PLAYER</b><div class="mu">v${APP_VER} · ${Host.pc ? "PC (Windows)" : IS_APK() ? "Android" : "Web"}</div></div></div>
     <p>${L("Player ya video na sauti ya aina zote: subtitle, orodha, kuendelea ulipoishia, EQ, sauti hadi 200%, kuzungusha na kukuza picha, na mengi zaidi. Inafanya kazi bila mtandao.", "A player for every kind of video and audio: subtitles, playlists, resume, EQ, volume up to 200%, rotate and zoom, and much more. Works offline.")}</p>
     <table class="info"><tr><td>${L("Mtengenezaji", "Designer")}</td><td><b>${DESIGNER.name}</b></td></tr><tr><td>WhatsApp</td><td>${DESIGNER.wa}</td></tr><tr><td>Call / SMS</td><td>${DESIGNER.call} · ${DESIGNER.extra}</td></tr><tr><td>©</td><td>${DESIGNER.copy}</td></tr></table>
     <p style="text-align:center;font:400 22px Anton,Impact,sans-serif;color:var(--ac);letter-spacing:1px;margin:16px 0 4px">${DESIGNER.tag}</p>
     <div class="row end"><button class="btn" data-close>OK</button></div>`); }
};

// ================================================================ touch gestures (phone)
const Gest = {
  init() { const g = $("gest"); let st = null, lastTap = 0, tapT = null, lp = null, pinch = null;
    g.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; g.setPointerCapture(e.pointerId);
      if (st && st.id !== e.pointerId) { pinch = { d: 0, z: P.pic.zoom }; return; }
      st = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), mode: null, w: g.clientWidth, h: g.clientHeight, startT: P.time(), startV: P.vol, startB: this.bri() };
      clearTimeout(lp); lp = setTimeout(() => { if (st && !st.mode && P.playing()) { st.mode = "fast"; st.oldRate = P.rate; P.v.playbackRate = 2; osd("⏩ 2×", 99999); } }, 550); });
    g.addEventListener("pointermove", e => { if (!st || e.pointerType === "mouse") return;
      if (pinch) { const ps = this.pts || (this.pts = new Map()); ps.set(e.pointerId, [e.clientX, e.clientY]); if (ps.size >= 2) { const [a, b] = [...ps.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!pinch.d) pinch.d = d; else P.setZoom(pinch.z * d / pinch.d); } return; }
      if (e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.mode && Math.hypot(dx, dy) > 14) { clearTimeout(lp); st.mode = Math.abs(dx) > Math.abs(dy) ? "seek" : (st.x < st.w / 2 ? "bri" : "vol"); }
      if (st.mode === "seek") { const d = P.dur(); if (!d) return; const t = clamp(st.startT + dx / st.w * Math.min(d, 600), 0, d); st.to = t; osd((dx >= 0 ? "⏩ " : "⏪ ") + fmtT(t) + " <small style='opacity:.7'>(" + (dx >= 0 ? "+" : "−") + fmtT(Math.abs(t - st.startT)) + ")</small>", 99999); UI.tick(t); }
      else if (st.mode === "vol") { const v = clamp(st.startV - dy / st.h * 160, 0, 200); if (IS_APK() && MassaiVideo.setVolume && v <= 100) { Droid.call("setVolume", v / 100); P.vol = Math.round(v); P.applyVol(); } else P.setVol(v, true); this.bar(v / 200, "🔊 " + Math.round(v) + "%", "r"); }
      else if (st.mode === "bri") { const b = clamp(st.startB - dy / st.h * 1.4, 0.02, 1); this.setBri(b); this.bar(b, "☀ " + Math.round(b * 100) + "%", "l"); } });
    const end = e => { if (e.pointerType === "mouse") return; if (pinch) { if (this.pts) this.pts.delete(e.pointerId); if (!this.pts || this.pts.size < 2) { pinch = null; this.pts = null; } if (st && e.pointerId === st.id) st = null; return; }
      if (!st || e.pointerId !== st.id) return; clearTimeout(lp); const m = st.mode;
      if (m === "fast") { P.v.playbackRate = P.rate; $("osd").classList.remove("on"); }
      else if (m === "seek") { if (st.to != null) P.seek(st.to); $("osd").classList.remove("on"); }
      else if (m === "vol" || m === "bri") { $("gbar").style.display = "none"; UI.state(); }
      else if (!m) { const now = Date.now(), x = st.x, w = st.w;
        if (now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; if (x < w * 0.38) { P.skip(-10); this.rip("L"); } else if (x > w * 0.62) { P.skip(10); this.rip("R"); } else P.toggle(); }
        else { lastTap = now; tapT = setTimeout(() => { const s = $("stage"); if (s.classList.contains("ctlon") && P.playing()) s.classList.remove("ctlon"); else UI.poke(); }, 280); } }
      st = null; };
    g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
    g.addEventListener("click", e => { if (e.pointerType && e.pointerType !== "mouse") return; if (e.detail === 1) { clearTimeout(this._ct); this._ct = setTimeout(() => P.toggle(), 220); } });
    g.addEventListener("dblclick", () => { clearTimeout(this._ct); UI.full(); });
    g.addEventListener("wheel", e => { e.preventDefault(); if (e.ctrlKey) P.setZoom(P.pic.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); else P.setVol(P.vol + (e.deltaY < 0 ? 5 : -5)); }, { passive: false }); },
  rip(s) { const r = $("rip" + s); r.classList.add("on"); clearTimeout(r._t); r._t = setTimeout(() => r.classList.remove("on"), 450); },
  bar(f, txt, side) { const b = $("gbar"); b.style.display = "flex"; b.style.left = side === "l" ? "28px" : ""; b.style.right = side === "r" ? "28px" : ""; b.querySelector("i").style.height = Math.round(f * 160) + "px"; b.querySelector("span").textContent = txt; },
  _b: null,
  bri() { if (this._b != null) return this._b; const n = IS_APK() && MassaiVideo.getBrightness ? +MassaiVideo.getBrightness() : -1; return this._b = n >= 0 ? n : 0.6; },
  setBri(b) { this._b = b; if (IS_APK() && MassaiVideo.setBrightness) Droid.call("setBrightness", b); else { P.pic.bri = Math.round(40 + b * 100); P.applyFilter(); } }
};

// ================================================================ keyboard (like VLC)
const Keys = {
  init() { document.addEventListener("keydown", e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "checkbox") return; if (modalOpen()) { if (e.key === "Escape") closeModal(); return; }
    const k = e.key, c = e.ctrlKey || e.metaKey, s = e.shiftKey; let h = true;
    if (c && (k === "o" || k === "O")) s ? UI.openFolder() : UI.openFiles();
    else if (!P.item && k !== "Escape") h = false;
    else if (k === " " || k === "k" || k === "K" || k === "MediaPlayPause") P.toggle();
    else if (k === "ArrowLeft") P.skip(c ? -60 : s ? -2 : -5); else if (k === "ArrowRight") P.skip(c ? 60 : s ? 2 : 5);
    else if (k === "j" || k === "J") P.skip(-10); else if (k === "l" || k === "L") P.skip(10);
    else if (k === "ArrowUp") P.setVol(P.vol + 5); else if (k === "ArrowDown") P.setVol(P.vol - 5);
    else if (k === "m" || k === "M") P.mute(); else if (k === "f" || k === "F") UI.full(); else if (k === "Escape") { if (UI.isFull()) UI.full(false); else h = false; }
    else if (k === "n" || k === "N" || k === "MediaTrackNext") Queue.next(); else if (k === "p" || k === "P" || k === "MediaTrackPrevious") Queue.prev();
    else if (k === "[") P.setRate(P.rate - 0.25); else if (k === "]") P.setRate(P.rate + 0.25); else if (k === "=" || k === "+") P.setRate(1);
    else if (k === "S" && s) P.shot(); else if (k === "s") Subs2.cycle(); else if (k === "v" || k === "V") { LS.vp_subon = LS.vp_subon === "0" ? "1" : "0"; Subs2.render(true); osd("💬 " + (LS.vp_subon === "0" ? "OFF" : "ON")); UI.state(); }
    else if (k === "g" || k === "G") { Subs2.delay = Math.round((Subs2.delay - 0.1) * 10) / 10; osd("💬 " + Subs2.delay.toFixed(1) + "s"); Subs2.persist(); } else if (k === "h" || k === "H") { Subs2.delay = Math.round((Subs2.delay + 0.1) * 10) / 10; osd("💬 " + Subs2.delay.toFixed(1) + "s"); Subs2.persist(); }
    else if (k === "a" || k === "A") P.cycleAspect(); else if (k === "z" || k === "Z") P.setZoom(P.pic.zoom >= 2 ? 1 : P.pic.zoom + 0.25); else if (k === "r" || k === "R") P.rotate();
    else if (k === ",") P.step(-1); else if (k === ".") P.step(1); else if (k === "b" || k === "B") P.setAB();
    else if (k === "i" || k === "I") Menus.info(); else if (k === "t" || k === "T") { LS.vp_remain = LS.vp_remain === "1" ? "0" : "1"; UI.tick(); osd("⏱ " + fmtT(P.time()) + " / " + fmtT(P.dur())); }
    else if (/^[0-9]$/.test(k) && !c) P.seek(P.dur() * +k / 10); else if (k === "Home") P.seek(0); else if (k === "End") P.seek(P.dur() - 3);
    else h = false;
    if (h) { e.preventDefault(); UI.poke(); } }); }
};

// ================================================================ PC program messages
Host.on("files", m => { const items = Lib.addPC(m.files || []); if (!items.length) return toast(L("Hakuna video wala sauti", "No video or audio")); UI.addItems(items, m.add); });
Host.on("drop", m => { const items = Lib.addPC(m.files || []); const subs = (m.files || []).filter(f => SUBF_RE.test(f.path));
  if (items.length) UI.addItems(items); else if (subs.length && P.item) subs.forEach(f => fetch(Host.url("f", { p: f.path })).then(r => r.blob()).then(b => Subs2.addFile(new File([b], f.path.split(/[\\/]/).pop())))); });
Host.on("scan", m => prog(m.done ? null : L("Inatafuta video kwenye folda... ", "Scanning folder... ") + (m.n || 0), 0.5));

// ================================================================ start
(async function start() {
  await loadSettings(); LANG = LS.vp_lang || "sw";
  P.init(); UI.init(); await Lib.load(); Queue.load(); UI.recent();
  if ("serviceWorker" in navigator && !IS_PC) navigator.serviceWorker.register("sw.js").catch(() => {});
  if ("serviceWorker" in navigator && IS_PC) navigator.serviceWorker.register("sw.js").catch(() => {});
  setTimeout(() => { $("splash").style.opacity = 0; setTimeout(() => $("splash").remove(), 550); }, 1100);
  if (Host.pc) Host.send({ cmd: "ready" });
  if (IS_APK()) { const u = Droid.call("intentUri"); if (u) { const j = JSON.parse(u); const it = Lib.addDroid([j])[0]; Queue.playItem(it); }
    window.onMassaiIntent = j => { try { const it = Lib.addDroid([typeof j === "string" ? JSON.parse(j) : j])[0]; Queue.playItem(it); } catch (e) {} }; }
  Upd.auto();
})();
