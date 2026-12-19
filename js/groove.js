// MASSAI GROOVE - midundo ya mitindo mbalimbali inayofuata wimbo unaocheza (au inajitegemea)
// MASSAI MIX - DJ PLAYER | Edwin Brown Massai (c) 2026. HATERS MAKE US PERFECT
"use strict";

// ---------------------------------------------------------------- key of a song (Krumhansl-Schmuckler on a light chroma)
Analyze.key = function (buf) {
  const sr = buf.sampleRate, a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, L = a.length;
  const N = 4096, dec = 4, fs = sr / dec, frames = 24, chroma = new Float64Array(12), x = new Float32Array(N), win = new Float32Array(N);
  for (let n = 0; n < N; n++) win[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1));
  const co = []; for (let m = 40; m < 84; m++) co.push([m % 12, 2 * Math.cos(2 * Math.PI * (440 * Math.pow(2, (m - 69) / 12)) / fs)]);
  for (let f = 0; f < frames; f++) {
    const st = Math.floor(L * (0.08 + 0.84 * f / frames)); if (st + N * dec >= L) break;
    for (let n = 0; n < N; n++) { const i = st + n * dec; x[n] = (a[i] + b[i]) * win[n]; }
    for (const [pc, c] of co) { let s1 = 0, s2 = 0; for (let n = 0; n < N; n++) { const s0 = x[n] + c * s1 - s2; s2 = s1; s1 = s0; } chroma[pc] += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)); }
  }
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const corr = (p, r) => { let mx = 0, mp = 0; for (let i = 0; i < 12; i++) { mx += chroma[i]; mp += p[i]; } mx /= 12; mp /= 12; let n = 0, dx = 0, dp = 0; for (let i = 0; i < 12; i++) { const u = chroma[(i + r) % 12] - mx, v = p[i] - mp; n += u * v; dx += u * u; dp += v * v; } return n / Math.sqrt(dx * dp || 1); };
  let best = { k: 9, m: "min", c: -2 }; for (let r = 0; r < 12; r++) { const c1 = corr(MAJ, r), c2 = corr(MIN, r); if (c1 > best.c) best = { k: r, m: "maj", c: c1 }; if (c2 > best.c) best = { k: r, m: "min", c: c2 }; }
  return best;
};

