// MASSAI VIDEO PLAYER - injini: kucheza moja kwa moja au kupitia ffmpeg (PC), sauti (EQ, boost),
// picha (ukubwa, uwiano, kuzungusha, rangi), subtitle, A-B, kuendelea ulipoishia.
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";

// codecs the built-in engine (Chromium / WebView) can play without help
const OK_V = ["h264", "vp8", "vp9", "av1", "theora"], OK_A = ["aac", "mp3", "opus", "vorbis", "flac", "pcm_s16le", "pcm_s24le", "pcm_u8", "pcm_f32le", "alac"];
const OK_FMT = /^(mov|mp4|m4a|3gp|3g2|mj2|matroska|webm|ogg|wav|mp3|flac|aac)/;
const TEXT_SUB = ["subrip", "srt", "ass", "ssa", "webvtt", "mov_text", "text", "microdvd", "subviewer", "subviewer1", "sami", "realtext", "jacosub", "mpl2", "pjs", "vplayer"];
const EQ_F = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_PRE = { flat: [0,0,0,0,0,0,0,0,0,0], bass: [7,6,5,3,1,0,0,0,0,0], voice: [-3,-2,-1,1,4,5,4,2,0,-1], movie: [4,3,2,0,-1,1,2,3,3,2], music: [4,3,1,0,-1,0,1,3,4,4], treble: [0,0,0,0,0,1,3,5,6,7], night: [-4,-2,0,1,2,3,3,2,0,-2] };

