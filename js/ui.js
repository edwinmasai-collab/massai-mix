// MASSAI MIX - DJ PLAYER | mwonekano na udhibiti
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
let MODE = LS.mx_mode || "dj", TRACKS = [], SOUNDS = [];
let NDECKS = Math.min(+LS.mx_decks || 2, MAX_DECKS());
const PADMODE = [LS.mx_pm0 || "cue", LS.mx_pm1 || "cue", "cue", "cue"];
const KN = {};          // knob values  key -> number
const bufCache = new Map();
const D = { lib: ["Maktaba", "Library"], addsongs: ["Ongeza nyimbo", "Add songs"], sfx: ["Sauti za DJ (SFX)", "DJ Sounds (SFX)"] };
function applyLang() { document.documentElement.lang = LANG; document.querySelectorAll("[data-t]").forEach(e => { const v = D[e.dataset.t]; if (v) e.textContent = v[LANG === "en" ? 1 : 0]; }); $("hLang").textContent = LANG === "en" ? "EN" : "SW"; $("tapTxt").textContent = L("GUSA KUANZA", "TAP TO START"); $("introSkip").textContent = L("Ruka ›", "Skip ›"); $("byeT").textContent = L("Kwaheri! Asante kwa kutumia MASSAI MIX", "Goodbye! Thanks for using MASSAI MIX"); }
const ICON = {
 play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
 next: '<svg viewBox="0 0 24 24"><path d="M6 6l8.5 6L6 18zm10 0h2v12h-2z"/></svg>', prev: '<svg viewBox="0 0 24 24"><path d="M18 6l-8.5 6L18 18zM6 6h2v12H6z"/></svg>',
 shuf: '<svg viewBox="0 0 24 24"><path d="M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2z"/></svg>',
 rep: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z"/></svg>'
};

// =================================================================== LIBRARY / TRACKS
async function refreshTracks() { TRACKS = (await DB.all("tracks").catch(() => [])).sort((a, b) => (b.demo ? 0 : 1) - (a.demo ? 0 : 1) || a.added - b.added); }
const TR = id => TRACKS.find(t => t.id === id);
function parseName(n) { const base = n.replace(/\.[^.]+$/, "").replace(/_/g, " ").replace(/\s+/g, " ").trim(); const m = base.split(/\s+-\s+|\s+–\s+/); return m.length > 1 ? { artist: m[0].trim(), title: m.slice(1).join(" - ").trim() } : { artist: "", title: base }; }
async function decodeBlob(blob) { Engine.init(); const ab = await blob.arrayBuffer(); return await new Promise((res, rej) => { const p = Engine.ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }
async function getBuffer(id) {
 if (bufCache.has(id)) { const b = bufCache.get(id); bufCache.delete(id); bufCache.set(id, b); return b; }
 const blob = await DB.blob(id); if (!blob) throw new Error("missing"); const b = await decodeBlob(blob);
 bufCache.set(id, b); const keep = new Set(Engine.decks.map(d => d.track && d.track.id)); for (const k of bufCache.keys()) { if (bufCache.size <= 4) break; if (!keep.has(k)) bufCache.delete(k); }
 return b;
}
async function importFiles(list, kind = "song", extra = {}) {
 const files = [...list].filter(f => /^audio\/|^video\/webm/.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|opus|flac|wma|webm|amr|3gp)$/i.test(f.name)); if (!files.length) return toast(L("Hakuna faili la sauti", "No audio files"));
 let ok = 0;
 for (let i = 0; i < files.length; i++) { const f = files[i]; prog(L("Inaongeza ", "Adding ") + (i + 1) + "/" + files.length + ": " + f.name, i / files.length);
  try { const buf = await decodeBlob(f); const nm = parseName(f.name); const id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
   const meta = Object.assign({ id, title: nm.title, artist: nm.artist, dur: buf.duration, bpm: Analyze.bpm(buf), peaks: Analyze.peaks(buf, 1000), added: Date.now(), size: f.size, type: f.type, kind, locked: false, demo: false, cues: [] }, extra);
   await DB.addTrack(meta, f); bufCache.set(id, buf); ok++; } catch (e) { toast("✖ " + f.name + L(" haikusomeka", " could not be read"), 3000); }
 }
 prog(); await refreshTracks(); renderLib(); if (MODE === "player") renderQueue(); if (ok) toast("✔ " + ok + L(" nyimbo zimeongezwa", " songs added"));
}
async function ensureDemos() {
 if (LS.mx_demos === "2") return; let gone = []; try { gone = JSON.parse(LS.mx_demosdel || "[]"); } catch (e) {}
 for (let i = 0; i < Demos.length; i++) { const d = Demos[i]; if (TR(d.id) || gone.includes(d.id)) continue;
  try { const r = await fetch("assets/demos/" + d.id + ".m4a"); if (!r.ok) throw 0; const blob = new Blob([await r.arrayBuffer()], { type: "audio/mp4" }); const buf = await decodeBlob(blob);
   await DB.addTrack({ id: d.id, title: d.title, artist: d.artist, dur: buf.duration, bpm: d.bpm, peaks: Analyze.peaks(buf, 1000), added: i, size: blob.size, type: "audio/mp4", kind: "song", locked: true, demo: true, cues: [] }, blob); } catch (e) { return; } }
 LS.mx_demos = "2"; await refreshTracks();
}
async function loadToDeck(i, id) {
 const t = TR(id); if (!t) return; Engine.init(); const d = Engine.decks[i];
 try { prog(L("Inapakia ", "Loading ") + t.title, 0.5); const b = await getBuffer(id); d.load(b, t); d.zoom = zoomPeaks(b); prog(); deckUI(i, true); Media.meta();
  toast("💿 " + (L("DEKI ", "DECK ") + "ABCD"[i]) + ": " + t.title); } catch (e) { prog(); toast("✖ " + L("Imeshindwa kupakia wimbo", "Could not load the song")); }
}
function zoomPeaks(b) { const sr = b.sampleRate, per = Math.floor(sr / 60), n = Math.floor(b.length / per), out = new Float32Array(n * 2), d0 = b.getChannelData(0), d1 = b.numberOfChannels > 1 ? b.getChannelData(1) : d0; let lp = 0;
 for (let i = 0; i < n; i++) { let mx = 0, lo = 0, al = 0; for (let j = i * per, e = j + per; j < e; j += 3) { const v = (d0[j] + d1[j]) * 0.5; const a = v < 0 ? -v : v; if (a > mx) mx = a; lp += 0.05 * (v - lp); lo += lp < 0 ? -lp : lp; al += a; } out[i * 2] = mx; out[i * 2 + 1] = al ? Math.min(1, lo / al * 1.7) : 0; } return out; }

// =================================================================== WIDGETS: knobs & faders
function knob(key, label, bip, cls = "") { const v = KN[key] != null ? KN[key] : (KN[key] = bip ? 0 : 0.75); return `<div class="knob ${cls}" data-knob="${key}" data-bip="${bip ? 1 : 0}"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="none" stroke="#000" stroke-width="3"/><path class="karc" fill="none" stroke="var(--dc,var(--acc))" stroke-width="3" stroke-linecap="round"/></svg><div class="kb"></div>${label ? `<div class="kl">${label}</div>` : ""}</div>`; }
function knobPaint(el) { const key = el.dataset.knob, bip = el.dataset.bip === "1", v = KN[key]; const n = bip ? (v + 1) / 2 : v; el.querySelector(".kb").style.setProperty("--rot", (-135 + n * 270) + "deg");
 const a0 = bip ? 0 : -135, a1 = -135 + n * 270, r = 21, c = 23, P = a => [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)]; const [x0, y0] = P(Math.min(a0, a1)), [x1, y1] = P(Math.max(a0, a1)); const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
 el.querySelector(".karc").setAttribute("d", Math.abs(a1 - a0) < 1 ? "" : `M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1}`); }
function fader(key, cls, def) { if (KN[key] == null) KN[key] = def; return `<div class="fad ${cls}" data-fad="${key}"><div class="ticks"></div><div class="tr"></div><div class="cap"></div></div>`; }
function faderPaint(el) { const key = el.dataset.fad, v = KN[key]; const h = el.classList.contains("h"); const bip = key.startsWith("pitch"); const n = bip ? (v + 1) / 2 : v;
 el.style.setProperty("--p", h ? (n * 100) + "%" : ((bip ? n : 1 - n) * 100) + "%"); }
function setParam(key, v) {
 KN[key] = v; const [p, d] = key.split("_"); const dk = Engine.decks[+d];
 if (p === "trim" && dk) dk.trim.gain.setTargetAtTime(Math.pow(v / 0.75, 2), Engine.ctx.currentTime, 0.02);
 else if ((p === "high" || p === "mid" || p === "low") && dk) dk.eq(p, v);
 else if (p === "filt" && dk) dk.filter(v);
 else if (p === "vol" && dk) dk.fader.gain.setTargetAtTime(v * v * 1.15, Engine.ctx.currentTime, 0.01);
 else if (p === "pitch" && dk) { dk.setPitch(v); const pv = document.querySelector(`[data-pv="${d}"]`); if (pv) pv.textContent = (v * dk.pitchRange * 100 >= 0 ? "+" : "") + (v * dk.pitchRange * 100).toFixed(1) + "%"; }
 else if (p === "fxamt" && dk) { ["echo", "reverb", "flanger"].forEach(f => { if (dk.fx[f]) dk.setFx(f, v); }); }
 else if (p === "xf") Engine.setXF(v);
 else if (p === "master") Engine.master.gain.setTargetAtTime(v * 1.2, Engine.ctx.currentTime, 0.02);
 else if (p === "pvol") Engine.master.gain.setTargetAtTime(v * 1.2, Engine.ctx.currentTime, 0.02);
}
function bindWidgets(root) {
 root.querySelectorAll("[data-knob]").forEach(el => { knobPaint(el); let y0, v0; const bip = el.dataset.bip === "1";
  el.onpointerdown = e => { Engine.init(); el.setPointerCapture(e.pointerId); y0 = e.clientY; v0 = KN[el.dataset.knob]; e.preventDefault(); };
  el.onpointermove = e => { if (y0 == null) return; let v = v0 + (y0 - e.clientY) / 140 * (bip ? 2 : 1); v = Math.max(bip ? -1 : 0, Math.min(1, v)); if (bip && Math.abs(v) < 0.035) v = 0; setParam(el.dataset.knob, v); knobPaint(el); };
  el.onpointerup = el.onpointercancel = () => { y0 = null; };
  el.ondblclick = () => { setParam(el.dataset.knob, bip ? 0 : 0.75); knobPaint(el); };
 });
 root.querySelectorAll("[data-fad]").forEach(el => { faderPaint(el); const h = el.classList.contains("h"), key = el.dataset.fad, bip = key.startsWith("pitch");
  const set = e => { const r = el.getBoundingClientRect(); let n = h ? (e.clientX - r.left - 10) / (r.width - 20) : (e.clientY - r.top - 8) / (r.height - 16); n = Math.max(0, Math.min(1, n)); let v = h ? n : bip ? n * 2 - 1 : 1 - n; if (bip && Math.abs(v) < 0.03) v = 0; setParam(key, v); faderPaint(el); };
  el.onpointerdown = e => { Engine.init(); el.setPointerCapture(e.pointerId); el._dn = true; set(e); e.preventDefault(); }; el.onpointermove = e => { if (el._dn) set(e); }; el.onpointerup = el.onpointercancel = () => { el._dn = false; };
  el.ondblclick = () => { setParam(key, bip ? 0 : key === "xf" ? 0.5 : 0.85); faderPaint(el); };
 });
}

