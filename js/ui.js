// MASSAI MIX - DJ PLAYER | mwonekano na udhibiti
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
let MODE = LS.mx_mode || "dj", TRACKS = [], SOUNDS = [];
let NDECKS = Math.min(+LS.mx_decks || 2, MAX_DECKS());
const PADMODE = [LS.mx_pm0 || "cue", LS.mx_pm1 || "cue", "cue", "cue"];
const KN = {};          // knob values  key -> number
const bufCache = new Map();
const D = { lib: ["Maktaba", "Library"], addsongs: ["Ongeza nyimbo", "Add songs"], sfx: ["Sauti za DJ (SFX)", "DJ Sounds (SFX)"], look: ["MWONEKANO", "LOOK"] };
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
// decoded sound kept as 16-bit PCM: a video (or a very big file) opens in a moment the next time
let QUOTA = 0; if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(x => QUOTA = x.quota || 0).catch(() => {});
const PCM_CAP = () => Math.min(IS_PHONE() ? 1.2e9 : 4e9, QUOTA ? QUOTA * 0.4 : 1e9);
function pcmLru(id, bytes) { let l = []; try { l = JSON.parse(LS.mx_pcmlru || "[]"); } catch (e) {} l = l.filter(x => x[0] !== id); if (bytes) l.push([id, bytes]); let tot = l.reduce((a, x) => a + x[1], 0);
 while (tot > PCM_CAP() && l.length > 1) { const [old, b] = l.shift(); tot -= b; if (Engine.decks.some(d => d.track && d.track.id === old)) { l.push([old, b]); continue; } DB.del("blobs", old + "#pcm").catch(() => {}); const t = TR(old); if (t) { delete t.pcm; DB.put("tracks", null, t).catch(() => {}); } }
 LS.mx_pcmlru = JSON.stringify(l); }
const pcmWanted = (t, size) => !!t && (!IS_PHONE() || t.video || size > 25e6);
async function pcmSave(id, b) { try { const ch = b.numberOfChannels, n = b.length, out = new Int16Array(ch * n);
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c), o = c * n; for (let i = 0; i < n; i++) { const v = d[i]; out[o + i] = v >= 1 ? 32767 : v <= -1 ? -32768 : v * 32767 | 0; } if (c === 0) await new Promise(r => setTimeout(r, 0)); }
  const head = new Uint32Array([0x4d50434d, b.sampleRate, ch, n]); await DB.put("blobs", id + "#pcm", new Blob([head, out], { type: "application/octet-stream" })); pcmLru(id, out.byteLength + 16);
  const t = TR(id); if (t && !t.pcm) { t.pcm = 1; DB.put("tracks", null, t).catch(() => {}); } } catch (e) {} }
async function pcmLoad(id) { try { const bl = await DB.blob(id + "#pcm"); if (!bl) return null; const ab = await bl.arrayBuffer(), h = new Uint32Array(ab, 0, 4); if (h[0] !== 0x4d50434d) return null;
  const sr = h[1], ch = h[2], n = h[3], pcm = new Int16Array(ab, 16, ch * n), b = Engine.ctx.createBuffer(ch, n, sr);
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c), o = c * n; for (let i = 0; i < n; i++) d[i] = pcm[o + i] / 32768; } return b; } catch (e) { return null; } }
// v2.9.2: kwenye simu wimbo unafunguliwa kwa 32 kHz (RAM ndogo kwa ~1/3, bado ubora mzuri). Mipangilio: LS.mx_hq = "1" kwa ubora kamili.
const LOWRAM_SR = 32000;
const lowRam = () => IS_PHONE() && LS.mx_hq !== "1";
async function decodeBlob(blob) { Engine.init(); let ab = await blob.arrayBuffer();
 const dctx = (lowRam() && Engine.ctx.sampleRate > LOWRAM_SR && window.OfflineAudioContext) ? (decodeBlob._oc || (decodeBlob._oc = (() => { try { return new OfflineAudioContext(2, 1, LOWRAM_SR); } catch (e) { return null; } })())) : null;
 const c = dctx || Engine.ctx;
 try { return await new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); }
 catch (e) { if (c === Engine.ctx) throw e; ab = await blob.arrayBuffer(); return await new Promise((res, rej) => { const p = Engine.ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); } }
