// MASSAI MIX - DJ PLAYER  |  Injini ya sauti (Web Audio)
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
const AC = window.AudioContext || window.webkitAudioContext;
const Engine = {
  ctx: null, master: null, out: null, analyser: null, recDest: null, decks: [], xf: 0.5, xfCurve: "smooth",
  irCache: null,
  init() {
    if (this.ctx) { if (this.ctx.state !== "running") this.ctx.resume(); return this.ctx; }
    const ctx = this.ctx = new AC({ latencyHint: (LS.mx_lat || (IS_PHONE() ? "playback" : "balanced")) });
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -3; this.limiter.knee.value = 4; this.limiter.ratio.value = 12; this.limiter.attack.value = 0.003; this.limiter.release.value = 0.15;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = 0.78;
    this.master.connect(this.limiter); this.limiter.connect(this.analyser); this.analyser.connect(ctx.destination);
    try { this.recDest = ctx.createMediaStreamDestination(); this.limiter.connect(this.recDest); } catch (e) { this.recDest = null; }
    this.fxBus = ctx.createGain(); this.fxBus.connect(this.master);       // sound effects / samplers
    this.dropBus = ctx.createGain(); this.dropBus.gain.value = +(LS.mx_dropvol || 0.9); this.dropBus.connect(this.master);  // MASSAI voices
    this.instBus = ctx.createGain(); this.instBus.gain.value = +(LS.mx_instvol || 0.7); this.instBus.connect(this.master);  // instruments
    this.pflBus = ctx.createGain();
    if (LS.mx_split === "1") this.setSplit(true);
    for (let i = 0; i < 4; i++) this.decks.push(new Deck(i));
    this.applyXF();
    return ctx;
  },
  reverbIR() {
    if (this.irCache) return this.irCache;
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return (this.irCache = b);
  },
  // split cue: left ear = the mix, right ear = PFL (deck you prepare) - for headphones on one device
  setSplit(on) {
    const ctx = this.ctx; if (!ctx) return; this.split = on;
    try { this.analyser.disconnect(); } catch (e) {} if (this._merge) { try { this._merge.disconnect(); this._mm.disconnect(); this.pflBus.disconnect(); } catch (e) {} }
    if (!on) { this.analyser.connect(ctx.destination); return; }
    const m = this._merge = ctx.createChannelMerger(2); const mm = this._mm = ctx.createGain(); mm.channelCount = 1; mm.channelCountMode = "explicit";
    const pm = ctx.createGain(); pm.channelCount = 1; pm.channelCountMode = "explicit";
    this.analyser.connect(mm); mm.connect(m, 0, 0); this.pflBus.connect(pm); pm.connect(m, 0, 1); m.connect(ctx.destination);
  },
  setXF(v) { this.xf = Math.max(0, Math.min(1, v)); this.applyXF(); },
  applyXF() {
    const x = this.xf, curve = this.xfCurve;
    let a, b;
    if (curve === "cut" || curve === "scratch") { a = Math.min(1, (1 - x) * 14); b = Math.min(1, x * 14); }
    else if (curve === "full") { a = Math.min(1, 2 * (1 - x)); b = Math.min(1, 2 * x); }
    else { a = Math.cos(x * Math.PI / 2); b = Math.cos((1 - x) * Math.PI / 2); }
    this.decks.forEach(d => { const side = d.xfSide; const g = side === "A" ? a : side === "B" ? b : 1; d.xfGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.012); });
  },
  level() {  // master RMS 0..1
    if (!this.analyser) return 0; const a = this._td || (this._td = new Float32Array(this.analyser.fftSize));
    this.analyser.getFloatTimeDomainData(a); let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * a[i]; return Math.min(1, Math.sqrt(s / (a.length / 4)) * 2.2);
  },
  spectrum() { if (!this.analyser) return null; const f = this._fd || (this._fd = new Uint8Array(this.analyser.frequencyBinCount)); this.analyser.getByteFrequencyData(f); return f; },
  // ---------------- recording the mix
  rec: null, recChunks: [], recStart: 0,
  startRec() {
    if (!this.recDest || !window.MediaRecorder) return false;
    const types = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm", "audio/mp4"];
    const mt = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    this.recChunks = []; this.rec = new MediaRecorder(this.recDest.stream, mt ? { mimeType: mt, audioBitsPerSecond: 192000 } : undefined);
    this.rec.ondataavailable = e => { if (e.data && e.data.size) this.recChunks.push(e.data); };
    this.rec.start(1000); this.recStart = Date.now(); return true;
  },
  stopRec() { return new Promise(res => { if (!this.rec) return res(null); this.rec.onstop = () => { const b = new Blob(this.recChunks, { type: this.rec.mimeType || "audio/webm" }); this.rec = null; res(b); }; this.rec.stop(); }); },
  // ---------------- microphone (talk over)
  mic: null, micGain: null,
  async micOn() {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const ctx = this.ctx; const src = ctx.createMediaStreamSource(st);
    const g = ctx.createGain(); g.gain.value = 1.2; const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 120;
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.22; const fb = ctx.createGain(); fb.gain.value = 0; const wet = ctx.createGain(); wet.gain.value = 0;
    src.connect(hp); hp.connect(g); g.connect(this.master); g.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.master);
    this.mic = { st, src, g, fb, wet }; this.duck(true); return true;
  },
  micEcho(on) { if (!this.mic) return; this.mic.fb.gain.value = on ? 0.42 : 0; this.mic.wet.gain.value = on ? 0.55 : 0; },
  micOff() { if (!this.mic) return; this.mic.st.getTracks().forEach(t => t.stop()); try { this.mic.g.disconnect(); this.mic.wet.disconnect(); } catch (e) {} this.mic = null; this.duck(false); },
  duck(on) { this.decks.forEach(d => d.duckGain.gain.setTargetAtTime(on && LS.mx_duck !== "0" ? 0.45 : 1, this.ctx.currentTime, 0.08)); },
  duckFor(sec) { if (LS.mx_dropduck === "0") return; const t = this.ctx.currentTime; this.decks.forEach(d => { const g = d.duckGain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.4, t, 0.05); g.setTargetAtTime(this.mic ? 0.45 : 1, t + sec, 0.25); }); }
};