// =================================================================== DJ VIEW
const PADCOL = ["#ff2d46", "#ff8a00", "#facc15", "#22c55e", "#22d3ee", "#3b82f6", "#a855f7", "#ec4899"];
const PMODES = [["cue", "HOT CUE", "#ff2d46"], ["loop", "LOOP", "#22c55e"], ["roll", "ROLL", "#22d3ee"], ["sampler", "SAMPLER", "#a855f7"], ["fx", "FX", "#ff8a00"]];
const pmName = (n, cmp) => cmp && IS_PHONE() ? ({ "HOT CUE": "CUE", SAMPLER: "SMPL" }[n] || n) : n;
const LOOPS = [0.25, 0.5, 1, 2, 4, 8, 16, 32], ROLLS = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8];
const FXP = [["echo", "ECHO"], ["reverb", "REVERB"], ["flanger", "FLANGER"], ["stutter", "STUTTER"], ["brake", L("BREKI", "BRAKE")], ["spin", "SPINBACK"], ["sweep", "FILTER↑"], ["drop", "BASS CUT"]];
const bfr = b => b < 1 ? "1/" + Math.round(1 / b) : String(b);
function deckHtml(i, cmp) {
 const jog = `<div class="jogwrap" data-jog="${i}"><canvas width="360" height="360"></canvas><button class="jogmode ${LS["mx_vinyl" + i] !== "0" ? "on" : ""}" data-act="vinyl" data-d="${i}">VINYL</button></div>`;
 const pitch = `<div class="pitch"><button class="rng" data-act="range" data-d="${i}">±${Math.round((Engine.decks[i] ? Engine.decks[i].pitchRange : 0.08) * 100)}%</button>${fader("pitch_" + i, "v pt", 0)}<div class="val" data-pv="${i}">+0.0%</div></div>`;
 const trans = `<div class="trans"><button class="pbtn cue" data-act="cue" data-d="${i}">CUE</button><button class="pbtn play" data-act="play" data-d="${i}">${ICON.play}</button><div class="grow"></div>
   <button class="lbtn" data-act="sync" data-d="${i}">SYNC</button><button class="lbtn" data-hold="bend-" data-d="${i}">◀</button><button class="lbtn" data-hold="bend+" data-d="${i}">▶</button></div>`;
 const loops = `<div class="loopbar"><button class="lbtn" data-act="lhalf" data-d="${i}">½×</button>${[1, 2, 4, 8, 16].map(b => `<button class="lbtn" data-loop="${b}" data-d="${i}">${b}</button>`).join("")}<button class="lbtn" data-act="ldbl" data-d="${i}">2×</button><button class="lbtn" data-act="lin" data-d="${i}">IN</button><button class="lbtn" data-act="lout" data-d="${i}">OUT</button><button class="lbtn" data-act="lexit" data-d="${i}">EXIT</button></div>`;
 const pads = `<div class="pmodes" data-pm="${i}">${PMODES.map(([k, n, c]) => `<button data-pmode="${k}" data-d="${i}" style="--pc:${c}" class="${PADMODE[i] === k ? "on" : ""}">${pmName(n, true)}</button>`).join("")}</div><div class="pads" data-pads="${i}">${Array.from({ length: 8 }, (_, n) => `<button class="pad" data-pad="${n}" data-d="${i}"></button>`).join("")}</div>`;
 const fx = cmp ? "" : `<div class="fxbar">${[["echo", "ECHO"], ["reverb", "REVERB"], ["flanger", "FLANGER"]].map(([k, n]) => `<button class="lbtn" data-fx="${k}" data-d="${i}">${n}</button>`).join("")}<button class="lbtn red" data-act="brake" data-d="${i}">${L("BREKI", "BRAKE")}</button><button class="lbtn red" data-act="spin" data-d="${i}">SPIN</button><div class="grow"></div>${knob("fxamt_" + i, "", false, "sm")}</div>`;
 const head = `<div class="dtop"><div class="dnum">${"ABCD"[i]}</div><div class="dinfo"><b data-title="${i}">${L("Hakuna wimbo", "No track")}</b><small data-artist="${i}">${L("Bonyeza LOAD kupakia", "Press LOAD to load")}</small></div><div class="dbpm"><b data-bpm="${i}">---</b><small>BPM</small></div><button class="load" data-act="load" data-d="${i}">LOAD</button></div>
  <canvas class="ov" data-ov="${i}" width="800" height="92"></canvas><div class="dtime"><b data-el="${i}">0:00.0</b><span data-key="${i}"></span><b class="rem" data-rem="${i}">-0:00.0</b></div>`;
 if (cmp) return `<section class="unit deck cmp" data-d="${i}">${head}<div class="dmid">${jog}<div class="cmpright">${trans.replace('<div class="trans">', '<div class="trans" style="margin:0;flex-wrap:wrap">')}${pads}</div>${pitch}</div>${loops}</section>`;
 return `<section class="unit deck" data-d="${i}">${head}<div class="dmid">${jog}${pitch}</div>${trans}${loops}${pads}${fx}</section>`;
}
function mixerHtml(n) {
 const ch = i => `<div class="ch deck" data-d="${i}" style="background:rgba(0,0,0,.35)"><div class="chn">${"ABCD"[i]}</div>${knob("trim_" + i, "TRIM", false, "sm")}<div class="kgap"></div>${knob("high_" + i, "HI", true, "sm")}<div class="kgap"></div>${knob("mid_" + i, "MID", true, "sm")}<div class="kgap"></div>${knob("low_" + i, "LOW", true, "sm")}<div class="kgap"></div>${knob("filt_" + i, "FILTER", true, "sm")}<div class="kgap"></div>
  <div class="fadrow"><div class="vu"><i data-vu="${i}"></i></div>${fader("vol_" + i, "v", 0.85)}</div>${n > 2 ? `<div class="xa" data-xa="${i}">${["A", "T", "B"].map(s => `<button data-xs="${s}" data-d="${i}">${s}</button>`).join("")}</div>` : ""}</div>`;
 return `<section class="unit mixer"><div class="screen"><canvas id="scr" width="900" height="300"></canvas><span class="mlbl">MASSAI MIX • WAVE</span></div>
  <div class="chans">${Array.from({ length: n }, (_, i) => ch(i)).join("")}</div>
  <div class="mmaster">${knob("master", "MASTER", false, "sm")}<div class="vu" style="height:46px"><i id="mvu"></i></div><div style="text-align:center"><div style="font-family:Orbitron;font-size:10px;color:var(--mu)">MASTER</div><b id="mbpm" style="font-family:Orbitron;font-size:16px;color:var(--acc)">---</b><div style="font-size:9px;color:var(--mu);font-family:Orbitron">BPM</div></div>
   <button class="lbtn" data-act="xcurve">${Engine.xfCurve === "cut" ? "CUT" : "SMOOTH"}</button></div>
  <div class="mbig"><button class="lbtn" data-act="automix" id="amBtn">AUTOMIX</button><button class="lbtn" data-act="singeli" id="sgBtn">SINGELI</button><button class="lbtn" data-sfx="horn">📯 HORN</button><button class="lbtn" data-sfx="siren">🚨 SIREN</button><button class="lbtn" data-sfx="tag">🎙 TAG</button></div>
  ${n > 1 ? `<div class="xfwrap"><div class="xfl"><span>A</span><span>CROSSFADER</span><span>B</span></div>${fader("xf", "h", 0.5)}</div>` : ""}
  <div class="brand">MASSAI MIX<small>DJ PLAYER</small></div></section>`;
}
function vDJ() {
 const n = NDECKS, cmp = n >= 3 || IS_PHONE();
 const L1 = [deckHtml(0, cmp)], R1 = []; if (n >= 2) R1.push(deckHtml(1, cmp)); if (n >= 3) L1.push(deckHtml(2, cmp)); if (n >= 4) R1.push(deckHtml(3, cmp));
 return `<div class="dj d${n}"><div class="col">${L1.join("")}</div>${mixerHtml(n)}${R1.length ? `<div class="col">${R1.join("")}</div>` : ""}</div>`;
}
function afterDJ() {
 const v = $("view"); bindWidgets(v);
 for (let i = 0; i < NDECKS; i++) { deckUI(i, true); padsUI(i); bindJog(i); }
 if (KN.xf != null) setParam("xf", KN.xf);
 v.querySelectorAll("[data-xa]").forEach(x => { const i = +x.dataset.xa; x.querySelectorAll("button").forEach(b => b.classList.toggle("on", Engine.decks[i].xfSide === (b.dataset.xs === "T" ? "T" : b.dataset.xs))); });
}
function deckUI(i, full) {
 const d = Engine.decks[i]; if (!d) return; const q = s => document.querySelector(s); const t = d.track;
 const ti = q(`[data-title="${i}"]`); if (!ti) return;
 if (full) { ti.textContent = t ? t.title : L("Hakuna wimbo", "No track"); q(`[data-artist="${i}"]`).textContent = t ? (t.artist || "—") : L("Bonyeza LOAD kupakia", "Press LOAD to load"); d._ovCache = null; padsUI(i);
  const rb = q(`[data-act="range"][data-d="${i}"]`); if (rb) rb.textContent = "±" + Math.round(d.pitchRange * 100) + "%"; }
 const pb = q(`[data-act="play"][data-d="${i}"]`); if (pb) { pb.classList.toggle("on", d.playing); pb.innerHTML = d.playing ? ICON.pause : ICON.play; }
 const bp = q(`[data-bpm="${i}"]`); if (bp) bp.textContent = d.bpm ? d.curBpm.toFixed(1) : "---";
 document.querySelectorAll(`[data-fx][data-d="${i}"]`).forEach(b => b.classList.toggle("on", !!d.fx[b.dataset.fx]));
 document.querySelectorAll(`[data-loop][data-d="${i}"]`).forEach(b => b.classList.toggle("on", !!(d.loop && d.loop.beats == b.dataset.loop)));
 const ex = q(`[data-act="lexit"][data-d="${i}"]`); if (ex) ex.classList.toggle("on", !!d.loop);
}
function padsUI(i) {
 const box = document.querySelector(`[data-pads="${i}"]`); if (!box) return; const d = Engine.decks[i], m = PADMODE[i];
 document.querySelectorAll(`[data-pmode][data-d="${i}"]`).forEach(b => b.classList.toggle("on", b.dataset.pmode === m));
 box.querySelectorAll(".pad").forEach((p, n) => { let lab = "", sub = "", col = "#3a3d44", lit = false;
  if (m === "cue") { col = PADCOL[n]; lab = String(n + 1); if (d && d.cues[n] != null) { lit = true; sub = fmtT(d.cues[n]); } }
  else if (m === "loop") { col = "#22c55e"; lab = bfr(LOOPS[n]); sub = L("midundo", "beats"); lit = !!(d && d.loop && d.loop.beats === LOOPS[n]); }
  else if (m === "roll") { col = "#22d3ee"; lab = bfr(ROLLS[n]); sub = "ROLL"; }
  else if (m === "sampler") { const s = sfxVisible()[n]; col = s ? s.c : "#333"; lab = s ? s.n[LANG === "en" ? 1 : 0].split(" ")[0] : "—"; }
  else { col = "#ff8a00"; lab = FXP[n][1]; lit = !!(d && d.fx[FXP[n][0]]); }
  p.style.setProperty("--pc", col); p.classList.toggle("lit", lit); p.innerHTML = `${esc(lab)}${sub ? `<small>${esc(sub)}</small>` : ""}`; });
}
// ---- jog wheel
function bindJog(i) {
 const w = document.querySelector(`[data-jog="${i}"]`); if (!w) return; const c = w.querySelector("canvas"); const d = Engine.decks[i];
 let st = null;
 const ang = e => { const r = c.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
 c.onpointerdown = e => { if (!d.buf) return; c.setPointerCapture(e.pointerId); const r = c.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const rr = Math.hypot(dx, dy) / (r.width / 2);
  const vinyl = LS["mx_vinyl" + i] !== "0"; st = { a: ang(e), t: performance.now(), mode: vinyl && rr < 0.82 ? "scratch" : d.playing ? "nudge" : "search", acc: 0 }; d._touch = true;
  if (st.mode === "scratch") d.scratchBegin(); e.preventDefault(); };
 c.onpointermove = e => { if (!st) return; const a = ang(e); let da = a - st.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; st.a = a; const now = performance.now(), dt = (now - st.t) / 1000;
  if (st.mode === "scratch") { st.acc += da / (2 * Math.PI) * 1.8; if (dt >= 0.018) { d.scratch(st.acc, dt); st.acc = 0; st.t = now; } }
  else if (st.mode === "nudge") { d.nudge(Math.max(-0.25, Math.min(0.25, da / Math.max(dt, 0.01) * 0.02))); st.t = now; }
  else { d.seek(d.pos() + da / (2 * Math.PI) * 6); st.t = now; } };
 c.onpointerup = c.onpointercancel = () => { if (!st) return; if (st.mode === "scratch") d.scratchEnd(); if (st.mode === "nudge") d.nudge(0); st = null; d._touch = false; };
}
const JOG_IMG = {};
function drawJog(i) {
 const w = document.querySelector(`[data-jog="${i}"] canvas`); if (!w) return; const g = w.getContext("2d"), d = Engine.decks[i], W = 360, C = 180;
 const ang = d.pos() * 0.5556 * Math.PI * 2; const vinyl = LS["mx_vinyl" + i] !== "0"; const style = LS.mx_jog || "cdj"; const dc = getComputedStyle(w.closest(".deck")).getPropertyValue("--dc").trim() || "#2cf";
 g.clearRect(0, 0, W, W);
 // outer ring (metal) + LED ring
 let gr = g.createRadialGradient(C, C, 130, C, C, 178); gr.addColorStop(0, "#0b0c0f"); gr.addColorStop(0.6, "#2b2f37"); gr.addColorStop(1, "#060708");
 g.fillStyle = gr; g.beginPath(); g.arc(C, C, 178, 0, 7); g.fill();
 const lv = d.playing ? d.level() : 0; g.lineWidth = 5; g.strokeStyle = dc; g.shadowColor = dc; g.shadowBlur = 8 + lv * 22; g.globalAlpha = 0.35 + lv * 0.65; g.beginPath(); g.arc(C, C, 168, 0, 7); g.stroke(); g.globalAlpha = 1; g.shadowBlur = 0;
 // position marker on LED ring
 g.fillStyle = "#fff"; g.beginPath(); g.arc(C + Math.cos(ang - Math.PI / 2) * 168, C + Math.sin(ang - Math.PI / 2) * 168, 5, 0, 7); g.fill();
 g.save(); g.translate(C, C); g.rotate(ang);
 if (style === "vinyl") {
  g.fillStyle = "#0c0c0c"; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 1; for (let r = 60; r < 148; r += 5) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 110, -2.6, -2.1); g.stroke();
  g.fillStyle = dc; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill(); g.fillStyle = "#000"; g.font = "900 13px Orbitron"; g.textAlign = "center"; g.fillText("MASSAI", 0, -6); g.font = "700 11px Orbitron"; g.fillText("MIX", 0, 12);
 } else {
  gr = g.createRadialGradient(-30, -40, 10, 0, 0, 150); gr.addColorStop(0, "#f4f6f8"); gr.addColorStop(0.45, "#9aa1ab"); gr.addColorStop(1, "#4a4f58"); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill();
  g.strokeStyle = "rgba(0,0,0,.18)"; for (let k = 0; k < 90; k++) { g.save(); g.rotate(k * 4 * Math.PI / 180); g.beginPath(); g.moveTo(0, 60); g.lineTo(0, 148); g.lineWidth = .7; g.stroke(); g.restore(); }
  g.fillStyle = "#111"; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.strokeStyle = "#444"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#b5121b"; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.fillStyle = "#eee"; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.fillRect(-3, -60, 6, 22);
 }
 g.restore();
 // centre display (time / bpm)
 if (style !== "vinyl") { g.fillStyle = "rgba(0,0,0,.72)"; g.beginPath(); g.arc(C, C, 0, 0, 0); g.fill(); }
 if (d._touch) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(C, C, 152, 0, 7); g.stroke(); }
 if (vinyl) { g.fillStyle = "rgba(255,255,255,.5)"; g.font = "700 12px Orbitron"; g.textAlign = "center"; }
}
// ---- overview waveform (whole track)
function drawOverview(cv, t, d, pos, dur) {
 if (!cv) return; const g = cv.getContext("2d"), W = cv.width, H = cv.height; const pk = t && t.peaks;
 if (!cv._cache || cv._cacheFor !== (t && t.id)) { const off = document.createElement("canvas"); off.width = W; off.height = H; const o = off.getContext("2d"); o.fillStyle = "#000"; o.fillRect(0, 0, W, H);
  if (pk && pk.length) { const n = pk.length / 2; for (let x = 0; x < W; x++) { const k = Math.floor(x / W * n) * 2; const a = pk[k], lo = pk[k + 1]; const h = Math.max(1, a * H * 0.95); o.fillStyle = `rgb(${Math.round(60 + lo * 195)},${Math.round(120 + (1 - lo) * 90)},${Math.round(255 - lo * 200)})`; o.fillRect(x, (H - h) / 2, 1, h); } }
  else { o.fillStyle = "#333"; o.fillRect(0, H / 2, W, 1); } cv._cache = off; cv._cacheFor = t && t.id; }
 g.drawImage(cv._cache, 0, 0); if (!dur) return; const x = pos / dur * W;
 g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, x, H);
 if (d && d.loop) { g.fillStyle = "rgba(34,197,94,.3)"; g.fillRect(d.loop.s / dur * W, 0, Math.max(2, (d.loop.e - d.loop.s) / dur * W), H); }
 if (d) d.cues.forEach((c, n) => { if (c == null) return; g.fillStyle = PADCOL[n]; g.fillRect(c / dur * W - 1, 0, 3, 10); });
 g.fillStyle = "#fff"; g.fillRect(x - 1, 0, 3, H);
}
// ---- zoomed scrolling waveforms on the mixer screen
function drawScreen() {
 const cv = $("scr"); if (!cv) return; const g = cv.getContext("2d"), W = cv.width, H = cv.height; g.fillStyle = "#020304"; g.fillRect(0, 0, W, H);
 const n = NDECKS, lh = H / n, cols = ["#22d3ee", "#ff2d46", "#a3e635", "#f59e0b"], css = getComputedStyle(document.documentElement);
 for (let i = 0; i < n; i++) { const d = Engine.decks[i], y0 = i * lh, mid = y0 + lh / 2; const col = css.getPropertyValue(["--dA", "--dB", "--dC", "--dD"][i]).trim() || cols[i];
  g.strokeStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.moveTo(0, y0 + lh - .5); g.lineTo(W, y0 + lh - .5); g.stroke();
  if (!d.zoom) { g.fillStyle = "#333"; g.font = "700 14px Orbitron"; g.fillText("ABCD"[i] + "  —", 10, mid + 5); continue; }
  const pos = d.pos(), span = 8, pps = W / span, z = d.zoom, zn = z.length / 2;
  // beat grid
  if (d.bpm) { const bl = 60 / d.bpm; const first = Math.ceil((pos - span / 2) / bl); for (let b = first; b * bl < pos + span / 2; b++) { const x = W / 2 + (b * bl - pos) * pps; g.fillStyle = b % 4 === 0 ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.08)"; g.fillRect(x, y0, 1, lh); } }
  if (d.loop) { const xs = W / 2 + (d.loop.s - pos) * pps, xe = W / 2 + (d.loop.e - pos) * pps; g.fillStyle = "rgba(34,197,94,.22)"; g.fillRect(xs, y0, xe - xs, lh); }
  for (let x = 0; x < W; x += 2) { const t = pos + (x - W / 2) / pps; if (t < 0) continue; const k = Math.floor(t * 60); if (k >= zn) break; const a = z[k * 2], lo = z[k * 2 + 1]; const h = a * lh * 0.92;
   g.fillStyle = x < W / 2 ? `rgba(${Math.round(70 + lo * 150)},${Math.round(90 + (1 - lo) * 60)},${Math.round(200 - lo * 120)},.55)` : `rgb(${Math.round(60 + lo * 195)},${Math.round(130 + (1 - lo) * 100)},${Math.round(255 - lo * 205)})`; g.fillRect(x, mid - h / 2, 2, Math.max(1, h)); }
  d.cues.forEach((c, n2) => { if (c == null) return; const x = W / 2 + (c - pos) * pps; if (x > 0 && x < W) { g.fillStyle = PADCOL[n2]; g.fillRect(x - 1, y0, 2, lh); } });
  g.fillStyle = col; g.font = "900 13px Orbitron"; g.fillText("ABCD"[i], 8, y0 + 16); g.fillStyle = "#fff"; g.font = "700 12px Rajdhani"; g.fillText(cut(d.track ? d.track.title : "", 40), 26, y0 + 15);
 }
 g.fillStyle = "#fff"; g.fillRect(W / 2 - 1, 0, 2, H);
}

// =================================================================== PLAYER VIEW + AUTOMIX
const Auto = { on: false, xfading: null, active: 0 };
let Q = []; try { Q = JSON.parse(LS.mx_queue || "[]"); } catch (e) { Q = []; }
let qIdx = +LS.mx_qidx || 0, REPEAT = LS.mx_repeat || "all", SHUFFLE = LS.mx_shuffle === "1";
const queue = () => { const ids = Q.filter(id => TR(id)); return ids.length ? ids : TRACKS.filter(t => t.kind !== "sfx").map(t => t.id); };
function saveQ() { LS.mx_queue = JSON.stringify(Q); LS.mx_qidx = qIdx; }
const curDeck = () => Engine.decks[Auto.active];
function nextIndex(dir = 1) { const q = queue(); if (!q.length) return -1; if (REPEAT === "one" && dir === 1 && !Auto._manual) return qIdx; if (SHUFFLE && q.length > 1) { let n; do { n = Math.floor(Math.random() * q.length); } while (n === qIdx); return n; } let n = qIdx + dir; if (n >= q.length) n = REPEAT === "off" ? -1 : 0; if (n < 0) n = dir < 0 ? q.length - 1 : -1; return n; }
async function playIndex(n, fade) {
 const q = queue(); if (n < 0 || n >= q.length) return; Engine.init(); qIdx = n; saveQ();
 const from = curDeck(), to = Engine.decks[fade ? 1 - Auto.active : Auto.active];
 Engine.decks[0].xfSide = "A"; Engine.decks[1].xfSide = "B";
 await loadToDeck(to.i, q[n]);
 if (fade && from.playing) { to.fader.gain.value = 0.85 * 0.85 * 1.15; to.play(); Auto.xfading = { from, to, t0: performance.now(), dur: (+LS.mx_xfade || 8) * 1000 }; Auto.active = to.i; }
 else { if (from !== to) from.pause(); Auto.active = to.i; Engine.setXF(to.i === 0 ? 0 : 1); KN.xf = Engine.xf; to.play(); }
 Media.meta(); if (MODE === "player") { renderPlayerInfo(); renderQueue(); } else deckUI(to.i, true);
}
function autoTick() {
 const x = Auto.xfading; if (x) { const k = Math.min(1, (performance.now() - x.t0) / x.dur); const v = x.to.i === 0 ? 1 - k : k; Engine.setXF(v); KN.xf = v; if (k >= 1) { x.from.pause(); Auto.xfading = null; } return; }
 if (!(MODE === "player" || Auto.on)) return; const d = curDeck(); if (!d.buf) return;
 const xf = +LS.mx_xfade || 8; const rem = d.duration - d.pos();
 if (d.playing && xf > 0 && rem <= xf && rem > 0.3 && !d._fadedFrom) { const n = nextIndex(1); if (n >= 0 && !(REPEAT === "one")) { d._fadedFrom = true; playIndex(n, true).then(() => setTimeout(() => d._fadedFrom = false, xf * 1000 + 500)); } }
 if (!d.playing && d.offset >= d.duration - 0.1 && !d._endHandled) { d._endHandled = true; const n = nextIndex(1); if (n >= 0) playIndex(n, false); setTimeout(() => d._endHandled = false, 1500); }
}
let SKIN = LS.mx_skin || "walkman";
function vPlayer() {
 return `<div class="player"><div><div class="skins" id="skins">${SKINS.map(s => `<button data-skin="${s.k}" class="${SKIN === s.k ? "on" : ""}">${esc(s.n[LANG === "en" ? 1 : 0])}</button>`).join("")}</div><div class="stage" id="stage"></div></div>
 <div><div class="pinfo"><h2 id="pTitle">MASSAI MIX</h2><p id="pArtist">DJ PLAYER</p></div>
  <div class="seek"><canvas id="pSeek" width="900" height="110"></canvas><div class="t"><span id="pEl">0:00</span><span id="pBpm"></span><span id="pRem">0:00</span></div></div>
  <div class="pctrl"><button class="cbtn ${SHUFFLE ? "on" : ""}" id="pShuf">${ICON.shuf}</button><button class="cbtn" id="pPrev">${ICON.prev}</button><button class="cbtn big" id="pPlay">${ICON.play}</button><button class="cbtn" id="pNext">${ICON.next}</button><button class="cbtn ${REPEAT !== "off" ? "on" : ""}" id="pRep" style="position:relative">${ICON.rep}<small>${REPEAT === "one" ? "1" : ""}</small></button></div>
  <div class="prow"><span>🔊</span><div class="vol">${fader("pvol", "h", 0.75)}</div><select class="in" id="pXf" style="width:auto">${[0, 4, 8, 12, 16].map(s => `<option value="${s}" ${(+LS.mx_xfade || 8) === s ? "selected" : ""}>${s ? "⇄ " + s + "s" : L("Bila mchanganyiko", "No crossfade")}</option>`).join("")}</select><button class="btn sm ghost" id="pVis">✨ VISUAL</button><button class="btn sm ghost" id="pStop">⏹ ${L("Simama baada ya huu", "Stop after this")}</button></div>
  <div class="queue"><h3>🎵 ${L("FOLENI", "QUEUE")} <span class="mu" id="qCount"></span><span class="grow"></span><button class="btn sm" id="qAdd">＋ ${L("Ongeza", "Add")}</button></h3><div class="ql" id="qList"></div></div></div></div>`;
}
function afterPlayer() {
 bindWidgets($("view")); Skin.render($("stage"), SKIN, curInfo());
 $("skins").onclick = e => { const b = e.target.closest("[data-skin]"); if (!b) return; SKIN = LS.mx_skin = b.dataset.skin; document.querySelectorAll("[data-skin]").forEach(x => x.classList.toggle("on", x === b)); Skin.render($("stage"), SKIN, curInfo()); };
 $("pPlay").onclick = () => { Engine.init(); const d = curDeck(); if (!d.buf) { const q = queue(); if (q.length) playIndex(Math.min(qIdx, q.length - 1)); else openLib(); return; } d.toggle(); Media.state(); };
 $("pNext").onclick = () => { Auto._manual = true; const n = nextIndex(1); Auto._manual = false; if (n >= 0) playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); };
 $("pPrev").onclick = () => { const d = curDeck(); if (d.pos() > 4) return d.seek(0); Auto._manual = true; const n = nextIndex(-1); Auto._manual = false; if (n >= 0) playIndex(n); };
 $("pShuf").onclick = () => { SHUFFLE = !SHUFFLE; LS.mx_shuffle = SHUFFLE ? "1" : "0"; $("pShuf").classList.toggle("on", SHUFFLE); };
 $("pRep").onclick = () => { REPEAT = REPEAT === "all" ? "one" : REPEAT === "one" ? "off" : "all"; LS.mx_repeat = REPEAT; $("pRep").classList.toggle("on", REPEAT !== "off"); $("pRep").querySelector("small").textContent = REPEAT === "one" ? "1" : ""; toast("↻ " + { all: L("Rudia zote", "Repeat all"), one: L("Rudia huu mmoja", "Repeat one"), off: L("Bila kurudia (itasimama mwisho)", "No repeat (stops at the end)") }[REPEAT]); };
 $("pXf").onchange = () => LS.mx_xfade = $("pXf").value; $("pVis").onclick = () => Vis.open(); $("qAdd").onclick = () => openLib();
 $("pStop").onclick = () => { REPEAT = "off"; LS.mx_repeat = "off"; Q = queue().slice(0, qIdx + 1); saveQ(); renderQueue(); toast(L("Itasimama baada ya wimbo huu", "Will stop after this song")); };
 $("pSeek").onpointerdown = e => { const d = curDeck(); if (!d.buf) return; const r = e.target.getBoundingClientRect(); d.seek((e.clientX - r.left) / r.width * d.duration); };
 renderPlayerInfo(); renderQueue();
}
function curInfo() { const d = curDeck(), t = d && d.track; return t ? { title: t.title, artist: t.artist } : { title: "MASSAI MIX", artist: PROFILE.dj || "DJ PLAYER" }; }
function renderPlayerInfo() { if (!$("pTitle")) return; const i = curInfo(); $("pTitle").textContent = i.title; $("pArtist").textContent = i.artist || "—"; Skin.render($("stage"), SKIN, i); const d = curDeck(); $("pBpm").textContent = d.bpm ? d.curBpm.toFixed(0) + " BPM" : ""; }
function renderQueue() { const el = $("qList"); if (!el) return; const q = queue(); $("qCount").textContent = q.length;
 el.innerHTML = q.length ? q.map((id, n) => { const t = TR(id); return t ? `<div class="tr-row ${n === qIdx && curDeck().track && curDeck().track.id === id ? "now" : ""}" data-qi="${n}"><div class="cv" style="background:${hashCol(t.title)}">${esc((t.title || "?")[0])}</div><div class="tt"><b>${t.locked ? "🔒 " : ""}${esc(t.title)}</b><small>${esc(t.artist || "—")} • ${fmtT(t.dur)}</small></div><div class="bpm">${t.bpm ? Math.round(t.bpm) + " BPM" : ""}</div></div>` : ""; }).join("") : `<div class="empty">${L("Hakuna nyimbo bado. Bonyeza ＋ Ongeza.", "No songs yet. Press ＋ Add.")}</div>`;
 el.querySelectorAll("[data-qi]").forEach(r => r.onclick = () => playIndex(+r.dataset.qi, curDeck().playing && (+LS.mx_xfade || 0) > 0)); }