const breathe = () => new Promise(r => setTimeout(r, 0));   // acha skrini ipumue kati ya kazi nzito
async function getBuffer(id) {
 if (bufCache.has(id)) { const b = bufCache.get(id); bufCache.delete(id); bufCache.set(id, b); return b; }
 const t = TR(id); let b = t && t.pcm ? await pcmLoad(id) : null; let blob = b ? null : await DB.blob(id);
 if (b) pcmLru(id, b.length * b.numberOfChannels * 2 + 16);
 if (!b && !blob && t && t.src) { prog(L("Inapakua wimbo: ", "Downloading song: ") + t.title, 0.3); let r = await fetch(t.src).catch(() => null); if ((!r || !r.ok) && !/^https?:\/\/edwinmasai-collab\.github\.io/.test(location.href)) r = await fetch("https://edwinmasai-collab.github.io/massai-mix/" + t.src).catch(() => null); if (!r || !r.ok) { prog(); throw new Error("net"); } blob = await r.blob(); if (blob.type !== "audio/mpeg") blob = new Blob([blob], { type: "audio/mpeg" }); DB.put("blobs", id, blob).catch(() => {}); }
 if (!b) { if (!blob) throw new Error("missing"); b = await decodeBlob(blob); if (pcmWanted(t, blob.size)) setTimeout(() => pcmSave(id, b), 50); }
 if (t && !t.peaks) { await breathe(); t.peaks = Analyze.peaks(b, 1000); t.dur = b.duration; if (!t.rms) t.rms = Analyze.rms(b); DB.put("tracks", null, t).catch(() => {}); }
 if (t && t.key == null) { await breathe(); try { const k = Analyze.key(b); t.key = k.k; t.kmode = k.m; DB.put("tracks", null, t).catch(() => {}); } catch (e) {} }
 // simu: baki na nyimbo zilizo kwenye deki tu (+ ijayo ya Automix); nyingine zinaachiliwa ili RAM isijae
 bufCache.set(id, b); const keep = new Set(Engine.decks.map(d => d.track && d.track.id)); keep.add(id); if (Auto.plan) keep.add(Auto.plan.id); const lim = IS_PHONE() ? 1 : NDECKS + 2; for (const k of [...bufCache.keys()]) { if (bufCache.size <= lim) break; if (!keep.has(k)) bufCache.delete(k); }
 return b;
}
async function importFiles(list, kind = "song", extra = {}) {
 const subFiles = [...list].filter(f => SUB_RE.test(f.name));
 const files = [...list].filter(f => !SUB_RE.test(f.name) && (/^audio\//.test(f.type) || isVideoFile(f) || /\.(mp3|m4a|aac|wav|ogg|opus|flac|wma|webm|amr|3gp)$/i.test(f.name)));
 if (!files.length && subFiles.length) { const d = curDeck(); if (d.track && d.track.video) { let n = 0; for (const sf of subFiles) { try { n += await Subs.addFile(d.track.id, sf); } catch (e) {} } return toast(n ? "💬 " + L("Subtitle imeongezwa kwenye ", "Subtitle added to ") + d.track.title : "✖ " + L("Subtitle haikusomeka", "Subtitle could not be read"), 4000); } return toast(L("Cheza video kwanza, kisha ongeza subtitle yake", "Play a video first, then add its subtitle"), 4000); }
 if (!files.length) return toast(L("Hakuna faili la sauti wala video", "No audio or video files"));
 let ok = 0; const vids = [];
 for (let i = 0; i < files.length; i++) { const f = files[i]; prog(L("Inaongeza ", "Adding ") + (i + 1) + "/" + files.length + ": " + f.name, i / files.length);
  try { const vid = isVideoFile(f); if (vid && IS_PHONE() && f.size > 700e6) { toast("✖ " + f.name + L(": video ni kubwa mno kwa simu (zaidi ya MB 700)", ": video too big for a phone (over 700 MB)"), 4000); continue; }
   const buf = await decodeBlob(f); const nm = parseName(f.name);  extra = Object.assign({}, extra, vid ? { video: true, type: f.type || "video/mp4" } : { video: false }, { genre: vid ? "" : await readGenre(f) }); const id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
   const meta = Object.assign({ id, title: nm.title, artist: nm.artist, dur: buf.duration, bpm: Analyze.bpm(buf), first: Analyze.lastFirst || 0, rms: Analyze.rms(buf), peaks: Analyze.peaks(buf, 1000), ...(() => { try { const k = Analyze.key(buf); return { key: k.k, kmode: k.m }; } catch (e) { return {}; } })(), added: Date.now(), size: f.size, type: f.type, kind, locked: false, demo: false, cues: [] }, extra);
   if (vid && (/\.mkv$/i.test(f.name) || /matroska/i.test(f.type))) meta.mkv = 1;
   await DB.addTrack(meta, f); if (!IS_PHONE()) bufCache.set(id, buf);   // simu: usihifadhi kila wimbo unaoongezwa kwenye RAM
   await breathe(); if (pcmWanted(meta, f.size)) await pcmSave(id, buf); ok++; if (vid) vids.push({ id, f, base: f.name.replace(/\.[^.]+$/, "").toLowerCase() }); } catch (e) { toast("✖ " + f.name + L(" haikusomeka", " could not be read"), 3000); }
 }
 prog(); await refreshTracks(); renderLib(); if (MODE === "player") renderQueue(); if (ok) toast("✔ " + ok + L(" nyimbo/video zimeongezwa", " songs/videos added"));
 // subtitle files picked together with the videos go to the video with the same name
 for (const sf of subFiles) { let b = sf.name.replace(SUB_RE, "").toLowerCase(); const v = vids.find(x => x.base === b) || vids.find(x => x.base === b.replace(/\.[a-z]{2,3}(-[a-z]{2})?$/, "")) || vids.find(x => b.startsWith(x.base)) || (vids.length === 1 ? vids[0] : null);
  if (v) { try { await Subs.addFile(v.id, sf); toast("💬 " + L("Subtitle imeunganishwa na ", "Subtitle attached to ") + sf.name, 3000); } catch (e) {} } }
 // MKV videos: look for their own subtitles quietly in the background
 for (const v of vids) if (/\.mkv$/i.test(v.f.name) || /matroska/i.test(v.f.type)) Subs.scanMKV(v.id, v.f, true).then(n => { if (n) toast("💬 " + n + L(" subtitle zimepatikana ndani ya ", " subtitles found inside ") + v.f.name, 4000); });
}
async function ensureDemos() {
 if (LS.mx_demos === "5") return; let gone = []; try { gone = JSON.parse(LS.mx_demosdel || "[]"); } catch (e) {}
 for (const old of ["demo_sorry_singeli", "demo_choose_your_curse"]) { if (TR(old)) await DB.delTrack(old).catch(() => {}); if (Q.includes(old)) { Q = Q.filter(x => x !== old); saveQ(); } }   // removed by the owner
 for (const old of ["demo_singeli", "demo_bongo", "demo_amapiano", "demo_house"]) if (TR(old)) await DB.delTrack(old).catch(() => {});   // first beta demos replaced
 let list = []; try { const r = await fetch("assets/demos/list.json"); if (r.ok) list = await r.json(); } catch (e) { return; }
 for (let i = 0; i < list.length; i++) { const d = list[i]; if (TR(d.id) || gone.includes(d.id)) continue;
  await DB.put("tracks", null, { id: d.id, title: d.name, artist: "MASSAI MASTERPIECE", dur: d.dur, bpm: d.bpm, first: d.first || 0, rms: d.rms || 0, peaks: null, added: i - 100, size: 0, type: "audio/mpeg", kind: "song", locked: true, demo: true, cues: [], src: "assets/" + d.file }).catch(() => {}); }
 for (const t of TRACKS) if (t.demo && t.src && t.artist !== "MASSAI MASTERPIECE") { t.artist = "MASSAI MASTERPIECE"; await DB.put("tracks", null, t).catch(() => {}); }   // demos renamed by the owner
 LS.mx_demos = "5"; await refreshTracks();
}
async function loadToDeck(i, id, quiet) {
 const t = TR(id); if (!t) return; Engine.init(); const d = Engine.decks[i];
 try { if (!quiet && !bufCache.has(id)) prog(L("Inapakia ", "Loading ") + t.title, 0.5); const b = await getBuffer(id); if (quiet && d.playing) { prog(); return; } if (!b._zoom) { await breathe(); b._zoom = zoomPeaks(b); } d.load(b, t); d.zoom = b._zoom; prog(); deckUI(i, true); if (!quiet) Media.meta();
  toast((quiet ? "⏭ " + L("Inayofuata - ", "Up next - ") : "💿 ") + (L("DEKI ", "DECK ") + "ABCD"[i]) + ": " + t.title, quiet ? 2500 : 2000); } catch (e) { prog(); if (!quiet) toast("✖ " + L("Imeshindwa kupakia: ", "Could not load: ") + t.title); }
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
 if (p === "trim" && dk) dk.trim.gain.setTargetAtTime(dk.autoGain * Math.pow(v / 0.75, 2), Engine.ctx.currentTime, 0.02);
 else if ((p === "high" || p === "mid" || p === "low") && dk) dk.eq(p, v);
 else if (p === "filt" && dk) dk.filter(v);
 else if (p === "vol" && dk) dk.fader.gain.setTargetAtTime(v * v * 1.15, Engine.ctx.currentTime, 0.01);
 else if (p === "pitch" && dk) { dk.setPitch(v); const pv = document.querySelector(`[data-pv="${d}"]`); if (pv) pv.textContent = (v * dk.pitchRange * 100 >= 0 ? "+" : "") + (v * dk.pitchRange * 100).toFixed(1) + "%"; }
 else if (p === "fxamt" && dk) { ["echo", "reverb", "flanger"].forEach(f => { if (dk.fx[f]) dk.setFx(f, v); }); }
 else if (p === "xf") Engine.setXF(v);
 else if (p === "master") Engine.master.gain.setTargetAtTime(v * 1.2, Engine.ctx.currentTime, 0.02);
 else if (p === "pvol") Engine.master.gain.setTargetAtTime(v * 1.2, Engine.ctx.currentTime, 0.02);
 else if (p === "dropvol") { LS.mx_dropvol = v; Engine.dropBus.gain.setTargetAtTime(v * 1.2, Engine.ctx.currentTime, 0.02); }
 else if (p === "instvol") { LS.mx_instvol = v; Engine.instBus.gain.setTargetAtTime(v, Engine.ctx.currentTime, 0.02); }
 else if (p === "sfxvol") { LS.mx_sfxvol = v; }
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
  <button class="lbtn pfl" data-act="pfl" data-d="${i}" title="PFL (headphones)">🎧</button><div class="fadrow"><div class="vu"><i data-vu="${i}"></i></div>${fader("vol_" + i, "v", 0.85)}</div>${n > 2 ? `<div class="xa" data-xa="${i}">${["A", "T", "B"].map(s => `<button data-xs="${s}" data-d="${i}">${s}</button>`).join("")}</div>` : ""}</div>`;
 return `<section class="unit mixer"><div class="screen"><canvas id="scr" width="900" height="300"></canvas><span class="mlbl">MASSAI MIX • WAVE</span></div>
  <div class="chans">${Array.from({ length: n }, (_, i) => ch(i)).join("")}</div>
  <div class="mmaster">${knob("master", "MASTER", false, "sm")}<div class="vu" style="height:46px"><i id="mvu"></i></div><div style="text-align:center"><div style="font-family:Orbitron;font-size:10px;color:var(--mu)">MASTER</div><b id="mbpm" style="font-family:Orbitron;font-size:16px;color:var(--acc)">---</b><div style="font-size:9px;color:var(--mu);font-family:Orbitron">BPM</div></div>
   <button class="lbtn" data-act="xcurve">${(Engine.xfCurve || "smooth").toUpperCase()}</button></div>
  <div class="mbig"><button class="lbtn ${Auto.on ? "on" : ""}" data-act="automix" id="amBtn">AUTOMIX</button><button class="lbtn" data-act="amlist" title="Automix list">☰</button><button class="lbtn" data-act="singeli" id="sgBtn">SINGELI</button><button class="lbtn" data-sfx="horn">📯 HORN</button><button class="lbtn" data-sfx="siren">🚨 SIREN</button><button class="lbtn" data-act="drop">🎙 MASSAI MIX</button></div>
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
 if (style === "photo") {
  const im = JOG_IMG.p && JOG_IMG.src === artPic() ? JOG_IMG.p : (JOG_IMG.src = artPic(), JOG_IMG.p = Object.assign(new Image(), { src: artPic() }));
  g.fillStyle = "#0c0c0c"; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(0, 0, 146, 0, 7); g.clip(); if (im.complete && im.naturalWidth) g.drawImage(im, -146, -146, 292, 292); g.restore();
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; for (let r = 40; r < 148; r += 9) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.fillStyle = "#111"; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(-3, -148, 6, 20);
 } else if (style === "ddj" || style === "neonring") {
  const neon = style === "neonring";
  if (!neon) { g.fillStyle = "#111317"; g.beginPath(); g.arc(0, 0, 158, 0, 7); g.fill(); for (let k = 0; k < 32; k++) { g.save(); g.rotate(k * Math.PI / 16); g.fillStyle = "#07080a"; g.beginPath(); g.ellipse(0, -150, 6, 9, 0, 0, 7); g.fill(); g.strokeStyle = "#2a2e36"; g.lineWidth = 1; g.stroke(); g.restore(); } }
  gr = g.createRadialGradient(-40, -50, 10, 0, 0, neon ? 150 : 138); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, "#c9ced6"); gr.addColorStop(0.75, "#7d838d"); gr.addColorStop(1, "#3a3f47"); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, neon ? 150 : 138, 0, 7); g.fill();
  for (let k = 0; k < 120; k++) { g.save(); g.rotate(k * 3 * Math.PI / 180); g.strokeStyle = k % 2 ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.12)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 56); g.lineTo(0, neon ? 148 : 136); g.stroke(); g.restore(); }
  g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, neon ? 148 : 136, -2.5, -2.1); g.fill(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, neon ? 148 : 136, 0.64, 1.04); g.fill();
  g.fillStyle = "#0a0b0e"; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill(); g.strokeStyle = neon ? dc : "#333"; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#fff"; g.fillRect(-2.5, -136, 5, 26);
 } else if (style === "screen") { // all-in-one player: dark platter, white rim, colour screen in the middle
  gr = g.createRadialGradient(-30, -40, 10, 0, 0, 152); gr.addColorStop(0, "#3a3d44"); gr.addColorStop(0.7, "#16181c"); gr.addColorStop(1, "#08090b"); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 152, 0, 7); g.fill();
  g.strokeStyle = "#d8dce2"; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.stroke(); g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 1; for (let r = 70; r < 146; r += 6) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 146, -2.4, -2.0); g.fill(); g.fillStyle = "#fff"; g.fillRect(-2.5, -148, 5, 20);
 } else if (style === "ns7") { // real vinyl on a strobe platter
  g.fillStyle = "#1a1b1e"; g.beginPath(); g.arc(0, 0, 158, 0, 7); g.fill();
  for (let row = 0; row < 3; row++) { const n = [90, 92, 94][row], r = 154 - row * 5; g.fillStyle = row === 1 ? "#ddd" : "#999"; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; g.fillRect(Math.cos(a) * r - 1, Math.sin(a) * r - 1, 2.2, 2.2); } }
  g.fillStyle = "#0b0b0b"; g.beginPath(); g.arc(0, 0, 138, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 1; for (let r = 52; r < 136; r += 3.5) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 100, -2.6, -2.0); g.stroke();
  const im = JOG_IMG.p && JOG_IMG.src === artPic() ? JOG_IMG.p : (JOG_IMG.src = artPic(), JOG_IMG.p = Object.assign(new Image(), { src: artPic() }));
  g.save(); g.beginPath(); g.arc(0, 0, 46, 0, 7); g.clip(); if (im.complete && im.naturalWidth) g.drawImage(im, -46, -46, 92, 92); else { g.fillStyle = "#c01818"; g.fill(); } g.restore();
  g.strokeStyle = "#c01818"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 47, 0, 7); g.stroke(); g.fillStyle = "#eee"; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
 } else if (style === "vinyl") {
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
 if (style === "screen") { // colour LCD in the middle of the jog
  const p = d.duration ? d.pos() / d.duration : 0, sg = g.createLinearGradient(C - 58, C - 58, C + 58, C + 58); sg.addColorStop(0, "#1a2aff"); sg.addColorStop(0.5, "#b0208a"); sg.addColorStop(1, "#ff6a1a");
  g.fillStyle = "#000"; g.beginPath(); g.arc(C, C, 62, 0, 7); g.fill(); g.fillStyle = sg; g.globalAlpha = 0.85; g.beginPath(); g.arc(C, C, 57, 0, 7); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(C, C, 52, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
  g.save(); g.translate(C, C); g.rotate(ang); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -46); g.stroke(); g.restore();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "900 19px Orbitron"; g.fillText(d.bpm ? d.curBpm.toFixed(1) : "---", C, C + 6); g.font = "700 10px Orbitron"; g.fillText(d.buf ? fmtT(d.pos()) : "MASSAI", C, C + 24);
 }
 if (style === "ddj" || style === "neonring") { // centre screen: position ring, BPM and remaining time (does not spin)
  const p = d.duration ? d.pos() / d.duration : 0; g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 5; g.beginPath(); g.arc(C, C, 47, 0, 7); g.stroke();
  g.strokeStyle = dc; g.beginPath(); g.arc(C, C, 47, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "900 20px Orbitron"; g.fillText(d.bpm ? d.curBpm.toFixed(1) : "---", C, C + 2); g.font = "700 11px Orbitron"; g.fillStyle = dc; g.fillText(d.buf ? "-" + fmtT(Math.max(0, d.duration - d.pos())) : "MASSAI", C, C + 20); g.fillStyle = "#9aa"; g.font = "700 8px Orbitron"; g.fillText("BPM", C, C - 18);
  if (style === "neonring") { g.save(); g.shadowColor = dc; g.shadowBlur = 18 + lv * 26; g.strokeStyle = dc; g.lineWidth = 7; g.globalAlpha = 0.65 + lv * 0.35; g.beginPath(); g.arc(C, C, 156, 0, 7); g.stroke(); g.restore(); }
 }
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
const REPEATS = { all: ["Rudia orodha yote", "Repeat the whole list"], one: ["Rudia wimbo mmoja", "Repeat one song"], stop1: ["Simama baada ya wimbo huu", "Stop after this song"], off: ["Cheza orodha mara moja, kisha simama", "Play the list once, then stop"] };
function nextIndex(dir = 1) { const q = queue(); if (!q.length) return -1; const auto = !Auto._manual;
 if (auto && REPEAT === "one") return qIdx; if (auto && REPEAT === "stop1") return -1;
 if (SHUFFLE && q.length > 1) { let n; do { n = Math.floor(Math.random() * q.length); } while (n === qIdx); return n; }
 let n = qIdx + dir; if (n >= q.length) n = auto && REPEAT === "off" ? -1 : 0; if (n < 0) n = dir < 0 ? q.length - 1 : -1; return n; }
// automatic move to the next song (used by AUTOMIX and the PLAYER)
const Warm = { busy: false, tick() { if (this.busy || IS_PHONE() || LS.mx_warm === "0" || document.hidden) return; if (!Engine.ctx || performance.now() < 20000 || Engine.decks.some(d => d.playing || d._loading)) return;
  const t = TRACKS.find(x => !x.pcm && !x.video && !x._warmFail); if (!t) return; this.busy = true;
  (async () => { try { let bl = await DB.blob(t.id); if (!bl) { t._warmFail = 1; return; } Engine.init(); const b = await decodeBlob(bl); await pcmSave(t.id, b); } catch (e) { t._warmFail = 1; } finally { this.busy = false; } })(); } };
setInterval(() => Warm.tick(), 4000);
// get the next song ready on the next deck (like a DJ) so the change is instant
function planNext() { if (!(MODE === "player" || Auto.on)) { Auto.plan = null; return; } const q = queue(); const n = nextIndex(1); if (n < 0) { Auto.plan = null; return; }
 const id = q[n], pool = amPool(), from = curDeck(); let deck = -1;
 if (pool.length > 1) { const k = pool.indexOf(from.i); deck = pool[(k + 1) % pool.length]; }
 Auto.plan = { id, deck }; const d = deck >= 0 ? Engine.decks[deck] : null;
 setTimeout(async () => { if (!Auto.plan || Auto.plan.id !== id) return;
  if (d && !d.playing && !(d.track && d.track.id === id && d.buf)) { await loadToDeck(deck, id, true); if (d.buf && d.pos() > 0.2) d.seek(0); }
  else getBuffer(id).catch(() => {}); }, 1500); }
async function autoNext(fade, tries = 0) { if (Auto.busy) return false; const q = queue(); let n = nextIndex(1); if (Auto.plan && tries === 0) { const pi = q.indexOf(Auto.plan.id); if (pi >= 0 && REPEAT !== "one") n = pi; } if (n < 0) { if (REPEAT === "stop1") { toast("⏹ " + L("Imesimama baada ya wimbo", "Stopped after the song")); } return false; }
 const nextId = q[n], cur = curDeck().track && curDeck().track.id;
 if (LS.mx_amdel === "1" && cur && nextId !== cur) { if (!Q.length) Q = q.slice(); Q = Q.filter(x => x !== cur); saveQ(); }
 const nq = queue(); const ni = Math.max(0, nq.indexOf(nextId)); if (LS.mx_tagmix !== "0") setTimeout(() => Clips.drop(), fade ? 1500 : 300);
 Auto.busy = true; let ok = false; try { ok = await playIndex(ni, fade, true); } finally { Auto.busy = false; }
 if (ok === false && tries < 3) { toast("⏭ " + L("Wimbo umeshindwa kupakia, naendelea na unaofuata", "A song failed to load, moving to the next one"), 3000); qIdx = ni; return autoNext(false, tries + 1); }
 if (MODE === "player") renderQueue(); else if ($("amList")) renderAmList(); planNext(); return true; }
// which decks Automix may use: player view keeps A/B; DJ view follows the user's choice (one deck or all in turn)
function amPool() { const o = LS.mx_amdeck || "all", n = NDECKS; if (o === "all") return n >= 2 ? [...Array(n).keys()] : [0]; return [Math.min(+o, n - 1)]; }
const chVol = i => { const v = KN["vol_" + i] != null ? KN["vol_" + i] : 0.85; return v * v * 1.15; };
async function playIndex(n, fade, auto) {
 const q = queue(); if (n < 0 || n >= q.length) return; Engine.init(); qIdx = n; saveQ();
 const pool = amPool(), from = curDeck(); let to;
 if (pool.length === 1) to = Engine.decks[pool[0]];
 else if ((fade && from.playing) || (auto && from.buf)) { const k = pool.indexOf(from.i); to = Engine.decks[pool[(k + 1) % pool.length]]; }
 else to = Engine.decks[pool.includes(Auto.active) ? Auto.active : pool[0]];
 if (to === from && fade && from.playing) { // one deck only: fade the song out, then bring the next one in
  const g = from.fader.gain, t = Engine.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.0001, t + 2.2); await new Promise(r => setTimeout(r, 2300));
  await loadToDeck(to.i, q[n]); if (!(to.track && to.track.id === q[n] && to.buf)) { g.setValueAtTime(chVol(to.i), Engine.ctx.currentTime); return false; } const t2 = Engine.ctx.currentTime; g.cancelScheduledValues(t2); g.setValueAtTime(0.0001, t2); g.linearRampToValueAtTime(chVol(to.i), t2 + 1.2);
  Auto.active = to.i; Engine.setXF(to.xfSide === "B" ? 1 : to.xfSide === "A" ? 0 : 0.5); KN.xf = Engine.xf; to.play(); Media.meta(); if (MODE === "player") { renderPlayerInfo(); renderQueue(); } else deckUI(to.i, true); return; }
 if (to !== from && pool.length > 1) { from.xfSide = from.xfSide === "B" ? "B" : "A"; to.xfSide = from.xfSide === "A" ? "B" : "A"; Engine.decks.forEach(d => { if (d !== from && d !== to && !d.playing) d.xfSide = d.i % 2 ? "B" : "A"; }); }
 if (!(to.track && to.track.id === q[n] && to.buf)) await loadToDeck(to.i, q[n]); else if (to.pos() > 0.2 && !to.playing) to.seek(0);
 if (!(to.track && to.track.id === q[n] && to.buf)) return false;
 if (fade && from.playing && to !== from) { to.fader.gain.value = chVol(to.i);
  if (auto && LS.mx_amsync === "1" && from.bpm && to.bpm) { const p = from.curBpm / to.bpm - 1; if (Math.abs(p) < 0.12) { to.pitchRange = Math.max(0.08, Math.abs(p) + 0.01); to.setPitch(p / to.pitchRange); } }
  to.play(); Auto.xfading = { from, to, dir: to.xfSide === "A" ? -1 : 1, t0: performance.now(), dur: (+LS.mx_xfade || 8) * 1000 }; Auto.active = to.i; }
 else { if (from !== to) from.pause(); Auto.active = to.i; to.fader.gain.value = chVol(to.i); Engine.setXF(to.xfSide === "A" ? 0 : 1); KN.xf = Engine.xf; to.play(); }
 Media.meta(); if (MODE === "player") { renderPlayerInfo(); renderQueue(); } else deckUI(to.i, true);
}
function autoTick() {
 const x = Auto.xfading; if (x) { const k = Math.min(1, (performance.now() - x.t0) / x.dur); const v = x.dir < 0 ? 1 - k : k; Engine.setXF(v); KN.xf = v; if (k >= 1) { x.from.pause(); Auto.xfading = null; } return; }
 if (!(MODE === "player" || Auto.on)) return; const d = curDeck(); if (!d.buf) return;
 const xf = LS.mx_xfade != null && LS.mx_xfade !== "" ? +LS.mx_xfade : 8; const rem = d.duration - d.pos();
 const single = amPool().length === 1; if (d.playing && xf > 0 && rem <= (single ? Math.min(xf, 2.6) : xf) && rem > 0.3 && !d._fadedFrom && REPEAT !== "one" && REPEAT !== "stop1" && nextIndex(1) >= 0) { d._fadedFrom = true; autoNext(true).then(() => setTimeout(() => d._fadedFrom = false, xf * 1000 + 500)); }
 if (!d.playing && d.offset >= d.duration - 0.1 && !d._endHandled && !Auto.busy) { d._endHandled = true; autoNext(false).finally(() => setTimeout(() => d._endHandled = false, 1500)); }
 if (Auto.plan === undefined && d.playing) planNext();
}
let SKIN = LS.mx_skin || "walkman";
function vPlayer() {
 const left = PVIEW === "video" ? `<div><div class="skins" id="vopts"><button data-vo="add">＋ ${L("Ongeza video", "Add videos")}</button><button data-vo="fit">${LS.mx_vfit === "contain" ? "⤢ " + L("Jaza skrini", "Fill screen") : "⤡ " + L("Video nzima", "Whole video")}</button><button data-vo="full">⛶ ${L("Skrini nzima", "Full screen")}</button><button data-vo="cc">💬 Subtitle</button><button data-vo="only" class="${LS.mx_vonly === "1" ? "on" : ""}">🎬 ${L("Video tu kwenye orodha", "Videos only in the list")}</button></div>${Vid.screenHTML("big")}</div>`
  : `<div><div class="skins" id="skins">${SKINS.map(s => `<button data-skin="${s.k}" class="${SKIN === s.k ? "on" : ""}">${esc(s.n[LANG === "en" ? 1 : 0])}</button>`).join("")}</div><div class="stage" id="stage"></div></div>`;
 return `<div class="player${PVIEW === "video" ? " vview" : ""}">${left}
 <div><div class="pinfo"><h2 id="pTitle">MASSAI MIX</h2><p id="pArtist">DJ PLAYER</p></div>
  <div class="seek"><canvas id="pSeek" width="900" height="110"></canvas><div class="t"><span id="pEl">0:00</span><span id="pBpm"></span><span id="pRem">0:00</span></div></div>
  <div class="pctrl"><button class="cbtn ${SHUFFLE ? "on" : ""}" id="pShuf">${ICON.shuf}</button><button class="cbtn" id="pPrev">${ICON.prev}</button><button class="cbtn big" id="pPlay">${ICON.play}</button><button class="cbtn" id="pNext">${ICON.next}</button><button class="cbtn ${REPEAT === "all" || REPEAT === "one" ? "on" : ""}" id="pRep" style="position:relative">${ICON.rep}<small>${REPEAT === "one" ? "1" : ""}</small></button></div>
  <div class="prow"><span>🔊</span><div class="vol">${fader("pvol", "h", 0.75)}</div><select class="in" id="pXf" style="width:auto">${[0, 4, 8, 12, 16].map(s => `<option value="${s}" ${(+LS.mx_xfade || 8) === s ? "selected" : ""}>${s ? "⇄ " + s + "s" : L("Bila mchanganyiko", "No crossfade")}</option>`).join("")}</select><button class="btn sm ghost" id="pVis">✨ VISUAL</button></div>
  <div class="prow" style="margin-top:8px"><select class="in" id="pMode" style="flex:1;min-width:200px">${Object.entries(REPEATS).map(([k, n]) => `<option value="${k}" ${REPEAT === k ? "selected" : ""}>↻ ${n[LANG === "en" ? 1 : 0]}</option>`).join("")}</select>
   <label class="chk" style="margin:0"><input type="checkbox" id="pDel" ${LS.mx_amdel === "1" ? "checked" : ""}> ${L("Futa wimbo ukiisha", "Remove a song when done")}</label></div>
  <div class="queue"><h3>🎵 ${L("FOLENI / AUTOMIX", "QUEUE / AUTOMIX")} <span class="mu" id="qCount"></span><span class="grow"></span><button class="btn sm ghost" id="qAll">⤓ ${L("Zote", "All")}</button><button class="btn sm ghost" id="qClr">🗑</button><button class="btn sm" id="qAdd">＋</button></h3><div class="ql" id="qList"></div></div></div></div>`;
}
function afterPlayer() {
 bindWidgets($("view"));
 if (PVIEW === "video") { Vid.layout(); const vs = document.querySelector(".vstage.big"); if (vs) vs.ondblclick = () => Vid.full(vs);
  $("vopts").onclick = e => { const b = e.target.closest("[data-vo]"); if (!b) return; const k = b.dataset.vo;
   if (k === "add") { const inp = document.createElement("input"); inp.type = "file"; inp.multiple = true; inp.accept = "video/*,.mp4,.m4v,.mov,.mkv,.webm,.3gp,.avi,.srt,.vtt,.ass,.ssa"; inp.onchange = () => importFiles(inp.files); inp.click(); }
   else if (k === "fit") { LS.mx_vfit = LS.mx_vfit === "contain" ? "cover" : "contain"; Vid.layout(); b.textContent = LS.mx_vfit === "contain" ? "⤢ " + L("Jaza skrini", "Fill screen") : "⤡ " + L("Video nzima", "Whole video"); }
   else if (k === "full") Vid.full(document.querySelector(".vstage.big"));
   else if (k === "cc") Subs.menu(curDeck());
   else if (k === "only") { LS.mx_vonly = LS.mx_vonly === "1" ? "0" : "1"; if (LS.mx_vonly === "1") { const v = TRACKS.filter(t => t.video).map(t => t.id); if (!v.length) { LS.mx_vonly = "0"; toast(L("Bado hakuna video kwenye maktaba. Bonyeza ＋ Ongeza video.", "No videos in the library yet. Press ＋ Add videos.")); } else { Q = v; qIdx = 0; saveQ(); toast("🎬 " + v.length + L(" video kwenye orodha", " videos in the list")); } } else { Q = []; saveQ(); } b.classList.toggle("on", LS.mx_vonly === "1"); renderQueue(); } };
 } else { Skin.render($("stage"), SKIN, curInfo()); bindStage(); }
 if ($("skins")) $("skins").onclick = e => { const b = e.target.closest("[data-skin]"); if (!b) return; SKIN = LS.mx_skin = b.dataset.skin; document.querySelectorAll("[data-skin]").forEach(x => x.classList.toggle("on", x === b)); Skin.render($("stage"), SKIN, curInfo()); };
 $("pPlay").onclick = () => { Engine.init(); const d = curDeck(); if (!d.buf) { const q = queue(); if (q.length) playIndex(Math.min(qIdx, q.length - 1)); else openLib(); return; } d.toggle(); Media.state(); };
 $("pNext").onclick = () => { Auto._manual = true; const n = nextIndex(1); Auto._manual = false; if (n >= 0) playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); };
 $("pPrev").onclick = () => { const d = curDeck(); if (d.pos() > 4) return d.seek(0); Auto._manual = true; const n = nextIndex(-1); Auto._manual = false; if (n >= 0) playIndex(n); };
 $("pShuf").onclick = () => { SHUFFLE = !SHUFFLE; LS.mx_shuffle = SHUFFLE ? "1" : "0"; $("pShuf").classList.toggle("on", SHUFFLE); };
 const setRep = m => { REPEAT = m; LS.mx_repeat = m; $("pRep").classList.toggle("on", m === "all" || m === "one"); $("pRep").querySelector("small").textContent = m === "one" ? "1" : ""; $("pMode").value = m; toast("↻ " + REPEATS[m][LANG === "en" ? 1 : 0]); };
 $("pRep").onclick = () => setRep(REPEAT === "all" ? "one" : REPEAT === "one" ? "stop1" : REPEAT === "stop1" ? "off" : "all"); $("pMode").onchange = () => setRep($("pMode").value);
 $("pDel").onchange = () => { LS.mx_amdel = $("pDel").checked ? "1" : "0"; };
 $("qAll").onclick = () => { Q = TRACKS.map(t => t.id); saveQ(); renderQueue(); }; $("qClr").onclick = () => { if (confirm(L("Futa orodha yote ya kucheza? (nyimbo zinabaki maktaba)", "Clear the play list? (songs stay in the library)"))) { Q = curDeck().track ? [curDeck().track.id] : []; qIdx = 0; saveQ(); renderQueue(); } };
 $("pXf").onchange = () => LS.mx_xfade = $("pXf").value; $("pVis").onclick = () => Vis.open(); $("qAdd").onclick = () => openLib();
 
 $("pSeek").onpointerdown = e => { const d = curDeck(); if (!d.buf) return; const r = e.target.getBoundingClientRect(); d.seek((e.clientX - r.left) / r.width * d.duration); };
 renderPlayerInfo(); renderQueue();
}
// real buttons on the cassette / turntables
// BACK << / NEXT >> kwenye kaseti na santuri: fuata orodha ya kucheza (au maktaba)
function stageSkip(dir) { const d = curDeck(); if (dir < 0 && d.buf && d.pos() > 4) return d.seek(0);
 Auto._manual = true; const n = nextIndex(dir); Auto._manual = false; if (n >= 0) playIndex(n, d.playing && (+LS.mx_xfade || 0) > 0 && dir > 0); }
