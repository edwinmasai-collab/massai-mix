#!/usr/bin/env python3
"""Tengeneza version.json ya MASSAI MIX.
Matumizi: python make_version.py <folda_ya_app> <toleo> [maelezo...]"""
import sys, os, json, hashlib, datetime
app, ver = sys.argv[1], sys.argv[2]
notes = sys.argv[3:] or []
files = []; total = 0
for dp, dn, fn in os.walk(app):
    dn[:] = sorted(d for d in dn if not d.startswith("."))
    for f in sorted(fn):
        p = os.path.relpath(os.path.join(dp, f), app).replace(os.sep, "/")
        if (p.startswith("assets/demos/") and f.endswith(".mp3")) or p in ("version.json", "README.md", "make_version.py") or f.startswith(".") or f.endswith((".sh", ".txt")): continue
        b = open(os.path.join(dp, f), "rb").read(); total += len(b)
        files.append({"p": p, "h": hashlib.sha1(b).hexdigest()[:16], "s": len(b)})
files.append({"p": "version.json"})
j = {"app": "MASSAI MIX", "version": ver, "date": datetime.date.today().isoformat(),
     "size": total, "zip": f"MASSAI_MIX_v{ver}.zip", "notes": notes, "files": files}
json.dump(j, open(os.path.join(app, "version.json"), "w"), ensure_ascii=False, indent=1)
print("version.json:", ver, len(files), "files", total, "bytes")