// =================================================================== LIBRARY DRAWER
let libTarget = null, libTab = "all";
function openLib(target) { libTarget = target == null ? null : target; $("libTarget").classList.toggle("hide", libTarget == null); if (libTarget != null) $("libTarget").textContent = "💿 " + L("Gusa wimbo kuupakia kwenye DEKI ", "Tap a song to load it on DECK ") + "ABCD"[libTarget]; $("lib").classList.add("on"); renderLib(); setTimeout(() => !IS_PHONE() && $("libQ").focus(), 200); }
function closeLib() { $("lib").classList.remove("on"); libTarget = null; }
function renderLib() {
 $("libTabs").innerHTML = [["all", L("Zote", "All")], ["song", L("Nyimbo", "Songs")], ["demo", "Demo 🔒"], ["rec", L("Rekodi", "Recordings")]].map(([k, n]) => `<button data-lt="${k}" class="${libTab === k ? "on" : ""}">${n}</button>`).join("");
 const q = ($("libQ").value || "").toLowerCase();
 const list = TRACKS.filter(t => (libTab === "all" || (libTab === "demo" ? t.demo : libTab === "rec" ? t.kind === "rec" : t.kind === "song" && !t.demo)) && (!q || (t.title + " " + t.artist).toLowerCase().includes(q)));
 const nd = MODE === "dj" ? NDECKS : 2;
 $("libList").innerHTML = list.length ? list.map(t => `<div class="tr-row" draggable="${!IS_PHONE()}" data-tid="${t.id}"><div class="cv" style="background:${hashCol(t.title)}">${esc((t.title || "?")[0])}</div><div class="tt"><b>${t.locked ? '<span class="lk">🔒</span> ' : ""}${esc(t.title)}</b><small>${esc(t.artist || "—")} • ${fmtT(t.dur)}${t.kind === "rec" ? " • REC" : ""}</small></div><div class="bpm">${t.bpm ? Math.round(t.bpm) + "<br>BPM" : ""}</div>
   <div class="ld">${Array.from({ length: nd }, (_, i) => `<button data-ld="${i}" title="DECK ${"ABCD"[i]}">${"ABCD"[i]}</button>`).join("")}<button data-ld="p" title="Play">▶</button></div><button class="more" data-tm="${t.id}">⋯</button></div>`).join("")
  : `<div class="empty">🎵<br>${L("Hakuna nyimbo hapa. Bonyeza ＋ Ongeza nyimbo (au buruta faili ndani).", "No songs here. Press ＋ Add songs (or drag files in).")}</div>`;
}
$("libTabs").onclick = e => { const b = e.target.closest("[data-lt]"); if (b) { libTab = b.dataset.lt; renderLib(); } };
$("libQ").oninput = renderLib; $("libX").onclick = closeLib;
$("addIn").onchange = () => { importFiles($("addIn").files); $("addIn").value = ""; };
$("addDir").onchange = () => { importFiles($("addDir").files); $("addDir").value = ""; };
$("libList").onclick = async e => {
 const row = e.target.closest("[data-tid]"); if (!row) return; const id = row.dataset.tid; const ld = e.target.closest("[data-ld]"); const mo = e.target.closest("[data-tm]");
 if (mo) return trackMenu(id);
 if (ld) { if (ld.dataset.ld === "p") return playNow(id); await loadToDeck(+ld.dataset.ld, id); if (IS_PHONE()) closeLib(); return; }
 if (libTarget != null) { await loadToDeck(libTarget, id); closeLib(); return; }
 if (MODE === "player") playNow(id); else { const free = Engine.decks.slice(0, NDECKS).findIndex(d => !d.playing); await loadToDeck(free < 0 ? 0 : free, id); }
};
$("libList").addEventListener("dragstart", e => { const r = e.target.closest("[data-tid]"); if (r) e.dataTransfer.setData("text/massai", r.dataset.tid); });
async function playNow(id) { const q = queue(); let n = q.indexOf(id); if (n < 0) { Q = q.concat(id); saveQ(); n = Q.length - 1; } if (MODE !== "player") setMode("player"); await playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); if (IS_PHONE()) closeLib(); }
function trackMenu(id) { const t = TR(id); if (!t) return;
 modal("🎵 " + esc(t.title), `<label class="fl">${L("Jina la wimbo", "Title")}</label><input class="in" id="tmT" value="${esc(t.title)}"><label class="fl">${L("Msanii", "Artist")}</label><input class="in" id="tmA" value="${esc(t.artist)}"><label class="fl">BPM</label><input class="in" id="tmB" type="number" step="0.1" value="${t.bpm || ""}">
  <div class="row" style="margin-top:12px"><button class="btn sm ghost" id="tmQ">＋ ${L("Foleni", "Queue")}</button><button class="btn sm ghost" id="tmDl">⬇ ${L("Pakua", "Download")}</button><button class="btn sm ghost" id="tmLock">${t.locked ? "🔓 " + L("Ondoa kufuli", "Unlock") : "🔒 " + L("Funga kama Demo", "Lock as Demo")}</button><button class="btn sm ghost" id="tmDel" style="color:#ff6b6b">🗑 ${L("Futa", "Delete")}</button></div>
  ${t.locked ? `<p class="note">🔒 ${L("Wimbo huu umefungwa: kuufuta au kuondoa kufuli kunahitaji nenosiri.", "This song is locked: deleting or unlocking it needs the password.")}</p>` : ""}
  <div class="row end" style="margin-top:12px"><button class="btn ghost" data-close>${L("Funga", "Close")}</button><button class="btn" id="tmSave">✔ ${L("Hifadhi", "Save")}</button></div>`);
 $("tmSave").onclick = async () => { t.title = $("tmT").value.trim() || t.title; t.artist = $("tmA").value.trim(); t.bpm = +$("tmB").value || t.bpm; await DB.put("tracks", null, t); Engine.decks.forEach(d => { if (d.track && d.track.id === id) { d.track = t; d.bpm = t.bpm; } }); closeModal(); renderLib(); render(); };
 $("tmQ").onclick = () => { Q = queue().concat(id); saveQ(); toast("＋ " + t.title); closeModal(); renderQueue(); };
 $("tmDl").onclick = async () => { const b = await DB.blob(id); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = (t.artist ? t.artist + " - " : "") + t.title + "." + ((b.type.split("/")[1] || "mp3").replace("mpeg", "mp3").split(";")[0]); document.body.appendChild(a); a.click(); a.remove(); };
 $("tmLock").onclick = async () => { if (t.locked && !(await askPw(L("Nenosiri linahitajika kuondoa kufuli", "Password needed to unlock")))) return; t.locked = !t.locked; t.demo = t.locked ? true : t.demo && t.locked; await DB.put("tracks", null, t); await refreshTracks(); renderLib(); closeModal(); toast(t.locked ? "🔒" : "🔓"); };
 $("tmDel").onclick = async () => { if (t.locked) { closeModal(); if (!(await askPw(L("Wimbo huu ni wa Demo/umefungwa. Weka nenosiri kuufuta.", "This is a Demo/locked song. Enter the password to delete it.")))) return; } else if (!confirm(L("Futa wimbo huu?", "Delete this song?"))) return;
  Engine.decks.forEach(d => { if (d.track && d.track.id === id) { d.stop(true); d.buf = null; d.track = null; d.zoom = null; } }); bufCache.delete(id); if (t.demo) { let g = []; try { g = JSON.parse(LS.mx_demosdel || "[]"); } catch (e) {} g.push(id); LS.mx_demosdel = JSON.stringify(g); } await DB.delTrack(id); Q = Q.filter(x => x !== id); saveQ(); await refreshTracks(); closeModal(); renderLib(); render(); toast("🗑 " + t.title); };
}