// ======================================================================= DECK
class Deck {
  constructor(i) {
    const ctx = Engine.ctx; this.i = i; this.id = "ABCD"[i];
    this.buf = null; this.track = null; this.src = null; this.playing = false; this.offset = 0; this.t0 = 0;
    this.rate = 1; this.pitchRange = 0.08; this.pitch = 0; this.bend = 0; this.bpm = 0; this.loop = null; this.cues = [];
    this.xfSide = i % 2 === 0 ? "A" : "B";
    // chain
    this.trim = ctx.createGain();
    this.low = ctx.createBiquadFilter(); this.low.type = "lowshelf"; this.low.frequency.value = 180;
    this.mid = ctx.createBiquadFilter(); this.mid.type = "peaking"; this.mid.frequency.value = 1000; this.mid.Q.value = 0.7;
    this.high = ctx.createBiquadFilter(); this.high.type = "highshelf"; this.high.frequency.value = 5000;
    this.hp = ctx.createBiquadFilter(); this.hp.type = "highpass"; this.hp.frequency.value = 10; this.hp.Q.value = 0.8;
    this.lp = ctx.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 22000; this.lp.Q.value = 0.8;
    this.dry = ctx.createGain();
    // echo
    this.echo = ctx.createDelay(2); this.echo.delayTime.value = 0.375; this.echoFb = ctx.createGain(); this.echoFb.gain.value = 0.45; this.echoWet = ctx.createGain(); this.echoWet.gain.value = 0;
    this.echoTone = ctx.createBiquadFilter(); this.echoTone.type = "lowpass"; this.echoTone.frequency.value = 4500;
    // reverb
    this.verb = ctx.createConvolver(); this.verb.buffer = Engine.reverbIR(); this.verbWet = ctx.createGain(); this.verbWet.gain.value = 0;
    // flanger
    this.fl = ctx.createDelay(0.05); this.fl.delayTime.value = 0.004; this.flFb = ctx.createGain(); this.flFb.gain.value = 0.6; this.flWet = ctx.createGain(); this.flWet.gain.value = 0;
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 0.25; this.lfoAmt = ctx.createGain(); this.lfoAmt.gain.value = 0.003; this.lfo.connect(this.lfoAmt); this.lfoAmt.connect(this.fl.delayTime); this.lfo.start();
    // gate / stutter
    this.gate = ctx.createGain();
    this.fader = ctx.createGain(); this.fader.gain.value = 0.85;
    this.duckGain = ctx.createGain(); this.xfGain = ctx.createGain();
    this.vu = ctx.createAnalyser(); this.vu.fftSize = 512;
    this.pfl = ctx.createGain(); this.pfl.gain.value = 0; this.lp.connect(this.pfl); this.pfl.connect(Engine.pflBus); this.autoGain = 1;
    this.trim.connect(this.low); this.low.connect(this.mid); this.mid.connect(this.high); this.high.connect(this.hp); this.hp.connect(this.lp);
    this.lp.connect(this.dry); this.dry.connect(this.gate);
    this.lp.connect(this.echo); this.echo.connect(this.echoTone); this.echoTone.connect(this.echoFb); this.echoFb.connect(this.echo); this.echoTone.connect(this.echoWet); this.echoWet.connect(this.gate);
    this.verbOn = false; this.verb.connect(this.verbWet); this.verbWet.connect(this.gate);
    this.lp.connect(this.fl); this.fl.connect(this.flFb); this.flFb.connect(this.fl); this.fl.connect(this.flWet); this.flWet.connect(this.gate);
    this.gate.connect(this.vu); this.gate.connect(this.fader); this.fader.connect(this.duckGain); this.duckGain.connect(this.xfGain); this.xfGain.connect(Engine.master);
    this.fx = { echo: 0, reverb: 0, flanger: 0 };
    this._td = new Float32Array(512);
  }
  get duration() { return this.buf ? this.buf.duration : 0; }
  get speed() { return this.rate * (this.rpm || 1) * (1 + this.pitch * this.pitchRange) * (1 + this.bend); }
  get curBpm() { return this.bpm ? this.bpm * (this.rpm || 1) * (1 + this.pitch * this.pitchRange) : 0; }
  snap(t) { if (LS.mx_snap === "0" || !this.bpm) return t; const b = 60 / this.bpm; return Math.max(0, this.first + Math.round((t - this.first) / b) * b); }
  pos() {
    if (!this.playing) return this.offset;
    let p = this.offset + (Engine.ctx.currentTime - this.t0) * this.speed;
    if (this.loop && p > this.loop.e) { const L = this.loop.e - this.loop.s; p = this.loop.s + ((p - this.loop.s) % L); }
    return Math.min(p, this.duration);
  }
  load(buf, track) {
    this.stop(true); this.buf = buf; this.track = track; this.offset = 0; this.loop = null; this.bpm = track && track.bpm || 0;
    this.cues = (track && track.cues) ? track.cues.slice() : []; this.pitch = 0; this.bend = 0; this.first = track && track.first || 0; this.rpm = 1;
    this.autoGain = LS.mx_autogain !== "0" && track && track.rms ? Math.max(0.5, Math.min(2, 0.17 / track.rms)) : 1;
    this.trim.gain.value = this.autoGain * Math.pow((KN["trim_" + this.i] != null ? KN["trim_" + this.i] : 0.75) / 0.75, 2);
  }
  _start(at) {
    const ctx = Engine.ctx; this._kill();
    const s = this.src = ctx.createBufferSource(); s.buffer = this.buf; s.playbackRate.value = this.speed;
    if (this.loop) { s.loop = true; s.loopStart = this.loop.s; s.loopEnd = this.loop.e; }
    s.connect(this.trim);
    const off = Math.max(0, Math.min(at, this.duration - 0.01));
    s.start(0, off); this.offset = off; this.t0 = ctx.currentTime;
    s.onended = () => { if (this.src === s && this.playing && !this.loop) { this.playing = false; this.offset = this.duration; this.onEnd && this.onEnd(this); } };
  }
  _kill() { if (this.src) { try { this.src.onended = null; this.src.stop(); } catch (e) {} try { this.src.disconnect(); } catch (e) {} this.src = null; } }
  play() { if (!this.buf) return; Engine.init(); if (this.offset >= this.duration - 0.05) this.offset = 0; this._start(this.offset); this.playing = true; this.gate.gain.cancelScheduledValues(0); this.gate.gain.value = 1; }
  pause() { if (!this.playing) return; this.offset = this.pos(); this._kill(); this.playing = false; }
  toggle() { this.playing ? this.pause() : this.play(); }
  stop(silent) { this._kill(); this.playing = false; if (!silent) this.offset = this.cuePoint || 0; }
  seek(t) { t = Math.max(0, Math.min(t, this.duration)); if (this.playing) this._start(t); else this.offset = t; }
  setRate() { if (this.playing && this.src) { const p = this.pos(); this.offset = p; this.t0 = Engine.ctx.currentTime; this.src.playbackRate.setTargetAtTime(this.speed, Engine.ctx.currentTime, 0.01); } }
  setPitch(v) { this.pitch = Math.max(-1, Math.min(1, v)); this.setRate(); }
  nudge(v) { this.bend = v; this.setRate(); }
  // CUE (Pioneer style): stopped -> set cue here; playing -> go back to cue and stop
  cue() { if (this.playing) { this.pause(); this.offset = this.cuePoint || 0; } else { this.cuePoint = this.snap(this.pos()); this.offset = this.cuePoint; } }
  // ------------- EQ / filter (values -1..1)
  eq(band, v) { const g = v < 0 ? v * 26 : v * 9; this[band].gain.setTargetAtTime(g, Engine.ctx.currentTime, 0.02); }
  filter(v) { // -1 = low-pass full, 0 = off, +1 = high-pass full
    const t = Engine.ctx.currentTime;
    if (Math.abs(v) < 0.04) { this.lp.frequency.setTargetAtTime(22000, t, 0.02); this.hp.frequency.setTargetAtTime(10, t, 0.02); return; }
    if (v < 0) { this.lp.frequency.setTargetAtTime(20000 * Math.pow(0.005, -v), t, 0.02); this.hp.frequency.setTargetAtTime(10, t, 0.02); }
    else { this.hp.frequency.setTargetAtTime(10 * Math.pow(800, v), t, 0.02); this.lp.frequency.setTargetAtTime(22000, t, 0.02); }
  }
  setFx(name, amt) {
    this.fx[name] = amt; const t = Engine.ctx.currentTime;
    if (name === "echo") { const beat = this.curBpm ? 60 / this.curBpm : 0.5; this.echo.delayTime.setTargetAtTime(Math.min(1.9, beat * 0.75), t, 0.01); this.echoWet.gain.setTargetAtTime(amt * 0.8, t, 0.02); }
    if (name === "reverb") { this.verbWet.gain.setTargetAtTime(amt * 1.1, t, 0.03); clearTimeout(this._vOff);
      if (amt > 0 && !this.verbOn) { this.lp.connect(this.verb); this.verbOn = true; }
      else if (amt <= 0 && this.verbOn) this._vOff = setTimeout(() => { if (this.fx.reverb <= 0 && this.verbOn) { try { this.lp.disconnect(this.verb); } catch (e) {} this.verbOn = false; } }, 4000); }
    if (name === "flanger") this.flWet.gain.setTargetAtTime(amt * 0.8, t, 0.02);
  }
  // ------------- loops
  beatLen() { return this.curBpm ? 60 / this.bpm : 0.5; }  // in track seconds
  autoLoop(beats) {
    if (!this.buf) return;
    if (this.loop && this.loop.beats === beats) return this.exitLoop();
    const s = this.loop ? this.loop.s : this.pos(); const e = Math.min(this.duration, s + beats * this.beatLen());
    this.setLoop(s, e, beats);
  }
  setLoop(s, e, beats) { const p = this.pos(); this.loop = { s, e, beats }; if (this.playing) this._start(p >= s && p < e ? p : s); }
  loopIn() { this._in = this.pos(); }
  loopOut() { if (this._in == null) return; const e = this.pos(); if (e > this._in + 0.05) this.setLoop(this._in, e, 0); }
  exitLoop() { if (!this.loop) return; const p = this.pos(); this.loop = null; if (this.playing) this._start(p); }
  halfLoop(f) { if (!this.loop) return; const L = (this.loop.e - this.loop.s) * f; this.setLoop(this.loop.s, Math.min(this.duration, this.loop.s + Math.max(0.03, L)), (this.loop.beats || 0) * f); }
  // ------------- roll (momentary loop that keeps the song running underneath)
  rollStart(beats) { if (!this.playing) return; this._rollFrom = this.pos(); this._rollT = Engine.ctx.currentTime; this.setLoop(this._rollFrom, this._rollFrom + beats * this.beatLen(), beats); }
  rollEnd() { if (this._rollFrom == null) return; const real = this._rollFrom + (Engine.ctx.currentTime - this._rollT) * this.speed; this._rollFrom = null; this.loop = null; if (this.playing) this._start(real); }
  // ------------- hot cues
  hotCue(n) { if (!this.buf) return false; if (this.cues[n] == null) { this.cues[n] = this.snap(this.pos()); return "set"; } this.seek(this.cues[n]); if (!this.playing) this.play(); return "jump"; }
  // ------------- vinyl effects
  brake(sec = 1.4) {
    if (!this.playing || !this.src) return; const ctx = Engine.ctx, s = this.src, t = ctx.currentTime;
    const p = this.pos(); this.offset = p; this.t0 = t;
    s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(this.speed, t); s.playbackRate.linearRampToValueAtTime(0.001, t + sec);
    const startP = p, sp = this.speed; this.playing = false;
    this.offset = startP + sp * sec / 2;
    setTimeout(() => { if (this.src === s) this._kill(); }, sec * 1000 + 40);
  }
  reverseGrain(from, len, rate, gainCurve) {  // plays audio backwards from 'from' for 'len' seconds of track
    const ctx = Engine.ctx, b = this.buf; if (!b) return null;
    const sr = b.sampleRate, s0 = Math.max(0, Math.floor((from - len) * sr)), s1 = Math.max(s0 + 1, Math.floor(from * sr)), n = s1 - s0;
    const rb = ctx.createBuffer(b.numberOfChannels, n, sr);
    for (let c = 0; c < b.numberOfChannels; c++) { const src = b.getChannelData(c).subarray(s0, s1), d = rb.getChannelData(c); for (let i = 0; i < n; i++) d[i] = src[n - 1 - i]; }
    const s = ctx.createBufferSource(); s.buffer = rb; s.playbackRate.value = rate; const g = ctx.createGain(); s.connect(g); g.connect(this.trim);
    return { s, g, n, sr };
  }
  spinback(sec = 1.6) {
    if (!this.buf) return; const ctx = Engine.ctx, t = ctx.currentTime, p = this.pos(); const was = this.playing; this._kill(); this.playing = false;
    const back = Math.min(p, 6); const r = this.reverseGrain(p, back, 4); if (!r) return;
    r.s.playbackRate.setValueAtTime(4, t); r.s.playbackRate.exponentialRampToValueAtTime(0.25, t + sec);
    r.g.gain.setValueAtTime(1, t); r.g.gain.linearRampToValueAtTime(0, t + sec);
    r.s.start(t); r.s.stop(t + sec + 0.05);
    this.offset = Math.max(0, p - back * 0.6);
    if (was && LS.mx_spinplay !== "0") setTimeout(() => this.play(), sec * 1000);
  }
  // ------------- scratch (granular): call with delta seconds of record movement
  scratch(dsec, dt) {
    if (!this.buf || !dsec) return; const ctx = Engine.ctx, now = ctx.currentTime;
    const rate = Math.min(4, Math.max(0.15, Math.abs(dsec) / Math.max(0.008, dt)));
    const len = Math.abs(dsec);
    if (dsec > 0) {
      const s = ctx.createBufferSource(); s.buffer = this.buf; s.playbackRate.value = rate; const g = ctx.createGain(); s.connect(g); g.connect(this.trim);
      const dur = len / rate; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 0.004); g.gain.setValueAtTime(1, now + Math.max(0.005, dur - 0.006)); g.gain.linearRampToValueAtTime(0, now + dur);
      s.start(now, this.offset, len + 0.01); s.stop(now + dur + 0.02);
    } else {
      const r = this.reverseGrain(this.offset, len, rate); if (!r) return; const dur = len / rate;
      r.g.gain.setValueAtTime(0, now); r.g.gain.linearRampToValueAtTime(1, now + 0.004); r.g.gain.setValueAtTime(1, now + Math.max(0.005, dur - 0.006)); r.g.gain.linearRampToValueAtTime(0, now + dur);
      r.s.start(now); r.s.stop(now + dur + 0.02);
    }
    this.offset = Math.max(0, Math.min(this.duration, this.offset + dsec));
  }
  scratchBegin() { this._wasPlaying = this.playing; if (this.playing) { this.offset = this.pos(); this._kill(); this.playing = false; } }
  scratchEnd() { if (this._wasPlaying) this.play(); this._wasPlaying = false; }
  // ------------- stutter / gate
  stutter(on) {
    const g = this.gate.gain, t = Engine.ctx.currentTime; g.cancelScheduledValues(t);
    if (!on) { g.setValueAtTime(1, t); return; }
    const step = this.beatLen() / 4 / this.speed; for (let i = 0; i < 64; i++) { g.setValueAtTime(1, t + i * step); g.setValueAtTime(0.05, t + i * step + step * 0.5); }
  }
  level() { this.vu.getFloatTimeDomainData(this._td); let s = 0; for (let i = 0; i < this._td.length; i += 2) s += this._td[i] * this._td[i]; return Math.min(1, Math.sqrt(s / (this._td.length / 2)) * 2.4); }
  sync(master) {
    if (!master || !master.bpm || !this.bpm) return false;
    const target = master.curBpm * (1 + master.bend); const p = target / this.bpm - 1; this.setPitch(p / this.pitchRange > 1 || p / this.pitchRange < -1 ? Math.sign(p) : p / this.pitchRange);
    if (Math.abs(p) > this.pitchRange) { this.pitchRange = Math.min(0.5, Math.ceil(Math.abs(p) * 100 / 8) * 0.08); this.setPitch(p / this.pitchRange); }
    // phase: align position inside the beat
    if (this.playing && master.playing && master.bpm) { const mb = 60 / master.bpm, mb2 = 60 / this.bpm; const mph = (master.pos() % mb) / mb, ph = (this.pos() % mb2) / mb2; let d = mph - ph; if (d > 0.5) d -= 1; if (d < -0.5) d += 1; this.seek(this.pos() + d * mb2); }
    return true;
  }
}