// ---------------------------------------------------------------- styles
// patterns: 16 (one bar) or 32 (two bars) characters  . none  - ghost  o soft  x hit  X accent
const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], pent: [0, 2, 4, 7, 9], pentm: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], bhairavi: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
const GSTYLES = [
  { id: "singeli", n: ["SINGELI", "SINGELI"], e: "🔥", c: "#ff2d46", bpm: 152, mode: "min", lscale: "pentm", ph: 1, prog: [0, 0, 5, 6], fill: "roll",
    kit: { k: "four", s: "snare" }, drums: { k: "x...x...x...x...", s: "....x..x..x.x..x", h: "xoxoxoxoxoxoxoxo", cl: "....x.......x..." },
    perc: { tom: "..o..o....o..o.o", sh: "-x-x-x-x-x-x-x-x" },
    bass: { v: "synth", p: "x..x..x.x..x..x.", n: [0, 0, 0, 7, 0, 0, 10] },
    chords: { v: "synth", p: "x.....x...x.....", d: 2 },
    lead: { v: "synth", ph: [[0, 4, 2], [3, 3, 1], [4, 2, 2], [6, 0, 2], [8, 2, 1], [10, 3, 2], [12, 4, 3], [16, 5, 2], [19, 4, 1], [20, 3, 2], [22, 2, 2], [24, 0, 4]] } },
  { id: "rhumba", n: ["RHUMBA / BOLINGO", "RHUMBA / BOLINGO"], e: "💃", c: "#f59e0b", bpm: 100, mode: "maj", lscale: "maj", ph: 1, prog: [0, 3, 4, 3], fill: "snare",
    kit: { k: "soft", s: "rim" }, drums: { k: "x.......x..x....", s: "....x.......x...", h: "x.o.x.o.x.o.x.o." },
    perc: { cgh: "..x..x.x..x..x.x", cgl: "x.......x......o", sh: "o-o-o-o-o-o-o-o-" },
    bass: { v: "walk", p: "x..x..x.x..x..x.", n: [0, 0, 4, 7, 0, 7, 5] },
    arp: { v: "guitar", p: "x.x.x.x.x.x.x.x.", seq: [0, 1, 2, 3, 2, 1, 2, 1], oct: 12 },
    arp2: { v: "seben", p: "..x.x..x..x.x..x", seq: [2, 3, 4, 3, 2, 4], oct: 24 },
    chords: { v: "pad", p: "x...............", d: 16 } },
  { id: "soukous", n: ["SOUKOUS / SEBEN", "SOUKOUS / SEBEN"], e: "🎸", c: "#fbbf24", bpm: 138, mode: "maj", lscale: "maj", ph: 0, prog: [0, 3, 4, 3], fill: "snare",
    kit: { k: "four", s: "snare" }, drums: { k: "x...x...x...x...", s: "....x..o....x.oo", h: "xoxoxoxoxoxoxoxo", oh: "..o...o...o...o." },
    perc: { cgh: "x.x..x.xx.x..x.x", cow: "x..x..x...x.x..." },
    bass: { v: "walk", p: "x.xx.x.xx.xx.x.x", n: [0, 0, 7, 12, 0, 7, 5, 7] },
    arp: { v: "seben", p: "xxxxxxxxxxxxxxxx", seq: [0, 2, 1, 2, 3, 2, 1, 2], oct: 24 },
    arp2: { v: "guitar", p: "x.x.x.x.x.x.x.x.", seq: [0, 1, 0, 2], oct: 12 } },
  { id: "amapiano", n: ["AMAPIANO", "AMAPIANO"], e: "🎹", c: "#22d3ee", bpm: 113, mode: "min", lscale: "dorian", ph: 1, prog: [0, 3, 0, 4], ext: 1, fill: "snare",
    kit: { k: "deep", s: "rim" }, drums: { k: "x...x...x...x...", s: "....x..x..x.x...", oh: "..o...o...o...o." },
    perc: { sh: "oxoxoxoxoxoxoxox", cl: "....x.......x..." },
    bass: { v: "log", p: "x..x..x...x.x...", n: [0, 0, 7, 0, 10, 12, 7] },
    chords: { v: "epiano", p: "x.....x...x.....", d: 4 },
    lead: { v: "flute", every: 8, ph: [[0, 4, 4], [6, 3, 2], [8, 2, 6], [16, 4, 2], [18, 5, 2], [20, 4, 4], [26, 2, 6]] } },
  { id: "kwaito", n: ["KWAITO", "KWAITO"], e: "🕺", c: "#a3e635", bpm: 110, mode: "min", lscale: "pentm", ph: 0, prog: [0, 0, 3, 4], fill: "snare",
    kit: { k: "four", s: "clap" }, drums: { k: "x...x...x...x...", s: "....x.......x...", oh: "..x...x...x...x.", h: "x.o.x.o.x.o.x.o." },
    perc: { sh: "-o-o-o-o-o-o-o-o" },
    bass: { v: "synth", p: "x..x..x.x...x..x", n: [0, 0, 0, 10, 0, 7] },
    chords: { v: "pad", p: "x.......x.......", d: 8 },
    lead: { v: "synth", every: 4, ph: [[0, 2, 2], [4, 2, 2], [6, 3, 2], [8, 4, 4], [16, 2, 2], [20, 1, 2], [22, 0, 6]] } },
  { id: "bongo", n: ["BONGO FLEVA", "BONGO FLAVA"], e: "🇹🇿", c: "#10b981", bpm: 96, mode: null, lscale: "pent", ph: 1, prog: [0, 5, 3, 4], fill: "snare",
    kit: { k: "soft", s: "clap" }, drums: { k: "x......x..x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
    perc: { rim: "..x..x....x..x..", sh: "-o-o-o-o-o-o-o-o", cgh: "......x.......x." },
    bass: { v: "sub", p: "x.....x...x..x..", n: [0, 0, 7, 5] },
    arp: { v: "guitar", p: "x.x..x.x..x.x..x", seq: [0, 2, 1, 2, 3, 2], oct: 12 },
    chords: { v: "piano", p: "x.......x.......", d: 6 },
    lead: { v: "flute", every: 8, ph: [[0, 2, 2], [2, 3, 2], [4, 4, 4], [10, 3, 2], [12, 2, 4], [16, 1, 2], [18, 2, 2], [20, 0, 8]] } },
  { id: "afro", n: ["AFROBEATS", "AFROBEATS"], e: "🌍", c: "#f97316", bpm: 104, mode: null, lscale: "pentm", ph: 1, prog: [0, 5, 3, 4], fill: "snare",
    kit: { k: "soft", s: "rim" }, drums: { k: "x..x....x..x....", s: "....x..x....x...", h: "x.x.x.x.x.x.x.x." },
    perc: { sh: "x.xxx.xxx.xxx.xx", cgh: "..x.x..x..x.x..x", cgl: "x.......x.....o.", cow: "x.....x.....x..." },
    bass: { v: "sub", p: "x...x..x..x.x...", n: [0, 0, 7, 5, 3] },
    arp: { v: "seben", p: "x.xx.x.xx.xx.x.x", seq: [0, 2, 1, 3, 2, 1], oct: 12 },
    chords: { v: "epiano", p: "x.......x.......", d: 8 } },
  { id: "hiphop", n: ["HIP HOP YA ZAMANI", "OLD SCHOOL HIP HOP"], e: "🎤", c: "#a855f7", bpm: 90, sw: 0.2, mode: "min", lscale: "pentm", ph: 1, prog: [0, 0, 5, 4], ext: 1, fill: "toms",
    kit: { k: "boom", s: "snare" }, drums: { k: "x.....x.x.....x.", s: "....x.......x...", h: "x.x.x.xXx.x.x.x.", oh: "..............o." },
    bass: { v: "808", p: "x.....x.x.......", n: [0, 0, -2] },
    chords: { v: "piano", p: "x.......x.......", d: 8 },
    lead: { v: "brass", every: 4, ph: [[0, 2, 1], [2, 2, 1], [3, 3, 2], [8, 0, 3], [16, 2, 1], [18, 2, 1], [19, 4, 2], [24, 3, 3]] } },
  { id: "rnb", n: ["RnB / SLOW JAM", "RnB / SLOW JAM"], e: "💜", c: "#ec4899", bpm: 70, mode: null, lscale: "pentm", ph: 0, prog: [5, 3, 0, 4], ext: 1, fill: "snare",
    kit: { k: "soft", s: "clap" }, drums: { k: "x......x..x.....", s: "....x.......x...", h: "xoxoxoxoxoxxxoxo" },
    bass: { v: "sub", p: "x.....x...x.....", n: [0, 0, 7] },
    chords: { v: "epiano", p: "x.......x.......", d: 8 }, pad: { v: "pad", p: "x...............", d: 16 },
    lead: { v: "sax", every: 8, ph: [[0, 4, 3], [4, 3, 1], [5, 2, 3], [8, 0, 6], [16, 2, 2], [18, 3, 2], [20, 4, 2], [22, 5, 4], [28, 4, 4]] } },
  { id: "soul", n: ["SOUL / BLUES / JAZZ", "SOUL / BLUES / JAZZ"], e: "🎷", c: "#eab308", bpm: 88, sw: 0.33, mode: "maj", lscale: "blues", ph: 0, prog: [0, 3, 0, 4], q: "dom7", fill: "snare",
    kit: { k: "soft", s: "brush" }, drums: { k: "x.......x.......", s: "....x.......x...", ride: "x..xx..xx..xx..x" },
    bass: { v: "walk", p: "x...x...x...x...", walk: 1 },
    chords: { v: "organ", p: "x..x....x..x....", d: 2 },
    lead: { v: "sax", every: 4, ph: [[0, 0, 2], [2, 1, 1], [3, 2, 1], [4, 3, 3], [8, 4, 2], [10, 3, 2], [12, 1, 4], [16, 5, 3], [20, 4, 2], [22, 2, 2], [24, 0, 6]] } },
  { id: "disco", n: ["DISCO / FUNK / POP 70-80", "DISCO / FUNK / POP 70-80"], e: "🪩", c: "#f472b6", bpm: 120, mode: null, lscale: "pentm", ph: 1, prog: [0, 3, 0, 4], fill: "snare",
    kit: { k: "four", s: "clap" }, drums: { k: "x...x...x...x...", s: "....x.......x...", h: "x.x.x.x.x.x.x.x.", oh: "..o...o...o...o." },
    perc: { tamb: "-x-x-x-x-x-x-x-x" },
    bass: { v: "synth", p: "x.x.x.x.x.x.x.x.", n: [0, 12, 0, 12, 0, 12, 7, 12] },
    chords: { v: "strings", p: "x.....x.....x...", d: 2 },
    arp: { v: "skank", p: "-x-x-x-x-x-x-x-x", seq: [0, 1, 2, 1], oct: 12 },
    lead: { v: "brass", every: 8, ph: [[0, 4, 1], [2, 4, 1], [4, 3, 2], [8, 2, 1], [10, 0, 4], [16, 4, 1], [18, 4, 1], [20, 5, 2], [24, 4, 6]] } },
  { id: "pop80", n: ["POP & BALLAD 80s", "80s POP & BALLAD"], e: "🎙", c: "#60a5fa", bpm: 92, mode: "maj", lscale: "pent", ph: 0, prog: [0, 5, 3, 4], ext: 1, fill: "toms",
    kit: { k: "boom", s: "gated" }, drums: { k: "x.......x.x.....", s: "....x.......x...", h: "x.x.x.x.x.x.x.x." },
    bass: { v: "synth", p: "x.......x...x...", n: [0, 0, 7] },
    chords: { v: "epiano", p: "x.......x.......", d: 8 }, pad: { v: "pad", p: "x...............", d: 16 },
    lead: { v: "brass", every: 8, ph: [[0, 2, 2], [2, 3, 2], [4, 4, 6], [12, 3, 2], [14, 2, 2], [16, 1, 4], [20, 2, 2], [22, 0, 8]] } },
  { id: "reggae", n: ["REGGAE (ROOTS)", "ROOTS REGGAE"], e: "🦁", c: "#16a34a", bpm: 76, sw: 0.25, mode: "min", lscale: "pentm", ph: 1, prog: [0, 3, 0, 4], fill: "snare",
    kit: { k: "soft", s: "rim" }, drums: { k: "........x.......", s: "........x.......", h: "x.x.x.x.x.x.x.x." },
    bass: { v: "deep", p: "..x.x.x.....x.x.", n: [0, 3, 7, 5, 3, 0] },
    arp: { v: "skank", p: "....x.......x...", seq: [-1], oct: 12 },
    chords: { v: "organ", p: ".x.x.x.x.x.x.x.x", d: 1 } },
  { id: "country", n: ["COUNTRY", "COUNTRY"], e: "🤠", c: "#d97706", bpm: 112, mode: "maj", lscale: "pent", ph: 0, prog: [0, 3, 4, 0], fill: "snare",
    kit: { k: "soft", s: "brush" }, drums: { k: "x.......x.......", s: "xoxoXoxoxoxoXoxo" },
    bass: { v: "walk", p: "x.......x.......", n: [0, 7] },
    arp: { v: "banjo", p: "xxxxxxxxxxxxxxxx", seq: [0, 1, 2, 4, 0, 2, 1, 4], oct: 12 },
    chords: { v: "strum", p: "....x.......x...", d: 2 } },
  { id: "chinese", n: ["ASILI YA KICHINA", "CHINESE FOLK"], e: "🏮", c: "#ef4444", bpm: 84, mode: "maj", lscale: "pent", ph: 1, prog: [0, 0, 5, 4], fill: "none",
    kit: { k: "soft", s: "rim" }, drums: { k: "x.......x..x....", s: "" },
    perc: { wb: "..x...x...x...x.", tom: "x.........o.o...", gong: "x..............................." },
    bass: { v: "deep", p: "x.......x.......", n: [0, 7] },
    arp: { v: "guzheng", p: "x.x.x.x.xxxxx.x.", scale: 1, seq: [0, 1, 2, 3, 4, 5, 6, 5, 4, 3], oct: 12 },
    chords: { v: "strings", p: "x...............", d: 16 },
    lead: { v: "dizi", every: 4, ph: [[0, 4, 4], [4, 5, 2], [6, 4, 2], [8, 3, 4], [12, 2, 4], [16, 1, 2], [18, 2, 2], [20, 3, 2], [22, 2, 2], [24, 0, 8]] } },
  { id: "bollywood", n: ["BOLLYWOOD RETRO", "RETRO BOLLYWOOD"], e: "🪔", c: "#fb923c", bpm: 112, mode: "min", lscale: "bhairavi", ph: 1, prog: [0, 5, 6, 0], fill: "tabla",
    kit: { k: "soft", s: "clap" }, drums: { k: "x.......x.......", s: "....x.......x..." },
    perc: { tabla: "D.g.n.t.n.k.D.n.", dhol: "x..x..x.x..x..x." },
    bass: { v: "synth", p: "x..x..x.x..x..x.", n: [0, 0, 7, 0, 12, 7] },
    chords: { v: "harmonium", p: "x.......x.......", d: 7 }, pad: { v: "strings", p: "x.......x.......", d: 8 },
    lead: { v: "sitar", every: 4, ph: [[0, 0, 2], [2, 1, 1], [3, 2, 1], [4, 3, 2], [6, 4, 2], [8, 3, 2], [10, 2, 2], [12, 1, 4], [16, 4, 2], [18, 5, 2], [20, 4, 2], [22, 3, 2], [24, 2, 2], [26, 1, 2], [28, 0, 4]] } },
  { id: "bolly90", n: ["BOLLYWOOD YA MAHABA 90s", "90s ROMANTIC BOLLYWOOD"], e: "🌹", c: "#fda4af", bpm: 78, sw: 0.15, mode: "maj", lscale: "maj", ph: 0, prog: [0, 5, 3, 4], ext: 1, fill: "tabla",
    kit: { k: "soft", s: "rim" }, drums: { k: "x.......x.......", s: "" },
    perc: { tabla: "D..n.tD..n.tD.n.", sh: "-o-o-o-o-o-o-o-o" },
    bass: { v: "sub", p: "x.......x.......", n: [0, 7] },
    arp: { v: "piano", p: "x.x.x.x.x.x.x.x.", seq: [0, 1, 2, 3, 2, 1, 2, 1], oct: 12 },
    chords: { v: "strings", p: "x.......x.......", d: 8 },
    lead: { v: "flute", every: 4, ph: [[0, 2, 3], [3, 3, 1], [4, 4, 4], [8, 5, 2], [10, 4, 2], [12, 3, 4], [16, 2, 2], [18, 1, 2], [20, 2, 4], [24, 0, 8]] } }
];
const GV_LAYERS = [["drums", ["NGOMA", "DRUMS"]], ["perc", ["PERCUSSION", "PERCUSSION"]], ["bass", ["BEZI", "BASS"]], ["chords", ["CHORDS", "CHORDS"]], ["arp", ["GITAA / NYUZI", "GUITAR / STRINGS"]], ["lead", ["MELODI", "MELODY"]]];
const GV_FUSIONS = [["singeli", "chinese", "Singeli × Kichina"], ["singeli", "bollywood", "Singeli × Bollywood"], ["singeli", "rhumba", "Singeli × Rhumba"], ["singeli", "soul", "Singeli × Soul Sax"], ["singeli", "amapiano", "Singeli × Amapiano"], ["singeli", "reggae", "Singeli × Reggae"], ["amapiano", "bollywood", "Amapiano × Bollywood"], ["hiphop", "chinese", "Hip Hop × Kichina"]];

// ---------------------------------------------------------------- voices (Web Audio)
const GVo = {
  ctx: null, nb: null, ks: new Map(),
  setup() {
    const c = Engine.ctx; if (this.ctx === c) return; this.ctx = c; this.ks.clear(); this.nb = null;
    this.out = c.createGain(); this.out.gain.value = 0.55; this.out.connect(Engine.instBus);
    this.bus = {}; const lv = { drums: 0.95, perc: 0.6, bass: 0.85, chords: 0.36, arp: 0.38, lead: 0.42, pad: 0.22 };
    for (const k in lv) { const g = c.createGain(); g.gain.value = lv[k]; g.connect(this.out); this.bus[k] = g; }
    this.drive = c.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } this.drive.curve = cv; this.drive.connect(this.bus.bass);
    this.verb = null; this.send = null;
    if (!IS_PHONE()) { this.verb = c.createConvolver(); const sr = c.sampleRate, len = Math.floor(sr * 1.8), ir = c.createBuffer(2, len, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); } this.verb.buffer = ir; this.send = c.createGain(); this.send.gain.value = 0.22; this.send.connect(this.verb); this.verb.connect(this.out); }
  },
  noiseBuf() { if (!this.nb) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b; } return this.nb; },
  hz: m => 440 * Math.pow(2, (m - 69) / 12),
  env(p, t, a, h, r, v) { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); if (h > 0) p.setValueAtTime(Math.max(0.0002, v), t + a + h); p.exponentialRampToValueAtTime(0.0001, t + a + h + r); },
  noise(t, dur, f, type, q, v, out, a = 0.001, h = 0) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf(); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); this.env(g.gain, t, a, h, dur, v); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + a + h + dur + 0.05); },
  tone(t, type, f0, f1, sw, a, h, r, v, out, lp) { const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sw); const g = c.createGain(); this.env(g.gain, t, a, h, r, v); let n = o; if (lp) { const f = c.createBiquadFilter(); f.frequency.value = lp; o.connect(f); n = f; } n.connect(g); g.connect(out); o.start(t); o.stop(t + a + h + r + 0.05); return o; },
  // ---- drums
  kick(t, v, kind) { const o = this.bus.drums;
    if (kind === "808") { this.tone(t, "sine", 70, 40, 0.12, 0.002, 0.05, 0.7, v * 0.75, o); }
    else if (kind === "boom") { this.tone(t, "sine", 115, 44, 0.07, 0.002, 0.03, 0.42, v * 0.82, o); this.noise(t, 0.012, 3000, "lowpass", 0.7, v * 0.25, o); }
    else if (kind === "deep") { this.tone(t, "sine", 95, 46, 0.09, 0.002, 0.02, 0.36, v * 0.85, o); }
    else { this.tone(t, "sine", 130, 48, 0.07, 0.002, 0.02, 0.28, v * (kind === "soft" ? 0.75 : 0.95), o); this.noise(t, 0.006, 4000, "lowpass", 0.7, v * 0.2, o); } },
  snare(t, v, kind) { const o = this.bus.drums;
    if (kind === "rim") { this.tone(t, "square", 1700, 0, 0, 0.001, 0, 0.03, v * 0.18, o, 4000); this.noise(t, 0.025, 2500, "bandpass", 2, v * 0.35, o); }
    else if (kind === "brush") { this.noise(t, 0.16, 3500, "highpass", 0.6, v * 0.22, o, 0.015); }
    else if (kind === "clap") { [0, 0.011, 0.023].forEach(d => this.noise(t + d, 0.03, 1500, "bandpass", 1.2, v * 0.5, o)); this.noise(t + 0.03, 0.14, 1400, "bandpass", 1, v * 0.35, o); }
    else if (kind === "gated") { this.noise(t, 0.04, 5500, "lowpass", 0.5, v * 0.38, o, 0.001, 0.2); this.tone(t, "triangle", 200, 170, 0.05, 0.001, 0.18, 0.04, v * 0.4, o); }
    else { this.noise(t, 0.16, 1900, "bandpass", 0.6, v * 0.5, o); this.tone(t, "triangle", 195, 165, 0.05, 0.001, 0.01, 0.08, v * 0.35, o); } },
  hat(t, v, open) { this.noise(t, open ? 0.26 : 0.035, 7600, "highpass", 0.8, v * (open ? 0.16 : 0.2), this.bus.drums); },
  ride(t, v) { if (IS_PHONE()) return this.hat(t, v * 1.2, false); const c = this.ctx, g = c.createGain(), hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5500; this.env(g.gain, t, 0.001, 0, 0.55, v * 0.05); hp.connect(g); g.connect(this.bus.drums);
    [2, 3, 4.16, 5.43, 6.79, 8.21].forEach(r => { const o = c.createOscillator(); o.type = "square"; o.frequency.value = 310 * r; o.connect(hp); o.start(t); o.stop(t + 0.6); }); },
  tom(t, v, f) { this.tone(t, "sine", f * 1.6, f, 0.06, 0.002, 0.02, 0.3, v * 0.6, this.bus.perc); },
  conga(t, v, f) { this.tone(t, "sine", f * 1.5, f, 0.03, 0.002, 0.01, 0.2, v * 0.55, this.bus.perc); this.noise(t, 0.01, 2000, "bandpass", 1, v * 0.2, this.bus.perc); },
  shaker(t, v) { this.noise(t, 0.05, 6500, "bandpass", 1.2, v * 0.22, this.bus.perc, 0.01); },
  tamb(t, v) { this.noise(t, 0.08, 9000, "bandpass", 2, v * 0.2, this.bus.perc, 0.003); },
  cow(t, v) { [540, 800].forEach(f => this.tone(t, "square", f, 0, 0, 0.001, 0.02, 0.2, v * 0.05, this.bus.perc, 2500)); },
  wood(t, v) { this.tone(t, "sine", 1250, 1150, 0.03, 0.001, 0, 0.05, v * 0.35, this.bus.perc); },
  gong(t, v) { if (IS_PHONE()) return this.tom(t, v, 70); [110, 163, 221, 317, 431].forEach((f, i) => this.tone(t, "sine", f * 1.01, f, 0.4, 0.01, 0, 2.6 - i * 0.3, v * 0.08 / (i * 0.5 + 1), this.bus.perc)); },
  tabla(t, v, b) { const o = this.bus.perc;
    if (b === "D" || b === "g") this.tone(t, "sine", 82, 108, 0.18, 0.003, 0.02, 0.5, v * 0.6, o);
    if (b === "D" || b === "n") { this.tone(t, "sine", 560, 0, 0, 0.001, 0, 0.45, v * 0.25, o); this.tone(t, "sine", 1120, 0, 0, 0.001, 0, 0.2, v * 0.08, o); }
    if (b === "t") this.tone(t, "sine", 640, 0, 0, 0.001, 0, 0.13, v * 0.22, o);
    if (b === "k") this.noise(t, 0.04, 900, "bandpass", 1.5, v * 0.35, o); },
  dhol(t, v, hi) { if (hi) { this.noise(t, 0.05, 2600, "bandpass", 1.2, v * 0.35, this.bus.perc); this.tone(t, "sine", 420, 380, 0.03, 0.001, 0, 0.08, v * 0.2, this.bus.perc); } else this.tone(t, "sine", 120, 92, 0.06, 0.002, 0.02, 0.3, v * 0.5, this.bus.perc); },
  // ---- bass
  bassNote(t, m, dur, v, kind) { const f = this.hz(m), o = this.bus.bass;
    if (kind === "log") { this.tone(t, "sine", f * 2, f, 0.025, 0.002, 0.03, 0.42, v * 0.6, this.drive); return; }
    if (kind === "808") { this.tone(t, "sine", f * 1.2, f, 0.05, 0.003, dur * 0.6, 0.5, v * 0.5, this.drive); return; }
    if (kind === "synth") { const c = this.ctx, os = c.createOscillator(); os.type = "sawtooth"; os.frequency.value = f; const lp = c.createBiquadFilter(); lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(320, t + 0.15); lp.Q.value = 4; const g = c.createGain(); this.env(g.gain, t, 0.004, dur * 0.5, 0.12, v * 0.38); os.connect(lp); lp.connect(g); g.connect(o); os.start(t); os.stop(t + dur + 0.2); this.tone(t, "sine", f, 0, 0, 0.004, dur * 0.5, 0.12, v * 0.35, o); return; }
    if (kind === "walk") { this.tone(t, "triangle", f, 0, 0, 0.004, 0.02, Math.min(0.5, dur), v * 0.55, o, 900); this.tone(t, "sine", f, 0, 0, 0.004, 0.02, Math.min(0.6, dur), v * 0.4, o); return; }
    if (kind === "deep") { this.tone(t, "sine", f, 0, 0, 0.02, dur * 0.6, 0.2, v * 0.75, o); this.tone(t, "triangle", f * 2, 0, 0, 0.02, dur * 0.4, 0.15, v * 0.08, o, 600); return; }
    this.tone(t, "sine", f, 0, 0, 0.005, dur * 0.6, 0.2, v * 0.75, o); this.tone(t, "triangle", f * 2, 0, 0, 0.005, dur * 0.3, 0.1, v * 0.07, o); },
  // ---- plucked strings (Karplus-Strong, cached per note)
  ksBuf(kind, m) {
    const key = kind + m; if (this.ks.has(key)) return this.ks.get(key);
    const P = { guitar: [0.996, 0.5, 1.6, 0.55], seben: [0.997, 0.15, 1.1, 0.9], skank: [0.96, 0.5, 0.14, 0.6], guzheng: [0.9975, 0.18, 2.0, 0.8], sitar: [0.997, 0.2, 2.0, 0.9], banjo: [0.992, 0.1, 0.7, 1.0] }[kind] || [0.996, 0.5, 1.4, 0.6];
    const c = this.ctx, sr = c.sampleRate, f = this.hz(m), N = Math.max(2, Math.floor(sr / f - P[1])), len = Math.floor(sr * (IS_PHONE() ? Math.min(P[2], 1) : P[2])), b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; last = last + P[3] * (r - last); d[i] = last; }
    const S = P[1], dc = P[0]; d[N] = dc * d[0]; for (let i = N + 1; i < len; i++) d[i] = dc * ((1 - S) * d[i - N] + S * d[i - N - 1]);
    for (let i = 0; i < len; i++) if (!(d[i] === d[i])) d[i] = 0;
    if (kind === "sitar") for (let i = 0; i < len; i++) { const x = d[i]; d[i] = Math.tanh(3 * x + 0.4 * x * Math.abs(x)) * 0.6; }
    const rate = f / (sr / (N + S)); const r = { b, rate }; this.ks.set(key, r); if (this.ks.size > 160) this.ks.delete(this.ks.keys().next().value); return r;
  },
  pluck(t, m, v, kind, out, dur) { const c = this.ctx, k = this.ksBuf(kind, m), s = c.createBufferSource(); s.buffer = k.b; s.playbackRate.value = k.rate;
    if (kind === "guzheng" || kind === "sitar") { s.playbackRate.setValueAtTime(k.rate * (kind === "sitar" ? 0.95 : 1.02), t); s.playbackRate.exponentialRampToValueAtTime(k.rate, t + (kind === "sitar" ? 0.12 : 0.05)); }
    const g = c.createGain(); g.gain.value = v; if (dur) { g.gain.setValueAtTime(v, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08); } s.connect(g); g.connect(out); if (this.send && kind !== "skank") g.connect(this.send); s.start(t); s.stop(t + k.b.duration); },
  // ---- keys, pads, winds
  note(t, m, dur, v, kind, out) { const c = this.ctx, f = this.hz(m), send = this.send;
    const fin = g => { g.connect(out); if (send && kind !== "synth") g.connect(send); };
    if (kind === "epiano") { const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(); car.frequency.value = f; mod.frequency.value = f; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.4); mod.connect(mg); mg.connect(car.frequency); this.env(g.gain, t, 0.004, 0, Math.max(0.8, dur + 0.4), v * 0.32); car.connect(g); fin(g); [car, mod].forEach(o => { o.start(t); o.stop(t + dur + 1.3); }); return; }
    if (kind === "piano") { const g = c.createGain(); this.env(g.gain, t, 0.003, 0, Math.max(0.9, dur + 0.5), v * 0.3); fin(g); [[1, "triangle", 1], [2, "sine", 0.3], [3, "sine", 0.12]].forEach(([r, ty, a]) => { const o = c.createOscillator(); o.type = ty; o.frequency.value = f * r; const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 1.5); }); return; }
    if (kind === "organ" || kind === "harmonium") { const g = c.createGain(); this.env(g.gain, t, kind === "organ" ? 0.01 : 0.05, dur, 0.08, v * (kind === "organ" ? 0.13 : 0.16)); fin(g);
      if (kind === "organ") [[1, 1], [2, 0.7], [3, 0.35], [4, 0.25]].forEach(([r, a]) => { const o = c.createOscillator(); o.frequency.value = f * r; const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.2); });
      else { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1300; bp.Q.value = 0.8; const lp = c.createBiquadFilter(); lp.frequency.value = 2600; o.connect(bp); bp.connect(lp); lp.connect(g); o.start(t); o.stop(t + dur + 0.2); } return; }
    if (kind === "pad" || kind === "strings" || kind === "synth" || kind === "brass") {
      const g = c.createGain(), lp = c.createBiquadFilter(); const P = { pad: [0.25, 0.5, 1500, 0.12], strings: [0.12, 0.35, 3200, 0.1], synth: [0.005, 0.06, 2600, 0.11], brass: [0.02, 0.1, 2200, 0.14] }[kind];
      lp.frequency.setValueAtTime(kind === "brass" ? 500 : P[2], t); if (kind === "brass") { lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1100, t + 0.3); }
      this.env(g.gain, t, P[0], Math.max(0.01, dur - P[0]), P[1], v * P[3]); lp.connect(g); fin(g);
      const det = IS_PHONE() ? [0] : (kind === "synth" ? [0, 8] : [-7, 7]); det.forEach(dc => { const o = c.createOscillator(); o.type = kind === "synth" ? "square" : "sawtooth"; o.frequency.value = f; o.detune.value = dc; o.connect(lp); o.start(t); o.stop(t + dur + P[1] + 0.1); }); return; }
    if (kind === "sax" || kind === "flute" || kind === "dizi") {
      const g = c.createGain(), o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = kind === "sax" ? 5.2 : 5.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * (kind === "sax" ? 0.008 : 0.006), t + Math.min(0.35, dur)); vib.connect(vg); vg.connect(o.frequency);
      o.frequency.setValueAtTime(f * (kind === "sax" ? 0.97 : 1), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      let n = o; if (kind === "sax") { o.type = "sawtooth"; const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 0.9; const lp = c.createBiquadFilter(); lp.frequency.value = 3400; o.connect(bp); bp.connect(lp); n = lp; } else { o.type = kind === "dizi" ? "triangle" : "sine"; }
      this.env(g.gain, t, kind === "sax" ? 0.04 : 0.07, Math.max(0.01, dur - 0.08), 0.12, v * (kind === "sax" ? 0.5 : 0.32)); n.connect(g); fin(g); o.start(t); vib.start(t); o.stop(t + dur + 0.3); vib.stop(t + dur + 0.3);
      this.noise(t, Math.min(0.25, dur), kind === "sax" ? 2200 : f * 2, "bandpass", 1.5, v * (kind === "dizi" ? 0.09 : 0.05), out, 0.04);
      if (kind === "dizi" && !IS_PHONE()) this.tone(t, "square", f * 2, 0, 0, 0.06, dur * 0.7, 0.1, v * 0.012, out, 4500); return; }
    if (kind === "sitar") return this.pluck(t, m, v * 0.6, "sitar", out);
    this.note(t, m, dur, v, "piano", out);
  },
  strum(t, ms, v, out) { ms.forEach((m, i) => this.pluck(t + i * 0.012, m, v * 0.32, "guitar", out, 0.25)); }
};