// =================================================================== SFX DRAWER
let hiddenSfx = []; try { hiddenSfx = JSON.parse(LS.mx_hidesfx || "[]"); } catch (e) {}
const sfxVisible = () => SFX.list.filter(s => !hiddenSfx.includes(s.k)).concat(SOUNDS.filter(s => s.kind === "user").map(s => ({ k: s.id, n: [s.name, s.name], c: "#64748b", user: true })));
async function refreshSounds() { SOUNDS = await DB.all("sounds").catch(() => []); if (Engine.ctx) UserSounds.load(SOUNDS); }
function renderSfx() {
 const djk = ["horn", "siren", "police", "rewind", "scratch", "laser", "bomb", "guns", "crowd", "waves", "riser", "subdrop", "whistle", "tag"];
 const pad = s => `<button class="sfx" data-play="${s.k}" style="--pc:${s.c}">${s.user ? "" : '<span class="lk">🔒</span>'}<span class="ed" data-sed="${s.k}">✎</span>${esc(s.n[LANG === "en" ? 1 : 0])}</button>`;
 const vis = sfxVisible();
 $("sfxBody").innerHTML = `<div class="row" style="padding:12px 12px 0"><label class="btn sm">＋ ${L("Ongeza sauti", "Add sound")}<input type="file" id="sfxIn" accept="audio/*" multiple hidden></label><button class="btn sm ghost" id="sfxRec">🎙 ${L("Rekodi sauti", "Record a sound")}</button><button class="btn sm ghost" id="sfxTag">🎙 ${L("DJ tag yako", "Your DJ tag")}${SOUNDS.some(s => s.kind === "tag") ? " ✔" : ""}</button><button class="btn sm ghost" id="sfxRestore">↺ ${L("Rudisha za awali", "Restore defaults")}</button></div>
  <div class="row" style="padding:8px 12px 0"><span class="mu">${L("Sauti", "Volume")}</span><div style="flex:1">${fader("sfxvol", "h", +(LS.mx_sfxvol || 0.9))}</div></div>
  <div class="sec">${L("SAUTI ZA DJ", "DJ SOUNDS")}</div><div class="sfxgrid">${vis.filter(s => djk.includes(s.k)).map(pad).join("")}</div>
  <div class="sec">${L("ALA ZA MUZIKI", "INSTRUMENTS")}</div><div class="sfxgrid">${vis.filter(s => !djk.includes(s.k) && !s.user).map(pad).join("")}</div>
  <div class="sec">${L("SAUTI ZAKO", "YOUR SOUNDS")}</div><div class="sfxgrid">${vis.filter(s => s.user).map(pad).join("") || `<div class="mu" style="grid-column:1/-1">${L("Hakuna bado - ongeza au rekodi.", "None yet - add or record.")}</div>`}</div>
  <p class="note" style="margin:12px">🔒 ${L("Sauti za awali haziwezi kufutwa bila nenosiri.", "Default sounds cannot be removed without the password.")}</p>`;
 bindWidgets($("sfxBody"));
 $("sfxIn").onchange = async () => { for (const f of $("sfxIn").files) { const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); await DB.put("sounds", null, { id, name: f.name.replace(/\.[^.]+$/, "").slice(0, 18), kind: "user" }); await DB.put("blobs", id, f); } await refreshSounds(); await UserSounds.load(SOUNDS); renderSfx(); };
 $("sfxRec").onclick = () => recordSound("user"); $("sfxTag").onclick = () => recordSound("tag");
 $("sfxRestore").onclick = async () => { if (!hiddenSfx.length) return toast(L("Sauti zote za awali zipo", "All default sounds are there")); if (!(await askPw())) return; hiddenSfx = []; LS.mx_hidesfx = "[]"; renderSfx(); };
}
$("sfxBody").addEventListener("pointerdown", e => { if (e.target.closest("[data-sed]")) return; const b = e.target.closest("[data-play]"); if (!b) return; Engine.init(); SFX.play(b.dataset.play); b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 220); });
$("sfxBody").addEventListener("click", async e => { const ed = e.target.closest("[data-sed]"); if (!ed) return; e.stopPropagation(); const k = ed.dataset.sed; const u = SOUNDS.find(s => s.id === k);
 modal("✎ " + L("Sauti", "Sound"), `<p>${esc(u ? u.name : (SFX.list.find(s => s.k === k) || { n: [k] }).n[LANG === "en" ? 1 : 0])}</p><div class="row end"><button class="btn ghost" data-close>${L("Funga", "Close")}</button><button class="btn" id="sdDel" style="background:#b91c1c">🗑 ${L("Ondoa", "Remove")}</button></div>`);
 $("sdDel").onclick = async () => { closeModal(); if (u) { await DB.del("sounds", k); await DB.del("blobs", k); delete UserSounds.buf[k]; await refreshSounds(); renderSfx(); return; }
  if (!(await askPw(L("Sauti za awali zinaondolewa kwa nenosiri tu.", "Default sounds can only be removed with the password.")))) return; hiddenSfx.push(k); LS.mx_hidesfx = JSON.stringify(hiddenSfx); renderSfx(); }; });
