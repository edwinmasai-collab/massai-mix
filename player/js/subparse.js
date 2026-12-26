// MASSAI VIDEO PLAYER - SUBTITLE: kusoma .srt .vtt .ass .ssa, ndani ya MKV (simu/kivinjari) na kupitia ffmpeg (PC)
// Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect
"use strict";
const LANGS = { eng: "English", en: "English", swa: "Kiswahili", sw: "Kiswahili", fre: "Français", fra: "Français", fr: "Français", ara: "العربية", ar: "العربية", por: "Português", pt: "Português", spa: "Español", es: "Español", hin: "हिन्दी", hi: "हिन्दी", chi: "中文", zho: "中文", zh: "中文", ger: "Deutsch", deu: "Deutsch", de: "Deutsch", und: "" };

const SubParse = {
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
  }
};