// ======================================================================= ANALYSIS (peaks + BPM)
const Analyze = {
  peaks(buf, n = 1200) {
    const ch = buf.numberOfChannels, len = buf.length, step = Math.max(1, Math.floor(len / n)), out = new Float32Array(n * 2);
    const d0 = buf.getChannelData(0), d1 = ch > 1 ? buf.getChannelData(1) : d0;
    // amplitude + "bass share" for colour (rekordbox-like)
    for (let i = 0; i < n; i++) {
      let mx = 0, lowSum = 0, all = 0, prev = 0; const s = i * step, e = Math.min(len, s + step);
      for (let j = s; j < e; j += 4) { const v = (d0[j] + d1[j]) * 0.5; const a = v < 0 ? -v : v; if (a > mx) mx = a; prev = prev + 0.06 * (v - prev); lowSum += prev < 0 ? -prev : prev; all += a; }
      out[i * 2] = mx; out[i * 2 + 1] = all ? Math.min(1, lowSum / all * 1.6) : 0;
    }
    return Array.from(out, v => Math.round(v * 1000) / 1000);
  },
  rms(buf) { const d = buf.getChannelData(0); let s = 0, n = 0; for (let i = 0; i < d.length; i += 97) { s += d[i] * d[i]; n++; } return Math.sqrt(s / Math.max(1, n)); },
  bpm(buf) {
    try {
      const sr = buf.sampleRate, d0 = buf.getChannelData(0), hop = Math.floor(sr / 100); // 10ms frames
      const startS = Math.floor(Math.min(buf.length * 0.2, sr * 30)), endS = Math.min(buf.length, startS + sr * 60);
      const env = []; let lp = 0, prevE = 0;
      for (let i = startS; i < endS; i += hop) { let e = 0; for (let j = i; j < i + hop && j < endS; j += 2) { lp += 0.08 * (d0[j] - lp); e += lp * lp; } const on = Math.max(0, e - prevE); prevE = e; env.push(on); }
      if (env.length < 300) return 0;
      let best = 0, bestLag = 0; const minL = Math.floor(6000 / 180), maxL = Math.ceil(6000 / 70);
      for (let L = minL; L <= maxL; L++) { let s = 0; for (let i = 0; i + L < env.length; i++) s += env[i] * env[i + L]; s /= (env.length - L); if (s > best) { best = s; bestLag = L; } }
      if (!bestLag) return 0; let bpm = 6000 / bestLag; while (bpm < 75) bpm *= 2; while (bpm > 175) bpm /= 2;
      // beat phase (first beat) for the grid, cue snapping and instruments
      const per = 6000 / bpm; let bp = 0, bs = -1; for (let ph = 0; ph < per; ph++) { let sm = 0; for (let k = ph; k < env.length; k += per) sm += env[Math.floor(k)]; if (sm > bs) { bs = sm; bp = ph; } }
      this.lastFirst = ((startS / sr) + bp / 100) % (60 / bpm); return Math.round(bpm * 10) / 10;
    } catch (e) { return 0; }
  }
};