function bindStage() {
 const st = $("stage"); if (!st) return; let hold = null, sc = null;
 let kd = null, wh = null;
 st.onpointerdown = e => {
  const kn = e.target.closest("[data-kn],[data-sl]"); if (kn) { Engine.init(); e.preventDefault(); const key = kn.dataset.kn || kn.dataset.sl.split(" ")[0], sl = kn.dataset.sl ? kn.dataset.sl.split(" ") : null, [v0, bip] = Skin2.kget(key);
   const svg = st.querySelector("svg"), sc = svg ? svg.getBoundingClientRect().width / 360 : 1; kd = { key, v0, bip, x: e.clientX, y: e.clientY, sl, sc, t: Date.now() }; st.setPointerCapture(e.pointerId); return; }
  const el = e.target.closest("[data-pk]"); if (!el) return; Engine.init(); const k = el.dataset.pk, d = curDeck(); e.preventDefault();
  const need = () => { if (!d.buf) { const q = queue(); if (q.length) playIndex(Math.min(qIdx, q.length - 1)); else openLib(); return true; } return false; };
  if (k === "play") { if (!need() && !d.playing) d.play(); }
  else if (k === "pause") { d.playing ? d.pause() : d.buf && d.play(); }
  else if (k === "stop") { d.pause(); d.seek(0); }
  else if (k === "rec") toggleRec();
  else if (k === "prev" || k === "next") { Skin.tap = k; clearTimeout(Skin._tapT); Skin._tapT = setTimeout(() => Skin.tap = null, 220); stageSkip(k === "next" ? 1 : -1); }
  else if (k === "toggle") { if (!need()) d.playing ? d.pause() : d.play(); }
  else if (k === "wheel") { if (!d.buf) { need(); return; } const r = el.getBoundingClientRect(); wh = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, a: Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)), acc: 0 }; st.setPointerCapture(e.pointerId); }
  else if (k === "cue") { if (d.buf) d.cue(); else need(); }
  else if (k === "hcA" || k === "hcB" || k === "hcC") { if (need()) return; const n = { hcA: 0, hcB: 1, hcC: 2 }[k], r = d.hotCue(n); toast((r === "set" ? "✔ HOT CUE " : "▶ HOT CUE ") + "ABC"[n]); }
  else if (k === "loop") { if (!need()) { d.autoLoop(4); toast(d.loop ? "LOOP 4 ✔" : "LOOP ✖"); } }
  else if (k === "loopx") { if (d.loop) { d.exitLoop(); toast("LOOP ✖"); } }
  else if (k === "pitch0") { setParam("pitch_" + Skin2.di(), 0); toast("PITCH 0%"); }
  else if (k === "lib") openLib(); else if (k === "am") automixPanel(); else if (k === "gv") groovePanel(); else if (k === "look") lookPanel(); else if (k === "sfx") openSfx(); else if (k === "mic") toggleMic(); else if (k === "vis") Vis.open();
  else if (k === "shuf") { SHUFFLE = !SHUFFLE; LS.mx_shuffle = SHUFFLE ? "1" : "0"; toast(SHUFFLE ? "🔀 SHUFFLE ✔" : "🔀 SHUFFLE ✖"); }
  else if (k === "volup" || k === "voldn") { const [v] = Skin2.kget("pvol"); Skin2.kset("pvol", v + (k === "volup" ? 0.08 : -0.08)); toast("🔊 " + Math.round(Skin2.kget("pvol")[0] * 100) + "%"); }
  else if (k === "tape_n" || k === "tape_c" || k === "tape_m") { LS.mx_tape = k; const T = { tape_n: [0, 0], tape_c: [0, 0.3], tape_m: [0.25, 0.35] }[k], i = Skin2.di(); setParam("low_" + i, T[0]); setParam("high_" + i, T[1]); toast({ tape_n: "NORMAL", tape_c: "CrO₂", tape_m: "METAL" }[k]); }
  else if (k === "nr") { const on = LS.mx_nr !== "1"; LS.mx_nr = on ? "1" : "0"; setParam("filt_" + Skin2.di(), on ? -0.12 : 0); toast("NOISE REDUCTION " + (on ? "ON" : "OFF")); }
  else if (k === "arm" || k === "startstop") { if (!need()) { if (d.playing) (LS.mx_brakestop !== "0" && k === "startstop" ? d.brake(0.9) : d.pause()); else d.play(); } }
  else if (k === "rpm") { d.rpm = (d.rpm || 1) > 1 ? 1 : 1.35; d.setRate(); toast(d.rpm > 1 ? "45 RPM" : "33⅓ RPM"); }
  else if (k === "seek") { const r = el.getBoundingClientRect(); if (d.buf) d.seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d.duration); }
  else if (k === "rew" || k === "ff") { if (!d.buf) return; const dir = k === "ff" ? 1 : -1; Skin.hold = k; hold = { t0: Date.now(), was: d.playing, dir }; if (d.playing) { d.pause(); } hold.iv = setInterval(() => d.seek(d.pos() + dir * 1.5), 90); st.setPointerCapture(e.pointerId); }
  else if (k === "disc") { if (!d.buf) { need(); return; } const r = el.getBoundingClientRect(); sc = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, a: null, t: performance.now(), moved: 0, acc: 0 }; sc.a = Math.atan2(e.clientY - sc.cy, e.clientX - sc.cx); d.scratchBegin(); d._touch = true; st.setPointerCapture(e.pointerId); }
 };
 st.onpointermove = e => {
  if (kd) { let dv; if (kd.sl) { const len = +kd.sl[2] * kd.sc, dist = kd.sl[1] === "x" ? e.clientX - kd.x : kd.y - e.clientY; dv = dist / len * (kd.bip ? 2 : 1); } else dv = (kd.y - e.clientY + (e.clientX - kd.x) * 0.5) / 150 * (kd.bip ? 2 : 1); Skin2.kset(kd.key, kd.v0 + dv); return; }
  if (wh) { const d = curDeck(), a = Math.atan2(e.clientY - wh.cy, e.clientX - wh.cx); let da = a - wh.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; wh.a = a; wh.acc += Math.abs(da); if (d.buf) d.seek(Math.max(0, Math.min(d.duration - 0.5, d.pos() + da / (2 * Math.PI) * 24))); return; }
  if (!sc) return; const d = curDeck(); const a = Math.atan2(e.clientY - sc.cy, e.clientX - sc.cx); let da = a - sc.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; sc.a = a; sc.moved += Math.abs(da); sc.acc += da / (2 * Math.PI) * 1.8; const now = performance.now(), dt = (now - sc.t) / 1000; if (dt >= 0.018) { d.scratch(sc.acc, dt); sc.acc = 0; sc.t = now; } };
 st.onpointerup = st.onpointercancel = () => { const d = curDeck();
  if (kd) { if (Date.now() - kd.t < 250 && Math.abs(kd.v0 - Skin2.kget(kd.key)[0]) < 0.02 && kd.bip) { Skin2.kset(kd.key, 0); toast("↺ 0"); } kd = null; }
  if (wh) { if (wh.acc < 0.15) { d.playing ? d.pause() : d.play(); } wh = null; }
  if (hold) { clearInterval(hold.iv); if (Date.now() - hold.t0 < 260) d.seek(d.pos() + hold.dir * 8.5); if (hold.was) d.play(); hold = null; Skin.hold = null; }
  if (sc) { const tap = sc.moved < 0.08; d._touch = false; if (tap) { d._wasPlaying = !d._wasPlaying; } d.scratchEnd(); sc = null; } };
}
function curInfo() { const d = curDeck(), t = d && d.track; return t ? { title: t.title, artist: t.artist } : { title: "MASSAI MIX", artist: PROFILE.dj || "DJ PLAYER" }; }
function renderPlayerInfo() { if (!$("pTitle")) return; const i = curInfo(); $("pTitle").textContent = i.title; $("pArtist").textContent = i.artist || "—"; if ($("stage")) Skin.render($("stage"), SKIN, i); else Vid.layout(); const d = curDeck(); $("pBpm").textContent = d.bpm ? d.curBpm.toFixed(0) + " BPM" : ""; }
function renderQueue() { const el = $("qList"); if (!el) return; const q = queue(); $("qCount").textContent = q.length;
 el.innerHTML = q.length ? q.map((id, n) => { const t = TR(id); return t ? `<div class="tr-row ${n === qIdx && curDeck().track && curDeck().track.id === id ? "now" : ""}" data-qi="${n}"><div class="cv" style="background:${hashCol(t.title)}">${n === qIdx && curDeck().playing ? "▶" : esc((t.title || "?")[0])}</div><div class="tt"><b>${t.locked ? "🔒 " : ""}${esc(t.title)}</b><small>${esc(t.artist || "—")} • ${fmtT(t.dur)}${t.bpm ? " • " + Math.round(t.bpm) + " BPM" : ""}</small></div>
   <div class="ld"><button data-qm="up" title="▲">▲</button><button data-qm="dn" title="▼">▼</button><button data-qm="x" title="✕" style="color:#ff6b6b">✕</button></div></div>` : ""; }).join("") : `<div class="empty">${L("Hakuna nyimbo bado. Bonyeza ＋ Ongeza.", "No songs yet. Press ＋ Add.")}</div>`;
 el.querySelectorAll("[data-qi]").forEach(r => r.onclick = e => { const n = +r.dataset.qi, m = e.target.closest("[data-qm]"); if (m) { e.stopPropagation(); return queueEdit(n, m.dataset.qm); } playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); }); }
