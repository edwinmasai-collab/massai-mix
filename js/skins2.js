// MASSAI MIX - skins za ziada (kutoka sample za Edwin Brown Massai). Kila kitufe kinafanya kazi.
// Edwin Brown Massai (c) 2026 - HATERS MAKE US PERFECT
"use strict";

SKINS.push(
  { k: "deck", n: ["Stereo Deck ya Mbao", "Wooden Stereo Deck"] },
  { k: "amp", n: ["Boombox Amplifier", "Boombox Amplifier"] },
  { k: "hifi", n: ["Hi-Fi ya Zamani", "Vintage Hi-Fi"] },
  { k: "neon", n: ["Santuri ya Neon", "Neon Turntable"] },
  { k: "pod", n: ["MASSAI POD", "MASSAI POD"] },
  { k: "ring", n: ["Pete ya Fedha", "Silver Ring"] },
  { k: "scifi", n: ["Sci-Fi Panel", "Sci-Fi Panel"] },
  { k: "cdj", n: ["CDJ ya Bluu", "Blue CDJ"] },
  { k: "disk", n: ["Hard Disk", "Hard Disk"] },
  { k: "rays", n: ["Santuri ya Mionzi", "Sunburst Vinyl"] },
  { k: "crystal", n: ["Santuri ya Kioo Cheupe", "Clear Crystal Turntable"] },
  { k: "amber", n: ["Santuri ya Amber (Taa)", "Amber Tube Turntable"] }
);

// ---------------------------------------------------------------- drawing helpers
const SV = {
  T: (x, y, s, sz, col, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || "middle"}" font-family="${o.f || "Rajdhani"}" font-weight="${o.w || 700}" font-size="${sz}" fill="${col}"${o.ls ? ` letter-spacing="${o.ls}"` : ""}${o.id ? ` id="${o.id}"` : ""}${o.x || ""}>${s}</text>`,
  // knob: kind chrome|gold|black|blue ; kn = parameter it controls
  knob(p, kn, cx, cy, r, label, kind = "chrome", col = "#ddd") {
    const g = { chrome: ["#f4f4f4", "#9a9a9a", "#4a4a4a"], gold: ["#fff2b0", "#c9a23a", "#5a4410"], black: ["#5a5a5a", "#1c1c1c", "#000"], blue: ["#e8f4ff", "#8aa0b4", "#2a3440"] }[kind];
    let tk = ""; for (let i = 0; i <= 10; i++) { const a = (-135 + i * 27) * Math.PI / 180; tk += `<line x1="${cx + (r + 3) * Math.sin(a)}" y1="${cy - (r + 3) * Math.cos(a)}" x2="${cx + (r + 7) * Math.sin(a)}" y2="${cy - (r + 7) * Math.cos(a)}" stroke="${col}" stroke-opacity=".5" stroke-width="1"/>`; }
    return `<g data-kn="${kn}" style="cursor:ns-resize">${tk}<circle cx="${cx}" cy="${cy + 2}" r="${r}" fill="#000" opacity=".45"/>
     <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}k${kind})" stroke="${g[2]}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.72}" fill="url(#${p}k${kind}2)"/>
     <g data-knr="${kn} ${cx} ${cy}"><line x1="${cx}" y1="${cy - r * 0.28}" x2="${cx}" y2="${cy - r * 0.86}" stroke="${kind === "black" ? "#fff" : "#222"}" stroke-width="${Math.max(2, r / 9)}" stroke-linecap="round"/></g>
     ${label ? SV.T(cx, cy + r + 17, label, 9, col, { ls: 1 }) : ""}</g>`;
  },
  knobDefs(p) { return ["chrome", "gold", "black", "blue"].map(k => { const g = { chrome: ["#ffffff", "#b5b5b5", "#5e5e5e"], gold: ["#fff6c8", "#d8b04a", "#6b4e12"], black: ["#6a6a6a", "#262626", "#050505"], blue: ["#ffffff", "#b8c8d8", "#4a5a6a"] }[k];
    return `<radialGradient id="${p}k${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${g[0]}"/><stop offset=".55" stop-color="${g[1]}"/><stop offset="1" stop-color="${g[2]}"/></radialGradient>
     <radialGradient id="${p}k${k}2" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="${g[0]}" stop-opacity=".9"/><stop offset=".7" stop-color="${g[1]}" stop-opacity=".6"/><stop offset="1" stop-color="${g[1]}" stop-opacity="0"/></radialGradient>`; }).join(""); },
  // VU meter: needle swings with level
  vu(x, y, w, h, ch, face = "#f3e6c4", glow = "") {
    const cx = x + w / 2, cy = y + h * 1.02, R = h * 0.78; let sc = "";
    for (let i = 0; i <= 10; i++) { const a = (-48 + i * 9.6) * Math.PI / 180, red = i > 7; sc += `<line x1="${cx + R * Math.sin(a)}" y1="${cy - R * Math.cos(a)}" x2="${cx + (R - (i % 2 ? 5 : 9)) * Math.sin(a)}" y2="${cy - (R - (i % 2 ? 5 : 9)) * Math.cos(a)}" stroke="${red ? "#c0281e" : "#3a2a18"}" stroke-width="${i % 2 ? 1 : 1.6}"/>`; }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#111"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="3" fill="${face}"/>${glow}
     <path d="M${cx - R * 0.74} ${cy - R * 0.67} A${R} ${R} 0 0 1 ${cx + R * 0.74} ${cy - R * 0.67}" fill="none" stroke="#3a2a18" stroke-width="1"/>${sc}
     ${SV.T(cx, y + h - 9, "VU", 11, "#3a2a18", { f: "Georgia,serif" })}${SV.T(x + 12, y + 14, "-20", 7, "#3a2a18")}${SV.T(x + w - 12, y + 14, "+3", 7, "#c0281e")}
     <g data-needle="${cx} ${cy - 4} -50 50 ${ch}"><line x1="${cx}" y1="${cy - 4}" x2="${cx}" y2="${cy - R - 2}" stroke="#151515" stroke-width="1.3"/></g><circle cx="${cx}" cy="${cy - 4}" r="4" fill="#222"/>`;
  },
  spec(x, y, w, h, n, col, mode = "u", op = 1) { const bw = w / n; let s = ""; for (let i = 0; i < n; i++) s += `<rect x="${(x + i * bw + bw * 0.12).toFixed(1)}" y="${y + h - 2}" width="${(bw * 0.76).toFixed(1)}" height="2" fill="${col}" opacity="${op}"/>`; return `<g data-spec="${mode === "c" ? y + h / 2 : y + h} ${h} ${Math.max(1, Math.floor(60 / n))} 2 ${mode}">${s}</g>`; },
  screw: (x, y, r = 4) => { x = +x; y = +y; return `<circle cx="${x}" cy="${y}" r="${r}" fill="#8a8a8a" stroke="#333"/><line x1="${x - r * 0.7}" y1="${y}" x2="${x + r * 0.7}" y2="${y}" stroke="#333" stroke-width="1.2"/>`; },
  btn(pk, x, y, w, h, icon, st, o = {}) { return `<g data-pk="${pk}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 5}" fill="${o.fill || "#2a2a2a"}" stroke="${o.stroke || "#000"}"/>
     <rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${(o.rx || 5) - 1}" fill="${o.lit || "#ff9a2a"}" opacity="0"${st ? ` data-st="${st}" data-off="0" data-onv="${o.onv || 0.55}"` : ""}/>
     ${SV.T(x + w / 2, y + h / 2 + (o.isz || 12) * 0.36, icon, o.isz || 12, o.ic || "#eee")}${o.label ? SV.T(x + w / 2, y - 5, o.label, o.lsz || 8, o.lc || "#ddd", { ls: 0.5 }) : ""}</g>`; },
  rbtn(pk, cx, cy, r, icon, o = {}) { return `<g data-pk="${pk}" style="cursor:pointer"><circle cx="${cx}" cy="${cy + 2}" r="${r}" fill="#000" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${o.fill || "url(#" + o.p + "rb)"}" stroke="${o.stroke || "#9aa3ab"}" stroke-width="${o.sw || 1.5}"/>
     ${o.ring ? `<circle cx="${cx}" cy="${cy}" r="${r - 3}" fill="none" stroke="${o.ring}" stroke-width="3"${o.st ? ` data-st="${o.st}" data-off=".35"` : ""}/>` : ""}${SV.T(cx, cy + (o.isz || 14) * 0.36, icon, o.isz || 14, o.ic || "#333")}${o.label ? SV.T(cx, cy + r + 13, o.label, 8, o.lc || "#666") : ""}</g>`; },
  strobe(cx, cy, r, n, col) { let s = ""; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s += `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cy + r * Math.sin(a)).toFixed(1)}" r="1.4" fill="${col}"/>`; } return s; },
  grooves(cx, cy, r0, r1, step, col, op) { let s = ""; for (let r = r0; r < r1; r += step) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width=".6"/>`; return s; },
  label(p, cx, cy, r, col) { const pic = labelPic(); return pic ? `<clipPath id="${p}lab"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/><image href="${pic}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#${p}lab)" preserveAspectRatio="xMidYMid slice"/>` : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>${SV.T(cx, cy + 4, "MASSAI MIX", r / 3.6, "#fff", { f: "Orbitron" })}`; },
  wave(x, y, w, h, col) { const d = typeof curDeck === "function" && curDeck(), pk = d && d.track && d.track.peaks; if (!pk || !pk.length) return `<line x1="${x}" y1="${y + h / 2}" x2="${x + w}" y2="${y + h / 2}" stroke="${col}" opacity=".4"/>`;
    const n = 160, mid = y + h / 2; let top = "", bot = ""; for (let i = 0; i < n; i++) { const v = pk[Math.floor(i / n * pk.length)] || 0, X = (x + i / (n - 1) * w).toFixed(1); top += (i ? "L" : "M") + X + " " + (mid - v * h / 2).toFixed(1); bot = "L" + X + " " + (mid + v * h / 2).toFixed(1) + bot; }
    return `<path d="${top}${bot}Z" fill="${col}"/>`; }
};