const P = {
  v: null, item: null, mode: "direct", base: 0, plan: null, probe: null, src: "", ready: false,
  ab: null, loop: LS.vp_loop || "all", shuffle: LS.vp_shuf === "1", vol: +(LS.vp_vol || 100), muted: false, rate: 1,
  pic: { zoom: 1, aspect: "fit", rot: 0, flipH: false, flipV: false, bri: 100, con: 100, sat: 100, hue: 0, panX: 0, panY: 0 },
  subs: null, ctx: null, gain: null, eq: [], an: null, comp: null, graphOn: false, failCount: 0, _seekT: null, _lastSave: 0,

  init() {
    this.v = $("vid"); const v = this.v;
    v.preservesPitch = true; v.playsInline = true;
    v.addEventListener("loadedmetadata", () => this.onMeta());
    v.addEventListener("error", () => this.onError());
    v.addEventListener("ended", () => this.onEnded());
    v.addEventListener("timeupdate", () => this.onTime());
    v.addEventListener("play", () => UI.state()); v.addEventListener("pause", () => { UI.state(); this.saveSpot(true); });
    v.addEventListener("waiting", () => UI.spin(true)); v.addEventListener("playing", () => UI.spin(false)); v.addEventListener("canplay", () => UI.spin(false));
    v.addEventListener("ratechange", () => UI.state());
    window.addEventListener("resize", () => this.layout());
    try { const p = JSON.parse(LS.vp_pic || "null"); if (p) Object.assign(this.pic, p, { zoom: 1, panX: 0, panY: 0, rot: 0, flipH: false, flipV: false }); } catch (e) {}
    this.applyVol(); this.applyFilter();
  },

  // ---------------------------------------------------------------- time that works in both modes
  time() { return this.mode === "stream" ? this.base + (this.v.currentTime || 0) : (this.v.currentTime || 0); },
  dur() { const d = this.item && this.item.dur; if (this.mode === "stream") return d || 0; const vd = this.v.duration; return isFinite(vd) && vd > 0 ? vd : (d || 0); },
  playing() { return this.v && !this.v.paused && !this.v.ended; },

  // ---------------------------------------------------------------- opening an item
  async open(it, at) {
    if (!it) return; this.saveSpot(true);
    this.item = it; this.ready = false; this.ab = null; this.failCount = 0; this.base = 0; this.plan = null; this.probe = it.probe || null; this.subs = null;
    this.pic.zoom = 1; this.pic.panX = this.pic.panY = 0; this.pic.rot = 0; this.pic.flipH = this.pic.flipV = false; this.applyFilter();
    UI.nowPlaying(it); UI.spin(true);
    let start = at != null ? at : this.resumeFrom(it);
    try {
      if (it.kind === "pc") await this.openPC(it, start);
      else { this.mode = "direct"; await this.setSrc(await this.srcFor(it), start); }
    } catch (e) { UI.spin(false); toast("✖ " + (e.message || e), 4500); return; }
    it.lastPlayed = Date.now(); Lib.save(it);
    Subs2.load(it);
    MediaS.update(it);
    if (start > 1 && LS.vp_resume !== "off") UI.resumeNote(start);
  },
  resumeFrom(it) { if (LS.vp_resume === "off") return 0; const l = it.last || 0, d = it.dur || 0; return l > 10 && (!d || l < d - 15) ? l : 0; },
  async srcFor(it) {
    if (it.kind === "file") { const f = Lib.files.get(it.id); if (!f) throw new Error(L("Faili hili halipo tena. Lichague upya kwa 📂", "This file is no longer open. Pick it again with 📂")); return URL.createObjectURL(f); }
    if (it.kind === "kept") { const b = await DB.get("blobs", it.id); if (!b) throw new Error(L("Video hii haikupatikana ndani ya app", "This video was not found inside the app")); return URL.createObjectURL(b); }
    if (it.kind === "android") { this.v.crossOrigin = "anonymous"; return Droid.url(it); }
    if (it.kind === "url") return it.url;
    throw new Error("?");
  },
  async setSrc(src, at) {
    const v = this.v; if (this.src && this.src.startsWith("blob:") && this.src !== src) URL.revokeObjectURL(this.src);
    if (!(this.item && this.item.kind === "android")) v.removeAttribute("crossorigin");
    this.src = src; this._startAt = at || 0; v.src = src; v.playbackRate = this.rate; v.defaultPlaybackRate = this.rate;
    try { await v.play(); } catch (e) { if (e && e.name === "NotAllowedError") UI.state(); }
  },

  // PC: ask ffprobe what is inside, then play directly or through ffmpeg
  async openPC(it, start) {
    if (!this.probe) { try { const r = await fetch(Host.url("probe", { p: it.path })); if (r.ok) this.probe = await r.json(); } catch (e) {} it.probe = this.probe; }
    const pr = this.probe || {}, st = pr.streams || [], fmt = (pr.format && pr.format.format_name) || "";
    const vs = st.filter(s => s.codec_type === "video" && !(s.disposition && s.disposition.attached_pic)), as = st.filter(s => s.codec_type === "audio");
    if (pr.format && +pr.format.duration) it.dur = +pr.format.duration;
    if (vs[0]) { it.w = vs[0].width; it.h = vs[0].height; } it.audio = !vs.length && as.length > 0;
    const vOK = !vs.length || OK_V.includes(vs[0].codec_name), aOK = !as.length || OK_A.includes(as[0].codec_name);
    let plan = { mode: "direct" };
    if (!pr.streams) plan = { mode: "direct" };                                     // no ffprobe answer: just try
    else if (vOK && aOK && OK_FMT.test(fmt) && !(vs[0] && /yuv4(22|44)|10le|12le/.test(vs[0].pix_fmt || "") && vs[0].codec_name === "h264")) plan = { mode: "direct" };
    else if (vOK && vs.length) plan = { mode: "stream", v: "copy" };
    else plan = { mode: "stream", v: vs.length ? "enc" : "none" };
    if (vs[0] && vs[0].codec_name === "hevc") plan = { mode: "direct", hevc: true };   // Windows may decode HEVC itself; falls back to ffmpeg if not
    this.plan = plan; this.mode = plan.mode;
    if (plan.mode === "direct") await this.setSrc(Host.url("f", { p: it.path }), start);
    else this.stream(start);
  },
  stream(at, keepPlay) {
    const it = this.item, pl = this.plan || {}; this.mode = "stream"; this.base = Math.max(0, at || 0);
    const o = { p: it.kind === "url" ? it.url : it.path, ss: this.base.toFixed(2), v: pl.v || "enc", q: LS.vp_txq || "auto" };
    if (pl.a != null) o.a = pl.a; if (pl.burn != null) o.burn = pl.burn;
    UI.spin(true); this.setSrc(Host.url("tx", o), 0);
  },
  switchToEncode(why) {
    if (!Host.pc || !this.item || this.failCount > 2) return false; this.failCount++;
    const t = this.time(); this.plan = Object.assign({}, this.plan, { mode: "stream", v: this.plan && this.plan.v === "copy" && !this.plan.hevc ? "enc" : (this.item.audio ? "none" : "enc") });
    if (why) toast("⚙ " + why, 3500); this.stream(t); return true;
  },

  onMeta() {
    const v = this.v; this.ready = true;
    if (this.mode === "direct" && this._startAt) { try { v.currentTime = this._startAt; } catch (e) {} } this._startAt = 0;
    const it = this.item; if (!it) return;
    if (this.mode === "direct" && isFinite(v.duration) && v.duration > 0) it.dur = v.duration;
    it.w = v.videoWidth || it.w; it.h = v.videoHeight || it.h;
    const shouldHaveVideo = !it.audio && !(it.name && isAudioName(it.name));
    if (shouldHaveVideo && !v.videoWidth && this.mode === "direct") {        // sound plays but no picture (HEVC, MPEG-4 Part 2...)
      if (this.switchToEncode(L("Muundo wa picha haufunguki moja kwa moja, inabadilishwa na ffmpeg...", "Picture format not supported directly, converting with ffmpeg..."))) return;
      toast("⚠ " + L("Picha ya video hii (huenda ni HEVC/H.265) haiwezi kuonyeshwa na kifaa hiki. Sauti itacheza. Tumia toleo la PC kuicheza kikamilifu.", "This video's picture (probably HEVC/H.265) can't be shown on this device. Sound will play. Use the PC version for full playback."), 7000);
    }
    it.audio = it.audio || (!v.videoWidth && (it.name && isAudioName(it.name)));
    UI.audioMode(!v.videoWidth); this.layout(); UI.state(); Lib.save(it);
    if (it.audio || !v.videoWidth) this.graph();
  },
  onError() {
    if (!this.item || !this.v.getAttribute("src")) return; UI.spin(false);
    const code = this.v.error && this.v.error.code;
    if (Host.pc && (this.item.kind === "pc" || this.item.kind === "url")) {
      if (this.mode === "direct" && this.switchToEncode(L("Inafungua kwa ffmpeg...", "Opening with ffmpeg..."))) return;
      if (this.mode === "stream" && this.plan && this.plan.v === "copy" && this.switchToEncode()) return;
    }
    toast("✖ " + (code === 4 ? L("Muundo wa faili hili haufunguki kwenye kifaa hiki. Kwenye PC (EXE) aina zote zinafunguka.", "This file format can't be opened on this device. On PC (EXE) all formats open.") : L("Imeshindwa kucheza faili hili", "Could not play this file")), 6000);
  },
  onEnded() {
    this.saveSpot(true, true);
    if (this.loop === "one") { this.seek(0); this.v.play().catch(() => {}); return; }
    if (Sleep.endOfItem) { Sleep.fire(); return; }
    if (LS.vp_autonext !== "0") Queue.next(true);
  },
  onTime() {
    const t = this.time();
    if (this.ab && this.ab.b != null && t >= this.ab.b) this.seek(this.ab.a);
    if (Date.now() - this._lastSave > 5000) this.saveSpot();
    UI.tick();
  },
  saveSpot(force, ended) { const it = this.item; if (!it || !this.ready) return; this._lastSave = Date.now();
    it.last = ended ? 0 : this.time(); if (ended) it.done = true; else if (it.dur && it.last > it.dur * 0.92) it.done = true;
    if (force || Math.random() < 0.5) Lib.save(it); },

  // ---------------------------------------------------------------- controls
  toggle() { if (!this.item) return UI.openFiles(); if (this.v.paused || this.v.ended) { this.graphResume(); this.v.play().catch(() => {}); } else this.v.pause(); },
  stop() { this.saveSpot(true); this.v.pause(); this.seek(0); UI.state(); },
  seek(t) { if (!this.item) return; const d = this.dur(); t = clamp(t, 0, d ? d - 0.2 : 1e9);
    if (this.mode === "stream") { clearTimeout(this._seekT); this._pendingSeek = t; UI.tick(t); const was = this.playing() || true; this._seekT = setTimeout(() => this.stream(t, was), 260); return; }
    try { this.v.currentTime = t; } catch (e) {} UI.tick(); },
  skip(s) { this.seek((this._pendingSeek != null && this.mode === "stream" && this._seekT ? this._pendingSeek : this.time()) + s); osd((s > 0 ? "⏩ +" : "⏪ ") + s + "s"); },
  step(dir) { if (this.mode === "stream") return this.skip(dir * 1); this.v.pause(); this.seek(this.time() + dir / 30); osd(dir > 0 ? "▶| " + L("fremu", "frame") : "|◀ " + L("fremu", "frame"), 500); },
  setRate(r) { this.rate = clamp(Math.round(r * 100) / 100, 0.25, 4); this.v.playbackRate = this.rate; this.v.defaultPlaybackRate = this.rate; osd("⏱ " + this.rate + "×"); UI.state(); },
  setVol(n, quiet) { this.vol = clamp(Math.round(n), 0, 200); this.muted = false; LS.vp_vol = this.vol; if (this.vol > 100) this.graph(); this.applyVol(); if (!quiet) osd((this.vol === 0 ? "🔇 " : "🔊 ") + this.vol + "%"); UI.state(); },
  mute() { this.muted = !this.muted; this.applyVol(); osd(this.muted ? "🔇 " + L("Kimya", "Muted") : "🔊 " + this.vol + "%"); UI.state(); },
  applyVol() { const v = this.v; if (!v) return; const x = this.muted ? 0 : this.vol / 100;
    if (this.graphOn) { v.volume = 1; this.gain.gain.setTargetAtTime(x, this.ctx.currentTime, 0.02); } else v.volume = Math.min(1, x); v.muted = this.muted; },

  // audio graph: boost above 100%, 10-band EQ, night mode, visualizer
  graph() {
    if (this.graphOn) return true; const it = this.item; if (it && it.kind === "url" && !Host.pc) return false;
    try { const C = window.AudioContext || window.webkitAudioContext; const ctx = this.ctx = new C({ latencyHint: "playback" });
      const s = ctx.createMediaElementSource(this.v); let n = s;
      this.eq = EQ_F.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = i === 0 ? "lowshelf" : i === EQ_F.length - 1 ? "highshelf" : "peaking"; b.frequency.value = f; b.Q.value = 1.1; n.connect(b); n = b; return b; });
      this.comp = ctx.createDynamicsCompressor(); this.gain = ctx.createGain(); this.an = ctx.createAnalyser(); this.an.fftSize = 512;
      this.pre = ctx.createGain(); n.connect(this.pre); this.pre.connect(this.gain); this.gain.connect(this.an); this.an.connect(ctx.destination);
      this.graphOn = true; this.applyEQ(); this.applyNight(); this.applyVol(); return true;
    } catch (e) { this.graphOn = false; return false; }
  },
  graphResume() { if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); },
  eqVals() { try { const v = JSON.parse(LS.vp_eq || "null"); if (Array.isArray(v) && v.length === 10) return v; } catch (e) {} return EQ_PRE.flat.slice(); },
  applyEQ() { if (!this.graphOn) return; const on = LS.vp_eqon === "1", v = this.eqVals(); this.eq.forEach((b, i) => b.gain.value = on ? v[i] : 0); },
  applyNight() { if (!this.graphOn) return; const on = LS.vp_night === "1";
    try { this.pre.disconnect(); this.comp.disconnect(); } catch (e) {}
    if (on) { const c = this.comp; c.threshold.value = -30; c.knee.value = 20; c.ratio.value = 6; c.attack.value = 0.005; c.release.value = 0.25; this.pre.connect(c); c.connect(this.gain); this.pre.gain.value = 1.6; }
    else { this.pre.gain.value = 1; this.pre.connect(this.gain); } },

  // ---------------------------------------------------------------- picture
  applyFilter() { const p = this.pic, v = this.v; if (!v) return;
    v.style.filter = (p.bri !== 100 || p.con !== 100 || p.sat !== 100 || p.hue) ? `brightness(${p.bri}%) contrast(${p.con}%) saturate(${p.sat}%) hue-rotate(${p.hue}deg)` : "";
    LS.vp_pic = JSON.stringify({ bri: p.bri, con: p.con, sat: p.sat, hue: p.hue, aspect: p.aspect }); this.layout(); },
  layout() { const v = this.v, st = $("stage"); if (!v || !st) return; const p = this.pic, W = st.clientWidth, H = st.clientHeight; if (!W || !H) return;
    const vw = v.videoWidth || 16, vh = v.videoHeight || 9, rot90 = p.rot % 180 !== 0;
    const AR = { "16:9": 16 / 9, "4:3": 4 / 3, "21:9": 21 / 9, "1:1": 1, "9:16": 9 / 16, "2.35:1": 2.35 };
    let ta = AR[p.aspect] || vw / vh; const da = rot90 ? 1 / ta : ta;
    let bw, bh; const cover = p.aspect === "fill";
    if (p.aspect === "stretch") { bw = W; bh = H; }
    else if ((W / H > da) !== cover) { bh = H; bw = H * da; } else { bw = W; bh = W / da; }
    bw *= p.zoom; bh *= p.zoom;
    const ew = rot90 ? bh : bw, eh = rot90 ? bw : bh;
    Object.assign(v.style, { width: ew + "px", height: eh + "px", left: (W - ew) / 2 + p.panX + "px", top: (H - eh) / 2 + p.panY + "px",
      transform: `rotate(${p.rot}deg) scale(${p.flipH ? -1 : 1},${p.flipV ? -1 : 1})` });
  },
  cycleAspect() { const o = ["fit", "fill", "stretch", "16:9", "4:3", "21:9", "1:1"]; const p = this.pic; p.aspect = o[(o.indexOf(p.aspect) + 1) % o.length]; this.applyFilter(); osd("▭ " + UI.aspectName(p.aspect)); },
  setZoom(z) { this.pic.zoom = clamp(Math.round(z * 100) / 100, 0.5, 4); if (this.pic.zoom === 1) this.pic.panX = this.pic.panY = 0; this.layout(); osd("🔍 " + Math.round(this.pic.zoom * 100) + "%"); },
  rotate() { this.pic.rot = (this.pic.rot + 90) % 360; this.layout(); osd("⟳ " + this.pic.rot + "°"); },

  setAB() { const t = this.time();
    if (!this.ab) { this.ab = { a: t, b: null }; osd("A ⟶ " + fmtT(t), 1500); }
    else if (this.ab.b == null) { if (t <= this.ab.a + 0.3) { this.ab = null; osd("A-B ✕"); } else { this.ab.b = t; osd("🔁 A-B: " + fmtT(this.ab.a) + " – " + fmtT(t), 1800); this.seek(this.ab.a); } }
    else { this.ab = null; osd("A-B ✕"); } UI.state(); },

  async shot() { const v = this.v; if (!v.videoWidth) return toast(L("Hakuna picha ya kupiga", "No picture to capture"));
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext("2d");
    if (v.style.filter) g.filter = v.style.filter; g.drawImage(v, 0, 0);
    const name = "MASSAI_" + (this.item.name || "video").replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").slice(0, 40) + "_" + fmtT(this.time()).replace(/:/g, "-") + ".png";
    let url; try { url = c.toDataURL("image/png"); } catch (e) { return toast(L("Video hii hairuhusu kupiga picha", "This video does not allow screenshots")); }
    if (IS_APK() && MassaiVideo.saveImage) { MassaiVideo.saveImage(url.split(",")[1], name); toast("📸 " + L("Picha imehifadhiwa: Pictures/MASSAI", "Saved to Pictures/MASSAI"), 3500); }
    else { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast("📸 " + name, 3000); }
    $("stage").classList.add("flash"); setTimeout(() => $("stage").classList.remove("flash"), 250); }
};