function queueEdit(n, how) { if (!Q.length) Q = queue().slice(); const cur = Q[qIdx];
 if (how === "x") Q.splice(n, 1); else { const m = how === "up" ? n - 1 : n + 1; if (m < 0 || m >= Q.length) return; [Q[n], Q[m]] = [Q[m], Q[n]]; }
 qIdx = Math.max(0, Q.indexOf(cur)); saveQ(); renderQueue(); if ($("amList")) renderAmList(); }

// sort the play list (one-time): by BPM, key (harmonic), genre, artist, title, or at random
const camelot = t => t && t.key != null ? (((7 * ((t.kmode === "min" ? t.key + 3 : t.key) % 12) + 7) % 12) + 1) * 2 + (t.kmode === "min" ? 0 : 1) : 99;
async function amSort(how) { if (!Q.length) Q = queue().slice(); const cur = Q[qIdx], T = id => TR(id) || {};
 if (how === "genre") await scanGenres(Q);
 const bpm = (a, b) => (T(a).bpm || 999) - (T(b).bpm || 999), txt = k => (a, b) => { const x = String(T(a)[k] || ""), y = String(T(b)[k] || ""); return !x !== !y ? (x ? -1 : 1) : x.localeCompare(y); };
 const by = { bpm, bpmd: (a, b) => (T(b).bpm || 0) - (T(a).bpm || 0), key: (a, b) => camelot(T(a)) - camelot(T(b)) || bpm(a, b), genre: (a, b) => txt("genre")(a, b) || bpm(a, b), artist: (a, b) => txt("artist")(a, b) || txt("title")(a, b), title: txt("title") };
 if (how === "rand") { for (let i = Q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [Q[i], Q[j]] = [Q[j], Q[i]]; } } else if (by[how]) Q.sort(by[how]);
 qIdx = Math.max(0, Q.indexOf(cur)); if (how === "rand" || !Engine.decks.some(d => d.playing)) qIdx = 0; LS.mx_amsort = how; saveQ(); renderQueue(); renderAmList(); }
// genre tags (ID3) for songs added before this version
async function scanGenres(ids) { const todo = ids.map(TR).filter(t => t && t.genre === undefined); for (let i = 0; i < todo.length; i++) { const t = todo[i]; prog(L("Inasoma aina za nyimbo ", "Reading song genres ") + (i + 1) + "/" + todo.length, i / todo.length); let b = null; try { b = await DB.blob(t.id); } catch (e) {} t.genre = b ? await readGenre(b) : ""; await DB.put("tracks", null, t).catch(() => {}); } prog(); }
const ID3G = ["Blues", "Classic Rock", "Country", "Dance", "Disco", "Funk", "Grunge", "Hip-Hop", "Jazz", "Metal", "New Age", "Oldies", "Other", "Pop", "R&B", "Rap", "Reggae", "Rock", "Techno", "Industrial", "Alternative", "Ska", "Death Metal", "Pranks", "Soundtrack", "Euro-Techno", "Ambient", "Trip-Hop", "Vocal", "Jazz+Funk", "Fusion", "Trance", "Classical", "Instrumental", "Acid", "House", "Game", "Sound Clip", "Gospel", "Noise", "Alt. Rock", "Bass", "Soul", "Punk", "Space", "Meditative", "Instrumental Pop", "Instrumental Rock", "Ethnic", "Gothic", "Darkwave", "Techno-Industrial", "Electronic", "Pop-Folk", "Eurodance", "Dream", "Southern Rock", "Comedy", "Cult", "Gangsta", "Top 40", "Christian Rap", "Pop/Funk", "Jungle", "Native American", "Cabaret", "New Wave", "Psychedelic", "Rave", "Showtunes", "Trailer", "Lo-Fi", "Tribal", "Acid Punk", "Acid Jazz", "Polka", "Retro", "Musical", "Rock & Roll", "Hard Rock"];
async function readGenre(blob) { try {
  const head = new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer()); let g = "";
  if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) { const v = head[3], size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]; let p = 10, end = Math.min(head.length, 10 + size);
   while (p + 10 < end) { const id = String.fromCharCode(...head.slice(p, p + (v === 2 ? 3 : 4))); if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
    const fs = v === 2 ? (head[p + 3] << 16) | (head[p + 4] << 8) | head[p + 5] : v === 4 ? (head[p + 4] << 21) | (head[p + 5] << 14) | (head[p + 6] << 7) | head[p + 7] : (head[p + 4] << 24) | (head[p + 5] << 16) | (head[p + 6] << 8) | head[p + 7];
    const hs = v === 2 ? 6 : 10; if (id === "TCON" || id === "TCO") { const enc = head[p + hs], raw = head.slice(p + hs + 1, p + hs + fs); g = new TextDecoder(enc === 1 || enc === 2 ? "utf-16" : enc === 3 ? "utf-8" : "latin1").decode(raw).replace(/\0/g, "").trim(); break; }
    if (fs <= 0) break; p += hs + fs; } }
  if (!g && blob.size > 128) { const tail = new Uint8Array(await blob.slice(blob.size - 128).arrayBuffer()); if (tail[0] === 0x54 && tail[1] === 0x41 && tail[2] === 0x47 && tail[127] < ID3G.length) g = ID3G[tail[127]]; }
  const m = g.match(/^\((\d+)\)(.*)$/); if (m) g = m[2].trim() || ID3G[+m[1]] || ""; else if (/^\d+$/.test(g)) g = ID3G[+g] || "";
  return g.slice(0, 40); } catch (e) { return ""; } }