// ---------------------------------------------------------------- the skins
const SKIN2 = {
  // 1. Wooden stereo cassette deck
  deck(i, T, A) { const p = "dk";
    let slot = ""; for (let y = 26; y < 62; y += 6) slot += `<rect x="30" y="${y}" width="300" height="2.4" rx="1" fill="#0a0604"/>`;
    let slot2 = ""; for (let y = 432; y < 466; y += 6) slot2 += `<rect x="30" y="${y}" width="300" height="2.4" rx="1" fill="#0a0604"/>`;
    const glow = `<rect x="30" y="24" width="300" height="38" fill="url(#${p}gl)" data-lvl=".15 1"/>`;
    let reel = c => `<g data-spin="${c} 255 1"><circle cx="${c}" cy="255" r="15" fill="#f3f0ea" stroke="#999"/><circle cx="${c}" cy="255" r="5" fill="#333"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="${c - 1.5}" y="242" width="3" height="7" fill="#333" transform="rotate(${a} ${c} 255)"/>`).join("")}</g>`;
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <linearGradient id="${p}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4421"/><stop offset=".5" stop-color="#4b2611"/><stop offset="1" stop-color="#2d160a"/></linearGradient>
     <linearGradient id="${p}gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a2a" stop-opacity="0"/><stop offset=".5" stop-color="#ff9a3a" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></linearGradient>
     <radialGradient id="${p}vu" cx=".5" cy=".7" r=".8"><stop offset="0" stop-color="#ffd590"/><stop offset="1" stop-color="#c98a3a"/></radialGradient>
     <pattern id="${p}cf" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141414"/><rect width="3" height="3" fill="#1f1f1f"/><rect x="3" y="3" width="3" height="3" fill="#1f1f1f"/></pattern>
     <linearGradient id="${p}ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfcfcf"/><stop offset="1" stop-color="#5a5a5a"/></linearGradient></defs>
     <rect width="360" height="480" rx="18" fill="url(#${p}w)"/>${[40, 95, 160, 230, 300].map(x => `<path d="M${x} 0 q8 240 -4 480" stroke="#2a1408" stroke-opacity=".35" fill="none"/>`).join("")}
     <rect x="14" y="12" width="332" height="456" rx="10" fill="#0d0d0d" stroke="#000"/>
     <rect x="22" y="18" width="316" height="50" rx="6" fill="#1a1a1a" stroke="#333"/>${glow}${slot}
     <rect x="22" y="74" width="72" height="88" rx="4" fill="#111"/>${SV.T(30, 92, "MASSAI MIX", 11, "#ff9a3a", { a: "start", ls: 1 })}${SV.T(30, 106, "STEREO DECK", 8.5, "#ddd", { a: "start" })}<line x1="30" y1="112" x2="60" y2="112" stroke="#ff8a2a" stroke-width="2"/>${SV.T(30, 126, "HI-FI", 8, "#aaa", { a: "start" })}${SV.T(30, 137, "ANALOG SOUND", 8, "#aaa", { a: "start" })}${SV.T(30, 148, "CLASS A", 8, "#aaa", { a: "start" })}
     ${SV.vu(100, 76, 78, 82, 0, `url(#${p}vu)`)}${SV.vu(182, 76, 78, 82, 1, `url(#${p}vu)`)}${SV.T(139, 90, "LEFT", 7, "#3a2a18")}${SV.T(221, 90, "RIGHT", 7, "#3a2a18")}
     <rect x="266" y="74" width="72" height="88" rx="4" fill="#111"/>${SV.T(302, 88, "VOLUME", 8, "#ddd", { ls: 1 })}${SV.knob(p, "pvol", 302, 120, 22, "", "chrome")}${SV.T(280, 156, "MIN", 7, "#999")}${SV.T(324, 156, "MAX", 7, "#999")}
     <rect x="22" y="170" width="240" height="122" rx="6" fill="url(#${p}ch)"/><rect x="30" y="178" width="224" height="104" rx="4" fill="#1b1309"/>
     <rect x="38" y="184" width="208" height="88" rx="6" fill="#f2ede2" stroke="#999"/><rect x="46" y="190" width="192" height="40" rx="3" fill="#d8342a"/>
     ${SV.T(142, 207, esc(cut(i.title || "MASSAI MIX", 22)), 15, "#1b1b1b", { f: "'Comic Sans MS','Segoe Print',cursive", id: "dktitle" })}${SV.T(142, 223, esc(cut(i.artist || "", 26)), 8.5, "#2a1210")}
     <rect x="102" y="240" width="80" height="30" rx="4" fill="#4a3c2c"/><rect x="128" y="246" width="28" height="18" fill="#2a1f14"/>${reel(117)}${reel(167)}
     ${SV.T(142, 288, "— AUTO REVERSE —", 7, "#aaa", { ls: 2 })}
     <rect x="268" y="170" width="70" height="72" rx="4" fill="url(#${p}cf)" stroke="#333"/>${SV.T(303, 184, "TAPE SELECT", 7.5, "#ddd")}
     ${[["tape_n", "NORMAL", 200], ["tape_c", "CrO₂", 216], ["tape_m", "METAL", 232]].map(([k, l, y]) => `<g data-pk="${k}" style="cursor:pointer"><rect x="270" y="${y - 10}" width="66" height="15" fill="transparent"/><circle cx="280" cy="${y - 3}" r="3.5" fill="#3a1a00"/><circle cx="280" cy="${y - 3}" r="3.5" fill="#ffb02a" data-st="${k}" data-off="0"/>${SV.T(290, y, l, 8, "#ccc", { a: "start" })}</g>`).join("")}
     <g data-pk="nr" style="cursor:pointer"><rect x="268" y="248" width="70" height="44" rx="4" fill="url(#${p}cf)" stroke="#333"/>${SV.T(303, 260, "NOISE REDUCTION", 6.5, "#ddd")}${SV.T(282, 284, "ON", 7, "#aaa")}${SV.T(324, 284, "OFF", 7, "#aaa")}<rect x="296" y="266" width="14" height="22" rx="2" fill="#222" stroke="#555"/><rect x="298" y="268" width="10" height="9" rx="1" fill="#ff8a2a" data-st="nr" data-off="0"/><rect x="298" y="277" width="10" height="9" rx="1" fill="#aaa" data-st="!nr" data-off="0"/></g>
     <rect x="22" y="298" width="316" height="62" rx="5" fill="#141414" stroke="#2a2a2a"/>
     ${[["prev", "BACK", "|◀◀", "tap_prev"], ["rew", "REW", "◀◀", "hold_rew"], ["play", "PLAY", "▶", "play"], ["stop", "STOP", "■", ""], ["ff", "FF", "▶▶", "hold_ff"], ["pause", "PAUSE", "❚❚", "paused"], ["rec", "REC", "●", "rec"], ["next", "NEXT", "▶▶|", "tap_next"]].map(([k, l, ic, st], n) => SV.btn(k, 28 + n * 38.6, 318, 34, 34, ic, st, { label: l, fill: "#5d5a56", stroke: "#1a1a1a", ic: k === "rec" ? "#ffb02a" : "#ffe2b8", isz: ic.length > 2 ? 9 : 13, lit: "#ff9a2a" })).join("")}
     <rect x="22" y="366" width="316" height="58" rx="5" fill="url(#${p}cf)" stroke="#2a2a2a"/>${SV.T(42, 380, "PHONES", 7, "#ccc")}<circle cx="42" cy="398" r="9" fill="#111" stroke="#666" stroke-width="2"/><circle cx="42" cy="398" r="3.5" fill="#000"/>
     ${SV.knob(p, "low", 96, 393, 14, "BASS", "chrome")}${SV.knob(p, "high", 148, 393, 14, "TREBLE", "chrome")}${SV.knob(p, "mid", 200, 393, 14, "MID", "chrome")}${SV.knob(p, "filt", 252, 393, 14, "FILTER", "chrome")}
     <g data-pk="toggle" style="cursor:pointer"><rect x="288" y="370" width="46" height="50" rx="4" fill="#3a2414"/>${SV.T(311, 382, "POWER", 7, "#ddd")}<circle cx="311" cy="389" r="3" fill="#ff8a2a" data-st="play" data-off=".2"/><rect x="304" y="394" width="14" height="22" rx="2" fill="#111" stroke="#777"/><rect x="306" y="396" width="10" height="9" fill="#ddd"/></g>
     <rect x="22" y="428" width="316" height="40" rx="5" fill="#1a1a1a"/><rect x="30" y="430" width="300" height="36" fill="url(#${p}gl)" data-lvl=".1 .9"/>${slot2}
     <rect x="120" y="438" width="120" height="22" rx="4" fill="#0c0c0c" stroke="#ff8a2a" stroke-opacity=".6"/>${SV.T(180, 454, "MASSAI MIX", 15, "#ff9a2a", { f: "Orbitron", w: 900, ls: 2, x: ` data-lvl=".6 1"` })}
     ${[[20, 20], [340, 20], [20, 460], [340, 460]].map(([x, y]) => SV.screw(x, y, 3.5)).join("")}</svg>`; },

  // 2. Boombox amplifier with twin speakers, VU meters and 10-band EQ
  amp(i, T, A) { const p = "am";
    const spk = (x, flip) => { const wx = flip ? x + 112 : x + 50, tx = flip ? x + 40 : x + 122; return `<rect x="${x}" y="10" width="164" height="92" rx="6" fill="#1a1a1a" stroke="#000"/><rect x="${x + 4}" y="14" width="156" height="84" rx="4" fill="#232323"/>
      <g data-pulse="${wx} 56 .07"><circle cx="${wx}" cy="56" r="38" fill="#0c0c0c"/><circle cx="${wx}" cy="56" r="33" fill="url(#${p}cone)"/><circle cx="${wx}" cy="56" r="12" fill="#222" stroke="#555"/><circle cx="${wx}" cy="56" r="5" fill="#666"/></g>
      <g data-pulse="${tx} 56 .04"><circle cx="${tx}" cy="56" r="20" fill="#0c0c0c"/><circle cx="${tx}" cy="56" r="16" fill="url(#${p}cone)"/><circle cx="${tx}" cy="56" r="6" fill="#333"/></g>`; };
    let hex = ""; for (let r = 0; r < 18; r++) for (let c = 0; c < 22; c++) { const x = 24 + c * 12.6 + (r % 2) * 6.3, y = 192 + r * 8.3; if (x < 290) hex += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="#050505"/>`; }
    const bands = ["31", "62", "125", "250", "500", "1K", "2K", "4K", "8K", "16K"];
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <radialGradient id="${p}cone" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff36a"/><stop offset=".6" stop-color="#e3c81c"/><stop offset="1" stop-color="#7a6a08"/></radialGradient>
     <linearGradient id="${p}gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient>
     <linearGradient id="${p}eq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset="1" stop-color="#c8c8c8"/></linearGradient></defs>
     <rect width="360" height="480" fill="#050505"/>${spk(14, 0)}${spk(182, 1)}
     <rect x="14" y="108" width="332" height="74" rx="6" fill="#1f1f1f" stroke="#000"/>${SV.vu(30, 114, 140, 62, 0)}${SV.vu(190, 114, 140, 62, 1)}
     <rect x="14" y="186" width="290" height="152" rx="6" fill="#111" stroke="#000"/><rect x="18" y="190" width="282" height="144" fill="url(#${p}gr)"/>${hex}
     <rect x="46" y="244" width="226" height="40" rx="6" fill="#000" fill-opacity=".8" stroke="#e3c81c" stroke-opacity=".5"/>${SV.T(159, 262, esc(cut(i.title || "MASSAI MIX", 28)), 13, "#ffe95a")}${SV.T(100, 277, "", 9, "#aaa", { x: ` data-tm="both"` })}${SV.T(225, 277, "", 9, "#e3c81c", { x: ` data-bpm="1"` })}
     <path d="M312 196 q24 0 24 30 v86 q0 22 -22 22" fill="none" stroke="#000" stroke-width="12" stroke-linecap="round"/><path d="M312 196 q24 0 24 30 v86 q0 22 -22 22" fill="none" stroke="#2a2a2a" stroke-width="7" stroke-linecap="round"/>
     <rect x="14" y="344" width="332" height="78" rx="6" fill="#151515" stroke="#000"/>
     ${SV.knob(p, "pvol", 54, 378, 24, "Volume", "gold", "#eee")}${SV.T(36, 352, "Min", 7, "#aaa")}${SV.T(74, 352, "Max", 7, "#aaa")}
     ${SV.knob(p, "low", 124, 386, 15, "Bass", "gold", "#eee")}${SV.knob(p, "high", 172, 386, 15, "Treble", "gold", "#eee")}
     <g data-sl="mid x 96"><rect x="104" y="353" width="96" height="6" rx="3" fill="#000" stroke="#444"/>${SV.T(152, 350, "— Gain —", 7, "#ccc")}<g data-slr="mid x 96 104"><circle cx="152" cy="356" r="6" fill="url(#${p}kgold)" stroke="#5a4410"/></g></g>
     <g data-pk="toggle" style="cursor:pointer"><rect x="208" y="356" width="44" height="52" rx="5" fill="#ccc" stroke="#555"/><rect x="214" y="362" width="32" height="40" rx="3" fill="#b01818"/><rect x="214" y="362" width="32" height="40" rx="3" fill="#ff2a2a" data-st="play" data-off="0" data-onv=".9"/><line x1="230" y1="370" x2="230" y2="382" stroke="#fff" stroke-width="2"/><circle cx="230" cy="390" r="5" fill="none" stroke="#fff" stroke-width="2"/></g>
     ${SV.btn("prev", 262, 356, 38, 24, "|◀◀", "tap_prev", { isz: 10 })}${SV.btn("next", 302, 356, 38, 24, "▶▶|", "tap_next", { isz: 10 })}${SV.btn("rec", 262, 386, 38, 22, "● REC", "rec", { isz: 9, ic: "#ff5a5a", lit: "#b01818" })}${SV.btn("stop", 302, 386, 38, 22, "■", "", { isz: 11 })}
     <rect x="14" y="426" width="332" height="50" rx="4" fill="url(#${p}eq)" stroke="#888"/>
     ${bands.map((b, n) => { const x = 34 + n * 31.5; return `<line x1="${x}" y1="436" x2="${x}" y2="466" stroke="#555" stroke-width="2"/>${[0, 1, 2, 3, 4, 5, 6].map(t => `<line x1="${x - 7}" y1="${437 + t * 4.8}" x2="${x - 4}" y2="${437 + t * 4.8}" stroke="#777" stroke-width=".6"/>`).join("")}<rect x="${x - 7}" y="449" width="14" height="6" rx="1" fill="#222" data-eqcap="${n}"/>${SV.T(x, 474, b, 6, "#333")}`; }).join("")}</svg>`; },

  // 3. Vintage hi-fi rack
  hifi(i, T, A) { const p = "hf";
    let keys = [["prev", "|◀◀", "tap_prev"], ["rew", "◀◀", "hold_rew"], ["play", "▶", "play"], ["pause", "❚❚", "paused"], ["stop", "■", ""], ["ff", "▶▶", "hold_ff"], ["next", "▶▶|", "tap_next"], ["rec", "●", "rec"], ["loop", "LOOP", "loop"], ["shuf", "SHUF", "shuf"]];
    let leds = ""; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) leds += `<circle cx="${44 + c * 12}" cy="${352 + r * 12}" r="3" fill="#ff6a1a"/>`;
    let tick = ""; for (let n = 0; n <= 40; n++) tick += `<line x1="${86 + n * 4.7}" y1="${n % 5 ? 266 : 262}" x2="${86 + n * 4.7}" y2="270" stroke="#3a1a00" stroke-width=".8"/>`;
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <linearGradient id="${p}wd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b3a1a"/><stop offset=".5" stop-color="#a0602e"/><stop offset="1" stop-color="#5a2e12"/></linearGradient>
     <linearGradient id="${p}dsp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a3a"/><stop offset="1" stop-color="#d0601a"/></linearGradient>
     <linearGradient id="${p}pn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e2e2e"/><stop offset="1" stop-color="#181818"/></linearGradient></defs>
     <rect width="360" height="480" fill="url(#${p}wd)"/><rect x="14" y="10" width="332" height="300" rx="4" fill="url(#${p}pn)" stroke="#000" stroke-width="2"/>
     <rect x="22" y="18" width="70" height="200" rx="3" fill="#202020" stroke="#000"/>${SV.knob(p, "low", 57, 52, 17, "BASS")}${SV.knob(p, "mid", 57, 112, 17, "MID")}${SV.knob(p, "high", 57, 172, 17, "TREBLE")}
     <path d="M78 32 q18 -10 30 6" fill="none" stroke="#111" stroke-width="4"/><rect x="104" y="34" width="8" height="12" rx="2" fill="#333"/>
     ${SV.knob(p, "pvol", 180, 132, 52, "VOLUME", "black", "#ddd")}${SV.T(180, 70, "MASSAI MIX", 10, "#ccc", { f: "Orbitron", ls: 3 })}
     ${SV.knob(p, "echo", 290, 50, 18, "ECHO")}${SV.knob(p, "reverb", 296, 120, 22, "REVERB", "black", "#ccc")}${SV.knob(p, "filt", 290, 190, 18, "FILTER")}
     <rect x="74" y="244" width="212" height="40" rx="5" fill="#0d0d0d" stroke="#000"/><rect x="80" y="250" width="200" height="28" rx="3" fill="url(#${p}dsp)"/>${tick}
     ${SV.T(180, 262, esc(cut(i.title || "MASSAI MIX", 30)), 9.5, "#3a1a00")}<g data-progx="186"><line x1="88" y1="252" x2="88" y2="276" stroke="#b00" stroke-width="2"/></g>
     ${SV.T(46, 268, "", 9, "#ff9a3a", { x: ` data-bpm="1"` })}${SV.T(318, 268, "", 9, "#ff9a3a", { x: ` data-tm="pos"` })}
     <rect x="22" y="290" width="316" height="16" fill="#111"/>${keys.map(([k, ic, st], n) => SV.btn(k, 26 + n * 31.2, 290, 28, 16, ic, st, { fill: "#d0601a", stroke: "#3a1a00", ic: "#2a0e00", isz: ic.length > 2 ? 6.5 : 9, lit: "#ffe0a0", rx: 2, onv: .8 })).join("")}
     <rect x="14" y="316" width="332" height="122" rx="4" fill="#1d1d1d" stroke="#000" stroke-width="2"/>
     <rect x="26" y="326" width="100" height="100" rx="3" fill="#151515" stroke="#000"/>${SV.T(76, 340, "SIGNAL", 7, "#aaa", { ls: 2 })}<g data-leds="1">${leds}</g><path d="M60 420 q20 -30 40 -10" fill="none" stroke="#111" stroke-width="3"/>
     <rect x="134" y="326" width="96" height="100" rx="3" fill="#121212" stroke="#000"/>${SV.T(182, 344, "NOW PLAYING", 7.5, "#ff9a3a", { ls: 1 })}${SV.T(182, 364, esc(cut(i.title || "MASSAI MIX", 16)), 10, "#eee")}${SV.T(182, 380, esc(cut(i.artist || "", 18)), 8, "#aaa")}${SV.T(182, 400, "", 11, "#ff9a3a", { f: "Orbitron", x: ` data-tm="rem"` })}${SV.T(182, 416, "MASSAI MIX", 7, "#666", { ls: 2 })}
     <rect x="238" y="326" width="100" height="100" rx="3" fill="#151515" stroke="#000"/>${SV.knob(p, "pitch", 288, 362, 20, "PITCH")}${SV.btn("pitch0", 262, 404, 52, 16, "PITCH 0", "", { isz: 7, fill: "#333" })}
     <rect x="54" y="442" width="252" height="34" rx="4" fill="#111" stroke="#000"/>${SV.rbtn("toggle", 140, 459, 13, "▶❚❚", { fill: "#1a1a1a", stroke: "#555", ic: "#ddd", isz: 8, ring: "#ff7a1a", st: "play" })}${SV.rbtn("cue", 220, 459, 13, "CUE", { fill: "#1a1a1a", stroke: "#555", ic: "#ff9a3a", isz: 7 })}
     ${[[20, 16], [340, 16], [20, 304], [340, 304]].map(([x, y]) => SV.screw(x, y, 3)).join("")}</svg>`; },

  // 4. Neon purple / green turntable
  neon(i, T, A) { const p = "ne";
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <linearGradient id="${p}ed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b44dff"/><stop offset=".55" stop-color="#7a2cff"/><stop offset="1" stop-color="#4dff6a"/></linearGradient>
     <linearGradient id="${p}vy" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a0a5a"/><stop offset=".45" stop-color="#7a3cff"/><stop offset=".55" stop-color="#3ad84a"/><stop offset="1" stop-color="#0a3a12"/></linearGradient>
     <radialGradient id="${p}vg" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
     <radialGradient id="${p}rb" cx=".4" cy=".35"><stop offset="0" stop-color="#d6b8ff"/><stop offset="1" stop-color="#3a0a7a"/></radialGradient></defs>
     <rect width="360" height="480" fill="#000"/>
     <rect x="14" y="10" width="332" height="460" rx="20" fill="#08060e" stroke="url(#${p}ed)" stroke-width="8" stroke-opacity=".25"/><rect x="14" y="10" width="332" height="460" rx="20" fill="none" stroke="url(#${p}ed)" stroke-width="2.4"/>
     <rect x="34" y="28" width="150" height="58" rx="8" fill="#0c0a14" stroke="#b44dff" stroke-opacity=".7"/>${SV.spec(44, 34, 130, 26, 16, "#7dff6a")}${SV.T(109, 74, esc(cut(i.title || "MASSAI MIX", 22)), 9.5, "#e6d4ff")}${SV.T(109, 83, "", 7, "#7dff6a", { x: ` data-tm="both"` })}
     ${SV.rbtn("startstop", 46, 130, 17, "⏻", { p, stroke: "#b44dff", ic: "#fff", isz: 12, label: "START", lc: "#c9a6ff" })}${SV.rbtn("rpm", 46, 188, 14, "33/45", { p, stroke: "#b44dff", ic: "#fff", isz: 7, label: "RPM", lc: "#c9a6ff" })}
     <g data-pk="disc" style="cursor:grab"><circle cx="186" cy="262" r="150" fill="#0a0812" stroke="#b44dff" stroke-opacity=".4"/>${SV.strobe(186, 262, 143, 90, "#9a7aff")}
      <g data-spin="186 262 1"><circle cx="186" cy="262" r="134" fill="url(#${p}vy)"/>${SV.grooves(186, 262, 50, 132, 4, "#000", .35)}<circle cx="186" cy="262" r="134" fill="url(#${p}vg)"/>
       <path d="M186 128 A134 134 0 0 1 300 196" stroke="#fff" stroke-opacity=".12" stroke-width="26" fill="none"/>${SV.label(p, 186, 262, 44, "#7a2cff")}<circle cx="186" cy="262" r="4" fill="#ddd"/></g></g>
     <path d="M226 10 C226 120 240 150 220 200 C200 250 230 300 260 330 C290 360 200 380 150 380 C110 380 100 420 104 480" fill="none" stroke="#9a6aff" stroke-width="2.5" stroke-dasharray="14 10" data-dash="1.2" opacity=".9"/>
     <circle cx="300" cy="96" r="38" fill="#0c0a14" stroke="#7a2cff" stroke-width="2"/><circle cx="300" cy="96" r="26" fill="url(#${p}kchrome)"/><circle cx="300" cy="96" r="10" fill="#333"/>
     <g data-pk="arm" data-armp="300 96 -20 -8 14" style="cursor:pointer"><path d="M300 96 L304 250 L282 296" stroke="#4dff6a" stroke-opacity=".3" stroke-width="12" fill="none"/><path d="M300 96 L304 250 L282 296" stroke="#d8d8e8" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="270" y="290" width="24" height="16" rx="2" fill="#c9c9d9" transform="rotate(30 282 298)"/></g>
     ${SV.rbtn("toggle", 58, 430, 24, "▶❚❚", { p, stroke: "#b44dff", ic: "#fff", isz: 11, ring: "#4dff6a", st: "play" })}${SV.rbtn("cue", 112, 440, 11, "CUE", { p, stroke: "#b44dff", ic: "#fff", isz: 6 })}
     <rect x="142" y="420" width="104" height="40" rx="8" fill="#0c0a14" stroke="#7a2cff"/>${SV.btn("prev", 148, 426, 44, 28, "|◀◀", "tap_prev", { fill: "#1a1030", stroke: "#7a2cff", isz: 10, lit: "#4dff6a" })}${SV.btn("next", 196, 426, 44, 28, "▶▶|", "tap_next", { fill: "#1a1030", stroke: "#7a2cff", isz: 10, lit: "#4dff6a" })}
     <g data-sl="pitch y 70"><rect x="296" y="386" width="12" height="76" rx="4" fill="#0c0a14" stroke="#7a2cff"/>${SV.T(318, 392, "+", 9, "#c9a6ff")}${SV.T(318, 462, "−", 9, "#c9a6ff")}<g data-slr="pitch y 70 389"><rect x="288" y="420" width="28" height="10" rx="2" fill="#d6c6ff" stroke="#7a2cff"/><circle cx="292" cy="425" r="2" fill="#4dff6a"/><circle cx="312" cy="425" r="2" fill="#b44dff"/></g></g></svg>`; },

  // 5. MASSAI POD - click wheel
  pod(i, T, A) { const p = "pd";
    let lines = ""; for (let n = 0; n < 7; n++) lines += `<line x1="0" y1="${250 + n * 8}" x2="44" y2="${250 + n * 8}" stroke="#c4cbd0"/><line x1="316" y1="${250 + n * 8}" x2="360" y2="${250 + n * 8}" stroke="#c4cbd0"/>`;
    let dots = ""; for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2; dots += `<circle cx="${(180 + 58 * Math.cos(a)).toFixed(1)}" cy="${(300 + 58 * Math.sin(a)).toFixed(1)}" r="3" fill="#c8cdd2"/>`; }
    return `<svg viewBox="0 0 360 480"><defs>
     <linearGradient id="${p}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f3"/><stop offset="1" stop-color="#d9dee2"/></linearGradient>
     <radialGradient id="${p}rb" cx=".4" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd5da"/></radialGradient>
     <radialGradient id="${p}sc" cx=".4" cy=".3"><stop offset="0" stop-color="#1b2a2c"/><stop offset="1" stop-color="#000"/></radialGradient>
     <radialGradient id="${p}wh" cx=".45" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dde2e6"/></radialGradient>
     <linearGradient id="${p}tl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22e6c8"/><stop offset="1" stop-color="#0a9a8a"/></linearGradient></defs>
     <rect width="360" height="480" fill="url(#${p}bg)"/><rect x="0" y="92" width="360" height="12" fill="#c9cfd4"/><rect x="0" y="92" width="360" height="4" fill="#e9ecee"/>${lines}
     ${SV.rbtn("prev", 42, 42, 24, "|◀◀", { p, ic: "#222", isz: 10 })}${SV.rbtn("next", 318, 42, 24, "▶▶|", { p, ic: "#222", isz: 10 })}
     <circle cx="180" cy="80" r="74" fill="#b6bdc3"/><circle cx="180" cy="80" r="68" fill="url(#${p}sc)" stroke="#555" stroke-width="3"/><ellipse cx="166" cy="42" rx="34" ry="16" fill="#fff" opacity=".08"/>
     ${SV.T(180, 46, "🔊", 10, "#22e6c8")}${SV.T(180, 62, "NOW PLAYING", 10, "#22e6c8", { f: "Orbitron", ls: 1 })}${SV.T(180, 78, esc(cut(i.title || "MASSAI MIX", 18)), 10, "#bff", { f: "Rajdhani" })}${SV.T(180, 94, "", 11, "#22e6c8", { f: "Orbitron", x: ` data-tm="both"` })}${SV.spec(146, 100, 68, 26, 12, "#22e6c8")}
     <circle cx="44" cy="150" r="6" fill="#222" stroke="#999" stroke-width="2"/><circle cx="316" cy="150" r="6" fill="#222" stroke="#999" stroke-width="2"/>
     ${SV.rbtn("rew", 70, 192, 22, "◀◀", { p, ic: "#13b5a0", isz: 11 })}${SV.rbtn("ff", 290, 192, 22, "▶▶", { p, ic: "#13b5a0", isz: 11 })}
     <circle cx="180" cy="300" r="128" fill="#c9cfd4"/><circle cx="180" cy="300" r="122" fill="#e3e7ea"/>
     <g data-pk="wheel" style="cursor:grab"><circle cx="180" cy="300" r="112" fill="url(#${p}tl)"/><circle cx="180" cy="300" r="112" fill="none" stroke="#7ff5e4" stroke-width="2"/>
      <path d="" data-progarc="180 300 102" fill="none" stroke="#e8fffb" stroke-width="7" stroke-linecap="round"/><circle cx="180" cy="300" r="92" fill="url(#${p}wh)" stroke="#bfc6cb"/>${dots}
      ${SV.T(180, 228, "MENU", 9, "#9aa3ab", { ls: 2 })}${SV.T(118, 304, "|◀◀", 9, "#9aa3ab")}${SV.T(242, 304, "▶▶|", 9, "#9aa3ab")}${SV.T(180, 384, "▶❚❚", 10, "#9aa3ab")}</g>
     <g data-pk="toggle" style="cursor:pointer"><circle cx="180" cy="300" r="34" fill="url(#${p}rb)" stroke="#c4cbd0"/><circle cx="180" cy="300" r="34" fill="none" stroke="#22e6c8" stroke-width="3" data-st="play" data-off="0"/>${SV.T(180, 306, "MASSAI", 9, "#9aa3ab", { f: "Orbitron", ls: 1 })}</g>
     <line x1="70" y1="410" x2="70" y2="480" stroke="#c4cbd0"/><line x1="290" y1="410" x2="290" y2="480" stroke="#c4cbd0"/><line x1="180" y1="428" x2="180" y2="440" stroke="#c4cbd0"/>
     ${SV.rbtn("play", 70, 430, 26, "▶", { p, ic: "#13b5a0", isz: 16 })}${SV.rbtn("lib", 180, 452, 22, "⌂", { p, ic: "#13b5a0", isz: 16 })}${SV.rbtn("pause", 290, 430, 26, "❚❚", { p, ic: "#13b5a0", isz: 14 })}
     <circle cx="120" cy="456" r="6" fill="#222" stroke="#999" stroke-width="2"/><circle cx="240" cy="456" r="6" fill="#222" stroke="#999" stroke-width="2"/></svg>`; },

  // 6. Silver ring dial
  ring(i, T, A) { const p = "rg", en = LANG === "en";
    const cx = 300, cy = 312, R1 = 150, R0 = 104;
    const seg = (a0, a1, pk, ic) => { const P = (r, a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)], [x0, y0] = P(R1, a0), [x1, y1] = P(R1, a1), [x2, y2] = P(R0 + 6, a1), [x3, y3] = P(R0 + 6, a0), [mx, my] = P((R1 + R0) / 2 + 3, (a0 + a1) / 2);
      return `<g data-pk="${pk}" style="cursor:pointer"><path d="M${x0} ${y0} A${R1} ${R1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${R0 + 6} ${R0 + 6} 0 0 0 ${x3} ${y3}Z" fill="url(#${p}sg)" stroke="#6b7278" stroke-width="1.5"/>${SV.T(mx, my + 7, ic, 19, pk === "toggle" ? "#1f8a2a" : "#1d1d1d")}</g>`; };
    const pill = (pk, y, l) => `<g data-pk="${pk}" style="cursor:pointer"><rect x="16" y="${y}" width="106" height="32" rx="9" fill="#eceff1" stroke="#9aa1a7" stroke-width="2"/><rect x="18" y="${y + 2}" width="102" height="28" rx="8" fill="url(#${p}pl)"/>${SV.T(69, y + 21, l, 13, "#1f2a2f", { f: "Rajdhani" })}</g>`;
    const bars = (() => { let s = ""; for (let n = 0; n < 12; n++) { const x = 225 + n * 7.4; s += `<rect x="${x}" y="82" width="5" height="4" fill="#9a9a9a" stroke="#3ad84a" stroke-width=".8"/>`; } return `<g data-spec="84 58 4 2 c">${s}</g>`; })();
    return `<svg viewBox="0 0 360 480"><defs>
     <linearGradient id="${p}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2e6e9"/><stop offset="1" stop-color="#cfd4d8"/></linearGradient>
     <linearGradient id="${p}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f8"/><stop offset="1" stop-color="#a9aeb2"/></linearGradient>
     <linearGradient id="${p}sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfbfb"/><stop offset="1" stop-color="#cdd1d4"/></linearGradient>
     <linearGradient id="${p}pl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fafbfb"/><stop offset="1" stop-color="#dde1e4"/></linearGradient>
     <clipPath id="${p}ph"><circle cx="102" cy="222" r="50"/></clipPath></defs>
     <rect width="360" height="480" fill="url(#${p}bg)"/><line x1="62" y1="0" x2="62" y2="480" stroke="#9aa1a7"/>
     <circle cx="104" cy="88" r="78" fill="#fff" opacity=".6"/><circle cx="104" cy="88" r="74" fill="url(#${p}c)" stroke="#8a9196" stroke-width="2"/>
     ${SV.T(104, 42, en ? "Artist" : "Msanii", 13, "#222", { f: "Rajdhani", w: 500 })}${SV.T(104, 58, esc(cut(i.artist || "DJ MASSAI", 20)), 10, "#333", { w: 500 })}
     <rect x="54" y="72" width="100" height="3" rx="1.5" fill="#999"/><rect x="54" y="72" width="0" height="3" rx="1.5" fill="#1f8a2a" data-prog="100"/><g data-progx="100"><circle cx="54" cy="73.5" r="5" fill="#1f8a2a"/></g>
     ${SV.T(54, 92, "", 9, "#222", { a: "start", x: ` data-tm="pos"` })}${SV.T(154, 92, "", 9, "#222", { a: "end", x: ` data-tm="dur"` })}${SV.T(104, 112, en ? "Title" : "Wimbo", 13, "#222", { f: "Rajdhani", w: 500 })}${SV.T(104, 128, esc(cut(i.title || "MASSAI MIX", 22)), 10, "#333", { w: 500 })}
     <circle cx="268" cy="84" r="62" fill="#fff" opacity=".6"/><circle cx="268" cy="84" r="58" fill="url(#${p}c)" stroke="#8a9196" stroke-width="2"/><line x1="214" y1="84" x2="322" y2="84" stroke="#888"/>${bars}
     <circle cx="102" cy="222" r="56" fill="#fff" opacity=".6"/><circle cx="102" cy="222" r="54" fill="#ccc" stroke="#8a9196" stroke-width="3"/><g data-spin="102 222 .25"><image href="${artPic()}" x="52" y="172" width="100" height="100" clip-path="url(#${p}ph)" preserveAspectRatio="xMidYMid slice"/></g>
     ${pill("lib", 296, en ? "Library" : "Maktaba")}${pill("am", 334, "Automix")}${pill("gv", 372, "Groove")}<g data-pk="toggle" style="cursor:pointer"><rect x="16" y="410" width="106" height="32" rx="9" fill="#eceff1" stroke="#9aa1a7" stroke-width="2"/><rect x="18" y="412" width="102" height="28" rx="8" fill="url(#${p}pl)"/><rect x="18" y="412" width="102" height="28" rx="8" fill="#3ad84a" data-st="play" data-off="0" data-onv=".55"/>${SV.T(69, 431, en ? "Music" : "Muziki", 13, "#1f2a2f")}</g>${pill("look", 448, en ? "Look" : "Mwonekano")}
     <circle cx="${cx}" cy="${cy}" r="${R1 + 8}" fill="#bfc4c8" stroke="#8a9196" stroke-width="2"/>
     ${seg(182, 238, "toggle", "▶❚❚")}${seg(240, 270, "next", "▶▶|")}${seg(272, 302, "sfx", "🎚")}${seg(304, 334, "volup", "🔊")}${seg(124, 180, "prev", "|◀◀")}${seg(94, 122, "am", "☰")}${seg(64, 92, "voldn", "🔉")}
     <circle cx="${cx}" cy="${cy}" r="${R0}" fill="url(#${p}c)" stroke="#8a9196" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${R0 - 6}" fill="none" stroke="#1f8a2a" stroke-width="2"/>
     <rect x="${cx - 74}" y="${cy - 26}" width="120" height="52" rx="26" fill="#eef0f1" stroke="#1f8a2a" stroke-width="3"/>${SV.T(cx - 50, cy + 9, "", 24, "#333", { f: "Rajdhani", x: ` data-tm="hh"` })}${SV.T(cx + 18, cy + 9, "", 24, "#333", { f: "Rajdhani", x: ` data-tm="mm"` })}
     <circle cx="${cx - 16}" cy="${cy}" r="11" fill="#fff" stroke="#1f8a2a" stroke-width="2"/>${SV.T(cx - 16, cy + 4, "", 10, "#1f8a2a", { x: ` data-tm="ss"` })}
     ${SV.rbtn("rec", cx - 60, cy - 66, 13, "●", { fill: "#e6e9eb", stroke: "#999", ic: "#d22", isz: 11 })}${SV.rbtn("mic", cx - 60, cy + 66, 13, "🎙", { fill: "#e6e9eb", stroke: "#999", isz: 10 })}${SV.rbtn("vis", cx - 82, cy + 32, 11, "✦", { fill: "#e6e9eb", stroke: "#999", ic: "#555", isz: 10 })}</svg>`; },

  // 7. Sci-fi panel
  scifi(i, T, A) { const p = "sf";
    let globe = `<circle cx="0" cy="0" r="40" fill="none" stroke="#3ac8ff" stroke-width="1.2"/>`; for (const rx of [10, 22, 33]) globe += `<ellipse cx="0" cy="0" rx="${rx}" ry="40" fill="none" stroke="#3ac8ff" stroke-opacity=".7" stroke-width=".8"/>`; for (const y of [-26, -12, 0, 12, 26]) { const w = Math.sqrt(1600 - y * y); globe += `<line x1="${-w}" y1="${y}" x2="${w}" y2="${y}" stroke="#3ac8ff" stroke-opacity=".6" stroke-width=".8"/>`; }
    const leds = [[16, 40], [16, 300], [344, 130], [344, 360], [200, 470], [120, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#ff9a2a"/>`).join("");
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <linearGradient id="${p}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2c30"/><stop offset="1" stop-color="#121316"/></linearGradient>
     <linearGradient id="${p}or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb21e"/><stop offset="1" stop-color="#d8820a"/></linearGradient>
     <linearGradient id="${p}scr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1a26"/><stop offset="1" stop-color="#03080c"/></linearGradient></defs>
     <rect width="360" height="480" fill="url(#${p}bg)"/><path d="M0 0 H70 L110 40 V120 L60 170 V480 H0Z" fill="url(#${p}or)"/><path d="M0 0 H70 L110 40 V120 L60 170 V480 H0Z" fill="#000" opacity=".15"/>${[0, 1, 2, 3].map(n => `<path d="M${46 + n * 8} 20 l18 18" stroke="#000" stroke-width="5"/>`).join("")}${SV.T(34, 62, "⚠", 16, "#000")}
     <rect x="74" y="40" width="276" height="436" rx="14" fill="#1a1b1e" stroke="#000" stroke-width="2"/><path d="M74 54 H346" stroke="#3ac8ff" stroke-opacity=".5"/>${leds}
     ${SV.T(330, 28, "MASSAI MIX", 13, "#eee", { a: "end", f: "Orbitron", w: 900 })}
     <rect x="134" y="62" width="206" height="118" rx="8" fill="#000" stroke="#333"/><rect x="140" y="68" width="194" height="106" rx="5" fill="url(#${p}scr)" stroke="#3ac8ff" stroke-opacity=".6"/>
     ${SV.T(148, 82, "MASSAI ANALYSIS", 8, "#9be4ff", { a: "start", ls: 1 })}<g transform="translate(270 124)"><g data-spin="0 0 .3">${globe}</g></g>${SV.T(148, 104, esc(cut(i.title || "MASSAI MIX", 16)), 10, "#e6f8ff", { a: "start" })}${SV.T(148, 118, esc(cut(i.artist || "", 18)), 8, "#7ab8d0", { a: "start" })}
     ${SV.T(148, 146, "", 15, "#e6f8ff", { a: "start", f: "Orbitron", x: ` data-bpm="1"` })}${SV.T(148, 160, "BPM • STATUS", 7, "#3ac8ff", { a: "start" })}
     <rect x="134" y="190" width="206" height="74" rx="8" fill="#000" stroke="#333"/><rect x="140" y="196" width="194" height="62" rx="5" fill="url(#${p}scr)" stroke="#3ac8ff" stroke-opacity=".6"/>${SV.T(148, 208, "DATA LINK", 7, "#9be4ff", { a: "start" })}${SV.T(326, 208, "", 9, "#e6f8ff", { a: "end", x: ` data-tm="pos"` })}${SV.spec(148, 212, 178, 40, 24, "#3ac8ff", "u", .9)}
     ${SV.knob(p, "pvol", 104, 96, 20, "", "black", "#3ac8ff")}<circle cx="104" cy="96" r="24" fill="none" stroke="#3ac8ff" stroke-width="2.5" data-lvl=".4 1"/>${SV.knob(p, "low", 104, 162, 17, "", "chrome")}${SV.knob(p, "mid", 104, 222, 17, "", "black", "#999")}${SV.knob(p, "high", 104, 282, 17, "", "chrome")}
     ${SV.T(104, 128, "VOL", 7, "#3ac8ff")}${SV.T(104, 192, "LOW", 7, "#aaa")}${SV.T(104, 252, "MID", 7, "#aaa")}${SV.T(104, 312, "HIGH", 7, "#aaa")}
     <g data-sl="filt x 180">${SV.T(146, 286, "FILTER", 7, "#ccc", { a: "start" })}${SV.T(334, 286, "MAX", 7, "#ccc", { a: "end" })}<rect x="146" y="292" width="188" height="12" rx="6" fill="#000" stroke="#444"/><rect x="150" y="296" width="180" height="4" rx="2" fill="#3ac8ff" opacity=".5"/><g data-slr="filt x 180 150"><rect x="232" y="288" width="16" height="20" rx="3" fill="url(#${p}kchrome)" stroke="#000"/></g></g>
     <rect x="134" y="316" width="94" height="22" rx="4" fill="#000" stroke="#333"/>${SV.T(140, 331, "▣ ▲ ▲", 9, "#3ac8ff", { a: "start" })}${SV.T(222, 332, "", 11, "#eee", { a: "end", f: "Orbitron", x: ` data-tm="rem"` })}
     <rect x="96" y="352" width="104" height="38" rx="6" fill="#000" stroke="#ff9a2a" stroke-opacity=".6"/>${SV.T(104, 366, "OPTIMAL", 7, "#ff9a2a", { a: "start" })}${SV.T(104, 378, "ACTIVE", 7, "#ff9a2a", { a: "start" })}${SV.T(192, 381, "", 15, "#ffb21e", { a: "end", f: "Orbitron", x: ` data-bpm="1"` })}
     <g data-pk="disc" style="cursor:grab"><circle cx="270" cy="392" r="66" fill="#0a0a0c" stroke="#000"/><circle cx="270" cy="392" r="62" fill="none" stroke="#3ac8ff" stroke-width="3" data-lvl=".35 1"/><circle cx="270" cy="392" r="52" fill="url(#${p}kblack)"/><g data-spin="270 392 1"><circle cx="270" cy="392" r="44" fill="url(#${p}kchrome)" opacity=".9"/><line x1="270" y1="392" x2="306" y2="370" stroke="#3ac8ff" stroke-width="3"/></g><circle cx="270" cy="392" r="8" fill="#222"/></g>
     ${SV.btn("prev", 92, 404, 34, 26, "|◀◀", "tap_prev", { fill: "#111", stroke: "#3ac8ff", ic: "#9be4ff", isz: 9, lit: "#3ac8ff" })}${SV.btn("toggle", 130, 404, 34, 26, "▶❚❚", "play", { fill: "#111", stroke: "#3ac8ff", ic: "#9be4ff", isz: 9, lit: "#3ac8ff", onv: .35 })}${SV.btn("next", 168, 404, 34, 26, "▶▶|", "tap_next", { fill: "#111", stroke: "#3ac8ff", ic: "#9be4ff", isz: 9, lit: "#3ac8ff" })}
     ${SV.btn("rec", 92, 438, 52, 22, "● REC", "rec", { fill: "#111", stroke: "#ff9a2a", ic: "#ff9a2a", isz: 9 })}${SV.btn("cue", 150, 438, 52, 22, "CUE", "", { fill: "#111", stroke: "#ff9a2a", ic: "#ff9a2a", isz: 9 })}</svg>`; },

  // 8. Blue CDJ
  cdj(i, T, A) { const p = "cd";
    let dimp = ""; for (let n = 0; n < 28; n++) { const a = n / 28 * Math.PI * 2; dimp += `<ellipse cx="${(180 + 122 * Math.cos(a)).toFixed(1)}" cy="${(276 + 122 * Math.sin(a)).toFixed(1)}" rx="7" ry="10" transform="rotate(${(a * 180 / Math.PI + 90).toFixed(0)} ${(180 + 122 * Math.cos(a)).toFixed(1)} ${(276 + 122 * Math.sin(a)).toFixed(1)})" fill="#0a0d18" stroke="#1d2440"/>`; }
    const sb = (pk, x, y, l, st) => SV.btn(pk, x, y, 40, 18, l, st, { fill: "#11141f", stroke: "#3a5aff", ic: "#9fb4ff", isz: 7.5, lit: "#3a5aff" });
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <linearGradient id="${p}bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1d24"/><stop offset="1" stop-color="#0b0c10"/></linearGradient>
     <radialGradient id="${p}pl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2c3040"/><stop offset=".8" stop-color="#11131a"/><stop offset="1" stop-color="#05060a"/></radialGradient>
     <pattern id="${p}hx" width="8" height="7" patternUnits="userSpaceOnUse"><path d="M0 3.5 L2 0 H6 L8 3.5 L6 7 H2Z" fill="none" stroke="#2a3a8a" stroke-opacity=".35" stroke-width=".6"/></pattern>
     <radialGradient id="${p}rb" cx=".4" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9ea6b0"/></radialGradient></defs>
     <rect width="360" height="480" fill="#000"/><rect x="6" y="4" width="348" height="472" rx="12" fill="url(#${p}bd)" stroke="#2a2d38"/>
     <rect x="62" y="12" width="236" height="96" rx="5" fill="#000" stroke="#3a3f50"/><rect x="66" y="16" width="228" height="88" rx="3" fill="#05070f"/>
     ${SV.T(72, 28, esc(cut(i.title || "MASSAI MIX", 30)), 9.5, "#e8ecff", { a: "start" })}${SV.T(288, 28, "", 9, "#ff9a2a", { a: "end", f: "Orbitron", x: ` data-bpm="1"` })}
     <g>${SV.wave(72, 34, 216, 34, "#3a8aff")}<rect x="72" y="34" width="0" height="34" fill="#ff7a2a" opacity=".45" data-prog="216"/><g data-progx="216"><line x1="72" y1="32" x2="72" y2="70" stroke="#fff" stroke-width="1.4"/></g></g>
     ${SV.spec(72, 72, 120, 24, 14, "#7a5aff")}${SV.T(288, 86, "", 17, "#fff", { a: "end", f: "Orbitron", x: ` data-tm="rem"` })}${SV.T(288, 98, "REMAIN", 6.5, "#8a90a8", { a: "end" })}
     ${sb("lib", 14, 16, "BROWSE")}${sb("am", 14, 40, "AUTOMIX")}${sb("gv", 14, 64, "GROOVE")}${sb("look", 14, 88, "LOOK")}
     <circle cx="326" cy="40" r="22" fill="#0a0a0f" stroke="#3a5aff" stroke-width="2" data-lvl=".3 1"/><circle cx="326" cy="40" r="15" fill="url(#${p}kchrome)"/>${SV.T(326, 76, "MASSAI", 7, "#8a90a8", { f: "Orbitron" })}
     <g data-pk="seek" style="cursor:pointer"><rect x="62" y="114" width="236" height="12" rx="6" fill="#0a0a0f" stroke="#2a2d38"/>${Array.from({ length: 40 }, (_, n) => `<line x1="${72 + n * 5.6}" y1="117" x2="${72 + n * 5.6}" y2="123" stroke="#555a6a"/>`).join("")}<g data-progx="216"><path d="M72 112 l-4 -6 h8z" fill="#3a8aff"/></g></g>
     ${SV.rbtn("loop", 86, 146, 13, "IN", { fill: "#e8e8ee", stroke: "#3a5aff", ic: "#222", isz: 8, ring: "#ffb02a", st: "loop" })}${SV.rbtn("loopx", 120, 146, 13, "OUT", { fill: "#e8e8ee", stroke: "#3a5aff", ic: "#222", isz: 7 })}${SV.T(103, 168, "LOOP 4", 6.5, "#8a90a8")}
     ${SV.rbtn("cue", 252, 146, 11, "CALL", { fill: "#222", stroke: "#3a5aff", ic: "#9fb4ff", isz: 5.5 })}${SV.rbtn("pitch0", 284, 146, 11, "±0", { fill: "#222", stroke: "#3a5aff", ic: "#9fb4ff", isz: 7 })}
     <rect x="56" y="152" width="248" height="248" rx="10" fill="url(#${p}hx)" opacity=".9"/>
     <g data-pk="disc" style="cursor:grab"><circle cx="180" cy="276" r="140" fill="#0a0c16" stroke="#3a5aff" stroke-width="6" stroke-opacity=".25"/><circle cx="180" cy="276" r="137" fill="none" stroke="#3a6aff" stroke-width="2.5" data-lvl=".45 1"/>${dimp}
      <circle cx="180" cy="276" r="108" fill="url(#${p}pl)" stroke="#2a2f45"/><g data-spin="180 276 1"><path d="M180 172 A104 104 0 0 1 270 224" stroke="#fff" stroke-opacity=".08" stroke-width="40" fill="none"/>${SV.grooves(180, 276, 50, 104, 7, "#fff", .04)}</g>
      <circle cx="180" cy="276" r="40" fill="#05060a" stroke="#3a5aff" stroke-width="2"/><g data-spin="180 276 1">${SV.label(p, 180, 276, 32, "#1a2a6a")}<rect x="178" y="244" width="4" height="12" fill="#fff"/></g></g>
     ${SV.btn("hcA", 12, 160, 38, 22, "A", "hc0", { fill: "#11141f", stroke: "#3a5aff", ic: "#9fb4ff", isz: 10, lit: "#3a5aff", label: "HOT CUE", lc: "#8a90a8" })}${SV.btn("hcB", 12, 188, 38, 22, "B", "hc1", { fill: "#11141f", stroke: "#3a5aff", ic: "#9fb4ff", isz: 10, lit: "#3a5aff" })}${SV.btn("hcC", 12, 216, 38, 22, "C", "hc2", { fill: "#11141f", stroke: "#3a5aff", ic: "#9fb4ff", isz: 10, lit: "#3a5aff" })}
     ${SV.T(31, 262, "TRACK", 6.5, "#8a90a8")}${SV.btn("prev", 12, 266, 18, 18, "|◀", "tap_prev", { isz: 7, fill: "#222" })}${SV.btn("next", 32, 266, 18, 18, "▶|", "tap_next", { isz: 7, fill: "#222" })}
     ${SV.T(31, 302, "SEARCH", 6.5, "#8a90a8")}${SV.btn("rew", 12, 306, 18, 18, "◀◀", "hold_rew", { isz: 6.5, fill: "#222" })}${SV.btn("ff", 32, 306, 18, 18, "▶▶", "hold_ff", { isz: 6.5, fill: "#222" })}
     ${SV.btn("rec", 12, 340, 38, 18, "● REC", "rec", { isz: 7, fill: "#222", ic: "#ff5a5a", lit: "#b01818" })}
     <g data-pk="cue" style="cursor:pointer"><circle cx="38" cy="398" r="26" fill="#000"/><circle cx="38" cy="398" r="23" fill="none" stroke="#ff9a2a" stroke-width="4"/><circle cx="38" cy="398" r="19" fill="url(#${p}rb)"/>${SV.T(38, 402, "CUE", 9, "#222")}</g>
     <g data-pk="toggle" style="cursor:pointer"><circle cx="38" cy="450" r="26" fill="#000"/><circle cx="38" cy="450" r="23" fill="none" stroke="#2a8a2a" stroke-width="4"/><circle cx="38" cy="450" r="23" fill="none" stroke="#4dff6a" stroke-width="4" data-st="play" data-off="0"/><circle cx="38" cy="450" r="19" fill="url(#${p}rb)"/>${SV.T(38, 454, "▶❚❚", 9, "#222")}</g>
     ${SV.btn("rpm", 312, 160, 40, 18, "VINYL", "", { fill: "#11141f", stroke: "#3a5aff", ic: "#9fb4ff", isz: 7 })}${SV.T(332, 198, "TEMPO", 7, "#8a90a8")}${SV.T(332, 208, "±8%", 7, "#8a90a8")}
     <g data-sl="pitch y 150"><rect x="322" y="236" width="20" height="170" rx="4" fill="#05060a" stroke="#3a5aff"/>${Array.from({ length: 15 }, (_, n) => `<line x1="314" y1="${246 + n * 10.5}" x2="320" y2="${246 + n * 10.5}" stroke="#3a5aff" stroke-opacity=".6"/>`).join("")}<g data-slr="pitch y 150 246"><rect x="312" y="315" width="40" height="12" rx="2" fill="#c8cbd6" stroke="#000"/><line x1="314" y1="321" x2="350" y2="321" stroke="#3a5aff" stroke-width="2"/></g></g>
     ${SV.T(180, 448, "MASSAI MIX", 15, "#c8cbd6", { f: "Orbitron", w: 900, ls: 3 })}${SV.T(180, 464, "MULTI PLAYER", 7, "#6a7088", { ls: 4 })}</svg>`; },

  // 9. Hard disk - platter spins, the arm follows the song
  disk(i, T, A) { const p = "hd";
    let pins = ""; for (let n = 0; n < 26; n++) pins += `<rect x="${110 + n * 5.6}" y="0" width="3" height="12" fill="#d8b04a"/>`;
    return `<svg viewBox="0 0 360 480"><defs>
     <radialGradient id="${p}pl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f2f3f4"/><stop offset=".7" stop-color="#c9ccd0"/><stop offset="1" stop-color="#9ea2a7"/></radialGradient>
     <linearGradient id="${p}sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
     <linearGradient id="${p}al" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6e8ea"/><stop offset="1" stop-color="#8d9196"/></linearGradient>
     <linearGradient id="${p}pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0a040"/><stop offset="1" stop-color="#b8601a"/></linearGradient></defs>
     <rect width="360" height="480" fill="#0b0b0c"/>${pins}<rect x="18" y="12" width="324" height="456" rx="10" fill="#151617" stroke="#000" stroke-width="2"/>
     ${[[32, 26], [328, 26], [32, 454], [328, 454], [32, 240], [328, 240]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#2a2b2d"/>` + SV.screw(x, y, 5)).join("")}
     <path d="M46 62 q-12 30 4 70" stroke="#ddd" stroke-width="6" fill="none" stroke-linecap="round"/>
     <g data-pk="disc" style="cursor:grab"><circle cx="186" cy="206" r="164" fill="#0d0d0e"/><circle cx="186" cy="206" r="156" fill="url(#${p}pl)"/>
      <g data-spin="186 206 2.5"><path d="M186 206 L186 52 A154 154 0 0 1 300 104 Z" fill="url(#${p}sh)" opacity=".55"/><path d="M186 206 L72 308 A154 154 0 0 1 40 230 Z" fill="url(#${p}sh)" opacity=".3"/>${SV.grooves(186, 206, 50, 156, 9, "#7a7e84", .18)}</g>
      <circle cx="186" cy="206" r="44" fill="#b8bcc0" stroke="#6a6e72"/><g data-spin="186 206 2.5"><circle cx="186" cy="206" r="30" fill="url(#${p}al)"/>${[0, 60, 120, 180, 240, 300].map(a => { const x = 186 + 20 * Math.cos(a * Math.PI / 180), y = 206 + 20 * Math.sin(a * Math.PI / 180); return SV.screw(x.toFixed(1), y.toFixed(1), 3.4); }).join("")}<circle cx="186" cy="206" r="8" fill="#888"/>${SV.T(186, 210, "✱", 10, "#333")}</g></g>
     <g data-pk="arm" data-armp="236 356 -48 -35 0" style="cursor:pointer"><path d="M258 348 L214 366 L152 162 L162 158Z" fill="#000" opacity=".35" transform="translate(4 6)"/><path d="M258 348 L214 366 L152 162 L162 158Z" fill="#8d9298" stroke="#2e3236" stroke-width="1.5"/><path d="M246 344 L222 354 L176 214 L184 211Z" fill="#5d6268"/><path d="M162 158 L152 162 L146 140 L154 137Z" fill="#c9ccd0" stroke="#2e3236"/><rect x="143" y="128" width="12" height="12" rx="2" fill="#3a8aff" stroke="#123" transform="rotate(-21 149 134)"/></g>
     <circle cx="236" cy="356" r="30" fill="#a9adb1" stroke="#55595e"/><circle cx="236" cy="356" r="18" fill="url(#${p}al)"/>${SV.screw(236, 356, 6)}
     <path d="M40 350 L120 330 L140 380 L150 440 L60 450 L40 420Z" fill="#c8cbce" stroke="#6a6e72"/><circle cx="92" cy="372" r="10" fill="#e8e0c8" stroke="#8a8270"/><circle cx="120" cy="418" r="10" fill="#e8e0c8" stroke="#8a8270"/>${SV.T(98, 444, "MASSAI MIX", 7.5, "#333", { f: "Orbitron" })}
     <rect x="262" y="372" width="74" height="70" rx="4" fill="url(#${p}pcb)" stroke="#6a3a0a"/>${[0, 1, 2, 3, 4].map(n => `<rect x="${270 + n * 12}" y="380" width="6" height="10" fill="#222"/>`).join("")}${SV.T(299, 406, esc(cut(i.title || "MASSAI MIX", 12)), 7.5, "#2a1200")}${SV.T(299, 418, "", 8, "#2a1200", { f: "Orbitron", x: ` data-tm="pos"` })}${SV.T(299, 430, "", 7, "#2a1200", { x: ` data-bpm="1"` })}
     <circle cx="326" cy="458" r="4" fill="#3a1010"/><circle cx="326" cy="458" r="4" fill="#ff3a3a" data-st="play" data-off="0"/>
     ${SV.btn("prev", 156, 446, 36, 18, "|◀◀", "tap_prev", { isz: 8, fill: "#2a2b2d", stroke: "#555" })}${SV.btn("toggle", 196, 446, 36, 18, "▶❚❚", "play", { isz: 8, fill: "#2a2b2d", stroke: "#555", lit: "#3a8aff", onv: .5 })}${SV.btn("next", 236, 446, 36, 18, "▶▶|", "tap_next", { isz: 8, fill: "#2a2b2d", stroke: "#555" })}</svg>`; },

  // 10. Sunburst vinyl
  rays(i, T, A) { const p = "ry";
    let rays = ""; for (let n = 0; n < 24; n++) { const a0 = n / 24 * Math.PI * 2, a1 = (n + 0.5) / 24 * Math.PI * 2; rays += `<path d="M0 0 L${(520 * Math.cos(a0)).toFixed(0)} ${(520 * Math.sin(a0)).toFixed(0)} L${(520 * Math.cos(a1)).toFixed(0)} ${(520 * Math.sin(a1)).toFixed(0)}Z" fill="#fff" opacity=".07"/>`; }
    return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
     <radialGradient id="${p}fd" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
     <radialGradient id="${p}gl" cx=".7" cy=".3" r=".35"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
     <radialGradient id="${p}rb" cx=".4" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#777"/></radialGradient></defs>
     <rect width="360" height="480" fill="#0b0b0b"/><g transform="translate(190 270)"><g data-spin="0 0 .04">${rays}</g></g><rect width="360" height="480" fill="url(#${p}fd)"/><rect width="360" height="480" fill="url(#${p}gl)" data-lvl=".2 .9"/>
     <g data-pk="disc" style="cursor:grab"><circle cx="190" cy="282" r="152" fill="#111" stroke="#333"/>${SV.strobe(190, 282, 146, 100, "#bbb")}
      <g data-spin="190 282 1"><circle cx="190" cy="282" r="136" fill="#080808"/>${SV.grooves(190, 282, 52, 134, 3, "#fff", .06)}<path d="M190 146 A136 136 0 0 1 300 200" stroke="#fff" stroke-opacity=".1" stroke-width="22" fill="none"/>
       <circle cx="190" cy="282" r="46" fill="#d0201a"/>${SV.T(190, 276, esc(cut(i.title || "vinyl music", 16)), 10, "#fff", { f: "'Comic Sans MS','Segoe Print',cursive" })}${SV.T(190, 296, "MASSAI MIX", 7, "#ffd0c8", { ls: 2 })}<circle cx="190" cy="282" r="3" fill="#eee"/></g></g>
     <circle cx="96" cy="118" r="26" fill="#222" stroke="#555"/><circle cx="96" cy="118" r="16" fill="url(#${p}kchrome)"/>
     <g data-pk="arm" data-armp="96 118 0 12 30" style="cursor:pointer"><path d="M96 118 L250 118 L286 150" stroke="#ddd" stroke-width="5" fill="none" stroke-linecap="round" transform="rotate(0)"/><rect x="278" y="146" width="22" height="12" rx="2" fill="#eee" transform="rotate(40 289 152)"/><rect x="70" y="112" width="20" height="12" rx="2" fill="#bbb"/></g>
     <g data-sl="pitch x 96"><rect x="244" y="88" width="104" height="18" rx="3" fill="#ddd" stroke="#555"/>${Array.from({ length: 13 }, (_, n) => `<line x1="${250 + n * 7.6}" y1="${n % 3 ? 98 : 94}" x2="${250 + n * 7.6}" y2="104" stroke="#333"/>`).join("")}<g data-slr="pitch x 96 250"><rect x="290" y="82" width="10" height="30" rx="2" fill="#fff" stroke="#333"/></g></g>${SV.T(296, 124, "PITCH", 7, "#aaa")}
     ${SV.rbtn("rpm", 318, 162, 10, "45", { p, ic: "#222", isz: 7 })}${SV.rbtn("startstop", 40, 412, 15, "⏻", { p, ic: "#222", isz: 11 })}${SV.rbtn("cue", 40, 446, 10, "", { p })}${SV.T(78, 450, "III", 12, "#bbb")}
     ${SV.btn("prev", 120, 440, 40, 22, "|◀◀", "tap_prev", { fill: "#222", stroke: "#666", isz: 9, lit: "#d0201a" })}${SV.btn("toggle", 164, 440, 40, 22, "▶❚❚", "play", { fill: "#222", stroke: "#666", isz: 9, lit: "#d0201a", onv: .5 })}${SV.btn("next", 208, 440, 40, 22, "▶▶|", "tap_next", { fill: "#222", stroke: "#666", isz: 9, lit: "#d0201a" })}
     ${SV.rbtn("rec", 318, 440, 12, "●", { p, ic: "#d0201a", isz: 10 })}<rect x="300" y="404" width="10" height="16" rx="2" fill="#ddd"/><rect x="314" y="404" width="10" height="16" rx="2" fill="#ddd"/></svg>`; }
};