// ======================================================================= SOUND EFFECTS (synthesised, no files)
const SFX = {
  list: [
    { k: "horn", n: ["Honi ya DJ", "Air Horn"], c: "#ff3b3b" }, { k: "siren", n: ["King'ora", "Siren"], c: "#ff8a00" }, { k: "police", n: ["Polisi", "Police"], c: "#2f7bff" },
    { k: "rewind", n: ["Rudisha (Rewind)", "Rewind"], c: "#a855f7" }, { k: "scratch", n: ["Scratch", "Scratch"], c: "#22d3ee" }, { k: "laser", n: ["Laser", "Laser"], c: "#10b981" },
    { k: "bomb", n: ["Bomu", "Bomb Drop"], c: "#ef4444" }, { k: "waves", n: ["Mawimbi", "Waves"], c: "#38bdf8" }, { k: "riser", n: ["Kupanda (Riser)", "Riser"], c: "#e879f9" }, { k: "subdrop", n: ["Bezi Chini", "Sub Drop"], c: "#6366f1" },
    { k: "whistle", n: ["Filimbi", "Whistle"], c: "#facc15" },
    { k: "ngoma", n: ["Ngoma", "Ngoma Drum"], c: "#b45309" }, { k: "conga", n: ["Konga", "Conga"], c: "#d97706" }, { k: "clap", n: ["Makofi", "Clap"], c: "#fb7185" },
    { k: "piano", n: ["Kinanda", "Keyboard"], c: "#f8fafc" }, { k: "organ", n: ["Ogani", "Organ"], c: "#c084fc" }, { k: "guitar", n: ["Gitaa", "Guitar"], c: "#fbbf24" }, { k: "sax", n: ["Saksafoni", "Saxophone"], c: "#eab308" }
  ],
  noise(sec) { const ctx = Engine.ctx, b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; },
  env(g, t, a, h, r, v = 1) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + h); g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + r); },
  osc(type, f, t, dur, out, vol = 0.3) { const ctx = Engine.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); g.connect(out); this.env(g, t, 0.01, dur * 0.6, dur * 0.4, vol); o.start(t); o.stop(t + dur + 0.05); return o; },
  play(k, out) {
    const ctx = Engine.init(); out = out || Engine.fxBus; const t = ctx.currentTime + 0.01; const self = this;
    const bus = ctx.createGain(); bus.gain.value = +(LS.mx_sfxvol || 0.9); bus.connect(out);
    switch (k) {
      case "horn": { const f = [415, 440, 466]; const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; g.connect(lp); lp.connect(bus);
        [0, 0.24, 0.48, 0.62].forEach((st, n) => { const d = n === 3 ? 0.9 : 0.18; f.forEach(fr => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(fr * (n === 3 ? 1 : 0.98), t + st); o.frequency.linearRampToValueAtTime(fr, t + st + 0.05); const og = ctx.createGain(); this.env(og, t + st, 0.01, d, 0.08, 0.16); o.connect(og); og.connect(g); o.start(t + st); o.stop(t + st + d + 0.15); }); }); break; }
      case "siren": { const o = ctx.createOscillator(); o.type = "sawtooth"; const lfo = ctx.createOscillator(); lfo.frequency.value = 0.55; const la = ctx.createGain(); la.gain.value = 420; lfo.connect(la); la.connect(o.frequency); o.frequency.value = 900; const g = ctx.createGain(); this.env(g, t, 0.05, 2.8, 0.4, 0.22); const lp = ctx.createBiquadFilter(); lp.frequency.value = 3000; o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); lfo.start(t); o.stop(t + 3.4); lfo.stop(t + 3.4); break; }
      case "police": { const o = ctx.createOscillator(); o.type = "square"; const g = ctx.createGain(); this.env(g, t, 0.02, 2.4, 0.3, 0.12); const lp = ctx.createBiquadFilter(); lp.frequency.value = 2400; o.connect(lp); lp.connect(g); g.connect(bus);
        for (let i = 0; i < 6; i++) { o.frequency.setValueAtTime(i % 2 ? 960 : 720, t + i * 0.45); } o.start(t); o.stop(t + 2.8); break; }
      case "rewind": { const n = this.noise(1.4); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 3; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(5000, t + 1.1); const g = ctx.createGain(); this.env(g, t, 0.05, 1.0, 0.3, 0.7); n.connect(bp); bp.connect(g); g.connect(bus);
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(1600, t + 1.2); const og = ctx.createGain(); this.env(og, t, 0.05, 1.0, 0.25, 0.1); o.connect(og); og.connect(bus); n.start(t); o.start(t); o.stop(t + 1.5); break; }
      case "scratch": { [0, 0.16, 0.3, 0.38, 0.52].forEach((st, i) => { const n = this.noise(0.14); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2.5; const up = i % 2 === 0; bp.frequency.setValueAtTime(up ? 500 : 2600, t + st); bp.frequency.exponentialRampToValueAtTime(up ? 2600 : 400, t + st + 0.12); const g = ctx.createGain(); this.env(g, t + st, 0.005, 0.08, 0.04, 0.9); n.connect(bp); bp.connect(g); g.connect(bus); n.start(t + st); }); break; }
      case "laser": { for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(); o.type = "square"; const s = t + i * 0.18; o.frequency.setValueAtTime(2400, s); o.frequency.exponentialRampToValueAtTime(120, s + 0.16); const g = ctx.createGain(); this.env(g, s, 0.002, 0.1, 0.06, 0.15); o.connect(g); g.connect(bus); o.start(s); o.stop(s + 0.2); } break; }
      case "bomb": { const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(200, t + 1.2); const g = ctx.createGain(); this.env(g, t, 0.05, 1.1, 0.05, 0.12); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 1.3);
        const n = this.noise(2.5); const lp = ctx.createBiquadFilter(); lp.frequency.setValueAtTime(1800, t + 1.25); lp.frequency.exponentialRampToValueAtTime(90, t + 3.2); const ng = ctx.createGain(); this.env(ng, t + 1.25, 0.005, 0.3, 1.8, 1.0); n.connect(lp); lp.connect(ng); ng.connect(bus); n.start(t + 1.25);
        const b = ctx.createOscillator(); b.frequency.setValueAtTime(70, t + 1.25); b.frequency.exponentialRampToValueAtTime(30, t + 2.6); const bg = ctx.createGain(); this.env(bg, t + 1.25, 0.005, 0.4, 1.2, 0.9); b.connect(bg); bg.connect(bus); b.start(t + 1.25); b.stop(t + 3); break; }
      case "guns": { for (let i = 0; i < 7; i++) { const s = t + i * 0.11 + (i > 3 ? 0.25 : 0); const n = this.noise(0.3); const lp = ctx.createBiquadFilter(); lp.frequency.value = 2200; const g = ctx.createGain(); this.env(g, s, 0.001, 0.02, 0.22, 0.9); n.connect(lp); lp.connect(g); g.connect(bus); n.start(s); const b = ctx.createOscillator(); b.frequency.setValueAtTime(160, s); b.frequency.exponentialRampToValueAtTime(50, s + 0.15); const bg = ctx.createGain(); this.env(bg, s, 0.001, 0.02, 0.15, 0.6); b.connect(bg); bg.connect(bus); b.start(s); b.stop(s + 0.2); } break; }
      case "crowd": { const n = this.noise(3.6); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 0.6; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.5); g.gain.setValueAtTime(0.5, t + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
        const am = ctx.createGain(); const lfo = ctx.createOscillator(); lfo.frequency.value = 7; const la = ctx.createGain(); la.gain.value = 0.3; lfo.connect(la); la.connect(am.gain); am.gain.value = 0.7; n.connect(bp); bp.connect(am); am.connect(g); g.connect(bus); n.start(t); lfo.start(t); lfo.stop(t + 3.6);
        for (let i = 0; i < 10; i++) { const s = t + 0.3 + Math.random() * 2.4; const o = ctx.createOscillator(); o.type = "triangle"; const f = 700 + Math.random() * 900; o.frequency.setValueAtTime(f, s); o.frequency.linearRampToValueAtTime(f * 1.25, s + 0.25); const og = ctx.createGain(); this.env(og, s, 0.03, 0.2, 0.2, 0.025); o.connect(og); og.connect(bus); o.start(s); o.stop(s + 0.5); } break; }
      case "waves": { const n = this.noise(5); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; const g = ctx.createGain(); g.gain.value = 0.0001;
        [0, 1.6, 3.1].forEach(s => { g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.55, t + s + 0.7); g.gain.exponentialRampToValueAtTime(0.02, t + s + 1.6); }); lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1800, t + 2.5); lp.frequency.linearRampToValueAtTime(600, t + 4.8);
        n.connect(lp); lp.connect(g); g.connect(bus); n.start(t); n.stop(t + 5); break; }
      case "riser": { const n = this.noise(4); const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.Q.value = 1.5; hp.frequency.setValueAtTime(200, t); hp.frequency.exponentialRampToValueAtTime(9000, t + 3.8); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 3.8); g.gain.linearRampToValueAtTime(0, t + 4); n.connect(hp); hp.connect(g); g.connect(bus); n.start(t);
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + 3.8); const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.08, t + 3.8); og.gain.linearRampToValueAtTime(0, t + 4); o.connect(og); og.connect(bus); o.start(t); o.stop(t + 4.1); break; }
      case "subdrop": { const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.8); const g = ctx.createGain(); this.env(g, t, 0.01, 0.6, 1.4, 1.0); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 2.2); break; }
      case "whistle": { [0, 0.35].forEach((s, i) => { const o = ctx.createOscillator(); o.frequency.value = 2900 + i * 120; const lfo = ctx.createOscillator(); lfo.frequency.value = 38; const la = ctx.createGain(); la.gain.value = 90; lfo.connect(la); la.connect(o.frequency); const g = ctx.createGain(); this.env(g, t + s, 0.01, i ? 0.5 : 0.22, 0.05, 0.16); o.connect(g); g.connect(bus); o.start(t + s); lfo.start(t + s); o.stop(t + s + 0.7); lfo.stop(t + s + 0.7); }); break; }
      case "tag": { DJVoice.say(); break; }
      case "ngoma": { [0, 0.25, 0.5, 0.625, 0.75].forEach((s, i) => { const o = ctx.createOscillator(); const f = i === 3 ? 160 : 110; o.frequency.setValueAtTime(f * 2.2, t + s); o.frequency.exponentialRampToValueAtTime(f, t + s + 0.06); const g = ctx.createGain(); this.env(g, t + s, 0.002, 0.04, 0.35, 0.9); o.connect(g); g.connect(bus); o.start(t + s); o.stop(t + s + 0.45);
          const n = this.noise(0.05); const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1500; const ng = ctx.createGain(); this.env(ng, t + s, 0.001, 0.005, 0.04, 0.25); n.connect(hp); hp.connect(ng); ng.connect(bus); n.start(t + s); }); break; }
      case "conga": { [[0, 330], [0.18, 330], [0.36, 250], [0.45, 330], [0.6, 250]].forEach(([s, f]) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.4, t + s); o.frequency.exponentialRampToValueAtTime(f, t + s + 0.03); const g = ctx.createGain(); this.env(g, t + s, 0.002, 0.02, 0.2, 0.55); o.connect(g); g.connect(bus); o.start(t + s); o.stop(t + s + 0.3); }); break; }
      case "clap": { [0, 0.5].forEach(s => { [0, 0.012, 0.024].forEach(d => { const n = this.noise(0.25); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 0.9; const g = ctx.createGain(); this.env(g, t + s + d, 0.001, 0.005, 0.18, 0.8); n.connect(bp); bp.connect(g); g.connect(bus); n.start(t + s + d); }); }); break; }
      case "piano": { [[0, [261.6, 329.6, 392]], [0.45, [220, 261.6, 329.6]], [0.9, [174.6, 220, 261.6]], [1.35, [196, 246.9, 293.7]]].forEach(([s, ch]) => ch.forEach(f => { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f; const g = ctx.createGain(); this.env(g, t + s, 0.005, 0.05, 0.7, 0.12); o.connect(g); g.connect(bus); o.start(t + s); o.stop(t + s + 0.85); })); break; }
      case "organ": { [[0, 261.6], [0, 329.6], [0, 392], [0.8, 293.7], [0.8, 349.2], [0.8, 440]].forEach(([s, f]) => { [1, 2, 3].forEach(h => { const o = ctx.createOscillator(); o.frequency.value = f * h; const g = ctx.createGain(); this.env(g, t + s, 0.03, 0.6, 0.15, 0.07 / h); o.connect(g); g.connect(bus); o.start(t + s); o.stop(t + s + 0.85); }); }); break; }
      case "guitar": { [329.6, 246.9, 196, 146.8, 196, 246.9].forEach((f, i) => this.pluck(f, t + i * 0.14, bus)); break; }
      case "sax": { [[0, 392, 0.3], [0.32, 440, 0.2], [0.55, 466.2, 0.25], [0.83, 440, 0.6]].forEach(([s, f, d]) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f * 0.97, t + s); o.frequency.linearRampToValueAtTime(f, t + s + 0.05); const vib = ctx.createOscillator(); vib.frequency.value = 5.5; const va = ctx.createGain(); va.gain.value = f * 0.012; vib.connect(va); va.connect(o.frequency);
          const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 3; bp.Q.value = 1.2; const lp = ctx.createBiquadFilter(); lp.frequency.value = 3200; const g = ctx.createGain(); this.env(g, t + s, 0.04, d, 0.12, 0.35); o.connect(bp); bp.connect(lp); lp.connect(g); g.connect(bus); o.start(t + s); vib.start(t + s); o.stop(t + s + d + 0.2); vib.stop(t + s + d + 0.2); }); break; }
      default: { const u = UserSounds.buf[k]; if (u) { const s = ctx.createBufferSource(); s.buffer = u; s.connect(bus); s.start(t); } }
    }
  },
  pluck(f, t, out) { const ctx = Engine.ctx, sr = ctx.sampleRate, N = Math.floor(sr / f), len = Math.floor(sr * 1.2), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1; for (let i = N; i < len; i++) d[i] = 0.996 * 0.5 * (d[i - N] + d[i - N + 1]); const s = ctx.createBufferSource(); s.buffer = b; const g = ctx.createGain(); g.gain.value = 0.4; s.connect(g); g.connect(out); s.start(t); }
};

