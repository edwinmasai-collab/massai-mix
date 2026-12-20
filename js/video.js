// MASSAI MIX - VIDEO: video zinaingia kwenye maktaba kama nyimbo; sauti inapita kwenye injini ya DJ,
// picha inafuata deki (play, pause, seek, pitch, loop, scratch). Edwin Brown Massai (c) 2026
"use strict";

const VIDEO_RE = /\.(mp4|m4v|mov|mkv|webm|3gp|avi|ogv)$/i;
const isVideoFile = f => /^video\//.test(f.type) || VIDEO_RE.test(f.name);

const Vid = {
  urls: new Map(),
  el(d) { if (!d._v) { const v = document.createElement("video"); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.className = "dvid"; v.disablePictureInPicture = true; d._v = v; } return d._v; },
  async attach(d, t) {
    const v = this.el(d);
    if (!t || !t.video) { if (v._id) { v.pause(); v.removeAttribute("src"); v.load(); v._id = null; } this.layout(); return; }
    if (v._id === t.id) return; let url = this.urls.get(t.id);
    if (!url) { const b = await DB.blob(t.id); if (!b) return; url = URL.createObjectURL(b); this.urls.set(t.id, url); if (this.urls.size > 6) { const [k, u] = this.urls.entries().next().value; if (!Engine.decks.some(x => x._v && x._v._id === k)) { URL.revokeObjectURL(u); this.urls.delete(k); } } }
    v._id = t.id; v.src = url; v.load(); this.layout();
  },
  has() { return Engine.decks.some(d => d._v && d._v._id && d.track && d.track.id === d._v._id); },
  // keep each picture on time with its deck
  frame() {
    for (const d of Engine.decks) { const v = d._v; if (!v || !v._id || !d.track || d.track.id !== v._id || v.readyState < 1) continue;
      const want = Math.min(d.pos(), (v.duration || 1e9) - 0.05);
      if (d.playing && !d._touch) { const r = Math.max(0.25, Math.min(4, Math.abs(d.speed) || 1)); if (Math.abs(v.playbackRate - r) > 0.01) v.playbackRate = r; if (v.paused) v.play().catch(() => {}); if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want; }
      else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > 0.06 && !v.seeking) v.currentTime = Math.max(0, want); } }
    const box = this.box(); if (!box) return;
    let any = false, main = null, best = 0;
    for (const d of Engine.decks) { const v = d._v; if (!v || !v._id || v.parentNode !== box) continue; let o;
      if (MODE === "player") o = d === curDeck() ? 1 : (d.playing ? Math.min(1, d.fader.gain.value / 0.75) : 0);
      else o = d.playing || d === Engine.decks.find(x => x._v && x._v._id) ? Math.min(1, d.fader.gain.value * d.xfGain.gain.value / 0.7) : 0;
      v.style.opacity = o.toFixed(2); v.style.zIndex = d === curDeck() ? 2 : 1; if (o > 0.05) any = true; if (o > best) { best = o; main = d; } }
    if (typeof Subs !== "undefined") Subs.frame(box, main);
    const fb = box.querySelector(".vfall"); if (fb) fb.style.opacity = any ? 0 : 1;
    const lv = Engine.level(), ring = box.querySelector(".vfall .vring"); if (ring) ring.style.transform = `scale(${1 + lv * 0.25})`;
  },
  box() { return document.querySelector(".vstage"); },
  // put every deck's video into the visible screen
  layout() { const box = this.box(); if (!box) return; for (const d of Engine.decks) { const v = d._v; if (v && v._id) { if (v.parentNode !== box) box.appendChild(v); v.style.objectFit = LS.mx_vfit === "contain" ? "contain" : "cover"; } }
    const f = box.querySelector(".vfall"); if (f) { const i = curInfo(); f.querySelector("b").textContent = i.title; f.querySelector("small").textContent = i.artist || ""; } },
  screenHTML(extra = "") { const i = curInfo(); return `<div class="vstage ${extra}"><div class="vfall"><img src="${artPic()}" alt=""><div class="vring"></div><div class="vt"><b>${esc(i.title)}</b><small>${esc(i.artist || "")}</small><em>${L("Wimbo huu hauna video - unacheza sauti", "This track has no video - audio only")}</em></div></div><div class="vsub"></div></div>`; },
  full(el) { el = el || this.box(); if (!el) return; try { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) {} },
  // floating VIDEO MIX window for DJ mode (projector / second screen in fullscreen)
  toggleWin(force) { let w = $("vwin"); const on = force != null ? force : !w;
    if (!on) { if (w) { [...w.querySelectorAll("video")].forEach(v => v.remove()); w.remove(); } return; }
    if (w) return; w = document.createElement("div"); w.id = "vwin"; w.className = "vwin";
    w.innerHTML = `<div class="vwh"><b>📺 VIDEO MIX</b><span><button data-vw="cc" title="Subtitle">💬</button><button data-vw="fit" title="Fit">⤢</button><button data-vw="full" title="Full screen">⛶</button><button data-vw="x">✕</button></span></div>${this.screenHTML()}`;
    document.body.appendChild(w); this.layout();
    w.querySelector(".vwh").onpointerdown = e => { if (e.target.closest("button")) return; const r = w.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; const mv = ev => { w.style.left = Math.max(0, Math.min(innerWidth - 120, ev.clientX - ox)) + "px"; w.style.top = Math.max(0, Math.min(innerHeight - 60, ev.clientY - oy)) + "px"; w.style.right = "auto"; w.style.bottom = "auto"; }; const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); };
    w.onclick = e => { const b = e.target.closest("[data-vw]"); if (!b) return; const k = b.dataset.vw; if (k === "x") this.toggleWin(false); else if (k === "cc") { const d = Engine.decks.find(x => x._v && x._v._id && x.playing) || Engine.decks.find(x => x._v && x._v._id); Subs.menu(d); } else if (k === "full") this.full(w.querySelector(".vstage")); else { LS.mx_vfit = LS.mx_vfit === "contain" ? "cover" : "contain"; this.layout(); } };
  }
};

// every time a deck loads a track, give it its picture (or remove the old one)
{ const _load = Deck.prototype.load; Deck.prototype.load = function (b, t) { const r = _load.apply(this, arguments); Vid.attach(this, t); return r; }; }