// ---------------------------------------------------------------- subtitles for the current item
const Subs2 = {
  tracks: [], sel: -1, delay: 0, id: null, _t: "",
  async load(it) { this.id = it.id; this.tracks = []; this.sel = -1; this.delay = 0; this.render(true);
    try { const s = await DB.get("kv", "subs:" + it.id); if (s && this.id === it.id) { this.tracks = s.tracks || []; this.sel = s.sel != null ? s.sel : (this.tracks.length ? 0 : -1); this.delay = s.delay || 0; } } catch (e) {}
    if (it.kind === "pc" && P.probe) { const st = (P.probe.streams || []).filter(s => s.codec_type === "subtitle");
      st.forEach((s, i) => { if (this.tracks.some(t => t.emb === i)) return; const tg = s.tags || {}; const txt = TEXT_SUB.includes(s.codec_name);
        this.tracks.push({ label: [tg.title, LANGS[tg.language] != null ? LANGS[tg.language] : tg.language].filter(Boolean).join(" - ") || "Subtitle " + (i + 1), emb: i, img: !txt, cues: null }); });
      try { const r = await fetch(Host.url("side", { p: it.path })); if (r.ok) { const list = await r.json(); for (const f of list) if (!this.tracks.some(t => t.side === f)) this.tracks.push({ label: "📄 " + f.split(/[\\/]/).pop(), side: f, cues: null }); } } catch (e) {} }
    if (Lib.sideSubs.has(it.id)) { for (const f of Lib.sideSubs.get(it.id)) await this.addFile(f, true); }
    if (it.kind === "file" && /\.mkv$/i.test(it.name) && !this.tracks.some(t => t.mkv)) this.scanMKV(Lib.files.get(it.id), true);
    if (it.kind === "android" && /\.mkv$/i.test(it.name) && !this.tracks.some(t => t.mkv)) this.scanMKV(Droid.remoteBlob(it), true);
    if (this.sel < 0 && this.tracks.length && LS.vp_subauto !== "0") { const pref = this.tracks.findIndex(t => !t.img && /swa|kiswahili/i.test(t.label)); this.select(pref >= 0 ? pref : this.tracks.findIndex(t => !t.img), true); }
    else if (this.sel >= 0) this.select(this.sel, true);
    UI.state();
  },
  persist() { if (!this.id) return; const keep = this.tracks.filter(t => t.cues && !t.emb && t.emb !== 0 && !t.side);
    DB.put("kv", "subs:" + this.id, { tracks: keep.map(t => ({ label: t.label, cues: t.cues, mkv: t.mkv })), sel: this.sel >= 0 ? keep.indexOf(this.tracks[this.sel]) : -1, delay: this.delay }).catch(() => {}); },
  async select(i, quiet) {
    const t = this.tracks[i]; if (i < 0 || !t) { this.sel = -1; this.render(true); this.persist(); UI.state(); return; }
    if (t.img) { if (!Host.pc) return toast(L("Subtitle za picha zinahitaji PC", "Picture subtitles need the PC version"));
      P.plan = Object.assign({}, P.plan, { mode: "stream", v: "enc", burn: t.emb }); this.sel = i; this.render(true); P.stream(P.time()); toast("💬 " + L("Subtitle za picha zinachomwa ndani ya video...", "Burning picture subtitles into the video..."), 3500); return; }
    if (P.plan && P.plan.burn != null) { P.plan = Object.assign({}, P.plan, { burn: null }); P.stream(P.time()); }
    if (!t.cues) { try { prog(L("Inasoma subtitle...", "Reading subtitles..."), 0.4);
        const r = await fetch(t.side ? Host.url("f", { p: t.side }) : Host.url("sub", { p: P.item.path, i: t.emb }));
        t.cues = SubParse.parseText(SubParse.decodeText(await r.arrayBuffer())); prog(); }
      catch (e) { prog(); return toast("✖ " + L("Subtitle hii haikusomeka", "Could not read this subtitle")); } }
    this.sel = i; this.render(true); this.persist(); UI.state(); if (!quiet) osd("💬 " + esc(t.label), 1200);
  },
  cycle() { const ok = this.tracks.map((t, i) => i); if (!ok.length) return toast(L("Hakuna subtitle. Bofya 💬 kuongeza faili la subtitle.", "No subtitles. Press 💬 to add a subtitle file."), 3500);
    const n = this.sel + 1 >= this.tracks.length ? -1 : this.sel + 1; this.select(n); if (n < 0) osd("💬 " + L("Zimezimwa", "Off")); },
  async addFile(f, quiet) { try { const cues = SubParse.parseText(SubParse.decodeText(await f.arrayBuffer())); if (!cues.length) throw 0;
      this.tracks.push({ label: "📄 " + f.name, cues }); this.select(this.tracks.length - 1, quiet); if (!quiet) toast("💬 " + L("Subtitle imeongezwa", "Subtitle added")); }
    catch (e) { if (!quiet) toast("✖ " + L("Faili hili la subtitle halikusomeka", "This subtitle file could not be read")); } },
  async scanMKV(blob, quiet) { if (!blob) return; const id = this.id;
    try { const tr = await SubParse.fromMKV(blob, quiet ? null : p => prog(L("Inatafuta subtitle ndani ya MKV... ", "Looking inside the MKV... ") + Math.round(p * 100) + "%", p)); prog();
      if (id !== this.id) return; tr.forEach(t => { t.mkv = true; this.tracks.push(t); });
      if (tr.length) { if (this.sel < 0 && LS.vp_subauto !== "0") this.select(this.tracks.length - tr.length, true); this.persist(); toast("💬 " + tr.length + L(" subtitle zimepatikana ndani ya video", " subtitles found inside the video"), 3500); UI.state(); }
      else if (!quiet) toast(L("Hakuna subtitle za maandishi ndani ya video hii", "No text subtitles inside this video")); }
    catch (e) { prog(); if (!quiet) toast(L("Subtitle za video hii hazikusomeka", "Could not read this video's subtitles")); } },
  cueAt(cues, t) { let lo = 0, hi = cues.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].s <= t) { r = m; lo = m + 1; } else hi = m - 1; } const out = []; for (let i = r; i >= 0 && i > r - 4; i--) if (cues[i].e > t) out.unshift(cues[i].t); return out.join("\n"); },
  render(force) { const el = $("sub"); if (!el) return; let txt = ""; const t = this.tracks[this.sel];
    if (t && t.cues && LS.vp_subon !== "0") txt = this.cueAt(t.cues, P.time() - this.delay);
    if (force || el._t !== txt) { el._t = txt; el.innerHTML = txt ? `<span>${esc(txt).replace(/&lt;(\/?(i|b|u))&gt;/gi, "<$1>").replace(/\n/g, "<br>")}</span>` : ""; } },
  style() { const s = document.documentElement.style, g = k => LS["vp_s" + k];
    s.setProperty("--sf", { sans: "'Segoe UI',Roboto,Arial,sans-serif", serif: "Georgia,'Times New Roman',serif", round: "'Trebuchet MS','Comic Sans MS',sans-serif", mono: "Consolas,'Courier New',monospace", bold: "Impact,'Arial Black',sans-serif" }[g("font") || "sans"]);
    s.setProperty("--ss", (+(g("size") || 5)) + "vmin"); s.setProperty("--sc", g("color") || "#ffffff");
    s.setProperty("--sb", `rgba(0,0,0,${(+(g("bg") || 35)) / 100})`); s.setProperty("--sp", (+(g("pos") || 7)) + "%"); s.setProperty("--sw", g("bold") === "1" ? 800 : 600);
    s.setProperty("--so", g("edge") === "0" ? "none" : "0 0 3px #000,0 0 3px #000,1px 1px 2px #000,-1px -1px 2px #000"); }
};

