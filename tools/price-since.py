#!/usr/bin/env python3
"""Chief order 28 Dec 3b. Writes a generated `since` block into content/prices.json and
content/lab-prices.json: each headline cell of the list's newest print against the same cell of
the previous print, found by walking the site repo's committed history of that file back to the
first version whose `as_of` differs. Nothing is typed: the dates are the two prints' own as_of
(or the cell's own date field), and the percent is computed. Run before build.py."""
import json, subprocess, sys, os, re
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.join(os.path.dirname(W), ".site-repo")
CELLS = {"prices.json": [("trade_ct", "IDEX 1 ct"), ("rapi_ct", "RAPI 1 ct"), ("retail_ct", "retail median 1 ct")],
         "lab-prices.json": [("retail_ct", "retail 1 ct"), ("trade_mid", "wholesale midpoint 1 ct")]}
def git(*a):
    return subprocess.run(["git", "-C", REPO] + list(a), capture_output=True, text=True).stdout
def first_date(s):
    m = re.search(r"(\d{4}-\d{2}-\d{2})|(\d{1,2} [A-Z][a-z]+ \d{4})", s or "")
    return m.group(0) if m else (s or "")
for f, cells in CELLS.items():
    p = os.path.join(W, "content", f)
    cur = json.load(open(p))
    cur_asof = first_date(cur.get("as_of"))
    prev = None
    for h in git("log", "--format=%H %ad", "--date=short", "--", "content/" + f).split("\n"):
        if not h.strip():
            continue
        sha, d = h.split()
        try:
            old = json.loads(git("show", "%s:content/%s" % (sha, f)))
        except ValueError:
            continue
        if first_date(old.get("as_of")) != cur_asof:
            prev = (sha, old); break
    if not prev:
        print("%s: NO PREVIOUS PRINT found in %s; since block removed" % (f, REPO)); cur.pop("since", None)
        json.dump(cur, open(p, "w"), ensure_ascii=False, indent=2); continue
    sha, old = prev
    out = []
    for key, label in cells:
        a, b = old["headline"].get(key), cur["headline"].get(key)
        if a is None or b is None:
            out.append({"cell": label, "dir": "not comparable", "pct": None}); continue
        pct = (float(b) / float(a) - 1) * 100
        d = "unch." if b == a else ("up" if b > a else "down")
        out.append({"cell": label, "dir": d, "pct": None if b == a else round(pct, 1), "from": a, "to": b})
    cur["since"] = {"prev_as_of": first_date(old.get("as_of")), "as_of": cur_asof, "prev_commit": sha[:8], "cells": out,
                    "generated_by": "tools/price-since.py"}
    json.dump(cur, open(p, "w"), ensure_ascii=False, indent=2)
    print("%s: since %s (commit %s) -> %s: %s" % (f, cur["since"]["prev_as_of"], sha[:8], cur_asof,
          "; ".join("%s %s%s" % (c["cell"], c["dir"], "" if c["pct"] is None else " %.1f%%" % abs(c["pct"])) for c in out)))