async function recordSound(kind) {
 let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast("✖ " + L("Kipaza sauti hakikupatikana", "Microphone not available")); }
 const mr = new MediaRecorder(st); const ch = []; mr.ondataavailable = e => ch.push(e.data); mr.start();
 modal("🎙 " + (kind === "tag" ? L("Rekodi DJ tag yako", "Record your DJ tag") : L("Rekodi sauti", "Record a sound")), `<p style="font-size:18px">🔴 ${L("Inarekodi... sema sasa (mf. 'MASSAI MIX!')", "Recording... speak now (e.g. 'MASSAI MIX!')")}</p><div class="row end"><button class="btn" id="rsStop">⏹ ${L("Maliza", "Finish")}</button></div>`);
 const stop = () => new Promise(r => { mr.onstop = r; if (mr.state !== "inactive") mr.stop(); });
 const auto = setTimeout(() => $("rsStop") && $("rsStop").click(), 10000);
 $("rsStop").onclick = async () => { clearTimeout(auto); await stop(); st.getTracks().forEach(t => t.stop()); const b = new Blob(ch, { type: mr.mimeType || "audio/webm" }); closeModal();
  const id = kind === "tag" ? "__tag" : "s" + Date.now().toString(36); await DB.put("sounds", null, { id, name: kind === "tag" ? "DJ TAG" : L("Rekodi ", "Rec ") + new Date().toLocaleTimeString().slice(0, 5), kind }); await DB.put("blobs", id, b);
  delete UserSounds.buf[id]; await refreshSounds(); await UserSounds.load(SOUNDS); renderSfx(); toast("✔ " + L("Imehifadhiwa", "Saved")); };
}