// AUTOMIX panel (DJ mode and header): list + options
function automixPanel() {
 modal("⇄ AUTOMIX", `<div class="row"><button class="btn ${Auto.on ? "go" : ""}" id="amOn">${Auto.on ? "■ " + L("ZIMA AUTOMIX", "STOP AUTOMIX") : "▶ " + L("WASHA AUTOMIX", "START AUTOMIX")}</button>
   <select class="in" id="amMode" style="width:auto">${Object.entries(REPEATS).map(([k, n]) => `<option value="${k}" ${REPEAT === k ? "selected" : ""}>↻ ${n[LANG === "en" ? 1 : 0]}</option>`).join("")}</select>
   <select class="in" id="amXf" style="width:auto">${[0, 4, 8, 12, 16].map(x => `<option value="${x}" ${(+LS.mx_xfade || 8) === x ? "selected" : ""}>⇄ ${x ? x + "s" : L("bila", "none")}</option>`).join("")}</select></div>
  <div class="grid2"><div><label class="fl">💿 ${L("DEKI ZA AUTOMIX", "AUTOMIX DECKS")}${NDECKS < MAX_DECKS() ? ` <small class="mu">(${L("deki " + NDECKS + " zimewashwa - ongeza juu: DEKI 1-" + MAX_DECKS(), NDECKS + " decks on - add more at the top: DECK 1-" + MAX_DECKS())})</small>` : ""}</label><select class="in" id="amDeck"><option value="all" ${(LS.mx_amdeck || "all") === "all" ? "selected" : ""}>${L("Zote - zinapokezana", "All - taking turns")} (${"ABCD".slice(0, NDECKS).split("").join(" → ")})</option>${Array.from({ length: NDECKS }, (_, i) => `<option value="${i}" ${LS.mx_amdeck === String(i) ? "selected" : ""}>${L("Deki ", "Deck ")}${i + 1} (${"ABCD"[i]}) ${L("tu", "only")}</option>`).join("")}</select></div>
   <div><label class="fl">⇅ ${L("PANGA ORODHA KWA", "SORT THE LIST BY")}</label><select class="in" id="amSortSel"><option value="">— ${L("chagua", "choose")} —</option>${[["bpm", L("BPM: polepole → kasi", "BPM: slow → fast")], ["bpmd", L("BPM: kasi → polepole", "BPM: fast → slow")], ["key", L("Key (zinazopatana kimuziki)", "Key (harmonic mixing)")], ["genre", L("Aina ya muziki (genre)", "Music genre")], ["artist", L("Msanii", "Artist")], ["title", L("Jina la wimbo", "Song title")], ["rand", "🎲 " + L("Nasibu (random)", "Random")]].map(([v, n]) => `<option value="${v}" ${LS.mx_amsort === v ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>
  <label class="chk"><input type="checkbox" id="amDel" ${LS.mx_amdel === "1" ? "checked" : ""}> ${L("Wimbo ukiisha kuchezwa na Automix, ujifute kwenye orodha", "When Automix finishes a song, remove it from the list")}</label>
  <label class="chk"><input type="checkbox" id="amTag" ${LS.mx_tagmix !== "0" ? "checked" : ""}> ${L("Sauti ya MASSAI MIX kila wimbo mpya", "MASSAI MIX voice on every new song")}</label>
  <label class="chk"><input type="checkbox" id="amSync" ${LS.mx_amsync === "1" ? "checked" : ""}> ${L("Linganisha BPM ya wimbo unaoingia", "Match the BPM of the incoming song")}</label>
  <label class="chk"><input type="checkbox" id="amShuf" ${SHUFFLE ? "checked" : ""}> ${L("Changanya mpangilio (shuffle)", "Shuffle")}</label>
  <div class="row" style="margin:8px 0"><b style="flex:1">${L("ORODHA", "LIST")} (<span id="amN"></span>)</b><button class="btn sm ghost" id="amAll">⤓ ${L("Ongeza zote", "Add all")}</button><button class="btn sm ghost" id="amAdd">＋ ${L("Kutoka maktaba", "From library")}</button><button class="btn sm ghost" id="amClr">🗑 ${L("Futa orodha", "Clear")}</button></div>
  <div class="queue" style="margin:0"><div class="ql" id="amList" style="max-height:46vh"></div></div>`, true);
 renderAmList();
 $("amOn").onclick = () => { closeModal(); const b = document.querySelector('[data-act="automix"]'); if (b) b.click(); else { Auto.on = !Auto.on; if (Auto.on && !curDeck().playing) { const q = queue(); if (q.length) playIndex(qIdx < q.length ? qIdx : 0); } } };
 $("amMode").onchange = () => { REPEAT = LS.mx_repeat = $("amMode").value; };
 $("amDeck").onchange = () => { LS.mx_amdeck = $("amDeck").value; toast("💿 " + $("amDeck").selectedOptions[0].textContent); };
 $("amSortSel").onchange = () => { const v = $("amSortSel").value; if (v) amSort(v); }; $("amXf").onchange = () => LS.mx_xfade = $("amXf").value;
 $("amDel").onchange = () => LS.mx_amdel = $("amDel").checked ? "1" : "0"; $("amTag").onchange = () => LS.mx_tagmix = $("amTag").checked ? "1" : "0"; $("amSync").onchange = () => LS.mx_amsync = $("amSync").checked ? "1" : "0"; $("amShuf").onchange = () => { SHUFFLE = $("amShuf").checked; LS.mx_shuffle = SHUFFLE ? "1" : "0"; };
 $("amAll").onclick = () => { Q = TRACKS.map(t => t.id); saveQ(); if (LS.mx_amsort && LS.mx_amsort !== "rand") amSort(LS.mx_amsort); else renderAmList(); }; $("amAdd").onclick = () => { closeModal(); openLib(); }; $("amClr").onclick = () => { Q = []; qIdx = 0; saveQ(); renderAmList(); };
}
function renderAmList() { const el = $("amList"); if (!el) return; const q = queue(); $("amN").textContent = q.length;
 el.innerHTML = q.map((id, n) => { const t = TR(id); return t ? `<div class="tr-row ${n === qIdx ? "now" : ""}" data-ai="${n}"><div class="cv" style="background:${hashCol(t.title)}">${n + 1}</div><div class="tt"><b>${esc(t.title)}</b><small>${esc(t.artist || "—")} • ${fmtT(t.dur)}${t.bpm ? " • " + Math.round(t.bpm) + " BPM" : ""}${t.key != null ? " • " + KEYS[t.key] + (t.kmode === "min" ? "m" : "") : ""}${t.genre ? " • " + esc(t.genre) : ""}${t.video ? " • 🎬" : ""}</small></div><div class="ld"><button data-qm="up">▲</button><button data-qm="dn">▼</button><button data-qm="x" style="color:#ff6b6b">✕</button></div></div>` : ""; }).join("") || `<div class="empty">—</div>`;
 el.querySelectorAll("[data-ai]").forEach(r => r.onclick = e => { const n = +r.dataset.ai, m = e.target.closest("[data-qm]"); if (m) return queueEdit(n, m.dataset.qm); playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); renderAmList(); }); }

// =================================================================== LIBRARY DRAWER
let libTarget = null, libTab = "all";
function openLib(target) { libTarget = target == null ? null : target; $("libTarget").classList.toggle("hide", libTarget == null); if (libTarget != null) $("libTarget").textContent = "💿 " + L("Gusa wimbo kuupakia kwenye DEKI ", "Tap a song to load it on DECK ") + "ABCD"[libTarget]; $("lib").classList.add("on"); renderLib(); setTimeout(() => !IS_PHONE() && $("libQ").focus(), 200); }
function closeLib() { $("lib").classList.remove("on"); libTarget = null; }
function renderLib() {
 $("libTabs").innerHTML = [["all", L("Zote", "All")], ["song", L("Nyimbo", "Songs")], ["demo", "MASSAI MASTERPIECE 🔒"], ["rec", L("Rekodi", "Recordings")]].map(([k, n]) => `<button data-lt="${k}" class="${libTab === k ? "on" : ""}">${n}</button>`).join("");
 const q = ($("libQ").value || "").toLowerCase();
 const list = TRACKS.filter(t => (libTab === "all" || (libTab === "demo" ? t.demo : libTab === "rec" ? t.kind === "rec" : t.kind === "song" && !t.demo)) && (!q || (t.title + " " + t.artist).toLowerCase().includes(q)));
 const nd = MODE === "dj" ? NDECKS : 2;
 $("libList").innerHTML = list.length ? list.map(t => `<div class="tr-row" draggable="${!IS_PHONE()}" data-tid="${t.id}"><div class="cv" style="background:${hashCol(t.title)}">${esc((t.title || "?")[0])}</div><div class="tt"><b>${t.locked ? '<span class="lk">🔒</span> ' : ""}${t.video ? '<span class="vb">🎬</span> ' : ""}${esc(t.title)}</b><small>${esc(t.artist || "—")} • ${fmtT(t.dur)}${t.kind === "rec" ? " • REC" : ""}</small></div><div class="bpm">${t.bpm ? Math.round(t.bpm) + "<br>BPM" : ""}</div>
   <div class="ld">${Array.from({ length: nd }, (_, i) => `<button data-ld="${i}" title="DECK ${"ABCD"[i]}">${"ABCD"[i]}</button>`).join("")}<button data-ld="p" title="Play">▶</button><button data-ld="q" title="Automix">＋</button></div><button class="more" data-tm="${t.id}">⋯</button></div>`).join("")
  : `<div class="empty">🎵<br>${L("Hakuna nyimbo hapa. Bonyeza ＋ Ongeza nyimbo (au buruta faili ndani).", "No songs here. Press ＋ Add songs (or drag files in).")}</div>`;
}
$("libTabs").onclick = e => { const b = e.target.closest("[data-lt]"); if (b) { libTab = b.dataset.lt; renderLib(); } };
$("libQ").oninput = renderLib; $("libX").onclick = closeLib;
$("addIn").onchange = () => { importFiles($("addIn").files); $("addIn").value = ""; };
$("addDir").onchange = () => { importFiles($("addDir").files); $("addDir").value = ""; };
$("libList").onclick = async e => {
 const row = e.target.closest("[data-tid]"); if (!row) return; const id = row.dataset.tid; const ld = e.target.closest("[data-ld]"); const mo = e.target.closest("[data-tm]");
 if (mo) return trackMenu(id);
 if (ld) { if (ld.dataset.ld === "p") return playNow(id); if (ld.dataset.ld === "q") { if (!Q.length) Q = queue().slice(); if (!Q.includes(id)) Q.push(id); saveQ(); renderQueue(); renderAmList(); return toast("＋ " + L("Imeongezwa kwenye Automix: ", "Added to Automix: ") + TR(id).title); } await loadToDeck(+ld.dataset.ld, id); if (IS_PHONE()) closeLib(); return; }
 if (libTarget != null) { await loadToDeck(libTarget, id); closeLib(); return; }
 if (MODE === "player") playNow(id); else { const free = Engine.decks.slice(0, NDECKS).findIndex(d => !d.playing); await loadToDeck(free < 0 ? 0 : free, id); }
};
$("libList").addEventListener("dragstart", e => { const r = e.target.closest("[data-tid]"); if (r) e.dataTransfer.setData("text/massai", r.dataset.tid); });
async function playNow(id) { const q = queue(); let n = q.indexOf(id); if (n < 0) { Q = q.concat(id); saveQ(); n = Q.length - 1; } if (MODE !== "player") setMode("player"); await playIndex(n, curDeck().playing && (+LS.mx_xfade || 0) > 0); if (IS_PHONE()) closeLib(); }
function trackMenu(id) { const t = TR(id); if (!t) return;
 modal("🎵 " + esc(t.title), `<label class="fl">${L("Jina la wimbo", "Title")}</label><input class="in" id="tmT" value="${esc(t.title)}"><label class="fl">${L("Msanii", "Artist")}</label><input class="in" id="tmA" value="${esc(t.artist)}"><div class="grid2"><div><label class="fl">BPM</label><input class="in" id="tmB" type="number" step="0.1" value="${t.bpm || ""}"></div><div><label class="fl">${L("Aina (genre)", "Genre")}</label><input class="in" id="tmG" list="genreList" value="${esc(t.genre || "")}" placeholder="Singeli, Bongo Fleva, Amapiano…"><datalist id="genreList">${["Singeli", "Bongo Fleva", "Amapiano", "Afrobeats", "Rhumba", "Soukous", "Gospel", "Taarab", "Reggae", "Hip-Hop", "R&B", "Soul", "Pop", "Dance", "House", "Country", "Jazz", "Zouk", "Kwaito", "Bollywood"].map(g => `<option value="${g}">`).join("")}</datalist></div></div>
  <div class="row" style="margin-top:12px"><button class="btn sm ghost" id="tmQ">＋ ${L("Foleni", "Queue")}</button><button class="btn sm ghost" id="tmDl">⬇ ${L("Pakua", "Download")}</button><button class="btn sm ghost" id="tmLock">${t.locked ? "🔓 " + L("Ondoa kufuli", "Unlock") : "🔒 " + L("Funga kama MASSAI MASTERPIECE", "Lock as MASSAI MASTERPIECE")}</button><button class="btn sm ghost" id="tmDel" style="color:#ff6b6b">🗑 ${L("Futa", "Delete")}</button></div>
  ${t.locked ? `<p class="note">🔒 ${L("Wimbo huu umefungwa: kuufuta au kuondoa kufuli kunahitaji nenosiri.", "This song is locked: deleting or unlocking it needs the password.")}</p>` : ""}
  <div class="row end" style="margin-top:12px"><button class="btn ghost" data-close>${L("Funga", "Close")}</button><button class="btn" id="tmSave">✔ ${L("Hifadhi", "Save")}</button></div>`);
 $("tmSave").onclick = async () => { t.title = $("tmT").value.trim() || t.title; t.artist = $("tmA").value.trim(); t.bpm = +$("tmB").value || t.bpm; t.genre = $("tmG").value.trim(); await DB.put("tracks", null, t); Engine.decks.forEach(d => { if (d.track && d.track.id === id) { d.track = t; d.bpm = t.bpm; } }); closeModal(); renderLib(); render(); };
 $("tmQ").onclick = () => { Q = queue().concat(id); saveQ(); toast("＋ " + t.title); closeModal(); renderQueue(); };
 $("tmDl").onclick = async () => { const b = await DB.blob(id); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = (t.artist ? t.artist + " - " : "") + t.title + "." + ((b.type.split("/")[1] || "mp3").replace("mpeg", "mp3").split(";")[0]); document.body.appendChild(a); a.click(); a.remove(); };
 $("tmLock").onclick = async () => { if (t.locked && !(await askPw(L("Nenosiri linahitajika kuondoa kufuli", "Password needed to unlock")))) return; t.locked = !t.locked; t.demo = t.locked ? true : t.demo && t.locked; await DB.put("tracks", null, t); await refreshTracks(); renderLib(); closeModal(); toast(t.locked ? "🔒" : "🔓"); };
 $("tmDel").onclick = async () => { if (t.locked) { closeModal(); if (!(await askPw(L("Wimbo huu ni wa MASSAI MASTERPIECE/umefungwa. Weka nenosiri kuufuta.", "This is a MASSAI MASTERPIECE/locked song. Enter the password to delete it.")))) return; } else if (!confirm(L("Futa wimbo huu?", "Delete this song?"))) return;
  Engine.decks.forEach(d => { if (d.track && d.track.id === id) { d.stop(true); d.buf = null; d.track = null; d.zoom = null; } }); bufCache.delete(id); if (t.demo) { let g = []; try { g = JSON.parse(LS.mx_demosdel || "[]"); } catch (e) {} g.push(id); LS.mx_demosdel = JSON.stringify(g); } await DB.delTrack(id); Q = Q.filter(x => x !== id); saveQ(); await refreshTracks(); closeModal(); renderLib(); render(); toast("🗑 " + t.title); };
}

// =================================================================== SFX DRAWER
let hiddenSfx = []; try { hiddenSfx = JSON.parse(LS.mx_hidesfx || "[]"); } catch (e) {}
const sfxVisible = () => [{ k: "__drop", n: ["MASSAI MIX", "MASSAI MIX"], c: "#ffd54a" }].concat(SFX.list.filter(s => !hiddenSfx.includes(s.k) && ["horn", "siren", "rewind", "scratch", "laser", "bomb", "riser", "subdrop", "whistle", "waves", "police"].includes(s.k)), WAR.filter(w => !hiddenSfx.includes(w[0])).map(w => ({ k: "__war_" + w[0], n: [w[1], w[2]], c: "#9ca3af" })), SOUNDS.filter(s => s.kind === "user").map(s => ({ k: s.id, n: [s.name, s.name], c: "#64748b", user: true })));
function playAny(k) { if (k === "__drop") return Clips.drop(); if (k.startsWith("__war_")) return Clips.war(k.slice(6)); SFX.play(k); }
async function refreshSounds() { SOUNDS = await DB.all("sounds").catch(() => []); if (Engine.ctx) UserSounds.load(SOUNDS); }
function renderSfx() {
 const en = LANG === "en", hid = new Set(hiddenSfx), main = LS.mx_drop || "massai_mix_deep", spd = LS.mx_dropspeed || "n";
 const X = (k, def) => `<span class="ed" data-sed="${esc(k)}" data-def="${def ? 1 : 0}">✕</span>`;
 const vbtn = ([id, n], c) => `<button class="sfx ${main === id ? "main" : ""}" data-drop="${id}" style="--pc:${c}"><span class="lk">🔒</span>${X(id, 1)}${esc(n)}</button>`;
 const fxDj = SFX.list.filter(x => ["horn", "siren", "police", "rewind", "scratch", "laser", "bomb", "riser", "subdrop", "whistle", "waves"].includes(x.k) && !hid.has(x.k));
 const one = SFX.list.filter(x => ["ngoma", "conga", "clap", "piano", "organ", "guitar", "sax"].includes(x.k) && !hid.has(x.k));
 const users = SOUNDS.filter(x => x.kind === "user");
 $("sfxBody").innerHTML = `
  <div class="row" style="padding:12px 12px 0"><button class="btn" data-act2="drop">🎙 MASSAI MIX</button><div class="tabs" id="spdSeg">${[["s", L("POLEPOLE", "SLOW")], ["n", L("KAWAIDA", "NORMAL")], ["f", L("HARAKA", "FAST")]].map(([k, n]) => `<button data-spd="${k}" class="${spd === k ? "on" : ""}">${n}</button>`).join("")}</div>
   <span class="mu">${L("Shikilia sauti kuifanya kuu", "Hold a voice to make it the main one")}</span></div>
  <div class="row" style="padding:8px 12px 0"><span class="mu" style="width:70px">${L("Sauti", "Voices")}</span><div style="flex:1">${fader("dropvol", "h", +(LS.mx_dropvol || 0.9))}</div><span class="mu" style="width:70px">SFX</span><div style="flex:1">${fader("sfxvol", "h", +(LS.mx_sfxvol || 0.9))}</div></div>
  <div class="sec">🎙 ${L("SAUTI ZA MASSAI (IDENT)", "MASSAI VOICES (IDENT)")}</div><div class="sfxgrid">${VOICES.filter(v => !hid.has(v[0])).map(v => vbtn(v, "#ffd54a")).join("")}<button class="sfx ${main === "random" ? "main" : ""}" data-drop="random" style="--pc:#fff">🎲 ${L("YOYOTE", "RANDOM")}</button></div>
  <div class="sec">💋 ${L("SAUTI YA KIKE (MAHABA)", "FEMALE VOICE (ROMANTIC)")}</div><div class="sfxgrid">${LADY.filter(v => !hid.has(v[0])).map(v => vbtn(v, "#f472b6")).join("")}</div>
  <div class="sec">💥 ${L("VITA NA ACTION", "WAR & ACTION")}</div><div class="sfxgrid">${WAR.filter(w => !hid.has(w[0])).map(([id, sw, e]) => `<button class="sfx" data-war="${id}" style="--pc:#9ca3af"><span class="lk">🔒</span>${X(id, 1)}${esc(en ? e : sw)}</button>`).join("")}</div>
  <div class="sec">🎚 DJ EFFECTS</div><div class="sfxgrid">${fxDj.map(x => `<button class="sfx" data-play="${x.k}" style="--pc:${x.c}"><span class="lk">🔒</span>${X(x.k, 1)}${esc(x.n[en ? 1 : 0])}</button>`).join("")}</div>
  <div class="sec">🥁 MASSAI GROOVE - ${L("MIDUNDO INAYOFUATA WIMBO UNAOCHEZA", "GROOVES THAT FOLLOW THE PLAYING SONG")}</div>
  <div class="row" style="padding:6px 12px 0"><button class="btn sm ${Groove.on ? "go" : ""}" data-gv-onoff="1" id="sfxGvOn">${Groove.on ? "■" : "▶"} GROOVE</button><button class="btn sm" id="sfxGvOpen">🥁 ${L("Fungua MASSAI GROOVE", "Open MASSAI GROOVE")}</button><span class="mu">${esc(Groove.st(Groove.drums).n[en ? 1 : 0])}${Groove.mel !== Groove.drums ? " × " + esc(Groove.st(Groove.mel).n[en ? 1 : 0]) : ""}</span></div>
  <div class="sfxgrid">${Groove.avail().slice(0, IS_PHONE() ? 6 : 12).map(g => `<button class="sfx loop ${Groove.on && Groove.drums === g.id && Groove.mel === g.id ? "hit" : ""}" data-gvq="${g.id}" style="--pc:${g.c}">${g.e} ${esc(g.n[en ? 1 : 0])}</button>`).join("")}<button class="sfx loop ${Groove._sing ? "hit" : ""}" data-singeli="1" style="--pc:#ff2d46">🔥 SINGELI +${+(LS.mx_singboost != null ? LS.mx_singboost : 15)}%</button></div>
  <div class="sec">${L("ALA - PIGO MOJA", "INSTRUMENTS - ONE SHOT")}</div><div class="sfxgrid">${one.map(x => `<button class="sfx" data-play="${x.k}" style="--pc:${x.c}"><span class="lk">🔒</span>${X(x.k, 1)}${esc(x.n[en ? 1 : 0])}</button>`).join("")}</div>
  <div class="sec">👤 ${L("SAUTI ZAKO", "YOUR SOUNDS")}</div>
  <div class="row" style="padding:6px 12px 0"><label class="btn sm">＋ ${L("Ongeza sauti", "Add sound")}<input type="file" id="sfxIn" accept="audio/*" multiple hidden></label><button class="btn sm ghost" id="sfxRec">🎙 ${L("Rekodi sauti", "Record a sound")}</button><button class="btn sm ghost" id="sfxTag">🎙 ${L("Rekodi DJ tag yako", "Record your DJ tag")}${SOUNDS.some(x => x.kind === "tag") ? " ✔" : ""}</button><button class="btn sm ghost" id="sfxRestore">↺ ${L("Rudisha zilizoondolewa", "Restore removed")}</button></div>
  <div class="sfxgrid">${users.map(u => `<button class="sfx" data-play="${u.id}" style="--pc:#64748b">${X(u.id, 0)}${esc(u.name)}</button>`).join("") || `<div class="mu" style="grid-column:1/-1">${L("Hakuna bado - ongeza au rekodi.", "None yet - add or record.")}</div>`}
   ${SOUNDS.some(x => x.kind === "tag") ? `<button class="sfx ${main === "__tag" ? "main" : ""}" data-drop="__tag" style="--pc:#ffd54a">${X("__tag", 0)}🎙 MY DJ TAG</button>` : ""}</div>
  <p class="note" style="margin:12px">🔒 ${L("Sauti za awali zinaondolewa kwa nenosiri tu. Ala zikiwashwa zinapiga kwa kufuata BPM na mdundo wa wimbo unaocheza; bila wimbo zinafuata BPM ya Mipangilio.", "Default sounds can only be removed with the password. Switched-on instruments play on the BPM and beat of the playing song; with no song they follow the BPM in Settings.")}</p>`;
 bindWidgets($("sfxBody"));
 $("sfxIn").onchange = async () => { for (const f of $("sfxIn").files) { const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); await DB.put("sounds", null, { id, name: f.name.replace(/\.[^.]+$/, "").slice(0, 18), kind: "user" }); await DB.put("blobs", id, f); } await refreshSounds(); await UserSounds.load(SOUNDS); renderSfx(); };
 $("sfxRec").onclick = () => recordSound("user"); $("sfxTag").onclick = () => recordSound("tag");
 $("sfxRestore").onclick = async () => { if (!hiddenSfx.length) return toast(L("Hakuna sauti iliyoondolewa", "No removed sounds")); if (!(await askPw())) return; hiddenSfx = []; LS.mx_hidesfx = "[]"; renderSfx(); };
 $("spdSeg").onclick = e => { const b = e.target.closest("[data-spd]"); if (!b) return; LS.mx_dropspeed = b.dataset.spd; renderSfx(); Clips.drop(); };
 $("sfxGvOpen").onclick = () => groovePanel(); $("sfxGvOn").onclick = () => { Groove.toggle(); renderSfx(); };
}
let _dropHold = null;
$("sfxBody").addEventListener("pointerdown", e => { if (e.target.closest("[data-sed]")) return; Engine.init();
 const d = e.target.closest("[data-drop]"); if (d) { _dropHold = setTimeout(() => { _dropHold = "long"; LS.mx_drop = d.dataset.drop; renderSfx(); toast("🎙 " + L("Sauti kuu: ", "Main voice: ") + d.textContent.replace(/[🔒✕]/g, "").trim()); }, 550); return; }
 const w = e.target.closest("[data-war]"); if (w) { Clips.war(w.dataset.war); flash(w); return; }
 const b = e.target.closest("[data-play]"); if (b) { SFX.play(b.dataset.play); flash(b); return; }
 const gq = e.target.closest("[data-gvq]"); if (gq) { const id = gq.dataset.gvq; if (Groove.on && Groove.drums === id && Groove.mel === id) Groove.stop(); else { Groove.setStyle(id); if (!Groove.on) Groove.start(); } renderSfx(); return; }
 if (e.target.closest("[data-singeli]")) { setSingeli(!Groove._sing); renderSfx(); return; }
 if (e.target.closest('[data-act2="drop"]')) Clips.drop();
});
$("sfxBody").addEventListener("pointerup", e => { const d = e.target.closest("[data-drop]"); if (!d || e.target.closest("[data-sed]")) return; if (_dropHold === "long") { _dropHold = null; return; } clearTimeout(_dropHold); _dropHold = null; Clips.drop(d.dataset.drop); flash(d); });
const flash = b => { b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 220); };
$("sfxBody").addEventListener("click", async e => { const ed = e.target.closest("[data-sed]"); if (!ed) return; e.stopPropagation(); const k = ed.dataset.sed, def = ed.dataset.def === "1";
 if (!def) { if (!confirm(L("Futa sauti hii?", "Delete this sound?"))) return; await DB.del("sounds", k); await DB.del("blobs", k); delete UserSounds.buf[k]; if (LS.mx_drop === k) LS.mx_drop = "massai_mix_deep"; await refreshSounds(); renderSfx(); return; }
 if (!(await askPw(L("Sauti za awali zinaondolewa kwa nenosiri tu.", "Default sounds can only be removed with the password.")))) return; hiddenSfx.push(k); LS.mx_hidesfx = JSON.stringify(hiddenSfx); if (LS.mx_drop === k) LS.mx_drop = "massai_mix_deep"; renderSfx(); toast(L("Imeondolewa - irudishe kwa 'Rudisha zilizoondolewa'", "Removed - bring it back with 'Restore removed'")); });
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
  case "pfl": { if (!Engine.split) toast(L("Washa 'Split cue' kwenye Mipangilio ili kusikia PFL kwenye headphones", "Turn on 'Split cue' in Settings to hear PFL in headphones"), 4000); const on = d.pfl.gain.value < 0.5; d.pfl.gain.value = on ? 1 : 0; b.classList.toggle("on", on); return; }
  case "play": if (!d.buf) return openLib(i); d.toggle(); deckUI(i); Media.meta(); return;
  case "cue": d.cue(); b.classList.add("on"); setTimeout(() => b.classList.remove("on"), 250); deckUI(i); return;
  case "sync": { const m = Engine.decks.slice(0, NDECKS).find(x => x !== d && x.playing && x.bpm) || Engine.decks.slice(0, NDECKS).find(x => x !== d && x.bpm); if (!m || !d.sync(m)) return toast(L("Hakuna deki nyingine yenye BPM", "No other deck with a BPM")); KN["pitch_" + i] = d.pitch; render(); toast("SYNC " + "ABCD"[i] + " → " + "ABCD"[m.i] + " (" + m.curBpm.toFixed(1) + ")"); return; }
  case "range": { const rs = [0.08, 0.16, 0.5]; d.pitchRange = rs[(rs.indexOf(d.pitchRange) + 1) % rs.length]; d.setPitch(d.pitch); b.textContent = "±" + Math.round(d.pitchRange * 100) + "%"; setParam("pitch_" + i, d.pitch); return; }
  case "vinyl": { const on = LS["mx_vinyl" + i] === "0"; LS["mx_vinyl" + i] = on ? "1" : "0"; b.classList.toggle("on", on); return; }
  case "lhalf": d.halfLoop(0.5); return deckUI(i); case "ldbl": d.halfLoop(2); return deckUI(i);
  case "lin": d.loopIn(); return; case "lout": d.loopOut(); return deckUI(i); case "lexit": d.exitLoop(); return deckUI(i);
  case "brake": d.brake(); setTimeout(() => deckUI(i), 1500); return; case "spin": d.spinback(); setTimeout(() => deckUI(i), 1700); return;
  case "drop": Clips.drop(); return;
  case "amlist": return automixPanel();
  case "xcurve": { const cs = ["smooth", "full", "scratch"]; Engine.xfCurve = cs[(cs.indexOf(Engine.xfCurve) + 1) % 3]; LS.mx_xcurve = Engine.xfCurve; Engine.applyXF(); b.textContent = Engine.xfCurve.toUpperCase(); return; }
  case "automix": Auto.on = !Auto.on; b.classList.toggle("on", Auto.on); if (!Auto.on) Engine.decks.forEach(d => d.xfSide = d.i % 2 ? "B" : "A");
   if (!Auto.on) Auto.plan = undefined;
   if (Auto.on) { const pool = amPool(), pl = pool.find(i => Engine.decks[i].playing); Auto.active = pl != null ? pl : pool[0]; setTimeout(planNext, 2500); if (!curDeck().playing) { const q = queue(); if (q.length) playIndex(qIdx < q.length ? qIdx : 0); } } toast("AUTOMIX " + (Auto.on ? "ON" : "OFF")); return;
  case "singeli": setSingeli(!Groove._sing); return;
 }
});
function setSingeli(on) { Engine.init(); Groove._sing = on;
 if (on) { Groove._preSing = [Groove.drums, Groove.mel, Groove.on]; Groove.setStyle("singeli", "drums"); if (!Groove.on) Groove.start(); }
 else if (Groove._preSing) { const [dr, me, was] = Groove._preSing; Groove.drums = dr; Groove.mel = me; if (!was) Groove.stop(); Groove._preSing = null; }
 const boost = (+(LS.mx_singboost != null ? LS.mx_singboost : 15)) / 100;
 for (let k = 0; k < 4; k++) { const dk = Engine.decks[k]; if (on) { dk._preSing = dk.pitch; dk.pitchRange = Math.max(dk.pitchRange, Math.min(0.5, boost * 1.1 + 0.01)); dk.setPitch(Math.min(1, boost / dk.pitchRange)); KN["pitch_" + k] = dk.pitch; } else if (dk._preSing != null) { dk.setPitch(dk._preSing); KN["pitch_" + k] = dk.pitch; dk._preSing = null; } }
 document.querySelectorAll("#sgBtn,[data-singeli]").forEach(b => b.classList.toggle("on", on)); if (on && LS.mx_singtag !== "0") Clips.drop("dj_massai_singeli");
 if (MODE === "dj") { for (let k = 0; k < NDECKS; k++) { const f = document.querySelector(`[data-fad="pitch_${k}"]`); if (f) faderPaint(f); setParam("pitch_" + k, Engine.decks[k].pitch); } }
 toast(on ? "🔥 SINGELI: " + L("mdundo wa singeli unafuata wimbo", "singeli rhythm follows the song") : "SINGELI OFF"); }
// pads + hold buttons (pointer down/up for momentary actions)
view.addEventListener("pointerdown", e => {
 const p = e.target.closest("[data-pad]"), h = e.target.closest("[data-hold]"); if (!p && !h) return; Engine.init(); const i = +(p || h).dataset.d, d = Engine.decks[i];
 if (h) { d.nudge(h.dataset.hold === "bend+" ? 0.04 : -0.04); const up = () => { d.nudge(0); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); return; }
 const n = +p.dataset.pad, m = PADMODE[i];
 if (m === "cue") { if (!d.buf) return openLib(i); const lp = setTimeout(() => { if (d.cues[n] != null) { d.cues[n] = null; saveCues(d); padsUI(i); toast(L("Cue imefutwa", "Cue deleted")); p._del = true; } }, 650);
  const up = () => { clearTimeout(lp); removeEventListener("pointerup", up); if (p._del) { p._del = false; return; } const r = d.hotCue(n); if (r === "set") saveCues(d); padsUI(i); deckUI(i); }; addEventListener("pointerup", up); }
 else if (m === "loop") { d.autoLoop(LOOPS[n]); padsUI(i); deckUI(i); }
 else if (m === "roll") { d.rollStart(ROLLS[n]); p.classList.add("lit"); const up = () => { d.rollEnd(); p.classList.remove("lit"); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); }
 else if (m === "sampler") { const s = sfxVisible()[n]; if (s) playAny(s.k); p.classList.add("lit"); setTimeout(() => p.classList.remove("lit"), 200); }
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
let PVIEW = LS.mx_pview || "skin";
function setMode(m) { if (m === "video") { PVIEW = "video"; m = "player"; Vid.toggleWin(false); } else if (m === "player") PVIEW = "skin"; LS.mx_pview = PVIEW; MODE = m; LS.mx_mode = m;
 const eff = m === "player" && PVIEW === "video" ? "video" : m; document.querySelectorAll("#modeTabs button").forEach(b => b.classList.toggle("on", b.dataset.mode === eff)); render(); }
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
 if (LS.mx_tagrec !== "0") setTimeout(() => Clips.drop(), 300); recBtns().forEach(b => b.classList.add("on")); recTimer = setInterval(() => { $("recT").textContent = fmtT((Date.now() - Engine.recStart) / 1000); }, 500); toast("🔴 " + L("Inarekodi mix yako...", "Recording your mix...")); }
$("hRec").onclick = $("bRec").onclick = toggleRec;
$("hMe").onclick = () => profileEdit(); $("hSet").onclick = () => settings(); $("hExit").onclick = () => exitApp();
$("hLook").onclick = () => lookPanel(); $("hVid").onclick = () => { Engine.init(); if (MODE === "dj") Vid.toggleWin(); else setMode("video"); }; $("hAm").onclick = () => automixPanel(); $("hGv").onclick = () => groovePanel(); if ($("bGv")) $("bGv").onclick = () => groovePanel();
function toggleFull() { const on = !document.fullscreenElement && !document.documentElement.classList.contains("full");
 try { if (window.MassaiAndroid && MassaiAndroid.fullscreen) MassaiAndroid.fullscreen(on); } catch (e) {}
 try { if (on) (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement).catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
 document.documentElement.classList.toggle("full", on); $("hFull").classList.toggle("on", on); }
$("hFull").onclick = toggleFull; if ($("bFull")) $("bFull").onclick = toggleFull;
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && !(window.MassaiAndroid && MassaiAndroid.fullscreen)) { document.documentElement.classList.remove("full"); $("hFull").classList.remove("on"); } });
setInterval(() => { const d = new Date(), c = $("clk"); if (c) c.innerHTML = `${p2(d.getHours())}<i>:</i>${p2(d.getMinutes())}<small>${p2(d.getSeconds())}</small>`; }, 1000);
// MASSAI MIX voice every N minutes while music plays
let _tagLast = Date.now(); setInterval(() => { const n = +LS.mx_autotag || 0; if (!n || !Engine.ctx) return; if (!Engine.decks.some(d => d.playing)) { _tagLast = Date.now(); return; } if (Date.now() - _tagLast > n * 60000) { _tagLast = Date.now(); Clips.drop(); } }, 1000);
function paintMe() { $("meImg").src = photoURL; $("meName").textContent = PROFILE.dj || "DJ"; }

// =================================================================== MASSAI GROOVE PANEL
function groovePanel() {
 const en = LANG === "en", av = Groove.avail(), Ly = Groove.layers(), fus = LS.mx_gv_fusion === "1" || Groove.mel !== Groove.drums, kv = LS.mx_gv_key || "auto";
 const card = (g, which, cur) => `<button class="gvc ${cur === g.id ? "on" : ""}" data-gvs="${g.id}" data-w="${which}" style="--pc:${g.c}"><span>${g.e}</span><b>${esc(g.n[en ? 1 : 0])}</b><small>${g.bpm} BPM</small></button>`;
 modal("🥁 MASSAI GROOVE", `<p class="mu" style="margin:0 0 8px">${L("Gusa mtindo, midundo inaanza papo hapo. Wimbo ukicheza, GROOVE inafuata BPM, mapigo na key ya wimbo; bila wimbo inapiga kwa kasi ya mtindo wenyewe.", "Tap a style and it starts at once. With a song playing, GROOVE follows its BPM, beats and key; without a song it plays at the style's own tempo.")}</p>
  <div class="row"><button class="btn ${Groove.on ? "go" : ""}" data-gv-onoff="big" id="gvOn">${Groove.on ? "■ " + L("SIMAMISHA GROOVE", "STOP GROOVE") : "▶ " + L("WASHA GROOVE", "START GROOVE")}</button><span class="gvstat" id="gvStat">—</span></div>
  <label class="chk"><input type="checkbox" id="gvFus" ${fus ? "checked" : ""}><span>🔀 <b>FUSION</b> - ${L("ngoma za mtindo mmoja, ala za mtindo mwingine (mfano Singeli × Kichina)", "drums from one style, instruments from another (e.g. Singeli × Chinese)")}</span></label>
  <label class="fl">${fus ? "🥁 " + L("NGOMA ZA:", "DRUMS FROM:") : L("MTINDO", "STYLE")}</label><div class="gvgrid">${av.map(g => card(g, fus ? "drums" : "both", Groove.drums)).join("")}</div>
  ${fus ? `<label class="fl">🎹 ${L("ALA (BEZI, CHORDS, GITAA, MELODI) ZA:", "INSTRUMENTS (BASS, CHORDS, GUITAR, MELODY) FROM:")}</label><div class="gvgrid">${av.map(g => card(g, "mel", Groove.mel)).join("")}</div>
  <label class="fl">⚡ ${L("FUSION ZA HARAKA", "QUICK FUSIONS")}</label><div class="row">${GV_FUSIONS.filter(f => av.some(g => g.id === f[1]) && av.some(g => g.id === f[0])).map(f => `<button class="btn sm ${Groove.drums === f[0] && Groove.mel === f[1] ? "" : "ghost"}" data-gvf="${f[0]}|${f[1]}">${f[2]}</button>`).join("")}</div>` : ""}
  <label class="fl">${L("SEHEMU ZINAZOPIGA", "LAYERS")}</label><div class="row">${GV_LAYERS.map(([k, n]) => `<button class="btn sm ${Ly[k] ? "" : "ghost"}" data-gvl="${k}">${Ly[k] ? "✔ " : ""}${n[en ? 1 : 0]}</button>`).join("")}</div>
  <div class="grid2" style="margin-top:6px">
   <div><label class="fl">KEY</label><select class="in" id="gvKey"><option value="auto" ${kv === "auto" ? "selected" : ""}>${L("Otomatiki (kutoka wimbo)", "Auto (from the song)")}</option>${KEYS.map((k, i) => `<option value="${i}" ${kv === String(i) ? "selected" : ""}>${k}</option>`).join("")}</select></div>
   <div><label class="fl">${L("HISIA", "MOOD")}</label><select class="in" id="gvMode">${[["auto", L("Otomatiki", "Auto")], ["maj", L("Major (furaha)", "Major (happy)")], ["min", L("Minor (huzuni / afro)", "Minor (sad / afro)")]].map(([v, n]) => `<option value="${v}" ${(LS.mx_gv_mode || "auto") === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
   <div><label class="fl">${L("KASI BILA WIMBO (BPM)", "TEMPO WITHOUT A SONG (BPM)")}</label><div class="row"><input type="range" id="gvTempo" min="0" max="200" step="1" value="${+(LS.mx_gv_tempo || 0)}" style="flex:1"><span id="gvTv" class="mu" style="width:70px">${+(LS.mx_gv_tempo || 0) || L("ya mtindo", "style's")}</span></div></div>
   <div><label class="fl">${L("SAUTI YA GROOVE", "GROOVE VOLUME")}</label>${fader("instvol", "h", +(LS.mx_instvol || 0.7))}</div></div>
  <label class="chk"><input type="checkbox" id="gvFollow" ${LS.mx_gv_follow !== "0" ? "checked" : ""}> ${L("Fuata wimbo unaocheza (BPM, mapigo, key)", "Follow the playing song (BPM, beats, key)")}</label>
  <label class="chk"><input type="checkbox" id="gvFill" ${LS.mx_gv_fill !== "0" ? "checked" : ""}> ${L("Mapambo (fill) kila baa ya 8", "Fill every 8th bar")}</label>
  ${IS_PHONE() ? `<p class="mu">📱 ${L("Kwenye simu kuna mitindo " + av.length + " na sauti nyepesi ili muziki usikwame. Kwenye PC kuna mitindo yote " + GSTYLES.length + ".", av.length + " styles with lighter sounds on phones so music never stutters. The PC has all " + GSTYLES.length + " styles.")}</p>` : ""}
  <div class="row end"><button class="btn" data-close>OK</button></div>`, true);
 const B = $("modB");
 B.onclick = e => { const b = e.target.closest("button"); if (!b) return;
  if (b.id === "gvOn") { Groove.toggle(); return; }
  if (b.dataset.gvs) { const w = b.dataset.w; if (w === "both") Groove.setStyle(b.dataset.gvs); else Groove.setStyle(b.dataset.gvs, w); if (!Groove.on) Groove.start(); return groovePanel(); }
  if (b.dataset.gvf) { const [d, m] = b.dataset.gvf.split("|"); Groove.drums = d; Groove.mel = m; if (!Groove.on) Groove.start(); return groovePanel(); }
  if (b.dataset.gvl) { const l = Groove.layers(), k = b.dataset.gvl, on = !l[k]; if (on && IS_PHONE() && Object.values(l).filter(Boolean).length >= 5) toast(L("Simu: sehemu nyingi zinaweza kufanya muziki ukwame", "Phone: many layers may make playback stutter")); Groove.setLayer(k, on); return groovePanel(); } };
 $("gvFus").onchange = () => { LS.mx_gv_fusion = $("gvFus").checked ? "1" : "0"; if (!$("gvFus").checked) Groove.mel = Groove.drums; groovePanel(); };
 $("gvKey").onchange = () => LS.mx_gv_key = $("gvKey").value; $("gvMode").onchange = () => LS.mx_gv_mode = $("gvMode").value;
 $("gvTempo").oninput = () => { const v = +$("gvTempo").value; LS.mx_gv_tempo = v < 60 ? 0 : v; $("gvTv").textContent = v < 60 ? L("ya mtindo", "style's") : v; };
 $("gvFollow").onchange = () => LS.mx_gv_follow = $("gvFollow").checked ? "1" : "0"; $("gvFill").onchange = () => LS.mx_gv_fill = $("gvFill").checked ? "1" : "0";
 bindWidgets(B);
 clearInterval(groovePanel._iv); groovePanel._iv = setInterval(() => { const el = $("gvStat"); if (!el) return clearInterval(groovePanel._iv); const s = Groove.status(); if (!s) return; el.innerHTML = `<b>${Math.round(s.bpm)} BPM</b> • KEY ${s.key} • ${s.deck && LS.mx_gv_follow !== "0" ? "🔗 " + L("inafuata: ", "following: ") + esc(cut(s.deck.track ? s.deck.track.title : "", 28)) : "⏱ " + L("inajitegemea", "free running")}`; }, 300);
}

// =================================================================== LOOK (MWONEKANO)
const PICS = ["dj1", "dj2", "dj3", "dj4", "dj5", "dj6"];
let userBg = null;
function applyBg() { const el = $("bgl"); const k = LS.mx_bg || "none"; const u = k === "user" ? userBg : PICS.includes(k) ? "assets/pics/" + k + ".jpg" : "";
 el.style.backgroundImage = u ? `url("${u}")` : "none"; el.style.setProperty("--dark", u ? (LS.mx_bgdark != null ? LS.mx_bgdark : 0.55) : 1); document.documentElement.classList.toggle("hasbg", !!u); }
function applyDjLook() { document.documentElement.dataset.djlook = LS.mx_djlook || "std"; }
function applyLayout() { const l = LS.mx_layout || "auto"; const land = l === "land" || (l === "auto" && innerWidth > innerHeight && IS_PHONE()); document.documentElement.classList.toggle("land", land); }
addEventListener("resize", () => { clearTimeout(applyLayout._t); applyLayout._t = setTimeout(() => { const was = document.documentElement.classList.contains("land"); applyLayout(); if (was !== document.documentElement.classList.contains("land") && MODE === "dj") render(); }, 200); });
function lookPanel() {
 const th = [["red", "MASSAI RED", "#ff2d46"], ["blue", "NEON BLUE", "#2f9bff"], ["gold", "GOLD", "#f5c542"], ["orange", "ORANGE GLASS", "#ff7a00"]];
 const info = curInfo();
 modal("🎨 " + L("MWONEKANO", "LOOK"), `
  <label class="fl">${L("MWONEKANO WA PLAYER (KASETI / SANTURI)", "PLAYER LOOK (CASSETTE / TURNTABLE)")}</label>
  <div class="lookgrid">${SKINS.map(k => `<button class="lk ${SKIN === k.k ? "on" : ""}" data-lk="${k.k}"><span class="lkp" data-prev="${k.k}"></span><b>${esc(k.n[LANG === "en" ? 1 : 0])}</b></button>`).join("")}</div>
  <label class="fl">${L("JOG WHEEL YA DJ", "DJ JOG WHEEL")}</label>
  <div class="row">${[["cdj", L("CDJ (fedha)", "CDJ (silver)")], ["ddj", L("DDJ yenye skrini", "DDJ with screen")], ["neonring", L("Pete ya Neon", "Neon ring")], ["screen", L("Skrini ya rangi", "Colour screen")], ["ns7", L("Santuri halisi + strobe", "Real vinyl + strobe")], ["vinyl", L("Santuri (vinyl)", "Vinyl")], ["photo", L("Picha yako kwenye santuri", "Your picture on the platter")]].map(([k, n]) => `<button class="btn sm ${(LS.mx_jog || "cdj") === k ? "" : "ghost"}" data-jog="${k}">${n}</button>`).join("")}</div>
  <label class="fl">${L("MWONEKANO WA DJ (CONTROLLER)", "DJ LOOK (CONTROLLER)")}</label>
  <div class="djlooks">${[["std", "MASSAI", "#ff2d46", "#14161b"], ["pro", "CONTROLLER PRO", "#c9ced6", "#0c0c0d"], ["neon", "CONTROLLER NEON", "#2f6bff", "#05070d"], ["red", "CONTROLLER RED", "#ff2a2a", "#161616"], ["xz", "ALL-IN-ONE XZ", "#b44dff", "#2a2c31"], ["ns7", "CONTROLLER VINYL", "#e8e8e8", "#0a0a0a"]].map(([k, n, c, b]) => `<button class="djl ${(LS.mx_djlook || "std") === k ? "on" : ""}" data-djl="${k}" style="--c:${c};--b:${b}"><span class="djlp"><i></i><i></i><em></em><em></em><em></em><em></em></span><b>${n}</b></button>`).join("")}</div>
  <label class="fl">${L("MPANGILIO WA SIMU", "PHONE LAYOUT")}</label>
  <div class="row">${[["auto", L("OTOMATIKI", "AUTO")], ["port", L("WIMA", "PORTRAIT")], ["land", L("KULAZA (deki pembeni, mixer katikati)", "LANDSCAPE (decks at the sides, mixer in the middle)")]].map(([k, n]) => `<button class="btn sm ${(LS.mx_layout || "auto") === k ? "" : "ghost"}" data-lay="${k}">${n}</button>`).join("")}</div>
  <label class="fl">${L("PICHA YA NYUMA (BACKGROUND)", "BACKGROUND PICTURE")}</label>
  <div class="picgrid"><button class="${(LS.mx_bg || "none") === "none" ? "on" : ""}" data-bgk="none">${L("Hakuna", "None")}</button>${PICS.map(k => `<button class="${LS.mx_bg === k ? "on" : ""}" data-bgk="${k}"><img src="assets/pics/${k}_sq.jpg" alt=""></button>`).join("")}${userBg ? `<button class="${LS.mx_bg === "user" ? "on" : ""}" data-bgk="user"><img src="${userBg}" alt=""></button>` : ""}<label class="upl">＋<br>${L("Picha yako", "Your picture")}<input type="file" id="bgIn" accept="image/*" hidden></label></div>
  <div class="row"><span class="mu">${L("Giza", "Darkness")}</span><input type="range" id="bgDark" min="0" max="0.9" step="0.05" value="${LS.mx_bgdark != null ? LS.mx_bgdark : 0.55}" style="flex:1"></div>
  <label class="fl">${L("PICHA YA MSANII (KASETI, SANTURI NA JOG)", "ARTIST PICTURE (CASSETTE, RECORDS AND JOG)")}</label>
  <div class="picgrid">${PICS.map(k => `<button class="${(LS.mx_art || "dj6") === k ? "on" : ""}" data-art="${k}"><img src="assets/pics/${k}_sq.jpg" alt=""></button>`).join("")}<button class="${LS.mx_art === "photo" ? "on" : ""}" data-art="photo"><img src="${photoURL}" alt=""><small>${L("Profaili", "Profile")}</small></button></div>
  <label class="chk"><input type="checkbox" id="lkLabel" ${LS.mx_label !== "0" ? "checked" : ""}> ${L("Picha izunguke katikati ya santuri inapocheza", "Show the picture spinning in the middle of the record")}</label>
  <label class="fl">${L("RANGI", "COLOURS")}</label><div class="thgrid">${th.map(([k, n, c]) => `<button class="thb ${document.documentElement.dataset.theme === k ? "on" : ""}" data-th="${k}" style="background:linear-gradient(160deg,#111 40%,${c})">${n}</button>`).join("")}</div>
  <div class="row end" style="margin-top:12px"><button class="btn" data-close>OK</button></div>`, true);
 document.querySelectorAll("[data-prev]").forEach(sp => { const tmp = document.createElement("div"); Skin.render(tmp, sp.dataset.prev, info); sp.innerHTML = tmp.innerHTML; });
 Skin.render($("stage") || document.createElement("div"), SKIN, info); if ($("stage")) bindStage();
 const B = $("modB");
 B.onclick = async e => { const b = e.target.closest("button,[data-bgk]"); if (!b) return;
  if (b.dataset.lk) { SKIN = LS.mx_skin = b.dataset.lk; if (MODE !== "player") setMode("player"); else render(); return lookPanel(); }
  if (b.dataset.jog) { LS.mx_jog = b.dataset.jog; return lookPanel(); }
  if (b.dataset.djl) { LS.mx_djlook = b.dataset.djl; LS.mx_jog = { std: "cdj", pro: "ddj", neon: "neonring", red: "ddj", xz: "screen", ns7: "ns7" }[b.dataset.djl]; applyDjLook(); if (MODE !== "dj") setMode("dj"); else render(); return lookPanel(); }
  if (b.dataset.lay) { LS.mx_layout = b.dataset.lay; applyLayout(); render(); return lookPanel(); }
  if (b.dataset.bgk) { LS.mx_bg = b.dataset.bgk; applyBg(); return lookPanel(); }
  if (b.dataset.art) { LS.mx_art = b.dataset.art; JOG_IMG.p = null; render(); return lookPanel(); }
  if (b.dataset.th) { document.documentElement.dataset.theme = LS.mx_theme = b.dataset.th; return lookPanel(); } };
 $("bgDark").oninput = () => { LS.mx_bgdark = $("bgDark").value; applyBg(); };
 $("lkLabel").onchange = () => { LS.mx_label = $("lkLabel").checked ? "1" : "0"; render(); };
 $("bgIn").onchange = async () => { const f = $("bgIn").files[0]; if (!f) return; const bm = await createImageBitmap(f); const sc = Math.min(1, 1400 / Math.max(bm.width, bm.height)); const c = document.createElement("canvas"); c.width = bm.width * sc; c.height = bm.height * sc; c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); const bl = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85)); await DB.put("kv", "__bg__", bl); userBg = URL.createObjectURL(bl); LS.mx_bg = "user"; applyBg(); lookPanel(); };
}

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
 const sel = (id, opts, cur) => `<select class="in" id="${id}">${opts.map(([v, n]) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${n}</option>`).join("")}</select>`;
 const chk = (id, key, def, lab) => `<label class="chk"><input type="checkbox" data-ls="${key}" data-def="${def}" ${(LS[key] != null ? LS[key] === "1" : def === "1") ? "checked" : ""}> ${lab}</label>`;
 modal("⚙ " + L("Mipangilio", "Settings"), `<div class="grid2">
  <div><label class="fl">${L("LUGHA", "LANGUAGE")}</label>${sel("sLang", [["sw", "Kiswahili"], ["en", "English"]], LANG)}</div>
  <div><label class="fl">${L("IDADI YA DEKI", "NUMBER OF DECKS")}</label>${sel("sDecks", Array.from({ length: MAX_DECKS() }, (_, k) => [k + 1, k + 1]), NDECKS)}</div>
  <div><label class="fl">${L("AINA YA CROSSFADER", "CROSSFADER CURVE")}</label>${sel("sXc", [["smooth", L("Constant power", "Constant power")], ["full", L("Laini (zote kamili katikati)", "Smooth (both full in the middle)")], ["scratch", L("Scratch (kali)", "Scratch (sharp)")]], Engine.xfCurve || "smooth")}</div>
  <div><label class="fl">${L("MUDA WA KUCHANGANYA AUTOMIX", "AUTOMIX BLEND TIME")}</label>${sel("sXf", [0, 4, 8, 12, 16].map(x => [x, x ? x + " " + L("sek", "sec") : L("Bila", "None")]), +LS.mx_xfade || 8)}</div>
  <div><label class="fl">${L("RUSHA MASSAI MIX YENYEWE KILA…", "FIRE MASSAI MIX BY ITSELF EVERY…")}</label>${sel("sAt", [[0, L("Zima", "Off")], [2, "2 min"], [3, "3 min"], [5, "5 min"], [10, "10 min"]], +LS.mx_autotag || 0)}</div>
  <div><label class="fl">${L("KASI YA ZIADA YA SINGELI", "SINGELI EXTRA SPEED")}</label>${sel("sSb", [[0, "0%"], [10, "+10%"], [15, "+15%"], [20, "+20%"], [30, "+30%"]], LS.mx_singboost != null ? LS.mx_singboost : 15)}</div>
  <div><label class="fl">${L("BPM YA ALA (BILA WIMBO)", "INSTRUMENT BPM (NO SONG)")}</label><input class="in" type="number" id="sIb" min="60" max="220" value="${+(LS.mx_instbpm || 120)}"></div>
  <div><label class="fl">${L("UTULIVU WA SAUTI (WIMBO USIKWAME)", "AUDIO STABILITY (NO STUTTER)")}</label>${sel("sLat", [["", L("Otomatiki", "Auto")], ["playback", L("Utulivu wa juu (simu dhaifu)", "Most stable (weak phones)")], ["balanced", L("Wastani", "Balanced")], ["interactive", L("Haraka (scratch kali, simu/PC yenye nguvu)", "Fastest (sharp scratch, strong device)")]], LS.mx_lat || "")}</div>
  <div><label class="fl">${L("MWANGWI WA KIPAZA SAUTI", "MICROPHONE ECHO")}</label>${sel("sMe", [["0", L("Zima", "Off")], ["1", L("Washa", "On")]], LS.mx_micecho === "1" ? "1" : "0")}</div></div>
  ${chk("sx_lite", "mx_lite", "0", L("Hali nyepesi: punguza michoro ya skrini (simu dhaifu)", "Lite mode: lighter screen drawing (weak phones)"))}
  ${chk("sx_intro", "mx_introvoice", "1", L("Sauti ya MASSAI MIX app ikifunguliwa", "MASSAI MIX voice when the app opens"))}
  ${chk("sx_tagmix", "mx_tagmix", "1", L("MASSAI MIX kila wimbo mpya (Automix)", "MASSAI MIX on every new song (Automix)"))}
  ${chk("sx_tagrec", "mx_tagrec", "1", L("MASSAI MIX mwanzo wa kila rekodi", "MASSAI MIX at the start of each recording"))}
  ${chk("sx_singtag", "mx_singtag", "1", L("Tag ya DJ MASSAI ukiwasha SINGELI", "DJ MASSAI tag when SINGELI starts"))}
  ${chk("sx_dropduck", "mx_dropduck", "1", L("Punguza muziki sauti ya MASSAI ikilia (ducking)", "Lower the music while a MASSAI voice plays (ducking)"))}
  ${chk("sx_duck", "mx_duck", "1", L("Punguza muziki ninapoongea kwenye kipaza sauti", "Lower the music while I talk on the mic"))}
  ${chk("sx_vinyl", "mx_vinyl0", "1", L("Vinyl mode (jog inafanya scratch)", "Vinyl mode (jog scratches)"))}
  ${chk("sx_snap", "mx_snap", "1", L("CUE ishike kwenye beat", "Snap CUE to the beat"))}
  ${chk("sx_ag", "mx_autogain", "1", L("Sawazisha sauti ya nyimbo (auto gain)", "Even out song loudness (auto gain)"))}
  ${chk("sx_amsync", "mx_amsync", "0", L("Automix ilinganishe BPM", "Automix matches BPM"))}
  ${chk("sx_amdel", "mx_amdel", "0", L("Automix: wimbo ukiisha ujifute kwenye orodha", "Automix: remove a song from the list when it ends"))}
  ${chk("sx_spin", "mx_spinplay", "1", L("Baada ya SPINBACK wimbo uendelee", "Continue playing after SPINBACK"))}
  ${chk("sx_split", "mx_split", "0", L("Split cue (headphones): kushoto mix, kulia PFL 🎧", "Split cue (headphones): left = mix, right = PFL 🎧"))}
  ${chk("sx_upd", "mx_updauto", "1", L("Angalia maboresho yenyewe nikiwa mtandaoni", "Check for updates automatically when online"))}
  <label class="fl">${L("NENOSIRI (SAUTI ZA AWALI NA MASSAI MASTERPIECE)", "PASSWORD (DEFAULT SOUNDS & MASSAI MASTERPIECE)")}</label><div class="row"><input class="in" type="password" id="sPwO" placeholder="${L("La sasa", "Current")}" style="flex:1"><input class="in" type="password" id="sPwN" placeholder="${L("Jipya", "New")}" style="flex:1"><button class="btn sm" id="sPw">${L("Badili", "Change")}</button></div>
  <label class="fl">${L("MABORESHO", "UPDATES")}</label><div class="row"><span>v${APP_VER}</span><button class="btn sm go" id="sUpd">⟳ ${L("POKEA MABORESHO", "RECEIVE UPDATES")}</button><button class="btn sm ghost" id="sLook">🎨 ${L("Mwonekano", "Look")}</button><button class="btn sm ghost" id="sAbout">ℹ ${L("Kuhusu", "About")}</button><button class="btn sm" id="sExit" style="background:#7a1420">⏻ ${L("Toka (Exit)", "Exit")}</button></div>
  <p class="mu" id="sStore"></p><div class="row end"><button class="btn" data-close>OK</button></div>`, true);
 $("modB").querySelectorAll("[data-ls]").forEach(c => c.onchange = () => { const k = c.dataset.ls; LS[k] = c.checked ? "1" : "0";
  if (k === "mx_split") Engine.setSplit(c.checked); if (k === "mx_vinyl0") for (let i = 0; i < 4; i++) LS["mx_vinyl" + i] = c.checked ? "1" : "0"; if (k === "mx_autogain") Engine.decks.forEach(d => { if (d.track) d.load && 0; }); });
 $("sLang").onchange = () => { LANG = LS.mx_lang = $("sLang").value; applyLang(); renderDeckSel(); render(); settings(); };
 $("sDecks").onchange = () => setDecks(+$("sDecks").value); $("sXf").onchange = () => LS.mx_xfade = $("sXf").value; $("sLat").onchange = () => { LS.mx_lat = $("sLat").value; toast("✔ " + L("Itatumika ukifungua app upya", "Applies after restarting the app")); };
 $("sXc").onchange = () => { Engine.xfCurve = LS.mx_xcurve = $("sXc").value; Engine.applyXF(); }; $("sAt").onchange = () => LS.mx_autotag = $("sAt").value;
 $("sSb").onchange = () => LS.mx_singboost = $("sSb").value; $("sIb").onchange = () => LS.mx_instbpm = Math.max(60, Math.min(220, +$("sIb").value || 120)); $("sMe").onchange = () => { LS.mx_micecho = $("sMe").value; Engine.micEcho($("sMe").value === "1"); };
 $("sPw").onclick = () => { if ($("sPwO").value !== PW()) return toast("✖ " + L("Nenosiri la sasa si sahihi", "Current password is wrong")); if (!$("sPwN").value) return; LS.mx_pw = $("sPwN").value; toast("✔ " + L("Nenosiri limebadilishwa", "Password changed")); $("sPwO").value = $("sPwN").value = ""; };
 $("sUpd").onclick = () => { closeModal(); Upd.info ? Upd.show() : Upd.check(true); }; $("sAbout").onclick = () => about(); $("sExit").onclick = () => { closeModal(); exitApp(); }; $("sLook").onclick = () => lookPanel();
 if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(x => { if ($("sStore")) $("sStore").textContent = L("Hifadhi iliyotumika: ", "Storage used: ") + hsize(x.usage || 0) + " / " + hsize(x.quota || 0) + " • " + TRACKS.length + L(" nyimbo", " songs"); });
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
// app ikiwa nyuma (background): Automix iendelee na Android ijue muziki unacheza
setInterval(() => { if (!Engine.ctx) return; if (document.hidden) autoTick(); Media.state(); }, 300);
function loop(ts) {
 requestAnimationFrame(loop); if (document.hidden || !Engine.ctx) return; autoTick(); if (ts - lastT < (IS_PHONE() || LS.mx_lite === "1" ? 32 : 15)) return; lastT = ts;
 if (Vis.on) Vis.draw(); Vid.frame();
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
  const d = curDeck(), p = d.pos(); Skin.frame({ ang: p * 0.5556 * 360, playing: d.playing, level: Engine.level(), spec: Engine.spectrum(), pos: p, dur: d.duration, rec: !!Engine.rec, hold: Skin.hold, tap: Skin.tap, loaded: !!d.buf && p > 0.05, rpm: d.rpm || 1 });
  drawOverview($("pSeek"), d.track, d, p, d.duration); $("pEl").textContent = fmtT(p); $("pRem").textContent = "-" + fmtT(d.duration - p);
  const pp = $("pPlay"); const pl = Engine.decks.some(x => x.playing); if (pp && pp._pl !== pl) { pp._pl = pl; pp.innerHTML = pl ? ICON.pause : ICON.play; }
  if (d.track && $("pTitle").textContent !== d.track.title) { renderPlayerInfo(); renderQueue(); }
 }
 Media.state();
}

// =================================================================== INTRO + BOOT
function playIntro() { return new Promise(res => { const f = $("intro"), v = $("introV"); let done = false;
 v.src = IS_PHONE() ? "assets/intro.mp4" : "assets/intro_land.mp4"; if (!IS_PHONE()) { v.style.objectFit = "cover"; v.onerror = () => { v.onerror = null; v.src = "assets/intro.mp4"; v.style.objectFit = "contain"; v.play().catch(() => {}); }; }
 const host = window.chrome && chrome.webview; if (host && !IS_PHONE()) try { host.postMessage("intro:1"); } catch (e) {}   // PC program: the intro covers the whole screen
 const end = () => { if (done) return; done = true; v.pause(); if (host && !IS_PHONE()) try { host.postMessage("intro:0"); } catch (e) {} f.style.transition = "opacity .5s"; f.style.opacity = 0; setTimeout(() => { f.classList.remove("on"); res(); }, 500); };
 v.onended = end; $("introSkip").onclick = () => { Engine.init(); end(); };
 const start = () => { Engine.init(); $("introTap").style.display = "none"; v.currentTime = 0; v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(end); }); };
 v.muted = false; v.play().then(() => { $("introTap").style.display = "none"; }).catch(() => { $("introTap").style.display = "flex"; $("introTap").onclick = start; });
 setTimeout(() => { if (!done && v.paused && $("introTap").style.display === "none") end(); }, 25000); }); }
(async () => {
 await loadSettings(); LANG = LS.mx_lang || "sw"; document.documentElement.dataset.theme = LS.mx_theme || "red"; Engine.xfCurve = LS.mx_xcurve || "smooth"; NDECKS = Math.min(+LS.mx_decks || 2, MAX_DECKS());
 applyLang(); renderDeckSel(); await loadProfile(); paintMe();
 if (/[?&]nointro/.test(location.search)) $("intro").classList.remove("on"); else await playIntro();
 Engine.init(); document.addEventListener("pointerdown", () => Engine.ctx && Engine.ctx.state !== "running" && Engine.ctx.resume(), { capture: true });
 try { const ub = await DB.get("kv", "__bg__"); if (ub) userBg = URL.createObjectURL(ub); } catch (e) {} applyBg(); applyLayout(); applyDjLook();
 if (LS.mx_split === "1") Engine.setSplit(true);
 await refreshTracks(); await refreshSounds(); await ensureDemos(); setMode(MODE === "player" && PVIEW === "video" ? "video" : MODE); requestAnimationFrame(loop);
 if (LS.mx_introvoice !== "0") setTimeout(() => Clips.drop(LS.mx_drop === "random" ? "massai_music_mix" : undefined), 400);
 if (IS_PC && !Engine.decks[0].buf && TR("demo_viva_itigi_amapiano_anthem")) { await loadToDeck(0, "demo_viva_itigi_amapiano_anthem"); if (TR("demo_hisiaa")) await loadToDeck(1, "demo_hisiaa"); }
 renderLib(); Upd.auto();
 if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