// ======================================================================= MASSAI VOICES (ident drops) + WAR / ACTION clips (from MASSAI MIX DJ PLAYER)
const VOICES = [["massai_mix_deep", "MASSAI MIX (DEEP)"], ["massai_music_mix", "MASSAI MUSIC MIX"], ["massai_mix_echo", "MASSAI MIX (ECHO)"], ["hii_ni_massai_mix", "HII NI MASSAI MIX"], ["dj_massai_in_mix", "DJ MASSAI IN THE MIX"], ["massai_robot", "MASSAI ROBOT"], ["massai_monster", "MASSAI! (MONSTER)"], ["haters_perfect", "HATERS MAKE US PERFECT"], ["dj_massai_singeli", "DJ MASSAI (SINGELI)"]];
const LADY = [["lady_massai", "MMM… MASSAI MIX"], ["lady_baby", "OOH BABY… MASSAI MIX"], ["lady_love", "HII NI MASSAI MIX, MPENZI"], ["lady_karibu", "KARIBU MPENZI… DJ MASSAI"]];
const WAR = [["helicopter", "HELIKOPTA", "HELICOPTER"], ["radio_massai", "RADIO: MASSAI IN THE MIX", "RADIO: MASSAI IN THE MIX"], ["mayday", "MAYDAY MAYDAY", "MAYDAY MAYDAY"], ["gogogo", "GO! GO! GO!", "GO! GO! GO!"], ["attack_cloud", "ATTACK THE CLOUD", "ATTACK THE CLOUD"], ["running", "WATU WANAKIMBIA", "PEOPLE RUNNING"], ["gunshot", "RISASI MOJA", "SINGLE SHOT"], ["gun_burst", "RISASI MFULULIZO", "GUN BURST"], ["explosion", "MLIPUKO", "EXPLOSION"], ["war_scene", "VITA KAMILI", "FULL WAR SCENE"]];
const Clips = {
  cache: {},
  async get(url) { if (this.cache[url]) return this.cache[url]; const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await Engine.ctx.decodeAudioData(await r.arrayBuffer()); return (this.cache[url] = b); },
  play(buf, bus, duck) { const ctx = Engine.ctx, s = ctx.createBufferSource(); s.buffer = buf; s.connect(bus || Engine.dropBus); s.start(); if (duck) Engine.duckFor(buf.duration); return s; },
  async drop(id, speed) { Engine.init(); id = id || LS.mx_drop || "massai_mix_deep";
    if (id === "random") { const all = VOICES.concat(LADY).map(v => v[0]).filter(v => !hiddenSfx.includes(v)); id = all[Math.floor(Math.random() * all.length)]; }
    if (UserSounds.buf[id]) return this.play(UserSounds.buf[id], Engine.dropBus, true);
    try { this.play(await this.get("assets/voices/" + id + "_" + (speed || LS.mx_dropspeed || "n") + ".mp3"), Engine.dropBus, true); } catch (e) { toast("⚠ " + id); } },
  async war(id) { Engine.init(); try { this.play(await this.get("assets/fx/" + id + ".mp3"), Engine.fxBus, /radio|mayday|gogogo|attack/.test(id)); } catch (e) { toast("⚠ " + id); } }
};
const DJVoice = { say() { const own = UserSounds.buf.__tag; if (own && LS.mx_drop === "__tag") return Clips.play(own, Engine.dropBus, true); Clips.drop(); } };