// 11. Clear crystal turntable (white acrylic, gold and orange)
SKIN2.crystal = function (i) { const p = "cr";
  let vent = ""; for (let n = 0; n < 8; n++) vent += `<rect x="30" y="${346 + n * 8}" width="26" height="3.5" rx="1" fill="#d8a24a" data-lvl="${0.35 + n * 0.02} 1"/>`;
  let chip = ""; for (let n = 0; n < 6; n++) chip += `<rect x="${76 + n * 5}" y="372" width="2" height="26" fill="#333"/>`;
  return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
   <linearGradient id="${p}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f5f6"/><stop offset="1" stop-color="#dcdfe2"/></linearGradient>
   <linearGradient id="${p}ac" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".5" stop-color="#eef1f4" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity=".85"/></linearGradient>
   <linearGradient id="${p}au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".5" stop-color="#d9a24a"/><stop offset="1" stop-color="#8a5a18"/></linearGradient>
   <radialGradient id="${p}vy" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#2a3640"/><stop offset=".75" stop-color="#121a20"/><stop offset="1" stop-color="#0a0e12"/></radialGradient>
   <radialGradient id="${p}lb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8a3a"/><stop offset=".7" stop-color="#ff5a1a"/><stop offset="1" stop-color="#8a1a10"/></radialGradient>
   <radialGradient id="${p}rb" cx=".4" cy=".35"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#b8802a"/></radialGradient></defs>
   <rect width="360" height="480" fill="url(#${p}bg)"/><rect x="18" y="12" width="324" height="458" rx="14" fill="#000" opacity=".08" transform="translate(6 8)"/>
   <rect x="16" y="10" width="326" height="460" rx="14" fill="url(#${p}ac)" stroke="#c4c9ce" stroke-width="2"/><rect x="22" y="16" width="314" height="448" rx="10" fill="none" stroke="#fff" stroke-width="2"/>
   ${[[30, 26], [210, 26], [326, 120], [30, 454], [326, 454]].map(([x, y]) => SV.screw(x, y, 3.2)).join("")}
   <rect x="58" y="34" width="142" height="44" rx="5" fill="#eef1f3" stroke="#b8bec4"/><rect x="64" y="40" width="54" height="32" rx="3" fill="#2a2e33"/>${SV.spec(66, 42, 50, 28, 9, "#7dff9a")}<rect x="122" y="40" width="72" height="32" rx="3" fill="#e8442a"/>${Array.from({ length: 10 }, (_, n) => `<rect x="${130 + n * 6}" y="44" width="3" height="24" fill="#2a1510"/>`).join("")}
   <rect x="58" y="82" width="142" height="16" rx="3" fill="#fff" stroke="#c4c9ce"/>${SV.T(129, 94, esc(cut(i.title || "MASSAI MIX", 26)), 9, "#333")}
   ${SV.rbtn("startstop", 54, 136, 18, "⏻", { p, stroke: "#8a5a18", ic: "#5a3a10", isz: 12, label: "START", lc: "#8a5a18" })}${SV.rbtn("rpm", 44, 186, 15, "33/45", { p, stroke: "#8a5a18", ic: "#5a3a10", isz: 7 })}<circle cx="110" cy="126" r="12" fill="url(#${p}au)" stroke="#8a5a18"/>
   <g data-pk="disc" style="cursor:grab"><circle cx="180" cy="262" r="148" fill="#fff" opacity=".5" stroke="#d8dde2" stroke-width="3"/><circle cx="180" cy="262" r="142" fill="#2b1d10"/>${SV.strobe(180, 262, 138, 110, "#e8b85a")}${SV.strobe(180, 262, 133, 110, "#c9963a")}
    <g data-spin="180 262 1"><circle cx="180" cy="262" r="128" fill="url(#${p}vy)"/>${SV.grooves(180, 262, 52, 126, 3.5, "#9ab", .07)}<path d="M180 136 A126 126 0 0 1 286 196" stroke="#cde" stroke-opacity=".16" stroke-width="30" fill="none"/><path d="M180 388 A126 126 0 0 1 74 328" stroke="#cde" stroke-opacity=".1" stroke-width="22" fill="none"/>
     <circle cx="180" cy="262" r="50" fill="#5a1a14"/>${labelPic() ? SV.label(p, 180, 262, 44, "#ff5a1a") : `<circle cx="180" cy="262" r="44" fill="url(#${p}lb)"/>${SV.grooves(180, 262, 8, 44, 4, "#ffd0a0", .35)}${SV.T(180, 252, "MASSAI MIX", 7.5, "#fff3e0", { f: "Orbitron", ls: 1 })}${SV.T(180, 282, esc(cut(i.artist || "", 16)), 7, "#fff3e0")}`}<circle cx="180" cy="262" r="3.5" fill="#ddd"/></g></g>
   <circle cx="282" cy="84" r="52" fill="#fff" opacity=".5" stroke="#d8dde2"/><circle cx="282" cy="84" r="42" fill="url(#${p}au)" stroke="#8a5a18"/><circle cx="282" cy="84" r="26" fill="#c98a2a" stroke="#6a4410"/><rect x="266" y="20" width="32" height="18" rx="4" fill="url(#${p}au)"/><circle cx="282" cy="84" r="9" fill="#fff0c0"/>
   <g data-pk="arm" data-armp="282 84 -16 -6 14" style="cursor:pointer"><path d="M282 84 L284 278 L262 318" stroke="#6a4410" stroke-width="8" fill="none" opacity=".3" transform="translate(3 4)"/><path d="M282 84 L284 278 L262 318" stroke="url(#${p}au)" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M250 312 l22 -4 l8 14 l-22 6z" fill="#ff7a1a" stroke="#a84a10"/><path d="M276 314 l22 -2" stroke="#ff7a1a" stroke-width="4"/></g>
   <path d="M300 140 v60" stroke="#c9963a" stroke-width="3"/><rect x="316" y="150" width="14" height="40" rx="3" fill="#2a2e33"/>
   ${vent}<rect x="66" y="362" width="80" height="52" rx="4" fill="#1a1d20"/>${chip}<rect x="110" y="374" width="30" height="10" fill="#e8442a"/><rect x="110" y="390" width="30" height="16" fill="#3a3f45"/>${SV.T(105, 410, "", 7, "#7dff9a", { x: ` data-tm="pos"` })}
   <rect x="66" y="418" width="80" height="16" rx="3" fill="#fff" stroke="#c4c9ce"/>${SV.T(106, 429, "", 8, "#c03a1a", { x: ` data-bpm="1"` })}
   ${SV.knob(p, "pvol", 62, 442, 18, "", "gold")}
   <g data-pulse="232 392 .05"><rect x="196" y="354" width="72" height="72" rx="8" fill="#f6f7f8" stroke="#c4c9ce" stroke-width="2"/><rect x="208" y="366" width="48" height="48" rx="3" fill="#fff"/>${Array.from({ length: 10 }, (_, n) => `<rect x="${212 + n * 4.4}" y="370" width="2" height="40" fill="#2a2e33"/>`).join("")}<rect x="250" y="368" width="4" height="44" fill="#e8442a"/></g>
   ${SV.knob(p, "filt", 168, 400, 12, "", "gold")}
   <rect x="148" y="434" width="132" height="28" rx="4" fill="#fff" stroke="#c4c9ce"/>${SV.btn("prev", 152, 437, 40, 22, "|◀◀", "tap_prev", { fill: "#2a2e33", stroke: "#8a5a18", isz: 9, ic: "#ffd890", lit: "#ff7a1a" })}${SV.btn("toggle", 194, 437, 40, 22, "▶❚❚", "play", { fill: "#2a2e33", stroke: "#8a5a18", isz: 9, ic: "#ffd890", lit: "#ff7a1a", onv: .5 })}${SV.btn("next", 236, 437, 40, 22, "▶▶|", "tap_next", { fill: "#2a2e33", stroke: "#8a5a18", isz: 9, ic: "#ffd890", lit: "#ff7a1a" })}
   <g data-sl="pitch y 110"><rect x="290" y="322" width="36" height="124" rx="6" fill="#f6f7f8" stroke="#c4c9ce"/><rect x="305" y="330" width="5" height="110" rx="2" fill="#2a2e33"/><rect x="292" y="384" width="6" height="4" fill="#e8442a"/><rect x="318" y="384" width="6" height="4" fill="#e8442a"/>
    <g data-slr="pitch y 110 330"><rect x="294" y="378" width="28" height="14" rx="3" fill="url(#${p}au)" stroke="#6a4410"/><line x1="296" y1="385" x2="320" y2="385" stroke="#6a4410"/></g></g>
   <rect x="292" y="450" width="40" height="14" rx="3" fill="#2a2e33"/><circle cx="302" cy="457" r="3" fill="#7dff9a" data-st="play" data-off=".2"/>${SV.rbtn("rec", 318, 457, 6, "", { fill: "#c03a1a", stroke: "#600" })}
   <rect x="148" y="466" width="66" height="10" rx="2" fill="#ff7a1a"/>${SV.T(181, 474, "MASSAI MIX", 7, "#fff", { f: "Orbitron" })}</svg>`; };

// 12. Amber tube turntable (transparent, gold, valve glow)
SKIN2.amber = function (i) { const p = "ab";
  const tubes = [[30, 70, 220], [322, 300, 150]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="8" height="${h}" rx="4" fill="#3a1a04"/><rect x="${x}" y="${y}" width="8" height="${h}" rx="4" fill="#ff9a2a" data-lvl=".35 1"/>`).join("");
  let gear = ""; for (let n = 0; n < 6; n++) gear += `<rect x="86" y="${36}" width="12" height="28" rx="3" fill="#1a1006" transform="rotate(${n * 60} 92 92)"/>`;
  let tick = ""; for (let n = 0; n < 24; n++) { const a = n / 24 * Math.PI * 2; tick += `<rect x="${(92 + 46 * Math.cos(a) - 3).toFixed(1)}" y="${(92 + 46 * Math.sin(a) - 3).toFixed(1)}" width="6" height="6" fill="url(#${p}au)" transform="rotate(${(a * 180 / Math.PI).toFixed(0)} ${(92 + 46 * Math.cos(a)).toFixed(1)} ${(92 + 46 * Math.sin(a)).toFixed(1)})"/>`; }
  return `<svg viewBox="0 0 360 480"><defs>${SV.knobDefs(p)}
   <radialGradient id="${p}bg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#3a2008"/><stop offset="1" stop-color="#080402"/></radialGradient>
   <linearGradient id="${p}gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb04a" stop-opacity=".22"/><stop offset=".5" stop-color="#ff9a2a" stop-opacity=".08"/><stop offset="1" stop-color="#ffb04a" stop-opacity=".2"/></linearGradient>
   <linearGradient id="${p}au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#d9a24a"/><stop offset="1" stop-color="#6a4410"/></linearGradient>
   <radialGradient id="${p}vy" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#2a1a0c"/><stop offset="1" stop-color="#050302"/></radialGradient>
   <radialGradient id="${p}tb" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffe0a0"/><stop offset=".4" stop-color="#ff8a1a"/><stop offset="1" stop-color="#ff8a1a" stop-opacity="0"/></radialGradient>
   <radialGradient id="${p}rb" cx=".4" cy=".35"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#8a5a18"/></radialGradient></defs>
   <rect width="360" height="480" fill="url(#${p}bg)"/>
   <rect x="14" y="14" width="332" height="430" rx="26" fill="#1a0e04" stroke="#ff9a2a" stroke-opacity=".7" stroke-width="2.5"/><rect x="14" y="14" width="332" height="430" rx="26" fill="url(#${p}gl)"/>${tubes}
   ${Array.from({ length: 14 }, (_, n) => `<rect x="${150 + (n % 7) * 22}" y="${104 + Math.floor(n / 7) * 10}" width="14" height="4" rx="1" fill="#6a4410" opacity=".6"/>`).join("")}
   <g data-spin="92 92 .6"><circle cx="92" cy="92" r="52" fill="url(#${p}au)" opacity=".9"/><circle cx="92" cy="92" r="42" fill="#2a1806"/>${gear}<circle cx="92" cy="92" r="18" fill="url(#${p}au)"/><circle cx="92" cy="92" r="6" fill="#2a1806"/>${tick}</g>
   <rect x="140" y="30" width="118" height="58" rx="6" fill="#120802" stroke="#ff9a2a" stroke-opacity=".7"/>${SV.spec(148, 36, 102, 40, 18, "#ff9a2a")}${SV.T(199, 84, esc(cut(i.title || "MASSAI MIX", 20)), 7.5, "#ffcf8a")}
   <circle cx="298" cy="70" r="42" fill="#2a1806" stroke="url(#${p}au)" stroke-width="3"/><circle cx="298" cy="70" r="28" fill="url(#${p}au)"/><circle cx="298" cy="70" r="12" fill="#3a2410"/>
   <g data-pk="disc" style="cursor:grab"><circle cx="176" cy="262" r="150" fill="#100802" stroke="url(#${p}au)" stroke-width="3"/>
    <g data-spin="176 262 1"><circle cx="176" cy="262" r="142" fill="url(#${p}vy)"/>${SV.grooves(176, 262, 56, 140, 3, "#ffb04a", .06)}<path d="M176 120 A142 142 0 0 1 296 186" stroke="#ffcf8a" stroke-opacity=".18" stroke-width="34" fill="none"/><path d="M176 404 A142 142 0 0 1 56 338" stroke="#ffcf8a" stroke-opacity=".12" stroke-width="26" fill="none"/>
     ${labelPic() ? SV.label(p, 176, 262, 52, "#ff7a1a") : `<circle cx="176" cy="262" r="52" fill="#ff7a1a"/>${SV.T(176, 236, "MASSAI MIX", 9, "#2a1006", { f: "Orbitron", w: 900 })}${SV.T(176, 260, esc(cut(i.title || "MASSAI MIX", 18)), 9, "#2a1006")}${SV.T(176, 274, esc(cut(i.artist || "", 18)), 7, "#2a1006")}${SV.T(150, 292, "33⅓", 6.5, "#2a1006")}${SV.T(202, 292, "STEREO", 6.5, "#2a1006")}`}<circle cx="176" cy="262" r="3.5" fill="#ddd"/></g></g>
   <g data-pk="arm" data-armp="298 70 -14 -5 14" style="cursor:pointer"><path d="M298 70 C318 120 306 200 300 240 C296 268 296 292 284 304" stroke="#000" stroke-width="9" fill="none" opacity=".35" transform="translate(4 5)"/><path d="M298 70 C318 120 306 200 300 240 C296 268 296 292 284 304" stroke="url(#${p}au)" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="266" y="298" width="30" height="16" rx="3" fill="#ff7a1a" stroke="#8a3a08" transform="rotate(-30 281 306)"/></g>
   <g transform="translate(296 330)"><rect x="-12" y="0" width="24" height="56" rx="12" fill="#ffcf8a" opacity=".2" stroke="#ffcf8a" stroke-opacity=".5"/><ellipse cx="0" cy="34" rx="10" ry="16" fill="url(#${p}tb)" data-lvl=".4 1"/><rect x="-8" y="54" width="16" height="10" fill="#6a4410"/></g>
   <g data-pk="rpm" style="cursor:pointer"><rect x="36" y="330" width="92" height="44" rx="5" fill="#120802" stroke="#ff9a2a" stroke-opacity=".7"/><circle cx="28" cy="352" r="5" fill="#ff6a1a" data-st="play" data-off=".3"/>${SV.T(46, 344, "33⅓ RPM", 8, "#ff9a2a", { a: "start", f: "Orbitron", x: ` data-rpmi="0"` })}${SV.T(46, 356, "45 RPM", 8, "#ff9a2a", { a: "start", f: "Orbitron", x: ` data-rpmi="1"` })}${SV.T(46, 368, "QUARTZ LOCK", 8, "#ff9a2a", { a: "start", f: "Orbitron" })}</g>
   <rect x="20" y="384" width="320" height="58" rx="10" fill="#140a03" stroke="#ff9a2a" stroke-opacity=".5"/>
   ${SV.knob(p, "pvol", 54, 413, 24, "", "gold")}${SV.knob(p, "filt", 306, 413, 24, "", "gold")}
   ${SV.btn("prev", 88, 392, 26, 20, "|◀◀", "tap_prev", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 7, lit: "#ff9a2a", rx: 10 })}${SV.btn("cue", 118, 392, 26, 20, "CUE", "", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 7, rx: 10 })}${SV.btn("rec", 88, 416, 26, 20, "●", "rec", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ff5a2a", isz: 9, lit: "#ff3a1a", rx: 10 })}${SV.btn("stop", 118, 416, 26, 20, "■", "", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 9, rx: 10 })}
   <g data-pk="toggle" style="cursor:pointer"><circle cx="180" cy="413" r="30" fill="#0a0502" stroke="#ff7a1a" stroke-width="4"/><circle cx="180" cy="413" r="30" fill="none" stroke="#ffcf8a" stroke-width="4" data-st="play" data-off="0"/>${SV.spec(160, 400, 40, 22, 10, "#ff9a2a")}${SV.T(180, 433, "▶❚❚", 7, "#ffcf8a")}</g>
   ${SV.btn("next", 216, 392, 26, 20, "▶▶|", "tap_next", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 7, lit: "#ff9a2a", rx: 10 })}${SV.btn("loop", 246, 392, 26, 20, "LOOP", "loop", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 6, lit: "#ff9a2a", rx: 10 })}${SV.btn("rew", 216, 416, 26, 20, "◀◀", "hold_rew", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 8, rx: 10 })}${SV.btn("ff", 246, 416, 26, 20, "▶▶", "hold_ff", { fill: "#2a1806", stroke: "#ff9a2a", ic: "#ffcf8a", isz: 8, rx: 10 })}
   <rect x="60" y="444" width="40" height="12" rx="3" fill="url(#${p}au)"/><rect x="260" y="444" width="40" height="12" rx="3" fill="url(#${p}au)"/>
   ${SV.T(180, 470, "𝄞  MASSAI MIX", 13, "#d9a24a", { f: "Orbitron", w: 900, ls: 2 })}</svg>`; };