// =================================================================== VISUALIZER
const Vis = { on: false, open() { this.on = true; $("vis").classList.add("on"); const c = $("visC"); c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio; this.img = this.img || Object.assign(new Image(), { src: "assets/icon-512.png" }); this.ph = Object.assign(new Image(), { src: photoURL }); },
 close() { this.on = false; $("vis").classList.remove("on"); },
 draw() { const c = $("visC"), g = c.getContext("2d"), W = c.width, H = c.height, sp = Engine.spectrum(), lv = Engine.level(); if (!sp) return; const cx = W / 2, cy = H * 0.44, R = Math.min(W, H) * 0.2 * (1 + lv * 0.12);
  g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H); const acc = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim();
  const N = 120; for (let i = 0; i < N; i++) { const v = sp[3 + Math.floor(i * 1.6)] / 255; const a = i / N * Math.PI * 2 - Math.PI / 2; const l = R * 0.15 + v * R * 1.3; g.strokeStyle = `hsl(${(i / N * 360 + performance.now() / 40) % 360},90%,${45 + v * 25}%)`; g.lineWidth = Math.max(2, W / 380);
   g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05); g.lineTo(cx + Math.cos(a) * (R * 1.05 + l), cy + Math.sin(a) * (R * 1.05 + l)); g.stroke(); }
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.translate(cx, cy); g.rotate(curDeck().pos() * 0.5556 * Math.PI * 2 * (curDeck().playing ? 1 : 0)); if (this.img.complete) g.drawImage(this.img, -R, -R, R * 2, R * 2); g.restore();
  g.strokeStyle = acc; g.lineWidth = 4 + lv * 14; g.shadowColor = acc; g.shadowBlur = 30; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.shadowBlur = 0;
  const i = curInfo(); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `${Math.round(H * 0.05)}px Anton`; g.fillText(cut(i.title, 38), cx, H * 0.8); g.fillStyle = acc; g.font = `700 ${Math.round(H * 0.028)}px Rajdhani`; g.fillText((i.artist || "") + "  •  " + (PROFILE.dj || "MASSAI MIX"), cx, H * 0.85);
  g.fillStyle = "rgba(255,255,255,.5)"; g.font = `700 ${Math.round(H * 0.018)}px Orbitron`; g.fillText("MASSAI MIX • DJ PLAYER", cx, H * 0.94); } };
$("visX").onclick = () => Vis.close();

// =================================================================== MEDIA SESSION + background (APK)
const Media = {
 meta() { const d = MODE === "player" ? curDeck() : Engine.decks.find(x => x.playing) || Engine.decks[0]; const t = d && d.track; if (!t) return;
  try { if ("mediaSession" in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || "MASSAI MIX", album: "MASSAI MIX - DJ PLAYER", artwork: [{ src: "assets/icon-512.png", sizes: "512x512", type: "image/png" }] });
   navigator.mediaSession.setActionHandler("play", () => { curDeck().play(); this.state(); }); navigator.mediaSession.setActionHandler("pause", () => { curDeck().pause(); this.state(); });
   navigator.mediaSession.setActionHandler("nexttrack", () => $("pNext") ? $("pNext").click() : playIndex(nextIndex(1))); navigator.mediaSession.setActionHandler("previoustrack", () => $("pPrev") ? $("pPrev").click() : playIndex(nextIndex(-1))); } } catch (e) {} this._last = null; this.state(); },
 state() { const any = Engine.decks.some(d => d.playing); try { if ("mediaSession" in navigator) navigator.mediaSession.playbackState = any ? "playing" : "paused"; } catch (e) {}
  if (any !== this._last) { this._last = any; try { if (window.MassaiAndroid && MassaiAndroid.media) { const d = Engine.decks.find(x => x.playing) || curDeck(); MassaiAndroid.media(any, d && d.track ? d.track.title : "MASSAI MIX"); } } catch (e) {} } }
};

// =================================================================== ACTIONS (event delegation)
const view = $("view");
view.addEventListener("click", async e => {
 const b = e.target.closest("[data-act],[data-loop],[data-fx],[data-pmode],[data-xs],[data-sfx]"); if (!b) return; Engine.init(); const i = +b.dataset.d, d = Engine.decks[i];
 if (b.dataset.sfx) return SFX.play(b.dataset.sfx);
 if (b.dataset.pmode) { PADMODE[i] = b.dataset.pmode; LS["mx_pm" + i] = PADMODE[i]; return padsUI(i); }
 if (b.dataset.loop) { d.autoLoop(+b.dataset.loop); return deckUI(i); }
 if (b.dataset.fx) { const f = b.dataset.fx; d.setFx(f, d.fx[f] ? 0 : (KN["fxamt_" + i] != null ? Math.max(0.2, KN["fxamt_" + i]) : 0.7)); return deckUI(i); }
 if (b.dataset.xs) { d.xfSide = b.dataset.xs; Engine.applyXF(); b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return; }
 switch (b.dataset.act) {
  case "load": return openLib(i);
  case "play": if (!d.buf) return openLib(i); d.toggle(); deckUI(i); Media.meta(); return;
  case "cue": d.cue(); b.classList.add("on"); setTimeout(() => b.classList.remove("on"), 250); deckUI(i); return;
  case "sync": { const m = Engine.decks.slice(0, NDECKS).find(x => x !== d && x.playing && x.bpm) || Engine.decks.slice(0, NDECKS).find(x => x !== d && x.bpm); if (!m || !d.sync(m)) return toast(L("Hakuna deki nyingine yenye BPM", "No other deck with a BPM")); KN["pitch_" + i] = d.pitch; render(); toast("SYNC " + "ABCD"[i] + " → " + "ABCD"[m.i] + " (" + m.curBpm.toFixed(1) + ")"); return; }
  case "range": { const rs = [0.08, 0.16, 0.5]; d.pitchRange = rs[(rs.indexOf(d.pitchRange) + 1) % rs.length]; d.setPitch(d.pitch); b.textContent = "±" + Math.round(d.pitchRange * 100) + "%"; setParam("pitch_" + i, d.pitch); return; }
  case "vinyl": { const on = LS["mx_vinyl" + i] === "0"; LS["mx_vinyl" + i] = on ? "1" : "0"; b.classList.toggle("on", on); return; }
  case "lhalf": d.halfLoop(0.5); return deckUI(i); case "ldbl": d.halfLoop(2); return deckUI(i);
  case "lin": d.loopIn(); return; case "lout": d.loopOut(); return deckUI(i); case "lexit": d.exitLoop(); return deckUI(i);
  case "brake": d.brake(); setTimeout(() => deckUI(i), 1500); return; case "spin": d.spinback(); setTimeout(() => deckUI(i), 1700); return;
  case "xcurve": Engine.xfCurve = Engine.xfCurve === "cut" ? "smooth" : "cut"; LS.mx_xcurve = Engine.xfCurve; Engine.applyXF(); b.textContent = Engine.xfCurve === "cut" ? "CUT" : "SMOOTH"; return;
  case "automix": Auto.on = !Auto.on; b.classList.toggle("on", Auto.on); if (Auto.on) { Auto.active = Engine.decks[1].playing && !Engine.decks[0].playing ? 1 : 0; if (!curDeck().playing) { const q = queue(); if (q.length) playIndex(qIdx < q.length ? qIdx : 0); } } toast("AUTOMIX " + (Auto.on ? "ON" : "OFF")); return;
  case "singeli": { const on = !b.classList.contains("on"); b.classList.toggle("on", on); for (let k = 0; k < NDECKS; k++) { const dk = Engine.decks[k]; dk.eq("low", on ? 0.45 : 0); KN["low_" + k] = on ? 0.45 : 0; if (on && dk.bpm) { const target = 168; let p = target / dk.bpm - 1; if (Math.abs(p) > 0.5) p = 0.08; dk.pitchRange = Math.min(0.5, Math.max(0.08, Math.abs(p) * 1.2)); dk.setPitch(Math.max(-1, Math.min(1, p / dk.pitchRange))); KN["pitch_" + k] = dk.pitch; } else if (!on) { dk.setPitch(0); KN["pitch_" + k] = 0; } }
   render(); document.getElementById("sgBtn") && document.getElementById("sgBtn").classList.toggle("on", on); if (on) SFX.play("horn"); toast(on ? "🔥 SINGELI MODE" : "SINGELI OFF"); return; }
 }
});
// pads + hold buttons (pointer down/up for momentary actions)
view.addEventListener("pointerdown", e => {
 const p = e.target.closest("[data-pad]"), h = e.target.closest("[data-hold]"); if (!p && !h) return; Engine.init(); const i = +(p || h).dataset.d, d = Engine.decks[i];
 if (h) { d.nudge(h.dataset.hold === "bend+" ? 0.04 : -0.04); const up = () => { d.nudge(0); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); return; }
 const n = +p.dataset.pad, m = PADMODE[i];
 if (m === "cue") { if (!d.buf) return openLib(i); const lp = setTimeout(() => { if (d.cues[n] != null) { d.cues[n] = null; saveCues(d); padsUI(i); toast(L("Cue imefutwa", "Cue deleted")); p._del = true; } }, 650);
  const up = () => { clearTimeout(lp); removeEventListener("pointerup", up); if (p._del) { p._del = false; return; } const r = d.hotCue(n); if (r === "set") saveCues(d); padsUI(i); deckUI(i); }; addEventListener("pointerup", up); }
 else if (m === "loop") { d.autoLoop(LOOPS[n]); padsUI(i); deckUI(i); }
 else if (m === "roll") { d.rollStart(ROLLS[n]); p.classList.add("lit"); const up = () => { d.rollEnd(); p.classList.remove("lit"); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); }
 else if (m === "sampler") { const s = sfxVisible()[n]; if (s) SFX.play(s.k); p.classList.add("lit"); setTimeout(() => p.classList.remove("lit"), 200); }
 else { const f = FXP[n][0];
  if (["echo", "reverb", "flanger"].includes(f)) { d.setFx(f, d.fx[f] ? 0 : 0.7); padsUI(i); deckUI(i); }
  else if (f === "stutter") { d.stutter(true); p.classList.add("lit"); const up = () => { d.stutter(false); p.classList.remove("lit"); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); }
  else if (f === "brake") { d.brake(); setTimeout(() => deckUI(i), 1500); }
  else if (f === "spin") { d.spinback(); setTimeout(() => deckUI(i), 1700); }
  else { p.classList.add("lit"); const t0 = Engine.ctx.currentTime; if (f === "sweep") { d.hp.frequency.cancelScheduledValues(t0); d.hp.frequency.setValueAtTime(20, t0); d.hp.frequency.exponentialRampToValueAtTime(4000, t0 + 3); } else d.low.gain.setTargetAtTime(-40, t0, 0.02);
   const up = () => { p.classList.remove("lit"); d.filter(KN["filt_" + i] || 0); d.eq("low", KN["low_" + i] || 0); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); }
 }
});
async function saveCues(d) { if (!d.track) return; d.track.cues = d.cues.slice(); const t = TR(d.track.id); if (t) { t.cues = d.cues.slice(); await DB.put("tracks", null, t); } }
view.addEventListener("pointerdown", e => { const ov = e.target.closest("[data-ov]"); if (!ov) return; const d = Engine.decks[+ov.dataset.ov]; if (!d.buf) return; const r = ov.getBoundingClientRect(); d.seek((e.clientX - r.left) / r.width * d.duration); });
view.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("text/massai")) e.preventDefault(); });
view.addEventListener("drop", e => { const id = e.dataTransfer.getData("text/massai"); const dk = e.target.closest(".deck[data-d]"); if (id && dk) { e.preventDefault(); e.stopPropagation(); loadToDeck(+dk.dataset.d, id); } });
// drop audio files anywhere
let dragN = 0; addEventListener("dragenter", e => { if ([...(e.dataTransfer.types || [])].includes("Files")) { dragN++; $("drop").classList.add("on"); } });
addEventListener("dragleave", () => { if (--dragN <= 0) { dragN = 0; $("drop").classList.remove("on"); } });
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); dragN = 0; $("drop").classList.remove("on"); if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files); });
// keyboard (PC)
addEventListener("keydown", e => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; const k = e.key.toLowerCase();
 if (k === " ") { e.preventDefault(); if (MODE === "player") $("pPlay") && $("pPlay").click(); else { Engine.decks[0].toggle(); deckUI(0); } }
 else if (k === "q") { Engine.decks[0].toggle(); deckUI(0); } else if (k === "p") { Engine.decks[1].toggle(); deckUI(1); }
 else if (k === "h") SFX.play("horn"); else if (k === "s") SFX.play("siren"); else if (k === "escape") { closeLib(); $("sfxD").classList.remove("on"); Vis.close(); } });

