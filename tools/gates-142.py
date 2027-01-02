#!/usr/bin/env python3
"""Part V gate runner for one edition's slugs. Prints every failure with its text."""
import json, re, sys, os
C = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "content")
SLUGS = ["panna-district-to-auction-177-diamonds-from-20-january-pti-says","gubelin-gem-lab-offers-on-site-testing-in-colombo-3-to-12-january","gold-ends-2026-14-percent-below-its-5-august-print","petra-diamonds-says-it-cannot-pay-us-12m-second-lien-coupon","petra-diamonds-holders-face-a-share-suspension"]
BANNED = ["this paper", "this desk", "re-read", "written back", "today", "yesterday"]
HYPE = ["surge", "soar", "skyrocket", "plummet", "staggering", "massive", "whopping",
        "stunning", "incredible", "unprecedented", "game-chang", "revolutionary"]
ed = json.load(open(os.path.join(C, "editorial.json")))
arts = {a["slug"]: a for a in json.load(open(os.path.join(C, "articles.json")))}
FIG = re.compile(r'(?:[$€£]\s?[\d][\d,\.]*|\b\d[\d,\.]*\s?%|\b(?:HKD|CHF|GBP|EUR|AED|INR)\s?[\d][\d,\.]*|\b\d[\d,\.]*(?:m|bn|ct)\b|\b\d[\d,\.]*x\b|\b\d[\d,\.]+\b|\b\d+\b)')
MONTHS = r'January|February|March|April|May|June|July|August|September|October|November|December'
# 29 Dec 2026: abbreviated months ('1 Nov', '20 Dec') are dates too
MONTHS_RE = MONTHS + r'|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec'
# A DATE IS NOT A FIGURE. Strip calendar tokens before counting: bare years 19xx/20xx,
# a day number adjacent to a month name, decades (1950s), clock times and quarter labels.
DATEY = re.compile(r'\bFY\s?\d{4}-\d{2}\b|\b\d{1,2}\s(?:and|to)\s\d{1,2}\s(?:%s)\b|\b(?:19|20)\d\d\b|\b\d{1,2}\s(?:%s)\b|\b(?:%s)\s\d{1,2}\b|\b\d{3,4}s\b|\b\d{1,2}:\d\d\b|\bQ\d\b|\b\d{1,2}\sa\.m\.' % (MONTHS_RE, MONTHS_RE, MONTHS_RE))
def words(t): return len(re.findall(r"[A-Za-z0-9$€£%,.\-']+", t))
def sents(t): return [s.strip() for s in re.split(r'(?<=[.!?])\s+', t.strip()) if s.strip()]
def figs(t): return set(f.rstrip(',.') for f in FIG.findall(DATEY.sub(' ', t)))
fails = []
def F(slug, gate, msg): fails.append(f"[{slug}] {gate}: {msg}")
for s in SLUGS:
    sp, ar = ed[s], arts[s]
    L1 = [sp["changed"]["text"]] + [m["text"] for m in sp["means"]]
    L2 = []
    for sec in sp["sections"]:
        L2.append(sec["h"])
        for p in sec["p"]: L2 += [p["lead"], p["text"]]
    v = sp.get("visual") or {}
    # the table NOTE is a reader-facing Layer-2 surface and is swept with the rest of it
    L2 += [v.get("cap", ""), v.get("asof", "")] + [c for r in v.get("rows", []) for c in r] + v.get("cols", []) + [v.get("note", "")]
    L2 += [w["what"] for w in sp["watch"]] + [c["label"] for c in sp["figures"]["cells"]] + [c.get("q", "") for c in sp["figures"]["cells"]]
    # --- headline / dek
    h = ar["title"]
    if not (45 <= len(h) <= 70): F(s, "headline", f"{len(h)} chars: {h}")
    dw = words(ar["dek"])
    if not (25 <= dw <= 40): F(s, "dek", f"{dw} words")
    if len(sents(ar["dek"])[0]) > 150: F(s, "dek", f"first sentence {len(sents(ar['dek'])[0])} chars")
    hf = figs(h)
    rep = hf & figs(sents(ar["dek"])[0] if len(sents(ar["dek"])) else "")
    rep = hf & figs(ar["dek"])
    if rep: F(s, "dek", f"repeats H1 figure {sorted(rep)}")
    # --- budget
    w1 = sum(words(t) for t in L1)
    if w1 > 150: F(s, "budget", f"Layer 1 prose {w1} words")
    w12 = w1 + sum(words(t) for t in [sec["h"] for sec in sp["sections"]] + [p["lead"] for sec in sp["sections"] for p in sec["p"]] + [p["text"] for sec in sp["sections"] for p in sec["p"]])
    if w12 > 400: F(s, "budget", f"Layers 1+2 prose {w12} words")
    for t in L1 + [p["text"] for sec in sp["sections"] for p in sec["p"]]:
        for sn in sents(t):
            if words(sn) > 25: F(s, "budget", f"{words(sn)}-word sentence: {sn}")
    ct = sp["changed"]["text"]
    if words(ct) > 45: F(s, "budget", f"What changed {words(ct)} words")
    if len(figs(ct)) > 3: F(s, "budget", f"What changed {len(figs(ct))} figures {sorted(figs(ct))}")
    mw = sum(words(m["text"]) + words(m["who"]) for m in sp["means"])
    if mw > 60: F(s, "budget", f"What it means {mw} words")
    nt = [m for m in sp["means"] if m["who"].startswith(("What this is not","What the sources do not say"))]
    if not nt: F(s, "budget", "no 'What this is not' line")
    elif words(nt[0]["text"]) > 60: F(s, "budget", f"What-this-is-not {words(nt[0]['text'])} words")
    if not (2 <= len(sp["sections"]) <= 4): F(s, "budget", f"{len(sp['sections'])} sections")
    for sec in sp["sections"]:
        if words(sec["h"]) > 6: F(s, "budget", f"subhead {words(sec['h'])} words: {sec['h']}")
        for p in sec["p"]:
            lw = words(p["lead"])
            if not (2 <= lw <= 4): F(s, "budget", f"depth lead-in {lw} words: {p['lead']}")
            if words(p["text"]) > 55: F(s, "budget", f"para {words(p['text'])} words: {p['text'][:50]}")
            if len(sents(p["text"])) > 3: F(s, "budget", f"para {len(sents(p['text']))} sentences")
            if len(figs(p["text"])) > 3: F(s, "budget", f"para {len(figs(p['text']))} figures {sorted(figs(p['text']))}")
    # --- banned / hype / quotes
    for t in L1 + L2:
        low = t.lower()
        for b in BANNED:
            if b in low: F(s, "banned", f"'{b}' in Layers 1-2: {t[:90]}")
    allprose = " ".join(L1 + L2 + ar["body"])
    for hw in HYPE:
        if hw in allprose.lower(): F(s, "hype", f"'{hw}'")
    if "!" in allprose: F(s, "hype", "exclamation mark")
    q = re.findall(r'[“"]([^”"]{3,})[”"]', " ".join(ar["body"]) + " " + " ".join(L1 + L2))
    for qq in q:
        if words(qq) > 15: F(s, "quote", f"{words(qq)} words: {qq}")
    if len(q) > 1: F(s, "quote", f"{len(q)} quotes: {q}")
    # --- dek dates must be in the body (ME order 2, 28 Dec 2026)
    DD = re.compile(r'\b(\d{1,2})\s(%s)\b' % MONTHS)
    btxt = " ".join(ar["body"]) + " " + " ".join(L2)
    for d, mth in DD.findall(ar["dek"]):
        if f"{d} {mth}" not in btxt: F(s, "dek-date", f"dek date '{d} {mth}' not in body")
    # --- number gate
    pool = " ".join(ar["body"]) + " " + " ".join(L2) + " " + " ".join(L1) + " " + v.get("note", "") + " " + (sp["depth"].get("built") or {}).get("text", "")
    poolf = figs(pool)
    for src, tag in [(h, "H1"), (ar["dek"], "dek")] + [(c["n"], "cell") for c in sp["figures"]["cells"]]:
        for f in figs(src):
            if f not in poolf: F(s, "number", f"{tag} figure {f!r} not in body/table")
    # --- structure
    for k in ("reverse", "built", "method", "prior", "sources"):
        if not sp["depth"].get(k): F(s, "depth", f"missing {k}")
    if not sp.get("next", {}).get("slug") in arts: F(s, "next", f"bad keep-reading slug {sp.get('next')}")
    if not ar.get("sources"): F(s, "sources", "none")
print(f"GATE RUN over {len(SLUGS)} articles — {len(fails)} failures")
for f in fails: print("  " + f)
sys.exit(1 if fails else 0)