// user sound bank (uploaded / recorded), decoded on demand
const UserSounds = { buf: {}, async load(list) { for (const s of list) { if (this.buf[s.id]) continue; try { const b = await DB.blob(s.id); if (b) this.buf[s.id] = await Engine.ctx.decodeAudioData(await b.arrayBuffer()); } catch (e) {} } } };

// ======================================================================= DEMO BEATS (original, generated)
const Demos = [
  { id: "demo_singeli", title: "Singeli Fire", artist: "MASSAI MIX (Demo)", bpm: 168, style: "singeli" },
  { id: "demo_bongo", title: "Bongo Vibe", artist: "MASSAI MIX (Demo)", bpm: 104, style: "afro" },
  { id: "demo_amapiano", title: "Amapiano Usiku", artist: "MASSAI MIX (Demo)", bpm: 112, style: "piano" },
  { id: "demo_house", title: "Haters Make Us Perfect", artist: "MASSAI MIX (Demo)", bpm: 124, style: "house" }
];
// demo songs are pre-made files in assets/demos (original beats made for MASSAI MIX)

// ======================================================================= INSTRUMENTS that follow the playing song (BPM + beat)
const INST_LOOPS = [
  ["ngoma", ["Ngoma", "Drums"], "#b45309"], ["konga", ["Konga", "Congas"], "#d97706"], ["shaker", ["Manyanga", "Shaker"], "#a3a3a3"], ["makofi", ["Makofi", "Claps"], "#fb7185"],
  ["kinanda", ["Kinanda", "Keyboard"], "#f8fafc"], ["ogani", ["Ogani", "Organ"], "#c084fc"], ["gitaa", ["Gitaa", "Guitar"], "#fbbf24"], ["sax", ["Saksafoni", "Saxophone"], "#eab308"], ["bass", ["Bezi", "Bass"], "#6366f1"]
];
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const Inst = {
  on: new Set(), singeli: false, _t: null, _last: -1, _src: null,
  toggle(k) { Engine.init(); this.on.has(k) ? this.on.delete(k) : this.on.add(k); this.run(); return this.on.has(k); },
  run() { if ((this.on.size || this.singeli) && !this._t) this._t = setInterval(() => this.tick(), 25); if (!this.on.size && !this.singeli && this._t) { clearInterval(this._t); this._t = null; } },
  clock() { // which deck leads: the playing one (if two, the louder side of the crossfader)
    const ds = Engine.decks.filter(d => d.playing && d.bpm && !d._touch); let d = ds[0];
    if (ds.length > 1) d = ds.sort((a, b) => b.xfGain.gain.value * b.fader.gain.value - a.xfGain.gain.value * a.fader.gain.value)[0];
    if (d) { const bl = 60 / d.bpm; return { beat: (d.pos() - d.first) / bl, spb: bl / d.speed, deck: d, bpm: d.curBpm }; }
    const bpm = +(LS.mx_instbpm || 120), spb = 60 / bpm; if (!this._free) this._free = Engine.ctx.currentTime; return { beat: (Engine.ctx.currentTime - this._free) / spb, spb, deck: null, bpm };
  },
  tick() {
    const ctx = Engine.ctx; if (!ctx) return; const c = this.clock(); if (c.deck !== this._src) { this._src = c.deck; this._last = Math.floor(c.beat * 4); }
    const ahead = 0.12; let step = Math.floor(c.beat * 4) + 1;
    if (step < this._last - 8 || step > this._last + 64) this._last = step - 1;   // seek / jump
    while (true) { const when = ctx.currentTime + (step / 4 - c.beat) * c.spb; if (when > ctx.currentTime + ahead) break; if (step > this._last) { this._last = step; this.play(step, Math.max(ctx.currentTime, when), c.spb); } step++; }
  },
  scale() { const root = 48 + (+(LS.mx_key != null ? LS.mx_key : 9)); const minor = (LS.mx_scale || "min") === "min"; return { root, steps: minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], chords: minor ? [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 10, 14]] : [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]] }; },
  hz: m => 440 * Math.pow(2, (m - 69) / 12),
  play(step, t, spb) {
    const q = ((step % 16) + 16) % 16, bar = Math.floor(step / 16), sc = this.scale(), ch = sc.chords[((bar % 4) + 4) % 4], out = Engine.instBus, S = SFX, ctx = Engine.ctx;
    const kick = (v = 1) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.1); const g = ctx.createGain(); S.env(g, t, 0.002, 0.03, 0.22, v); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3); };
    const noise = (f, d, v, type = "highpass") => { const n = S.noise(d + 0.02); const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ctx.createGain(); S.env(g, t, 0.001, 0.005, d, v); n.connect(fl); fl.connect(g); g.connect(out); n.start(t); };
    const tone = (m, d, type, v, cut = 3000) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = this.hz(m); const lp = ctx.createBiquadFilter(); lp.frequency.value = cut; const g = ctx.createGain(); S.env(g, t, 0.01, d * 0.6, d * 0.4, v); o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); };
    const drum = (f, v, d = 0.25) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); const g = ctx.createGain(); S.env(g, t, 0.002, 0.02, d, v); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); };
    const on = k => this.on.has(k);
    if (on("ngoma")) { if (q === 0 || q === 8) kick(0.8); if ([3, 6, 11, 14].includes(q)) drum(110, 0.5); if (q === 10) drum(160, 0.45); }
    if (on("konga")) { if ([2, 5, 7, 10, 13, 15].includes(q)) drum(q % 2 ? 330 : 250, 0.35, 0.18); }
    if (on("shaker")) noise(7000, q % 2 ? 0.03 : 0.05, q % 4 === 2 ? 0.16 : 0.08);
    if (on("makofi") && (q === 4 || q === 12)) { [0, 0.01, 0.022].forEach(d => { const n = S.noise(0.2); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1500; const g = ctx.createGain(); S.env(g, t + d, 0.001, 0.005, 0.15, 0.6); n.connect(bp); bp.connect(g); g.connect(out); n.start(t + d); }); }
    if (on("kinanda") && [2, 6, 10, 14].includes(q)) ch.forEach(i => tone(sc.root + 12 + i, spb * 0.45, "triangle", 0.07, 4000));
    if (on("ogani") && q === 0) ch.forEach(i => [1, 2].forEach(h => tone(sc.root + 12 * h + i, spb * 3.8, "sine", 0.05 / h)));
    if (on("gitaa") && q % 2 === 0) { const n = ch[(q / 2) % 3] + (q % 8 === 6 ? 12 : 0); S.pluck(this.hz(sc.root + 12 + n), t, out); }
    if (on("sax") && bar % 2 === 0 && [0, 3, 6, 8, 12].includes(q)) { const m = sc.root + 24 + sc.steps[[0, 2, 3, 1, 4][[0, 3, 6, 8, 12].indexOf(q)]]; const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = this.hz(m); const v = ctx.createOscillator(); v.frequency.value = 5.5; const va = ctx.createGain(); va.gain.value = 4; v.connect(va); va.connect(o.frequency); const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = this.hz(m) * 3; const g = ctx.createGain(); const d = spb * (q === 12 ? 1.6 : 0.7); S.env(g, t, 0.03, d * 0.7, d * 0.3, 0.22); o.connect(bp); bp.connect(g); g.connect(out); o.start(t); v.start(t); o.stop(t + d + 0.1); v.stop(t + d + 0.1); }
    if (on("bass") && [0, 3, 6, 10, 12].includes(q)) tone(sc.root - 12 + ch[0], spb * 0.4, "sawtooth", 0.16, 500);
    if (this.singeli) { // singeli: fast snare/hat rolls locked to the beat
      if (q % 4 === 0) kick(0.7); noise(8000, 0.025, q % 2 ? 0.07 : 0.12); if ([4, 12].includes(q)) noise(1800, 0.12, 0.42, "bandpass"); if ([7, 10, 15].includes(q)) noise(2200, 0.06, 0.22, "bandpass"); if ([2, 6, 9, 13].includes(q)) drum(260, 0.3, 0.12);
    }
  }
};