// =================================================================== HEADER / NAV
function setMode(m) { MODE = m; LS.mx_mode = m; document.querySelectorAll("#modeTabs button").forEach(b => b.classList.toggle("on", b.dataset.mode === m)); render(); }
$("modeTabs").onclick = e => { const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode); };
function renderDeckSel() { const mx = MAX_DECKS(); $("deckSel").innerHTML = `<span>${L("DEKI", "DECKS")}</span>` + Array.from({ length: mx }, (_, k) => `<button data-nd="${k + 1}" class="${NDECKS === k + 1 ? "on" : ""}">${k + 1}</button>`).join(""); $("bDecksT").textContent = L("DEKI ", "DECKS ") + NDECKS; }
function setDecks(n) { NDECKS = Math.max(1, Math.min(MAX_DECKS(), n)); LS.mx_decks = NDECKS; renderDeckSel(); if (MODE !== "dj") setMode("dj"); else render(); }
$("deckSel").onclick = e => { const b = e.target.closest("[data-nd]"); if (b) setDecks(+b.dataset.nd); };
$("bDecks").onclick = () => setDecks(NDECKS === 1 ? 2 : 1);
const openSfx = () => { Engine.init(); renderSfx(); $("sfxD").classList.add("on"); };
$("hLib").onclick = $("bLib").onclick = () => openLib(); $("hSfx").onclick = $("bSfx").onclick = openSfx; $("sfxX").onclick = () => $("sfxD").classList.remove("on");
$("hVis").onclick = $("bVis").onclick = () => { Engine.init(); Vis.open(); };
$("hLang").onclick = () => { LANG = LANG === "en" ? "sw" : "en"; LS.mx_lang = LANG; applyLang(); renderDeckSel(); render(); };
$("hUpd").onclick = () => Upd.info ? Upd.show() : Upd.check(true);
const micBtns = () => [$("hMic"), $("bMic")];
async function toggleMic() { Engine.init(); if (Engine.mic) { Engine.micOff(); micBtns().forEach(b => b.classList.remove("on")); return toast("🎙 OFF"); }
 try { await Engine.micOn(); Engine.micEcho(LS.mx_micecho === "1"); micBtns().forEach(b => b.classList.add("on")); toast("🎙 " + L("Kipaza sauti kimewashwa", "Microphone on")); } catch (e) { toast("✖ " + L("Ruhusu kipaza sauti (microphone)", "Allow the microphone"), 4000); } }
