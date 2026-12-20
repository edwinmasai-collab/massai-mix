// MASSAI MIX - SUBTITLE: zinatolewa ndani ya MKV (S_TEXT/UTF8, ASS, WEBVTT) au kutoka faili (.srt .vtt .ass .ssa)
// na zinaonyeshwa juu ya video, zikifuata deki (pause, seek, pitch, crossfade). Edwin Brown Massai (c) 2026
"use strict";

const SUB_RE = /\.(srt|vtt|ass|ssa)$/i;
const LANGS = { eng: "English", en: "English", swa: "Kiswahili", sw: "Kiswahili", fre: "Français", fra: "Français", fr: "Français", ara: "العربية", ar: "العربية", por: "Português", pt: "Português", spa: "Español", es: "Español", hin: "हिन्दी", hi: "हिन्दी", chi: "中文", zho: "中文", zh: "中文", ger: "Deutsch", deu: "Deutsch", de: "Deutsch", und: "" };

const Subs = {
  mem: new Map(),          // track id -> {tracks:[{label,cues}], sel, delay} (null = none)
  loading: new Set(),
  // ---------------------------------------------------------------- reading text subtitle files
  decodeText(buf) { let t = new TextDecoder("utf-8").decode(buf); if ((t.match(/\uFFFD/g) || []).length > 3) t = new TextDecoder("windows-1252").decode(buf); return t.replace(/^\uFEFF/, ""); },
  tsec(s) { const m = String(s).trim().replace(",", ".").match(/(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)/); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : NaN; },
  clean(t, ass) { if (ass) t = t.replace(/\{[^}]*\}/g, "").replace(/\\N/gi, "\n").replace(/\\h/g, " "); return t.replace(/<(?!\/?(i|b|u)>)[^>]*>/gi, "").trim(); },
  parseText(text) {
    const cues = [];
    if (/^\s*\[Script Info\]/i.test(text) || /\n\[Events\]/i.test(text)) { // ASS / SSA
      let fmt = null; for (const ln of text.split(/\r?\n/)) { if (/^Format:/i.test(ln) && !fmt && /Text/i.test(ln) && /Start/i.test(ln)) fmt = ln.slice(7).split(",").map(x => x.trim().toLowerCase());
        else if (/^Dialogue:/i.test(ln) && fmt) { const parts = ln.slice(9).split(","), n = fmt.length, f = parts.slice(0, n - 1).concat([parts.slice(n - 1).join(",")]); const s = this.tsec(f[fmt.indexOf("start")]), e = this.tsec(f[fmt.indexOf("end")]), t = this.clean(f[fmt.indexOf("text")] || "", true); if (t && !isNaN(s)) cues.push({ s, e, t }); } }
    } else { // SRT / WEBVTT
      for (const blk of text.replace(/\r/g, "").split(/\n\s*\n/)) { const lines = blk.split("\n"); const i = lines.findIndex(l => l.includes("-->")); if (i < 0) continue;
        const [a, b] = lines[i].split("-->"); const s = this.tsec(a), e = this.tsec(b.split(/\s/).filter(Boolean)[0]); const t = this.clean(lines.slice(i + 1).join("\n")); if (t && !isNaN(s) && !isNaN(e)) cues.push({ s, e, t }); }
    }
    return cues.sort((x, y) => x.s - y.s);
  },
  // ---------------------------------------------------------------- reading subtitles stored inside an MKV file
  async fromMKV(blob, onProg) {
    const W = 8 << 20; let wPos = -1, wBuf = null;
    const ensure = async (pos, n) => { if (wBuf && pos >= wPos && pos + n <= wPos + wBuf.length) return; const len = Math.max(n, W); wPos = pos; wBuf = new Uint8Array(await blob.slice(pos, Math.min(blob.size, pos + len)).arrayBuffer()); };
    const byte = p => wBuf[p - wPos];
    const vint = async (pos, keepMarker) => { await ensure(pos, 8); const b0 = byte(pos); if (!b0) return null; let len = 1, m = 0x80; while (len <= 8 && !(b0 & m)) { len++; m >>= 1; } if (len > 8) return null; await ensure(pos, len);
      let v = keepMarker ? b0 : b0 & (m - 1), all = (b0 & (m - 1)) === m - 1; for (let i = 1; i < len; i++) { const b = byte(pos + i); v = v * 256 + b; if (b !== 255) all = false; } return { v, len, unknown: !keepMarker && all }; };
    const head = async pos => { const id = await vint(pos, true); if (!id) return null; const sz = await vint(pos + id.len, false); if (!sz) return null; return { id: id.v, start: pos + id.len + sz.len, size: sz.unknown ? -1 : sz.v }; };
    const readBytes = async (pos, n) => { await ensure(pos, n); return wBuf.subarray(pos - wPos, pos - wPos + n); };
    const uint = async (pos, n) => { const b = await readBytes(pos, n); let v = 0; for (const x of b) v = v * 256 + x; return v; };
    const str = async (pos, n) => new TextDecoder("utf-8").decode((await readBytes(pos, n)).slice()).replace(/\0+$/, "");
    const top = await head(0); if (!top || top.id !== 0x1A45DFA3) return [];
    const seg = await head(top.start + top.size); if (!seg || seg.id !== 0x18538067) return [];
    const segEnd = seg.size < 0 ? blob.size : Math.min(blob.size, seg.start + seg.size);
    let scale = 1e6, tracks = {}, sawTracks = false, pos = seg.start, lastProg = 0;
    const block = async (p, size, clusterTc, dur) => { const tn = await vint(p, false); if (!tn || !tracks[tn.v]) return; const tr = tracks[tn.v], q = p + tn.len; const rel = await uint(q, 2), tc = rel > 32767 ? rel - 65536 : rel;
      const payload = await str(q + 3, size - tn.len - 3); let t = payload; if (/S_TEXT\/(ASS|SSA)/.test(tr.codec)) t = payload.split(",").slice(8).join(","); t = this.clean(t, /ASS|SSA/.test(tr.codec));
      const s = (clusterTc + tc) * scale / 1e9; if (t) tr.cues.push({ s, e: dur ? s + dur * scale / 1e9 : NaN, t }); };
    while (pos < segEnd) {
      const el = await head(pos); if (!el) break; const end = el.size < 0 ? segEnd : el.start + el.size;
      if (el.id === 0x1549A966) { let p = el.start; while (p < end) { const c = await head(p); if (!c) break; if (c.id === 0x2AD7B1) scale = await uint(c.start, c.size); p = c.start + c.size; } }
      else if (el.id === 0x1654AE6B) { sawTracks = true; let p = el.start;
        while (p < end) { const te = await head(p); if (!te) break; if (te.id === 0xAE) { let q = te.start, info = { num: 0, type: 0, codec: "", lang: "", name: "" };
            while (q < te.start + te.size) { const c = await head(q); if (!c) break; if (c.id === 0xD7) info.num = await uint(c.start, c.size); else if (c.id === 0x83) info.type = await uint(c.start, c.size); else if (c.id === 0x86) info.codec = await str(c.start, c.size); else if (c.id === 0x22B59C || c.id === 0x22B59D) info.lang = info.lang || await str(c.start, c.size); else if (c.id === 0x536E) info.name = await str(c.start, c.size); q = c.start + c.size; }
            if (/^S_TEXT\/(UTF8|ASS|SSA|WEBVTT)/.test(info.codec)) tracks[info.num] = Object.assign(info, { cues: [] }); }
          p = te.start + te.size; }
        if (!Object.keys(tracks).length) return []; }
      else if (el.id === 0x1F43B675) { if (sawTracks && !Object.keys(tracks).length) return [];
        let p = el.start, ctc = 0; const cEnd = el.size < 0 ? segEnd : end;
        while (p < cEnd) { const c = await head(p); if (!c) break; if (el.size < 0 && (c.id === 0x1F43B675 || c.id === 0x1C53BB6B)) { pos = p; break; }
          if (c.id === 0xE7) ctc = await uint(c.start, c.size);
          else if (c.id === 0xA3) await block(c.start, c.size, ctc, 0);
          else if (c.id === 0xA0) { let q = c.start, bs = -1, bl = 0, du = 0; while (q < c.start + c.size) { const g = await head(q); if (!g) break; if (g.id === 0xA1) { bs = g.start; bl = g.size; } else if (g.id === 0x9B) du = await uint(g.start, g.size); q = g.start + g.size; } if (bs >= 0) await block(bs, bl, ctc, du); }
          p = c.start + c.size; }
        if (el.size < 0) { if (p >= cEnd) pos = cEnd; if (onProg && pos - lastProg > 50e6) { lastProg = pos; onProg(pos / blob.size); } continue; }
        if (onProg && end - lastProg > 50e6) { lastProg = end; onProg(end / blob.size); } }
      pos = end;
    }
    return Object.values(tracks).filter(t => t.cues.length).map(t => { t.cues.sort((a, b) => a.s - b.s); t.cues.forEach((c, i) => { if (isNaN(c.e)) c.e = Math.min(c.s + 5, t.cues[i + 1] ? t.cues[i + 1].s : c.s + 5); });
      const ln = LANGS[t.lang] != null ? LANGS[t.lang] : t.lang; const parts = [t.name, ln].filter(Boolean).filter((x, i, a) => a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i); return { label: parts.join(" - ") || "Subtitle " + t.num, cues: t.cues }; });
  },
  // ---------------------------------------------------------------- storage
  async get(id) { if (this.mem.has(id)) return this.mem.get(id); if (this.loading.has(id)) return null; this.loading.add(id);
    try { const b = await DB.blob(id + "#subs"); const v = b ? JSON.parse(await b.text()) : null; this.mem.set(id, v); return v; } catch (e) { this.mem.set(id, null); return null; } finally { this.loading.delete(id); } },
  async put(id, v) { this.mem.set(id, v); if (v) await DB.put("blobs", id + "#subs", new Blob([JSON.stringify(v)], { type: "application/json" })); else await DB.del("blobs", id + "#subs").catch(() => {}); },
  async addTracks(id, tracks, select) { if (!tracks.length) return 0; const v = (await this.get(id)) || { tracks: [], sel: 0, delay: 0 }; const first = v.tracks.length; v.tracks.push(...tracks); if (select || first === 0) v.sel = first; await this.put(id, v); return tracks.length; },
  async addFile(id, file) { const cues = this.parseText(this.decodeText(await file.arrayBuffer())); if (!cues.length) throw new Error("empty"); return this.addTracks(id, [{ label: file.name.replace(SUB_RE, ""), cues }], true); },
  async scanMKV(id, blob, quiet) { try { const tr = await this.fromMKV(blob, quiet ? null : p => prog(L("Inatafuta subtitle ndani ya video... ", "Looking for subtitles inside the video... ") + Math.round(p * 100) + "%", p)); if (!quiet) prog();
      if (tr.length) { await this.addTracks(id, tr); if (!quiet) toast("💬 " + tr.length + L(" subtitle zimepatikana ndani ya video", " subtitles found inside the video"), 4000); } else if (!quiet) toast(L("Video hii haina subtitle za maandishi ndani yake", "This video has no text subtitles inside"), 4000); return tr.length; }
    catch (e) { if (!quiet) { prog(); toast(L("Subtitle za video hii hazikusomeka", "Could not read this video's subtitles"), 4000); } return 0; } },
  // ---------------------------------------------------------------- drawing over the video
  cueAt(cues, t) { let lo = 0, hi = cues.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].s <= t) { r = m; lo = m + 1; } else hi = m - 1; } let out = []; for (let i = r; i >= 0 && i > r - 4; i--) if (cues[i].e > t) out.unshift(cues[i].t); return out.join("\n"); },
  frame(box, d) { const el = box && box.querySelector(".vsub"); if (!el) return; let txt = "";
    if (d && d.track && d.track.video && LS.mx_subon !== "0") { const v = this.mem.get(d.track.id); if (v === undefined) this.get(d.track.id); else if (v && v.tracks[v.sel]) txt = this.cueAt(v.tracks[v.sel].cues, d.pos() - (v.delay || 0)); }
    if (el._t !== txt) { el._t = txt; el.innerHTML = txt ? `<span>${esc(txt).replace(/&lt;(\/?(i|b|u))&gt;/gi, "<$1>").replace(/\n/g, "<br>")}</span>` : ""; }
    el.dataset.size = LS.mx_subsize || "m"; },
  // ---------------------------------------------------------------- the subtitle menu
  async menu(d) { d = d || curDeck(); const t = d && d.track; if (!t || !t.video) return toast(L("Cheza video kwanza, kisha bofya CC", "Play a video first, then press CC"), 3500);
    const v = (await this.get(t.id)) || { tracks: [], sel: 0, delay: 0 }, on = LS.mx_subon !== "0", sz = LS.mx_subsize || "m";
    modal("💬 SUBTITLE - " + esc(cut(t.title, 30)), `
      <label class="chk"><input type="checkbox" id="sbOn" ${on ? "checked" : ""}> ${L("Onyesha subtitle", "Show subtitles")}</label>
      <label class="fl">${L("CHAGUA SUBTITLE", "CHOOSE SUBTITLE")}</label>
      <div class="row" style="flex-direction:column;align-items:stretch">${v.tracks.length ? v.tracks.map((x, i) => `<div class="row"><button class="btn sm ${v.sel === i ? "" : "ghost"}" data-sbs="${i}" style="flex:1;text-align:left">${v.sel === i ? "✔ " : ""}${esc(x.label)} <small class="mu">(${x.cues.length})</small></button><button class="btn sm ghost" data-sbx="${i}">✕</button></div>`).join("") : `<p class="mu">${L("Bado hakuna subtitle kwa video hii.", "No subtitles for this video yet.")}</p>`}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="sbFile">＋ ${L("Pakia faili la subtitle (.srt .vtt .ass)", "Load a subtitle file (.srt .vtt .ass)")}</button>${/\.mkv$|matroska/i.test((t.title || "") + (t.type || "") + (t.file || "")) || t.mkv ? `<button class="btn sm ghost" id="sbScan">🔎 ${L("Tafuta ndani ya MKV", "Search inside the MKV")}</button>` : ""}</div>
      <div class="grid2"><div><label class="fl">${L("UKUBWA WA MAANDISHI", "TEXT SIZE")}</label><div class="row">${[["s", "A"], ["m", "A+"], ["l", "A++"], ["xl", "A+++"]].map(([k, n]) => `<button class="btn sm ${sz === k ? "" : "ghost"}" data-sbz="${k}">${n}</button>`).join("")}</div></div>
       <div><label class="fl">${L("KUCHELEWESHA / KUWAHISHA", "DELAY")}</label><div class="row"><button class="btn sm ghost" data-sbd="-0.5">−0.5s</button><b id="sbDl" style="min-width:52px;text-align:center">${(v.delay || 0).toFixed(1)}s</b><button class="btn sm ghost" data-sbd="0.5">+0.5s</button></div></div></div>
      <div class="row end"><button class="btn" data-close>OK</button></div>`);
    const save = () => this.put(t.id, v.tracks.length ? v : null);
    $("sbOn").onchange = () => LS.mx_subon = $("sbOn").checked ? "1" : "0";
    $("sbFile").onclick = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".srt,.vtt,.ass,.ssa,text/vtt"; inp.onchange = async () => { try { await this.addFile(t.id, inp.files[0]); toast("💬 " + L("Subtitle imeongezwa", "Subtitle added")); LS.mx_subon = "1"; this.menu(d); } catch (e) { toast("✖ " + L("Faili hili la subtitle halikusomeka", "This subtitle file could not be read"), 4000); } }; inp.click(); };
    if ($("sbScan")) $("sbScan").onclick = async () => { closeModal(); const b = await DB.blob(t.id); if (b) { await this.scanMKV(t.id, b, false); this.mem.delete(t.id); } this.menu(d); };
    $("modB").onclick = async e => { const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.sbs) { v.sel = +b.dataset.sbs; LS.mx_subon = "1"; await save(); return this.menu(d); }
      if (b.dataset.sbx) { v.tracks.splice(+b.dataset.sbx, 1); v.sel = 0; await save(); return this.menu(d); }
      if (b.dataset.sbz) { LS.mx_subsize = b.dataset.sbz; return this.menu(d); }
      if (b.dataset.sbd) { v.delay = Math.round(((v.delay || 0) + +b.dataset.sbd) * 10) / 10; $("sbDl").textContent = v.delay.toFixed(1) + "s"; await save(); } };
  }
};