// ---------------------------------------------------------------- the groove player
const Groove = {
  on: false, _t: null, _last: -1, _src: undefined, _free: 0, _freeBpm: 0, _sing: false,
  get drums() { return LS.mx_gv_drums || "singeli"; }, set drums(v) { LS.mx_gv_drums = v; },
  get mel() { return LS.mx_gv_mel || this.drums; }, set mel(v) { LS.mx_gv_mel = v; },
  layers() { try { return Object.assign({ drums: 1, perc: 1, bass: 1, chords: 1, arp: 1, lead: IS_PHONE() ? 0 : 1 }, JSON.parse(LS.mx_gv_layers || "{}")); } catch (e) { return { drums: 1, perc: 1, bass: 1, chords: 1, arp: 1, lead: 1 }; } },
  setLayer(k, on) { const l = this.layers(); l[k] = on ? 1 : 0; LS.mx_gv_layers = JSON.stringify(l); },
  avail() { return IS_PHONE() ? GSTYLES.filter(s => s.ph) : GSTYLES; },
  st(id) { return GSTYLES.find(s => s.id === id) || GSTYLES[0]; },
  setStyle(id, which) { if (which !== "mel") this.drums = id; if (which !== "drums") this.mel = id; if (!this.on) return; this._free = 0; },
  start() { Engine.init(); GVo.setup(); this.on = true; this._last = -1; this._src = undefined; this._free = 0; if (!this._t) this._t = setInterval(() => this.tick(), 25); this.ui(); },
  stop() { this.on = false; if (this._t) { clearInterval(this._t); this._t = null; } this.ui(); },
  toggle() { this.on ? this.stop() : this.start(); return this.on; },
  ui() { document.querySelectorAll("[data-gv-onoff]").forEach(b => { b.classList.toggle("on", this.on); if (b.dataset.gvOnoff === "big") b.innerHTML = this.on ? "■ " + L("SIMAMISHA GROOVE", "STOP GROOVE") : "▶ " + L("WASHA GROOVE", "START GROOVE"); }); },
  key() { // {root pc, mode} from the leading song or the user's choice
    const ms = this.st(this.mel), c = this._c; let k = 9, m = "min";
    const d = c && c.deck; if ((LS.mx_gv_key || "auto") === "auto" && d && d.track && d.track.key != null) { k = d.track.key; m = d.track.kmode || "min"; }
    else if ((LS.mx_gv_key || "auto") !== "auto") k = +LS.mx_gv_key; else if (LS.mx_key != null) k = +LS.mx_key;
    if (LS.mx_gv_mode && LS.mx_gv_mode !== "auto") m = LS.mx_gv_mode; else if (ms.mode && !(d && (LS.mx_gv_key || "auto") === "auto" && d.track && d.track.key != null)) m = ms.mode;
    return { k, m };
  },
  clock() {
    const ds = LS.mx_gv_follow === "0" ? null : Inst.clock(), sb = this.st(this.drums).bpm, ctx = Engine.ctx;
    if (ds && ds.deck) { const B = ds.bpm || 120; let f = 1; for (const x of [0.5, 1, 2]) if (Math.abs(B * x - sb) < Math.abs(B * f - sb)) f = x; return { beat: ds.beat * f, spb: ds.spb / f, bpm: B * f, deck: ds.deck }; }
    const bpm = +(LS.mx_gv_tempo || 0) || sb, spb = 60 / bpm;
    if (!this._free || this._freeBpm !== bpm) { const beat = this._free ? (ctx.currentTime - this._free) / (60 / this._freeBpm) : -0.2; this._free = ctx.currentTime - beat * spb; this._freeBpm = bpm; }
    return { beat: (ctx.currentTime - this._free) / spb, spb, bpm, deck: null };
  },
  tick() {
    const ctx = Engine.ctx; if (!ctx || !this.on) return; GVo.setup(); const c = this._c = this.clock();
    if (c.deck !== this._src) { this._src = c.deck; this._last = Math.floor(c.beat * 4); }
    const ahead = IS_PHONE() ? 0.22 : 0.14; let step = Math.floor(c.beat * 4) + 1;
    if (step < this._last - 8 || step > this._last + 64) this._last = step - 1;
    while (true) { const when = ctx.currentTime + (step / 4 - c.beat) * c.spb; if (when > ctx.currentTime + ahead) break; if (step > this._last) { this._last = step; if (step >= 0) this.play(step, Math.max(ctx.currentTime + 0.005, when), c.spb); } step++; }
  },
  vel(p, i) { if (!p) return 0; const ch = p[i % p.length]; return ch === "X" ? 1 : ch === "x" ? 0.82 : ch === "o" ? 0.55 : ch === "-" ? 0.3 : ch === "D" || ch === "g" || ch === "n" || ch === "t" || ch === "k" ? 0.75 : 0; },
  play(step, t0, spb) {
    const D = this.st(this.drums), M = this.st(this.mel), Ly = this.layers(), V = GVo, q = step % 16, bar = Math.floor(step / 16), s32 = step % 32, s16 = spb / 4;
    const swing = (s, sw) => (s % 2 ? (sw || 0) * s16 * 0.66 : 0);
    const tD = t0 + swing(step, D.sw), tM = t0 + swing(step, M.sw), hv = 0.95 + Math.random() * 0.1;
    const fill = (LS.mx_gv_fill !== "0") && D.fill !== "none" && bar % 8 === 7 && q >= 8;
    // ---- drums
    if (Ly.drums) { const dr = D.drums, kit = D.kit;
      let v = this.vel(dr.k, step); if (v) V.kick(tD, v * hv, kit.k);
      if (fill) { if (D.fill === "toms") { if (q % 2 === 0) V.tom(tD, 0.8, [220, 190, 160, 140, 120, 100, 90, 80][q - 8] || 100); }
        else if (D.fill === "tabla") V.tabla(tD, 0.7, "DgntnkDn"[q - 8]);
        else { V.snare(tD, (0.35 + (q - 8) * 0.08) * (D.fill === "roll" ? 1 : 0.9), kit.s === "rim" ? "snare" : kit.s); if (D.fill === "roll" && !IS_PHONE()) V.snare(tD + s16 / 2, 0.3 + (q - 8) * 0.06, "snare"); } }
      else { v = this.vel(dr.s, step); if (v) V.snare(tD, v * hv, kit.s); v = this.vel(dr.cl, step); if (v) V.snare(tD, v, "clap"); }
      v = this.vel(dr.h, step); if (v) V.hat(tD, v * hv, false); v = this.vel(dr.oh, step); if (v) V.hat(tD, v, true); v = this.vel(dr.ride, step); if (v) V.ride(tD, v);
      if (fill && q === 15 && D.fill !== "none") V.hat(tD + s16, 0.9, true); }
    if (Ly.perc && D.perc) { const p = D.perc; let v;
      if ((v = this.vel(p.sh, step))) V.shaker(tD, v); if ((v = this.vel(p.tamb, step))) V.tamb(tD, v); if ((v = this.vel(p.cow, step))) V.cow(tD, v); if ((v = this.vel(p.wb, step))) V.wood(tD, v);
      if ((v = this.vel(p.cgh, step))) V.conga(tD, v, 330); if ((v = this.vel(p.cgl, step))) V.conga(tD, v, 220); if ((v = this.vel(p.tom, step))) V.tom(tD, v, 110); if ((v = this.vel(p.rim, step))) V.snare(tD, v * 0.8, "rim");
      if ((v = this.vel(p.cl, step))) V.snare(tD, v * 0.7, "clap"); if ((v = this.vel(p.gong, step))) V.gong(tD, v);
      if (p.tabla) { const b = p.tabla[step % p.tabla.length]; if (b !== ".") V.tabla(tD, 0.75 * hv, b); } if ((v = this.vel(p.dhol, step))) V.dhol(tD, v, q % 4 === 3 || q % 8 === 6); }
    // ---- harmony
    const K = this.key(), sc = SCALES[K.m === "maj" ? "maj" : "min"], deg = M.prog[bar % M.prog.length], rootPc = (K.k + sc[deg % 7]) % 12;
    const tri = M.q === "dom7" ? [0, 4, 7, 10] : [0, 2, 4].concat(M.ext ? [6] : []).map(i => sc[(deg + i) % 7] + 12 * Math.floor((deg + i) / 7) - sc[deg % 7]);
    const chordMs = () => { const base = 48 + rootPc; return tri.map(iv => { let m = base + iv; while (m > 67) m -= 12; while (m < 53) m += 12; return m; }).sort((a, b) => a - b); };
    if (Ly.bass && M.bass) { const B = M.bass, v = this.vel(B.p, step); if (v) { const hits = [...B.p.slice(0, 16)].filter(ch => ch !== ".").length || 1; const idx = [...B.p.slice(0, q + 1)].filter(ch => ch !== ".").length - 1;
        let iv = B.walk ? [0, tri[1], tri[2], (q === 12 ? 11 : tri[3] || 9)][idx % 4] : (B.n ? B.n[(idx + (bar % 2) * hits) % B.n.length] : 0); let m = 36 + rootPc + iv; while (m > 50) m -= 12; while (m < 31) m += 12;
        let nx = 1; while (nx < 16 && this.vel(B.p, step + nx) === 0) nx++; V.bassNote(tM, m, Math.min(nx, 8) * s16 * 0.9, v, B.v); } }
    if (Ly.chords && M.chords) { const C = M.chords, v = this.vel(C.p, step); if (v) { const ms = chordMs(); if (C.v === "strum") V.strum(tM, ms.concat(ms.map(x => x + 12)).slice(0, 6), v, GVo.bus.chords); else ms.forEach(m => V.note(tM, m, (C.d || 2) * s16, v, C.v, GVo.bus.chords)); }
      if (M.pad && !IS_PHONE()) { const v2 = this.vel(M.pad.p, step); if (v2) chordMs().forEach(m => V.note(tM, m - 12, M.pad.d * s16, v2 * 0.8, M.pad.v, GVo.bus.pad)); } }
    if (Ly.arp) for (const A of [M.arp, IS_PHONE() ? null : M.arp2]) { if (!A) continue; const v = this.vel(A.p, step); if (!v) continue;
      const idx = [...A.p.slice(0, q + 1)].filter(ch => ch !== ".").length - 1 + (A.p.length > 16 ? 0 : 0); const si = A.seq[(idx + bar * 3) % A.seq.length];
      if (si === -1) { V.strum(tM, chordMs().map(x => x + 12), v * 0.8, GVo.bus.arp); continue; }
      let m; if (A.scale) { const ls = SCALES[M.lscale] || SCALES.pent; m = 48 + K.k + ls[si % ls.length] + 12 * Math.floor(si / ls.length) + A.oct; }
      else { const ms = chordMs(); m = ms[si % ms.length] + 12 * Math.floor(si / ms.length) + A.oct - 12; }
      while (m > 91) m -= 12; V.pluck(tM, m, v * 0.42, A.v, GVo.bus.arp, A.v === "skank" ? 0.1 : 0); }
    if (Ly.lead && M.lead) { const Ld = M.lead, every = Ld.every || 4, pos = bar % every;
      if (pos < 2) { const ls = SCALES[M.lscale] || SCALES.pentm, s = pos * 16 + q; for (const [ps, dg, ln] of Ld.ph) if (ps === s) { const o = Math.floor(dg / ls.length); let m = 60 + K.k + ls[((dg % ls.length) + ls.length) % ls.length] + 12 * o + (Ld.v === "dizi" || Ld.v === "flute" ? 12 : 0); while (m > 88) m -= 12; V.note(tM, m, ln * s16 * 0.95, 0.85, Ld.v, GVo.bus.lead); } } }
  },
  status() { if (!Engine.ctx) return null; const c = this._c || (this.on ? this.clock() : null), K = this.key(); return { bpm: c ? c.bpm : (+(LS.mx_gv_tempo || 0) || this.st(this.drums).bpm), deck: c && c.deck, key: KEYS[K.k] + (K.m === "maj" ? "" : "m") }; }
};
