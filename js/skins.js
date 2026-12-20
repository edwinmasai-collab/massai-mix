// MASSAI MIX - mwonekano wa AUDIO PLAYER (kaseti, reels, santuri)
// Edwin Brown Massai (c) 2026
"use strict";
const hashCol = (s, sat = 70, lig = 55) => { let h = 0; for (const c of String(s || "x")) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h},${sat}%,${lig}%)`; };
const cut = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const SKINS = [
 { k: "walkman", n: ["Kaseti", "Cassette"] },
 { k: "reel", n: ["Kaseti ya Reels", "Reel Deck"] },
 { k: "mint", n: ["Santuri Mint", "Mint Turntable"] },
 { k: "gold", n: ["Santuri ya Dhahabu", "Golden Vinyl"] },
 { k: "glass", n: ["Santuri ya Kioo", "Glass Turntable"] }
];
const artPic = () => LS.mx_art === "photo" ? photoURL : "assets/pics/" + (LS.mx_art || "dj6") + "_sq.jpg";
const labelPic = () => LS.mx_label === "0" ? null : artPic();
const PILL = (k, x, y, w, l, fill, stroke, col) => `<g data-pk="${k}" id="tp_${k}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="22" rx="11" fill="${fill}" stroke="${stroke}"/><text x="${x + w / 2}" y="${y + 15}" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="8.5" fill="${col}">${l}</text></g>`;
const Skin = {
 k: "walkman", el: null,
 render(stage, k, info) {
  this.k = k; this.el = stage; const T = esc(info.title || "MASSAI MIX"), A = esc(info.artist || "DJ PLAYER"), full = esc(cut((info.artist ? info.artist + " - " : "") + (info.title || "MASSAI MIX"), 34));
  const col = hashCol(info.title), col2 = hashCol((info.title || "") + "b", 80, 45);
  let s = "";
  if (k === "walkman") s = `<svg viewBox="0 0 360 480"><defs>
   <linearGradient id="wb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6dcc8"/><stop offset="1" stop-color="#b9ac93"/></linearGradient>
   <linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b443"/><stop offset="1" stop-color="#e08a1e"/></linearGradient>
   <clipPath id="wcov"><rect x="44" y="34" width="272" height="168" rx="6"/></clipPath><radialGradient id="wbg" cx=".5" cy=".3"><stop offset="0" stop-color="#3b2a1a"/><stop offset="1" stop-color="#0d0906"/></radialGradient></defs>
   <rect width="360" height="480" fill="url(#wbg)"/>
   <rect x="20" y="14" width="320" height="452" rx="22" fill="url(#wb)" stroke="#8d8068" stroke-width="2"/>
   <rect x="34" y="26" width="292" height="186" rx="10" fill="#1a1612"/>
   <g clip-path="url(#wcov)"><rect x="44" y="34" width="272" height="168" fill="${col}"/><image href="${artPic()}" x="44" y="34" width="272" height="168" preserveAspectRatio="xMidYMid slice"/>
    <rect x="44" y="140" width="272" height="62" fill="url(#wfade)"/></g>
   <linearGradient id="wfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></linearGradient>
   <text x="56" y="178" font-family="Anton" font-size="22" fill="#fff" letter-spacing="1">${esc(cut(info.artist || PROFILE.dj, 22)).toUpperCase()}</text>
   <text x="56" y="194" font-family="Rajdhani" font-weight="700" font-size="12" fill="#eee">${esc(cut(info.title || "MASSAI MIX", 40)).toUpperCase()}</text>
   <rect x="40" y="226" width="280" height="150" rx="10" fill="#2b2620"/>
   <rect x="50" y="234" width="260" height="134" rx="8" fill="url(#wl)" stroke="#8a5512"/>
   <rect x="62" y="244" width="236" height="26" rx="3" fill="#fff"/><text x="180" y="262" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="14" fill="#111">${full}</text>
   <text x="66" y="296" font-family="Orbitron" font-weight="900" font-size="16" fill="#111">A</text>
   <rect x="92" y="280" width="176" height="44" rx="22" fill="#1b1611"/><rect x="120" y="290" width="120" height="24" rx="4" fill="#3a3129"/>
   <g id="r1"><circle cx="112" cy="302" r="17" fill="#e9e2d2"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="110" y="287" width="4" height="8" fill="#1b1611" transform="rotate(${a} 112 302)"/>`).join("")}<circle cx="112" cy="302" r="5" fill="#1b1611"/></g>
   <g id="r2"><circle cx="248" cy="302" r="17" fill="#e9e2d2"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="246" y="287" width="4" height="8" fill="#1b1611" transform="rotate(${a} 248 302)"/>`).join("")}<circle cx="248" cy="302" r="5" fill="#1b1611"/></g>
   <rect x="276" y="284" width="26" height="24" fill="#fff"/><text x="289" y="296" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="10" fill="#111">60</text><text x="289" y="305" text-anchor="middle" font-size="6" fill="#111" font-family="Orbitron">MIN</text>
   <text x="180" y="346" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="13" fill="#5a3b0a">@MASSAI MIX</text>
   <circle cx="70" cy="356" r="4" fill="#2b2620"/><circle cx="290" cy="356" r="4" fill="#2b2620"/>
   ${[["rec", "REC", "●"], ["prev", "BACK", "|◀◀"], ["play", "PLAY", "▶"], ["rew", "REW", "◀◀"], ["ff", "F.FWD", "▶▶"], ["next", "NEXT", "▶▶|"], ["stop", "STOP", "■"], ["pause", "PAUSE", "❚❚"]].map(([k, l, ic], i) => `<g id="wk_${k}" data-pk="${k}" style="cursor:pointer"><rect x="${38 + i * 36}" y="396" width="32" height="56" rx="4" fill="${k === "prev" || k === "next" ? "#e2d7bf" : "#efe7d6"}" stroke="#9c8f77"/><text x="${54 + i * 36}" y="390" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="7.5" fill="#5c5141">${l}</text><text x="${54 + i * 36}" y="430" text-anchor="middle" font-size="${ic.length > 2 ? 9 : 13}" fill="${k === "rec" ? "#d21f1f" : "#3a3226"}">${ic}</text></g>`).join("")}
   </svg>`;
  else if (k === "reel") { const rc = col2; s = `<svg viewBox="0 0 360 480"><defs><linearGradient id="rbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2d33"/><stop offset="1" stop-color="#111317"/></linearGradient>
   <radialGradient id="rr" cx=".4" cy=".35"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="${rc}"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs>
   <rect width="360" height="480" fill="url(#rbg)"/>
   ${[0, 1].map(r => `<rect x="18" y="${16 + r * 50}" width="324" height="42" rx="6" fill="#0a0b0d" stroke="#3a3d44"/><text x="28" y="${42 + r * 50}" font-family="Orbitron" font-size="10" fill="#9aa">${r ? "R" : "L"}</text><g id="vu${r}">${Array.from({ length: 34 }, (_, i) => `<rect x="${44 + i * 8.4}" y="${26 + r * 50}" width="6" height="22" rx="1" fill="#1d2a1d"/>`).join("")}</g>`).join("")}
   <g transform="translate(19 8) scale(.9)"><rect x="30" y="128" width="282" height="330" rx="14" fill="#3d4047" stroke="#55585f" stroke-width="2"/><rect x="40" y="138" width="262" height="310" rx="10" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.15)"/>
   <rect x="44" y="150" width="20" height="290" rx="3" fill="#e8e8e8"/><text transform="translate(58 430) rotate(-90)" font-family="Rajdhani" font-weight="700" font-size="11" fill="#333">${esc(cut(info.title || "MASSAI MIX", 40))}</text>
   ${[0, 1].map(r => `<g id="rl${r}"><circle cx="183" cy="${222 + r * 150}" r="62" fill="url(#rr)"/>${[0, 120, 240].map(a => `<path d="M183 ${222 + r * 150} m-10 -48 h20 l-4 30 h-12z" fill="rgba(0,0,0,.45)" transform="rotate(${a} 183 ${222 + r * 150})"/>`).join("")}<circle cx="183" cy="${222 + r * 150}" r="20" fill="#ddd"/><circle cx="183" cy="${222 + r * 150}" r="9" fill="#333"/>
     <text x="183" y="${222 + r * 150 - 34}" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="9" fill="#fff">MASSAI</text><text x="183" y="${222 + r * 150 + 42}" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="9" fill="#fff">MIX</text></g>`).join("")}
   <circle cx="282" cy="160" r="9" fill="#666"/><circle cx="282" cy="160" r="4" fill="#222"/><text x="276" y="444" font-family="Orbitron" font-size="9" fill="#bbb">TYPE II</text></g>
   ${[["prev", "|◀◀"], ["rew", "◀◀"], ["play", "▶"], ["pause", "❚❚"], ["stop", "■"], ["ff", "▶▶"], ["next", "▶▶|"], ["rec", "●"]].map(([k, l], i) => `<g data-pk="${k}" id="rb_${k}" style="cursor:pointer"><rect x="${20 + i * 40.5}" y="432" width="36" height="34" rx="6" fill="#2b2e35" stroke="#555"/><text x="${38 + i * 40.5}" y="454" text-anchor="middle" font-size="${l.length > 2 ? 10 : 14}" fill="${k === "rec" ? "#ff3b3b" : "#ddd"}">${l}</text></g>`).join("")}
   <text id="rtxt" transform="translate(344 420) rotate(-90)" font-family="Rajdhani" font-weight="700" font-size="19" fill="#39ff6a">${full}</text>
   </svg>`; }
  else if (k === "mint") s = `<svg viewBox="0 0 360 480"><rect width="360" height="480" fill="#b9d3c4"/>
   <rect x="30" y="40" width="300" height="320" rx="26" fill="#a6c6b3" stroke="#93b39f" stroke-width="2"/><rect x="36" y="46" width="288" height="308" rx="22" fill="#b0cdbb"/>
   <g data-pk="startstop" style="cursor:pointer"><circle cx="62" cy="74" r="16" fill="#9dbfaa" stroke="#87a593"/><text x="62" y="79" text-anchor="middle" font-size="12" fill="#3c4d44">⏻</text></g>
   <g data-pk="rpm" style="cursor:pointer"><circle cx="298" cy="326" r="18" fill="#9dbfaa" stroke="#87a593"/><text x="298" y="330" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="9" fill="#3c4d44" id="mrpm">33</text></g>
   <g id="vinyl" data-pk="disc"><circle cx="172" cy="182" r="112" fill="#111"/>${[100, 90, 80, 70, 60, 50].map(r => `<circle cx="172" cy="182" r="${r}" fill="none" stroke="#222" stroke-width="1.4"/>`).join("")}
    <path d="M100 120 A95 95 0 0 1 150 92" stroke="rgba(255,255,255,.18)" stroke-width="10" fill="none"/>
    <circle cx="172" cy="182" r="38" fill="#f4f4ef"/>${labelPic() ? `<clipPath id="mlab"><circle cx="172" cy="182" r="37"/></clipPath><image href="${labelPic()}" x="135" y="145" width="74" height="74" clip-path="url(#mlab)" preserveAspectRatio="xMidYMid slice" opacity=".9"/><rect x="138" y="168" width="68" height="26" rx="4" fill="rgba(255,255,255,.75)"/>` : ""}<text x="172" y="176" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="8.5" fill="#222">${esc(cut(info.title || "MASSAI MIX", 22))}</text><text x="172" y="188" text-anchor="middle" font-family="Rajdhani" font-size="7" fill="#555">${esc(cut(info.artist || "DJ PLAYER", 24))}</text><text x="172" y="203" text-anchor="middle" font-family="Orbitron" font-size="5.5" fill="#888">MASSAI MIX</text><circle cx="172" cy="182" r="3" fill="#222"/></g>
   <circle cx="300" cy="80" r="16" fill="#e8efe9" stroke="#9fb7a7"/><circle cx="300" cy="80" r="6" fill="#9fb7a7"/>
   <g id="arm" data-pk="arm" style="cursor:pointer"><path d="M300 80 L304 230 L286 262" stroke="rgba(0,0,0,0)" stroke-width="30" fill="none"/><path d="M300 80 L304 230 L286 262" stroke="#e9efe9" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="276" y="256" width="20" height="14" rx="3" fill="#dfe7e1" transform="rotate(35 286 263)"/></g>
   <rect x="66" y="312" width="190" height="18" fill="transparent" data-pk="seek" data-x0="76" data-x1="246" style="cursor:pointer"/><rect x="66" y="318" width="190" height="6" rx="3" fill="#8fae9b" pointer-events="none"/><circle pointer-events="none" id="mslide" cx="160" cy="321" r="10" fill="#e6efe9" stroke="#8fae9b"/>
   ${PILL("prev", 96, 366, 54, "|◀◀ BACK", "#a6c6b3", "#87a593", "#3c4d44")}${PILL("toggle", 156, 366, 48, "▶ ❚❚", "#a6c6b3", "#87a593", "#3c4d44")}${PILL("next", 210, 366, 54, "NEXT ▶▶|", "#a6c6b3", "#87a593", "#3c4d44")}
   <text x="180" y="412" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="24" fill="#3c4d44">${esc(cut(info.title || "MASSAI MIX", 26))}</text>
   <text x="180" y="438" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="15" fill="#5d7066">${esc(cut(info.artist || "DJ PLAYER", 34))}</text>
   <text x="180" y="466" text-anchor="middle" font-family="Orbitron" font-size="8" letter-spacing="3" fill="#6f8a7b">MASSAI MIX • DJ PLAYER</text></svg>`;
  else if (k === "gold") s = `<svg viewBox="0 0 360 480"><defs><radialGradient id="gbg" cx=".5" cy=".42"><stop offset="0" stop-color="#3a1a3f"/><stop offset=".6" stop-color="#140818"/><stop offset="1" stop-color="#050208"/></radialGradient>
   <radialGradient id="gv" cx=".5" cy=".5"><stop offset=".25" stop-color="#2a1a05"/><stop offset=".4" stop-color="#c88a1e"/><stop offset=".7" stop-color="#f2b13c"/><stop offset=".95" stop-color="#8a5a12"/><stop offset="1" stop-color="#3a2208"/></radialGradient>
   <linearGradient id="gsh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".48" stop-color="#b48cff" stop-opacity=".55"/><stop offset=".52" stop-color="#fff" stop-opacity=".6"/><stop offset=".6" stop-color="#7a5cff" stop-opacity=".0"/></linearGradient>
   <filter id="gglow"><feGaussianBlur stdDeviation="6"/></filter><path id="gpath" d="M180 196 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0"/></defs>
   <rect width="360" height="480" fill="url(#gbg)"/>
   <g id="grays" opacity=".8">${Array.from({ length: 48 }, (_, i) => `<line x1="180" y1="196" x2="${180 + Math.cos(i / 48 * 6.283) * 200}" y2="${196 + Math.sin(i / 48 * 6.283) * 200}" stroke="${i % 2 ? "#ffb347" : "#ff7a2a"}" stroke-width="${i % 3 ? 1 : 2}" opacity=".35"/>`).join("")}</g>
   <circle id="gring" cx="180" cy="196" r="150" fill="none" stroke="#ffcf6a" stroke-width="6" filter="url(#gglow)"/>
   <g id="gdisc" data-pk="disc"><circle cx="180" cy="196" r="146" fill="url(#gv)"/>${[136, 124, 112, 100, 88, 76].map(r => `<circle cx="180" cy="196" r="${r}" fill="none" stroke="#6b430c" stroke-opacity=".5"/>`).join("")}
    <circle cx="180" cy="196" r="60" fill="#1a1206"/><circle cx="180" cy="196" r="52" fill="#c48a2a"/>${labelPic() ? `<clipPath id="glab"><circle cx="180" cy="196" r="38"/></clipPath><image href="${labelPic()}" x="142" y="158" width="76" height="76" clip-path="url(#glab)" preserveAspectRatio="xMidYMid slice"/>` : ""}<circle cx="180" cy="196" r="50" fill="none" stroke="#7a5212"/>
    <text font-family="Orbitron" font-weight="700" font-size="7.5" fill="#3a2406" letter-spacing="1.5"><textPath href="#gpath">MASSAI MIX • ${esc(cut(info.title || "DJ PLAYER", 26)).toUpperCase()} • </textPath></text><circle cx="180" cy="196" r="4" fill="#111"/></g>
   <rect x="0" y="40" width="360" height="320" fill="url(#gsh)" id="gshine" opacity=".7"/>
   ${PILL("prev", 96, 362, 54, "|◀◀ BACK", "rgba(0,0,0,.55)", "#ffcf6a", "#ffcf6a")}${PILL("toggle", 156, 362, 48, "▶ ❚❚", "rgba(0,0,0,.55)", "#ffcf6a", "#ffcf6a")}${PILL("next", 210, 362, 54, "NEXT ▶▶|", "rgba(0,0,0,.55)", "#ffcf6a", "#ffcf6a")}
   <text x="180" y="412" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="23" fill="#fff">@${esc(cut(info.artist || PROFILE.dj || "MASSAI MIX", 26))}</text>
   <text x="180" y="438" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="15" fill="#f5c46a">${esc(cut(info.title || "MASSAI MIX", 40))}</text>
   <text x="180" y="464" text-anchor="middle" font-family="Orbitron" font-size="8" letter-spacing="3" fill="#a88">MASSAI MIX • DJ PLAYER</text></svg>`;
  else s = `<svg viewBox="0 0 360 480"><defs><radialGradient id="kbg" cx=".5" cy=".5"><stop offset="0" stop-color="#2a1a10"/><stop offset="1" stop-color="#050302"/></radialGradient>
   <linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#b8862b"/><stop offset="1" stop-color="#ffe3a3"/></linearGradient>
   <radialGradient id="kv" cx=".45" cy=".4"><stop offset="0" stop-color="#333"/><stop offset=".7" stop-color="#0b0b0b"/><stop offset="1" stop-color="#000"/></radialGradient><filter id="kglow"><feGaussianBlur stdDeviation="3"/></filter></defs>
   <rect width="360" height="480" fill="url(#kbg)"/>
   <rect x="20" y="16" width="320" height="440" rx="30" fill="rgba(255,160,60,.06)" stroke="#ff8a1f" stroke-width="2.5" filter="url(#kglow)"/><rect x="20" y="16" width="320" height="440" rx="30" fill="none" stroke="rgba(255,200,140,.55)" stroke-width="1.2"/>
   ${[[30, 40], [30, 400], [310, 40], [310, 400]].map(([x, y]) => `<rect x="${x - 2}" y="${y}" width="4" height="40" rx="2" fill="#ff9a3a" filter="url(#kglow)"/>`).join("")}
   <g id="kgear"><circle cx="78" cy="72" r="34" fill="none" stroke="url(#kg)" stroke-width="5" stroke-dasharray="7 4"/><circle cx="78" cy="72" r="22" fill="url(#kg)"/>${[0, 60, 120].map(a => `<rect x="76" y="52" width="4" height="40" fill="#6b4a14" transform="rotate(${a} 78 72)"/>`).join("")}<circle cx="78" cy="72" r="6" fill="#3a2a10"/></g>
   <rect x="126" y="40" width="124" height="54" rx="6" fill="#0a0603" stroke="#7a4a1a"/><g id="kspec">${Array.from({ length: 20 }, (_, i) => `<rect x="${132 + i * 5.7}" y="86" width="4" height="2" fill="#ff8a1f"/>`).join("")}</g>
   <circle cx="290" cy="70" r="28" fill="url(#kg)"/><circle cx="290" cy="70" r="12" fill="#3a2a10"/>
   <g id="kdisc" data-pk="disc"><circle cx="172" cy="236" r="124" fill="url(#kv)"/>${[114, 104, 94, 84, 74, 64].map(r => `<circle cx="172" cy="236" r="${r}" fill="none" stroke="#1f1f1f" stroke-width="1.2"/>`).join("")}
    <path d="M90 180 A100 100 0 0 1 150 140" stroke="rgba(255,170,90,.25)" stroke-width="12" fill="none"/>
    <circle cx="172" cy="236" r="44" fill="#ff7a1a"/>${labelPic() ? `<clipPath id="klab"><circle cx="172" cy="236" r="43"/></clipPath><image href="${labelPic()}" x="129" y="193" width="86" height="86" clip-path="url(#klab)" preserveAspectRatio="xMidYMid slice" opacity=".85"/><rect x="134" y="219" width="76" height="40" rx="5" fill="rgba(255,122,26,.78)"/>` : ""}<circle cx="172" cy="236" r="44" fill="none" stroke="#ffb066" stroke-width="1.5"/>
    <text x="172" y="226" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="7.5" fill="#2a0e00">MASSAI MIX</text><text x="172" y="241" text-anchor="middle" font-family="Rajdhani" font-weight="700" font-size="10" fill="#2a0e00">${esc(cut(info.title || "DJ PLAYER", 18))}</text>
    <text x="172" y="253" text-anchor="middle" font-family="Rajdhani" font-size="8" fill="#4a1e00">${esc(cut(info.artist || "", 22))}</text><circle cx="172" cy="236" r="3" fill="#ddd"/></g>
   <circle cx="172" cy="236" r="128" fill="none" stroke="url(#kg)" stroke-width="3" stroke-dasharray="1 3"/>
   <circle cx="300" cy="140" r="18" fill="url(#kg)"/><g id="karm" data-pk="arm" style="cursor:pointer"><path d="M300 140 L306 290 L282 330" stroke="rgba(0,0,0,0)" stroke-width="30" fill="none"/><path d="M300 140 L306 290 L282 330" stroke="url(#kg)" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="270" y="322" width="24" height="14" rx="3" fill="#ff7a1a" transform="rotate(35 282 329)"/></g>
   <rect x="40" y="384" width="92" height="46" rx="6" fill="#0a0603" stroke="#7a4a1a"/><text x="48" y="402" font-family="Orbitron" font-size="9" fill="#ff8a1f" id="k33">▶ 33⅓ RPM</text><text x="48" y="416" font-family="Orbitron" font-size="9" fill="#7a4a1a" id="k45">  45 RPM</text><text x="48" y="428" font-family="Orbitron" font-size="7" fill="#ffb066" id="ktime">0:00</text>
   <circle cx="180" cy="408" r="26" fill="none" stroke="#ff8a1f" stroke-width="3" filter="url(#kglow)"/><circle cx="180" cy="408" r="26" fill="#120a04" stroke="#ff8a1f"/><g id="kspec2">${Array.from({ length: 9 }, (_, i) => `<rect x="${163 + i * 4}" y="414" width="2.5" height="2" fill="#ffb066"/>`).join("")}</g>
   <g data-pk="rpm" style="cursor:pointer"><circle cx="250" cy="408" r="18" fill="url(#kg)"/><text x="250" y="412" text-anchor="middle" font-family="Orbitron" font-weight="900" font-size="8" fill="#3a2406">33/45</text></g><g data-pk="startstop" style="cursor:pointer"><circle cx="300" cy="408" r="18" fill="url(#kg)"/><text x="300" y="413" text-anchor="middle" font-size="13" fill="#3a2406">⏻</text></g>
   ${PILL("prev", 222, 360, 52, "|◀◀ BACK", "#120a04", "#ff8a1f", "#ffb066")}${PILL("next", 280, 360, 52, "NEXT ▶▶|", "#120a04", "#ff8a1f", "#ffb066")}
   <text x="180" y="474" text-anchor="middle" font-family="Orbitron" font-size="8" letter-spacing="3" fill="#ffb066">MASSAI MIX • DJ PLAYER</text></svg>`;
  if (typeof SKIN2 !== "undefined" && SKIN2[k]) s = SKIN2[k](info, T, A);
  stage.innerHTML = s; this.cache = {}; if (typeof SKIN2 !== "undefined" && SKIN2[k]) Skin2.prep(stage); else if (typeof Skin2 !== "undefined") Skin2.g = null;
 },
 flash(st) { ["prev", "next", "toggle"].forEach(b => { const g = this.q("tp_" + b); if (g) g.setAttribute("opacity", st.tap === b ? 0.55 : 1); }); },
 q(id) { return this.cache[id] || (this.cache[id] = this.el.querySelector("#" + id)); },
 frame(st) { // st: {ang, playing, level, spec, pos, dur}
  const k = this.k, a = st.ang; this.flash(st); if (typeof SKIN2 !== "undefined" && SKIN2[k]) return Skin2.frame(st);
  if (k === "walkman") { const r1 = this.q("r1"), r2 = this.q("r2"); if (r1) { r1.setAttribute("transform", `rotate(${a} 112 302)`); r2.setAttribute("transform", `rotate(${a} 248 302)`); }
   const dn = { rec: st.rec, play: st.playing && !st.hold, rew: st.hold === "rew", ff: st.hold === "ff", stop: !st.playing && !st.loaded, pause: !st.playing && st.loaded, prev: st.tap === "prev", next: st.tap === "next" }; for (const b in dn) { const g = this.q("wk_" + b); if (g) g.setAttribute("transform", dn[b] ? "translate(0 6)" : ""); } }
  else if (k === "reel") { const on = { prev: st.tap === "prev", next: st.tap === "next", rew: st.hold === "rew", ff: st.hold === "ff", play: st.playing && !st.hold, pause: !st.playing && st.loaded, stop: !st.loaded, rec: st.rec }; for (const b in on) { const g = this.q("rb_" + b); if (g) g.querySelector("rect").setAttribute("fill", on[b] ? (b === "rec" ? "#7a1414" : "#4b6b52") : "#2b2e35"); } for (let r = 0; r < 2; r++) { const g = this.q("rl" + r); if (g) g.setAttribute("transform", `rotate(${a * (r ? 1 : 1)} 183 ${222 + r * 150})`); const vu = this.q("vu" + r); if (vu) { const lv = Math.min(1, st.level * (r ? 1.03 : .97) * 1.1); const n = Math.round(lv * 34); const ch = vu.children; for (let i = 0; i < ch.length; i++) ch[i].setAttribute("fill", i < n ? (i > 28 ? "#ff3b3b" : i > 22 ? "#ffd23b" : "#39ff6a") : "#1d2a1d"); } }
   const t = this.q("rtxt"); if (t) t.setAttribute("transform", `translate(338 ${470 + ((st.pos * 18) % 520) - 40}) rotate(-90)`); }
  else if (k === "mint") { const v = this.q("vinyl"); if (v) v.setAttribute("transform", `rotate(${a} 172 182)`); const arm = this.q("arm"); if (arm) { this._arm = (this._arm || 0) + ((st.playing ? 22 : 0) - (this._arm || 0)) * 0.08; arm.setAttribute("transform", `rotate(${this._arm} 300 80)`); } const sl = this.q("mslide"); if (sl && st.dur) sl.setAttribute("cx", 76 + 170 * (st.pos / st.dur)); const mr = this.q("mrpm"); if (mr) mr.textContent = st.rpm > 1 ? "45" : "33"; }
  else if (k === "gold") { const d = this.q("gdisc"); if (d) d.setAttribute("transform", `rotate(${a} 180 196)`); const r = this.q("gring"); if (r) r.setAttribute("stroke-width", 4 + st.level * 18); const ry = this.q("grays"); if (ry) { ry.setAttribute("opacity", .25 + st.level * 1.2); ry.setAttribute("transform", `rotate(${-a * 0.05} 180 196)`); } const sh = this.q("gshine"); if (sh) sh.setAttribute("opacity", .45 + Math.sin(a / 40) * .3); }
  else { const d = this.q("kdisc"); if (d) d.setAttribute("transform", `rotate(${a} 172 236)`); const g = this.q("kgear"); if (g) g.setAttribute("transform", `rotate(${-a * 0.4} 78 72)`); const arm = this.q("karm"); if (arm) { this._arm = (this._arm || 0) + ((st.playing ? 18 : 0) - (this._arm || 0)) * 0.08; arm.setAttribute("transform", `rotate(${this._arm} 300 140)`); }
   const sp = st.spec; const k1 = this.q("kspec"); if (k1 && sp) { const ch = k1.children; for (let i = 0; i < ch.length; i++) { const v = sp[2 + i * 6] / 255; const h = Math.max(2, v * 42); ch[i].setAttribute("y", 88 - h); ch[i].setAttribute("height", h); } }
   const k2 = this.q("kspec2"); if (k2 && sp) { const ch = k2.children; for (let i = 0; i < ch.length; i++) { const v = sp[4 + i * 10] / 255; const h = Math.max(2, v * 18); ch[i].setAttribute("y", 416 - h); ch[i].setAttribute("height", h); } }
   const kt = this.q("ktime"); if (kt) kt.textContent = fmtT(st.pos) + " / " + fmtT(st.dur); const k3 = this.q("k33"), k4 = this.q("k45"); if (k3) { k3.setAttribute("fill", st.rpm > 1 ? "#7a4a1a" : "#ff8a1f"); k4.setAttribute("fill", st.rpm > 1 ? "#ff8a1f" : "#7a4a1a"); k3.textContent = (st.rpm > 1 ? "  " : "▶ ") + "33⅓ RPM"; k4.textContent = (st.rpm > 1 ? "▶ " : "  ") + "45 RPM"; } }
 }
};
