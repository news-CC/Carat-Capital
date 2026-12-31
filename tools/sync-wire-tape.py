#!/usr/bin/env python3
"""Sync content/wire.json's `tape` chips from the tape of record. Run every edition,
in the same edit as the edition number.

WHY THIS EXISTS. On 2026-10-09 the homepage served GOLD 4,121.00 / OZ with a
"+0.0874% VS 7 OCT MARK" label while the tape, latest.json and that morning's own
metals article all carried 4,188.10. The edition's filing script had rewritten
wire.json's `items`, `edition`, `editionDate` and `date_line` and left `tape`
untouched, so the chips a reader sees went a day stale in silence. Runbook step 3
already required the update; nothing enforced it. This does.

  python3 tools/sync-wire-tape.py            # today's tape
  python3 tools/sync-wire-tape.py 2026-10-09 # a named session

NAT1 and LGD1 are deliberately NOT touched: build.py overrides both from
prices.json and lab-prices.json, so editing them here is inert.
No digit is typed; every value is read out of the tape file.
"""
import json, sys, os, datetime

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAPE_DIR = os.path.join(os.path.dirname(W), "newsroom", "tape")
MAP = {"XAU": "gold_spot", "XAG": "silver_spot",
       "XPT": "platinum_spot", "XPD": "palladium_spot"}

def fmt(v):
    """Follow the source's own precision; never print a digit it does not carry."""
    s = repr(float(v))
    dp = len(s.split(".")[1].rstrip("0")) if "." in s else 0
    return format(float(v), ",.%df" % max(dp, 2))

def main():
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
    tp = os.path.join(TAPE_DIR, "%s.json" % day)
    if not os.path.exists(tp):
        print("NO TAPE for %s at %s — chips left untouched, and that is the honest outcome." % (day, tp))
        return 1
    T = json.load(open(tp))
    M = {m["key"]: m for m in T["marks"]}
    wp = os.path.join(W, "content", "wire.json")
    Wj = json.load(open(wp))
    prev_day = (datetime.date.fromisoformat(day) - datetime.timedelta(days=1))
    changed = held = 0
    for row in Wj.get("tape", []):
        k = row.get("code")
        if k not in MAP:
            print("  %-5s left untouched (build.py drives it from the price lists)" % k)
            continue
        m = M.get(MAP[k])
        # chief 8 Dec standing order: a mark the Wire writes null with status "unreachable" (both
        # pages left the previous mark behind) prints no price at all; an ordinary null still holds.
        if m and m.get("value") is None and (m.get("status") or "") == "unreachable":
            row["px"] = "\u2014"
            row["chg"] = "not verified"
            row["dir"] = "flat"
            print("  %-5s status unreachable -- chip prints no price" % k)
            held += 1
            continue
        if not m or m.get("value") is None:
            print("  %-5s no citable value in the tape — HELD, not invented" % k)
            held += 1
            continue
        before = (row.get("px"), row.get("chg"))
        # caratdesk 31 Dec: a fresh price with no prior mark (the Wire's prev null) prints the
        # price and no change figure.
        if m.get("changePct") is None or m.get("change") is None:
            row["px"] = fmt(m["value"])
            row["chg"] = "no prior mark"
            row["dir"] = "flat"
            changed += 1
            print("  %-5s %s / %s  ->  %s / no prior mark" % (k, before[0], before[1], row["px"]))
            continue
        row["px"] = fmt(m["value"])
        row["chg"] = "%+.4f%% vs %d %s mark" % (m["changePct"], prev_day.day, prev_day.strftime("%b"))
        row["dir"] = "up" if m["change"] > 0 else ("down" if m["change"] < 0 else "flat")
        changed += 1
        print("  %-5s %s / %s  ->  %s / %s" % (k, before[0], before[1], row["px"], row["chg"]))
    src = T["marks"][0].get("sourceDate", day)
    Wj["tape_ts"] = "Kitco bid, board stamp %s, tape's 05:00 ET opening mark %d %s" % (
        src, datetime.date.fromisoformat(day).day, datetime.date.fromisoformat(day).strftime("%b"))
    json.dump(Wj, open(wp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\n%d chip(s) synced, %d held, tape_ts -> %s" % (changed, held, Wj["tape_ts"]))
    # prove it against the file we just read, in the same run
    g = [r for r in Wj["tape"] if r.get("code") == "XAU"]
    if g:
        print("SIDE-BY-SIDE: tape %s / chip %s -- %s" % (
            M["gold_spot"]["value"], g[0]["px"],
            "MATCH" if fmt(M["gold_spot"]["value"]) == g[0]["px"] else "MISMATCH, run not finished"))
    return 0

if __name__ == "__main__":
    sys.exit(main())