// ---------------------------------------------------------------- sleep timer
const Sleep = { t: null, endOfItem: false, at: 0,
  set(min) { clearTimeout(this.t); this.endOfItem = false; this.at = 0;
    if (min === "end") { this.endOfItem = true; toast("🌙 " + L("Itazima video hii ikiisha", "Will stop when this video ends")); }
    else if (min > 0) { this.at = Date.now() + min * 60000; this.t = setTimeout(() => this.fire(), min * 60000); toast("🌙 " + L("Itazima baada ya dakika ", "Stops in ") + min + L("", " min")); }
    else toast("🌙 " + L("Kipima muda kimezimwa", "Sleep timer off")); UI.state(); },
  fire() { this.endOfItem = false; this.at = 0; P.v.pause(); osd("🌙 " + L("Usiku mwema", "Good night"), 2500); UI.state(); if (IS_APK() && MassaiVideo.media) MassaiVideo.media(false, ""); }
};

// ---------------------------------------------------------------- media keys / lock screen
const MediaS = {
  update(it) { const ms = navigator.mediaSession; if (!ms) return; try {
      ms.metadata = new MediaMetadata({ title: it.name.replace(/\.[^.]+$/, ""), artist: APP_NAME, artwork: [{ src: "assets/icon-512.png", sizes: "512x512", type: "image/png" }] });
      ms.setActionHandler("play", () => P.toggle()); ms.setActionHandler("pause", () => P.toggle());
      ms.setActionHandler("previoustrack", () => Queue.prev()); ms.setActionHandler("nexttrack", () => Queue.next());
      ms.setActionHandler("seekbackward", () => P.skip(-10)); ms.setActionHandler("seekforward", () => P.skip(10));
    } catch (e) {} }
};