$("hMic").onclick = $("bMic").onclick = toggleMic;
const recBtns = () => [$("hRec"), $("bRec")]; let recTimer = null;
async function toggleRec() { Engine.init();
 if (Engine.rec) { clearInterval(recTimer); recBtns().forEach(b => b.classList.remove("on")); $("recT").textContent = "REC"; const b = await Engine.stopRec(); if (!b || !b.size) return;
  const d = new Date(); const name = "MASSAI MIX " + L("Rekodi", "Mix") + " " + p2(d.getDate()) + "-" + p2(d.getMonth() + 1) + " " + p2(d.getHours()) + "h" + p2(d.getMinutes());
  const f = new File([b], name + ".webm", { type: b.type }); await importFiles([f], "rec", { artist: PROFILE.dj || "MASSAI MIX" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name + (b.type.includes("mp4") ? ".m4a" : ".webm"); document.body.appendChild(a); a.click(); a.remove(); return; }
 if (!Engine.startRec()) return toast(L("Kurekodi hakuwezekani kwenye kifaa hiki", "Recording is not possible on this device"));
 recBtns().forEach(b => b.classList.add("on")); recTimer = setInterval(() => { $("recT").textContent = fmtT((Date.now() - Engine.recStart) / 1000); }, 500); toast("🔴 " + L("Inarekodi mix yako...", "Recording your mix...")); }
$("hRec").onclick = $("bRec").onclick = toggleRec;
$("hMe").onclick = () => profileEdit(); $("hSet").onclick = () => settings(); $("hExit").onclick = () => exitApp();
function paintMe() { $("meImg").src = photoURL; $("meName").textContent = PROFILE.dj || "DJ"; }

// =================================================================== PROFILE / SETTINGS / ABOUT
function profileEdit() { let newPh;
 modal("👤 " + L("Profaili Yako", "Your Profile"), `<div class="row"><img id="pfImg" src="${photoURL}" style="width:110px;height:110px;border-radius:50%;object-fit:cover;border:3px solid var(--acc)"><div style="display:flex;flex-direction:column;gap:8px"><label class="btn sm">🖼 ${L("Badili picha", "Change photo")}<input type="file" id="pfF" accept="image/*" hidden></label><label class="btn sm ghost">📷 ${L("Piga picha", "Take photo")}<input type="file" id="pfC" accept="image/*" capture="user" hidden></label><button class="btn sm ghost" id="pfR">↺ ${L("Ondoa picha", "Remove photo")}</button></div></div>
  <div class="grid2"><div><label class="fl">${L("JINA LA DJ", "DJ NAME")}</label><input class="in" id="pfDj" value="${esc(PROFILE.dj)}"></div><div><label class="fl">${L("JINA KAMILI", "FULL NAME")}</label><input class="in" id="pfN" value="${esc(PROFILE.name)}"></div>
  <div><label class="fl">${L("MAHALI", "CITY")}</label><input class="in" id="pfCi" value="${esc(PROFILE.city)}"></div><div><label class="fl">${L("KAULI MBIU", "SLOGAN")}</label><input class="in" id="pfS" value="${esc(PROFILE.slogan)}"></div></div>
  <p class="note">${L("Hii ni profaili ya mtumiaji wa app. Taarifa za mtengenezaji (Edwin Brown Massai) zinabaki kwenye 'Kuhusu'.", "This is the app user's profile. The designer's details (Edwin Brown Massai) stay under 'About'.")}</p>
  <div class="row end" style="margin-top:10px"><button class="btn ghost" data-close>${L("Ghairi", "Cancel")}</button><button class="btn" id="pfSave">✔ ${L("Hifadhi", "Save")}</button></div>`);
 const take = async f => { if (!f) return; const bm = await createImageBitmap(f); const s = Math.min(1, 640 / Math.max(bm.width, bm.height)); const c = document.createElement("canvas"); c.width = bm.width * s; c.height = bm.height * s; c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); newPh = await new Promise(r => c.toBlob(r, "image/jpeg", 0.9)); $("pfImg").src = URL.createObjectURL(newPh); };
 $("pfF").onchange = () => take($("pfF").files[0]); $("pfC").onchange = () => take($("pfC").files[0]); $("pfR").onclick = () => { newPh = null; $("pfImg").src = "assets/icon-192.png"; };
 $("pfSave").onclick = async () => { Object.assign(PROFILE, { dj: $("pfDj").value.trim() || "DJ MASSAI", name: $("pfN").value.trim(), city: $("pfCi").value.trim(), slogan: $("pfS").value.trim() }); if (newPh) photoURL = URL.createObjectURL(newPh); else if (newPh === null) photoURL = "assets/icon-192.png"; await saveProfile(newPh); paintMe(); closeModal(); render(); toast("✔ " + L("Profaili imehifadhiwa", "Profile saved")); };
}
function settings() {
 const th = [["red", "MASSAI RED", "#ff2d46"], ["blue", "NEON BLUE", "#2f9bff"], ["gold", "GOLD", "#f5c542"], ["orange", "ORANGE GLASS", "#ff7a00"]];
 modal("⚙ " + L("Mipangilio", "Settings"), `<label class="fl">${L("MWONEKANO (RANGI)", "LOOK (COLOUR)")}</label><div class="thgrid">${th.map(([k, n, c]) => `<button class="thb ${document.documentElement.dataset.theme === k ? "on" : ""}" data-th="${k}" style="background:linear-gradient(160deg,#111 40%,${c})">${n}</button>`).join("")}</div>
  <div class="grid2"><div><label class="fl">${L("LUGHA", "LANGUAGE")}</label><select class="in" id="sLang"><option value="sw">Kiswahili</option><option value="en">English</option></select></div>
  <div><label class="fl">${L("IDADI YA DEKI", "NUMBER OF DECKS")}</label><select class="in" id="sDecks">${Array.from({ length: MAX_DECKS() }, (_, k) => `<option ${NDECKS === k + 1 ? "selected" : ""}>${k + 1}</option>`).join("")}</select></div>
  <div><label class="fl">JOG WHEEL</label><select class="in" id="sJog"><option value="cdj">${L("CDJ (fedha)", "CDJ (silver)")}</option><option value="vinyl">${L("Santuri (vinyl)", "Vinyl record")}</option></select></div>
  <div><label class="fl">AUTOMIX ⇄</label><select class="in" id="sXf">${[0, 4, 8, 12, 16].map(s => `<option value="${s}">${s ? s + " " + L("sekunde", "seconds") : L("Bila mchanganyiko", "No crossfade")}</option>`).join("")}</select></div></div>
  <label class="chk"><input type="checkbox" id="sDuck" ${LS.mx_duck !== "0" ? "checked" : ""}> ${L("Punguza muziki ninapoongea kwenye kipaza sauti", "Lower the music while I talk on the mic")}</label>
  <label class="chk"><input type="checkbox" id="sEcho" ${LS.mx_micecho === "1" ? "checked" : ""}> ${L("Mwangwi (echo) kwenye kipaza sauti", "Echo on the microphone")}</label>
  <label class="chk"><input type="checkbox" id="sSpin" ${LS.mx_spinplay !== "0" ? "checked" : ""}> ${L("Baada ya SPINBACK wimbo uendelee", "Continue playing after SPINBACK")}</label>
  <label class="fl">${L("NENOSIRI (SAUTI ZA AWALI NA DEMO)", "PASSWORD (DEFAULT SOUNDS & DEMOS)")}</label><div class="row"><input class="in" type="password" id="sPwO" placeholder="${L("La sasa", "Current")}" style="flex:1"><input class="in" type="password" id="sPwN" placeholder="${L("Jipya", "New")}" style="flex:1"><button class="btn sm" id="sPw">${L("Badili", "Change")}</button></div>
  <label class="fl">${L("MABORESHO", "UPDATES")}</label><div class="row"><span>v${APP_VER}</span><button class="btn sm go" id="sUpd">⟳ ${L("POKEA MABORESHO", "RECEIVE UPDATES")}</button><button class="btn sm ghost" id="sAbout">ℹ ${L("Kuhusu", "About")}</button></div>
  <p class="mu" id="sStore"></p><div class="row end"><button class="btn" data-close>OK</button></div>`);
 $("sLang").value = LANG; $("sJog").value = LS.mx_jog || "cdj"; $("sXf").value = String(+LS.mx_xfade || 8);
 document.querySelectorAll("[data-th]").forEach(b => b.onclick = () => { document.documentElement.dataset.theme = LS.mx_theme = b.dataset.th; document.querySelectorAll("[data-th]").forEach(x => x.classList.toggle("on", x === b)); });
 $("sLang").onchange = () => { LANG = LS.mx_lang = $("sLang").value; applyLang(); renderDeckSel(); render(); };
 $("sDecks").onchange = () => setDecks(+$("sDecks").value); $("sJog").onchange = () => LS.mx_jog = $("sJog").value; $("sXf").onchange = () => LS.mx_xfade = $("sXf").value;
 $("sDuck").onchange = () => LS.mx_duck = $("sDuck").checked ? "1" : "0"; $("sEcho").onchange = () => { LS.mx_micecho = $("sEcho").checked ? "1" : "0"; Engine.micEcho($("sEcho").checked); }; $("sSpin").onchange = () => LS.mx_spinplay = $("sSpin").checked ? "1" : "0";
 $("sPw").onclick = () => { if ($("sPwO").value !== PW()) return toast("✖ " + L("Nenosiri la sasa si sahihi", "Current password is wrong")); if (!$("sPwN").value) return; LS.mx_pw = $("sPwN").value; toast("✔ " + L("Nenosiri limebadilishwa", "Password changed")); $("sPwO").value = $("sPwN").value = ""; };
 $("sUpd").onclick = () => { closeModal(); Upd.info ? Upd.show() : Upd.check(true); }; $("sAbout").onclick = () => about();
 if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(s => { if ($("sStore")) $("sStore").textContent = L("Hifadhi iliyotumika: ", "Storage used: ") + hsize(s.usage || 0) + " / " + hsize(s.quota || 0) + " • " + TRACKS.length + L(" nyimbo", " songs"); });
}
function about() { const Dz = DESIGNER;
 modal("ℹ MASSAI MIX", `<div style="text-align:center"><img src="assets/icon-512.png" style="width:150px;border-radius:50%;box-shadow:0 0 30px var(--glow)"><h2 style="font-family:Anton;font-weight:400;font-size:34px;margin:10px 0 0;letter-spacing:1px">MASSAI MIX</h2><div style="font-family:Orbitron;font-size:11px;letter-spacing:3px;color:var(--acc)">DJ PLAYER • v${APP_VER}</div>
  <p style="margin:14px 0 4px">${L("Imetengenezwa na", "Designed by")} <b>${Dz.name}</b></p><p class="mu" style="margin:0">${Dz.copy}</p><p style="color:var(--acc);font-weight:700;letter-spacing:1px">${Dz.tag}</p>
  <p class="mu">WhatsApp ${Dz.wa} • Call/SMS ${Dz.call} • ${Dz.extra}</p>${PROFILE.dj ? `<p class="note">${L("Mtumiaji", "User")}: <b>${esc(PROFILE.dj)}</b>${PROFILE.city ? " • " + esc(PROFILE.city) : ""}</p>` : ""}</div><div class="row end"><button class="btn" data-close>OK</button></div>`); }

// =================================================================== EXIT / BACK
function exitApp() { try { Engine.decks.forEach(d => d.pause()); Engine.micOff(); } catch (e) {} Media.state(); $("bye").classList.add("on");
 if (IS_PC) setTimeout(() => fetch("/__exit", { headers: { "X-Massai": "1" } }).catch(() => {}), 1300); else if (IS_APK()) setTimeout(() => { try { MassaiAndroid.exit(); } catch (e) {} }, 1200); else try { window.close(); } catch (e) {} }
window.massaiBack = function () {
 if ($("bye").classList.contains("on")) return "exit"; if (Vis.on) { Vis.close(); return "handled"; } if ($("mod").classList.contains("on")) { closeModal(); return "handled"; }
 if ($("lib").classList.contains("on")) { closeLib(); return "handled"; } if ($("sfxD").classList.contains("on")) { $("sfxD").classList.remove("on"); return "handled"; }
 if (Engine.decks.some(d => d.playing)) { if (window.MassaiAndroid && MassaiAndroid.background) { MassaiAndroid.background(); return "handled"; } }
 modal("⏻ " + L("Kutoka", "Exit"), `<p style="font-size:17px">${L("Unataka kutoka MASSAI MIX?", "Exit MASSAI MIX?")}</p><div class="row end"><button class="btn ghost" data-close>${L("Hapana", "No")}</button><button class="btn" id="exY">⏻ ${L("Ndiyo, toka", "Yes, exit")}</button></div>`); $("exY").onclick = () => { closeModal(); exitApp(); }; return "handled"; };

// =================================================================== RENDER + LOOP
function render() { if (MODE === "player") { $("view").innerHTML = vPlayer(); afterPlayer(); } else { $("view").innerHTML = vDJ(); afterDJ(); } }
let lastT = 0;
function loop(ts) {
 requestAnimationFrame(loop); if (document.hidden || !Engine.ctx) return; autoTick(); if (ts - lastT < 15) return; lastT = ts;
 if (Vis.on) Vis.draw();
 const hs = $("hspec"); if (hs && hs.offsetParent) { const g = hs.getContext("2d"), sp = Engine.spectrum(); g.clearRect(0, 0, hs.width, hs.height); if (sp) for (let i = 0; i < 40; i++) { const v = sp[2 + i * 5] / 255; g.fillStyle = `hsl(${350 - i * 4},90%,55%)`; g.fillRect(i * 6.5, hs.height - v * hs.height, 5, v * hs.height); } }
 if (MODE === "dj") {
  for (let i = 0; i < NDECKS; i++) { const d = Engine.decks[i]; drawJog(i); const p = d.pos(); drawOverview(document.querySelector(`[data-ov="${i}"]`), d.track, d, p, d.duration);
   const el = document.querySelector(`[data-el="${i}"]`); if (el) { el.textContent = fmtT(p) + "." + Math.floor((p % 1) * 10); document.querySelector(`[data-rem="${i}"]`).textContent = "-" + fmtT(d.duration - p) + "." + Math.floor(((d.duration - p) % 1) * 10); }
   const vu = document.querySelector(`[data-vu="${i}"]`); if (vu) vu.style.setProperty("--l", (d.playing ? d.level() * 100 : 0) + "%");
   const pb = document.querySelector(`[data-act="play"][data-d="${i}"]`); if (pb && pb.classList.contains("on") !== d.playing) deckUI(i); }
  const mv = $("mvu"); if (mv) mv.style.setProperty("--l", Engine.level() * 100 + "%"); drawScreen();
  const mb = $("mbpm"); if (mb) { const m = Engine.decks.slice(0, NDECKS).find(d => d.playing && d.bpm); mb.textContent = m ? m.curBpm.toFixed(1) : "---"; }
  const xfe = document.querySelector('[data-fad="xf"]'); if (xfe && Auto.xfading) faderPaint(xfe);
 } else if ($("stage")) {
  const d = curDeck(), p = d.pos(); Skin.frame({ ang: p * 0.5556 * 360, playing: d.playing, level: Engine.level(), spec: Engine.spectrum(), pos: p, dur: d.duration });
  drawOverview($("pSeek"), d.track, d, p, d.duration); $("pEl").textContent = fmtT(p); $("pRem").textContent = "-" + fmtT(d.duration - p);
  const pp = $("pPlay"); const pl = Engine.decks.some(x => x.playing); if (pp && pp._pl !== pl) { pp._pl = pl; pp.innerHTML = pl ? ICON.pause : ICON.play; }
  if (d.track && $("pTitle").textContent !== d.track.title) { renderPlayerInfo(); renderQueue(); }
 }
 Media.state();
}

// =================================================================== INTRO + BOOT
function playIntro() { return new Promise(res => { const f = $("intro"), v = $("introV"); let done = false;
 const end = () => { if (done) return; done = true; v.pause(); f.style.transition = "opacity .5s"; f.style.opacity = 0; setTimeout(() => { f.classList.remove("on"); res(); }, 500); };
 v.onended = end; $("introSkip").onclick = () => { Engine.init(); end(); };
 const start = () => { Engine.init(); $("introTap").style.display = "none"; v.currentTime = 0; v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(end); }); };
 v.muted = false; v.play().then(() => { $("introTap").style.display = "none"; }).catch(() => { $("introTap").style.display = "flex"; $("introTap").onclick = start; });
 setTimeout(() => { if (!done && v.paused && $("introTap").style.display === "none") end(); }, 25000); }); }
(async () => {
 await loadSettings(); LANG = LS.mx_lang || "sw"; document.documentElement.dataset.theme = LS.mx_theme || "red"; Engine.xfCurve = LS.mx_xcurve || "smooth"; NDECKS = Math.min(+LS.mx_decks || 2, MAX_DECKS());
 applyLang(); renderDeckSel(); await loadProfile(); paintMe();
 if (/[?&]nointro/.test(location.search)) $("intro").classList.remove("on"); else await playIntro();
 Engine.init(); document.addEventListener("pointerdown", () => Engine.ctx && Engine.ctx.state !== "running" && Engine.ctx.resume(), { capture: true });
 await refreshTracks(); await refreshSounds(); setMode(MODE); requestAnimationFrame(loop);
 await ensureDemos(); renderLib(); render(); Upd.auto();
 if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