// ---------------------------------------------------------------- generic animation for SKIN2 skins
const Skin2 = {
  prep(el) { const L = s => [...el.querySelectorAll(s)];
    this.g = {
      spin: L("[data-spin]").map(e => [e, ...e.dataset.spin.split(" ").map(Number)]), needle: L("[data-needle]").map(e => [e, ...e.dataset.needle.split(" ").map(Number)]),
      spec: L("[data-spec]").map(e => [e, ...e.dataset.spec.split(" ").map((v, n) => n < 4 ? Number(v) : v)]), prog: L("[data-prog]").map(e => [e, +e.dataset.prog]), progx: L("[data-progx]").map(e => [e, +e.dataset.progx]),
      arc: L("[data-progarc]").map(e => [e, ...e.dataset.progarc.split(" ").map(Number)]), tm: L("[data-tm]"), bpm: L("[data-bpm]"), st: L("[data-st]"), pulse: L("[data-pulse]").map(e => [e, ...e.dataset.pulse.split(" ").map(Number)]),
      lvl: L("[data-lvl]").map(e => [e, ...e.dataset.lvl.split(" ").map(Number)]), arm: L("[data-armp]").map(e => [e, ...e.dataset.armp.split(" ").map(Number)]), knr: L("[data-knr]").map(e => [e, ...e.dataset.knr.split(" ")]),
      slr: L("[data-slr]").map(e => [e, ...e.dataset.slr.split(" ")]), dash: L("[data-dash]").map(e => [e, +e.dataset.dash]), eqc: L("[data-eqcap]").map(e => [e, +e.dataset.eqcap]), leds: L("[data-leds]"), rpmi: L("[data-rpmi]")
    }; this.armA = {}; this.lv = [0, 0];
  },
  frame(st) { const g = this.g; if (!g) return; const a = st.ang, d = curDeck(), p = st.dur ? Math.min(1, st.pos / st.dur) : 0, sp = st.spec;
    const lv = this.lv; lv[0] += (Math.min(1, st.level * 2.2 + (st.playing ? Math.random() * 0.06 : 0)) - lv[0]) * 0.35; lv[1] += (Math.min(1, st.level * 2.2 + (st.playing ? Math.random() * 0.06 : 0)) - lv[1]) * 0.33;
    for (const [e, cx, cy, m] of g.spin) e.setAttribute("transform", `rotate(${(a * (isNaN(m) ? 1 : m)) % 360} ${cx} ${cy})`);
    for (const [e, cx, cy, a0, a1, ch] of g.needle) e.setAttribute("transform", `rotate(${a0 + (a1 - a0) * lv[ch | 0]} ${cx} ${cy})`);
    if (sp) for (const [e, y0, mh, step, off, mode] of g.spec) { const ch = e.children; for (let n = 0; n < ch.length; n++) { const v = (sp[off + n * step] || 0) / 255, h = Math.max(2, v * mh); if (mode === "c") { ch[n].setAttribute("y", y0 - h / 2); ch[n].setAttribute("height", h); } else { ch[n].setAttribute("y", y0 - h); ch[n].setAttribute("height", h); } } }
    for (const [e, w] of g.prog) e.setAttribute("width", (w * p).toFixed(1)); for (const [e, w] of g.progx) e.setAttribute("transform", `translate(${(w * p).toFixed(1)} 0)`);
    for (const [e, cx, cy, r] of g.arc) { if (p <= 0.001) { e.setAttribute("d", ""); continue; } const A0 = -Math.PI / 2, A1 = A0 + Math.min(0.9999, p) * Math.PI * 2; e.setAttribute("d", `M${cx} ${cy - r} A${r} ${r} 0 ${p > 0.5 ? 1 : 0} 1 ${(cx + r * Math.cos(A1)).toFixed(1)} ${(cy + r * Math.sin(A1)).toFixed(1)}`); }
    const now = new Date(), p2 = n => String(n).padStart(2, "0");
    for (const e of g.tm) { const m = e.dataset.tm; e.textContent = m === "pos" ? fmtT(st.pos) : m === "rem" ? "-" + fmtT(Math.max(0, st.dur - st.pos)) : m === "dur" ? fmtT(st.dur) : m === "hh" ? p2(now.getHours()) : m === "mm" ? p2(now.getMinutes()) : m === "ss" ? p2(now.getSeconds()) : fmtT(st.pos) + " - " + fmtT(st.dur); }
    for (const e of g.bpm) e.textContent = d && d.bpm ? d.curBpm.toFixed(1) + " BPM" : "--- BPM";
    const S = { play: st.playing, paused: !st.playing && st.loaded, rec: st.rec, loaded: st.loaded, hold_rew: st.hold === "rew", hold_ff: st.hold === "ff", tap_prev: st.tap === "prev", tap_next: st.tap === "next", loop: !!(d && d.loop), shuf: SHUFFLE, nr: LS.mx_nr === "1", tape_n: (LS.mx_tape || "tape_n") === "tape_n", tape_c: LS.mx_tape === "tape_c", tape_m: LS.mx_tape === "tape_m", hc0: !!(d && d.cues && d.cues[0] != null), hc1: !!(d && d.cues && d.cues[1] != null), hc2: !!(d && d.cues && d.cues[2] != null) };
    for (const e of g.st) { let k = e.dataset.st, inv = k[0] === "!"; if (inv) k = k.slice(1); const on = inv ? !S[k] : S[k]; e.setAttribute("opacity", on ? (e.dataset.onv || 1) : (e.dataset.off || 0.25)); }
    for (const [e, cx, cy, amt] of g.pulse) { const s = 1 + lv[0] * amt * (st.playing ? 1 : 0); e.setAttribute("transform", `translate(${cx} ${cy}) scale(${s.toFixed(3)}) translate(${-cx} ${-cy})`); }
    for (const [e, lo, hi] of g.lvl) e.setAttribute("opacity", (lo + (hi - lo) * (st.playing ? lv[0] : 0)).toFixed(2));
    g.arm.forEach(([e, px, py, rest, a0, a1], n) => { const tgt = st.loaded || st.playing ? a0 + (a1 - a0) * p : rest; const cur = this.armA[n] == null ? rest : this.armA[n]; const v = cur + (tgt - cur) * 0.08; this.armA[n] = v; e.setAttribute("transform", `rotate(${v.toFixed(2)} ${px} ${py})`); });
    for (const [e, kn, cx, cy] of g.knr) { const [v, bip] = Skin2.kget(kn), n = bip ? (v + 1) / 2 : v; e.setAttribute("transform", `rotate(${(-135 + n * 270).toFixed(1)} ${cx} ${cy})`); }
    for (const [e, kn, ax, len] of g.slr) { const [v, bip] = Skin2.kget(kn), n = bip ? (v + 1) / 2 : v, off = (n - 0.5) * +len; e.setAttribute("transform", ax === "x" ? `translate(${off.toFixed(1)} 0)` : `translate(0 ${(-off).toFixed(1)})`); }
    for (const [e, m] of g.dash) e.setAttribute("stroke-dashoffset", (-a * m) % 240);
    for (const e of g.rpmi) e.setAttribute("opacity", (+e.dataset.rpmi === 1) === (st.rpm > 1) ? 1 : 0.3);
    if (sp) for (const [e, n] of g.eqc) { const v = (sp[2 + n * 5] || 0) / 255; e.setAttribute("y", (460 - v * 22).toFixed(1)); }
    if (sp) for (const e of g.leds) { const ch = e.children; for (let n = 0; n < ch.length; n++) ch[n].setAttribute("opacity", (sp[2 + (n % 6) * 8] || 0) / 255 > (4 - Math.floor(n / 6)) / 5.5 ? 1 : 0.12); }
  },
  di() { return Math.max(0, Engine.decks.indexOf(curDeck())); },
  kget(kn) { const d = curDeck(), i = this.di();
    if (kn === "pvol") return [KN.pvol != null ? KN.pvol : 0.75, false];
    if (kn === "echo" || kn === "reverb") return [d && d.fx ? (d.fx[kn] || 0) : 0, false];
    return [KN[kn + "_" + i] || 0, true]; },
  kset(kn, v) { const d = curDeck(), i = this.di(); Engine.init();
    if (kn === "pvol") { v = Math.max(0, Math.min(1, v)); setParam("pvol", v); const f = document.querySelector('[data-fad="pvol"]'); if (f) faderPaint(f); return; }
    if (kn === "echo" || kn === "reverb") { v = Math.max(0, Math.min(1, v)); d.setFx(kn, v); return; }
    v = Math.max(-1, Math.min(1, v)); if (Math.abs(v) < 0.04) v = 0; setParam(kn + "_" + i, v); }
};
