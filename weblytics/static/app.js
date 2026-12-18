"use strict"
// Weblytics dashboard, for many people and many sites. One report (GET /api/sites/:id/report) feeds every section of a
// site; /live feeds the live view. Signed-in requests carry a token, so the page can live on another address than the server.
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
const NF = new Intl.NumberFormat("en-US")
const ratio = (a, b) => (b ? a / b : null)
const API = (($('meta[name="wl-api"]') || {}).content || "").replace(/\/$/, "")
// when this page and the server live at different addresses (caratcapital.org and the Mac's Tailscale address), a browser can
// refuse the connection: Chrome and Edge do, on a computer that is on the Mac's own Tailscale network. The server serves this
// same app at its own address, where nothing is refused, so every "could not be reached" offers a link there.
const DIRECT = API && API !== location.origin ? API + "/" : ""
const unreachable = () => "The Weblytics server could not be reached." + (DIRECT
  ? ` Your browser may be blocking the connection, or the server may be restarting. <a class="direct" href="${DIRECT}${location.hash.startsWith("#/") ? location.hash : ""}">Open Weblytics directly</a>`
  : " It may be restarting; try again in a minute.")
const store = { get: (k, d) => { try { return localStorage.getItem(k) || d } catch { return d } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} } }
const S = { token: store.get("wl-token", null), me: null, site: null, route: null, range: store.get("wl-range", "7d"), from: null, to: null, data: null, live: null,
  metric: "v", asTable: false, compare: store.get("wl-compare", "1") === "1", err: null, sort: {}, shown: "", regrow: false, filters: {}, pathf: "all", camp: "camp",
  team: null, goalsEdit: null, admin: null, status: null, loading: false }
const tzOf = () => (S.data && S.data.site && S.data.site.tz) || (S.site && S.site.tz) || "America/New_York"
const tzName = () => { const t = tzOf(); return t.split("/").pop().replace(/_/g, " ") }
const cur = () => (S.data && S.data.site && S.data.site.settings && S.data.site.settings.currency) || "$"
const f = {
  n: (v) => (v == null ? "–" : v >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, "") + "K" : NF.format(Math.round(v))),
  dec: (v) => (v == null || !isFinite(v) ? "–" : v.toFixed(1)),
  pct: (v) => (v == null || !isFinite(v) ? "–" : (v * 100 >= 10 || v === 0 ? Math.round(v * 100) : (v * 100).toFixed(1)) + "%"),
  money: (v) => (v == null || !isFinite(v) ? "–" : cur() + (Math.abs(v) >= 1000 ? NF.format(Math.round(v)) : (+v).toFixed(2))),
  dur: (ms) => { if (ms == null || !isFinite(ms)) return "–"; const s = Math.round(ms / 1000); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m " + String(s % 60).padStart(2, "0") + "s" : Math.floor(s / 3600) + "h " + String(Math.floor(s / 60) % 60).padStart(2, "0") + "m" },
  ms: (v) => (v == null ? "–" : v >= 1000 ? (v / 1000).toFixed(2) + " s" : Math.round(v) + " ms"),
  day: (d, o = { day: "numeric", month: "short" }) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", o),
  hour: (h) => (h % 12 || 12) + (h < 12 ? " am" : " pm"),
  time: (ts) => new Date(ts).toLocaleString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tzOf() }),
  stamp: (ts) => new Date(ts).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: tzOf() }),
  when: (ts) => new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: tzOf() }),
  ago: (ts) => { const s = Math.max(0, Math.round((Date.now() - ts) / 1000)); return s < 60 ? s + "s ago" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago" },
}
const svg = (d) => `<svg class="i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const ICON = {
  overview: svg(`<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>`),
  live: svg(`<circle cx="12" cy="12" r="2.2"/><path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.4 18.6a9.3 9.3 0 0 1 0-13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2"/>`),
  acquisition: svg(`<path d="M4 5c4.5 0 8 2.6 8 7.2V20M20 5c-4.5 0-8 2.6-8 7.2"/><path d="m8.6 16.6 3.4 3.4 3.4-3.4"/>`),
  pages: svg(`<path d="M7 3.5h6.5l5 5v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M13.5 3.5v5h5M8.5 13h7M8.5 16.5H13"/>`),
  goals: svg(`<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>`),
  paths: svg(`<circle cx="5.7" cy="18.3" r="2.2"/><circle cx="18.3" cy="5.7" r="2.2"/><path d="M7.9 18.3h6.4a3.15 3.15 0 0 0 0-6.3H9.7a3.15 3.15 0 0 1 0-6.3h6.4"/>`),
  audience: svg(`<circle cx="9" cy="8.3" r="3.3"/><path d="M2.8 19.5c.5-3.3 2.9-5.3 6.2-5.3s5.7 2 6.2 5.3"/><path d="M15.6 5.3a3.3 3.3 0 0 1 0 6M17.8 14.6c1.8.8 3 2.5 3.4 4.9"/>`),
  speed: svg(`<path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0"/><path d="m12 13.5 4-5"/><circle cx="12" cy="14" r="1.3" fill="currentColor"/>`),
  health: svg(`<path d="M2.8 12.5h4l2.2-5.6 3.6 10.6 2.6-7 1.5 2h4.5"/>`),
  settings: svg(`<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4Z"/>`),
  sites: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5Z"/>`),
  account: svg(`<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20c.6-3.8 3.4-6 7.2-6s6.6 2.2 7.2 6"/>`),
  admin: svg(`<path d="M12 3.2 5 6v5.5c0 4.3 3 7.7 7 9.3 4-1.6 7-5 7-9.3V6Z"/><path d="m9 12 2.2 2.2L15.3 10"/>`),
  person: svg(`<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20c.6-3.8 3.4-6 7.2-6s6.6 2.2 7.2 6"/>`),
  eye: svg(`<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>`),
  clock: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`),
  bounce: svg(`<path d="M4 18c2-9 5-12 8-12s6 3 8 12"/><path d="M17 15l3 3 3-3" transform="translate(-3 0)"/>`),
  dollar: svg(`<path d="M12 3.5v17M16.3 7.6c-.7-1.3-2.2-2-4.3-2-2.6 0-4.2 1.2-4.2 3 0 4.4 8.8 2 8.8 6.6 0 1.9-1.7 3.2-4.6 3.2-2.3 0-4-.9-4.7-2.4"/>`),
  bolt: svg(`<path d="M13 2.8 5.5 13.2H12l-1 8 7.5-10.4H12Z"/>`),
  out: svg(`<path d="M14 4.5h5.5V10M19.5 4.5l-8 8M17 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8.5A1.5 1.5 0 0 1 6 7h4.5"/>`),
  dl: svg(`<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>`),
  form: svg(`<rect x="4" y="4.5" width="16" height="15" rx="2.5"/><path d="M8 9.5h8M8 13h8M8 16.5h4"/>`),
  err: svg(`<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.2M12 17h.01"/>`),
  filter: svg(`<path d="M4 5.5h16l-6.2 7.2v5.8l-3.6 1.8v-7.6Z"/>`),
  close: svg(`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`),
  copy: svg(`<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>`),
  plus: svg(`<path d="M12 5v14M5 12h14"/>`),
  trash: svg(`<path d="M5 7h14M10 7V5h4v2M7 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h5.4a1.5 1.5 0 0 0 1.5-1.3L17 7"/>`),
  down: svg(`<path d="m6 9 6 6 6-6"/>`),
  logout: svg(`<path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M15 8l4 4-4 4M19 12H9.5"/>`),
  link: svg(`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`),
  search: svg(`<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>`),
  note: svg(`<path d="M6 3.5h9l3.5 3.5v13H6Z"/><path d="M9 11h6M9 14.5h6"/>`),
}
const TABS = [["overview", "Overview"], ["live", "Live"], ["acquisition", "Acquisition", "Sources"], ["pages", "Pages"], ["goals", "Goals & events", "Goals"],
  ["paths", "Visit paths", "Paths"], ["audience", "Audience"], ["speed", "Speed & errors", "Speed"], ["health", "Site health", "Health"], ["settings", "Settings"]]
const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["365d", "12 months"]]
const METRICS = {
  v: ["Visitors", f.n, (x) => x.v], s: ["Visits", f.n, (x) => x.s], pv: ["Page views", f.n, (x) => x.pv],
  bounce: ["Bounce rate", f.pct, (x) => ratio(x.bounce, x.s), "rate"], dur: ["Visit time", f.dur, (x) => ratio(x.ms, x.s), "rate"],
  act: ["Actions", f.n, (x) => x.act], rev: ["Value", (v) => f.money(v), (x) => x.rev],
}
const TOTAL_OF = { v: "v", s: "s", pv: "pv", bounce: "bounceRate", dur: "avgMs", act: "act", rev: "rev" }

const regionName = (() => { let dn; try { dn = new Intl.DisplayNames(["en"], { type: "region" }) } catch {} return (c) => { if (!c || c === "??" || c === "XX" || c === "Unknown") return "Unknown"; try { return dn.of(c) || c } catch { return c } } })()
const langName = (() => { let dn; try { dn = new Intl.DisplayNames(["en"], { type: "language" }) } catch {} return (c) => { try { return (c && c !== "Unknown" && dn.of(c)) || "Unknown" } catch { return c } } })()
const cap = (s) => String(s || "").replace(/^./, (c) => c.toUpperCase())
const pageName = (r) => (r.p === "/" ? "Home page" : String(r.ti || "").replace(/\s[–|·-]\s[^–|·-]{2,40}$/, "") || r.p)
const flagOf = (c) => (/^[A-Z]{2}$/.test(c || "") && c !== "XX" ? String.fromCodePoint(...[...c].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : "🌐")
const flag = (c) => `<span class="flag" aria-hidden="true">${flagOf(c)}</span>`
const deviceName = (r) => { const d = r.d, o = r.o || ""; return d === "phone" && o === "iOS" ? "iPhone" : d === "tablet" && /^iP?(ad)?OS$/.test(o) ? "iPad" : d === "desktop" && o === "macOS" ? "Mac" : d === "desktop" && o === "Windows" ? "Windows PC" : cap([o, d].filter(Boolean).join(" ")) || "Device unknown" }

// ---------------------------------------------------------------- talking to the server
async function api(path, o = {}) {
  const h = {}
  if (S.token) h.Authorization = "Bearer " + S.token
  if (o.body !== undefined) h["Content-Type"] = "application/json"
  let r
  try { r = await fetch(API + "/api/" + path, { method: o.method || "GET", headers: h, body: o.body !== undefined ? JSON.stringify(o.body) : undefined }) }
  catch { const e = new Error("The Weblytics server could not be reached. It may be restarting; try again in a minute."); e.unreachable = true; throw e }
  if (o.raw) return r
  let d = {}
  try { d = await r.json() } catch {}
  if (r.status === 401 && !o.quiet && !path.startsWith("share/")) { signOut(true); throw new Error(d.error || "Please sign in.") }
  if (!r.ok) throw new Error(d.error || "The server answered " + r.status)
  return d
}
function toast(msg, bad) {
  const t = $("#toast")
  t.innerHTML = msg; t.className = "glass" + (bad ? " bad" : ""); t.hidden = false
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true }, bad ? 6000 : 3200)
}
function signOut(silent) {
  if (!silent && S.token) api("logout", { method: "POST", quiet: true }).catch(() => {})
  S.token = null; S.me = null; S.data = null; S.live = null; S.site = null; store.set("wl-token", null)
  if (!/^#\/(signin|signup|reset|share)/.test(location.hash)) location.hash = "#/signin"
}
const qs = () => {
  const p = S.range === "custom" ? [`from=${S.from}`, `to=${S.to}`] : [`range=${S.range}`]
  for (const [k, v] of Object.entries(S.filters)) p.push(`f_${k}=${encodeURIComponent(v)}`)
  return p.join("&")
}
const base = () => (S.route.kind === "share" ? `share/${S.route.token}` : `sites/${S.route.site}`)
async function load() {
  if (!S.route || !["site", "share"].includes(S.route.kind)) return
  const want = base() + "?" + qs()
  S.loading = want
  try {
    const d = await api(base() + "/report?" + qs())
    if (S.loading !== want) return
    S.data = d; S.err = null; S.from = d.from; S.to = d.to
  } catch (e) { S.err = e.message }
  S.loading = false
  render()
}
async function loadLive() {
  if (!S.route || !["site", "share"].includes(S.route.kind)) return
  try { S.live = await api(base() + "/live", { quiet: true }) } catch { return }
  const el = $("#live")
  el.classList.toggle("on", S.live.n > 0)
  $("b", el).textContent = S.live.n
  if (S.route.tab === "live" && !document.hidden) { const v = $("#view"); if (v && $("#livepage")) $("#livepage").innerHTML = livePage(); drawMinutes() }
  const box = $("#livebox")
  if (box) box.innerHTML = liveBody()
}
async function loadMe() {
  S.me = await api("me")
  return S.me
}

// ---------------------------------------------------------------- pieces
function derive(k) {
  if (!k) return null
  return { ...k, bounceRate: ratio(k.bounce, k.s), engRate: ratio(k.eng, k.s), avgMs: ratio(k.ms, k.s), ppv: ratio(k.pv, k.s), convRate: ratio(k.conv, k.s), newShare: ratio(k.new, k.new + k.ret) }
}
function delta(curV, prev, kind, lowerIsBetter) {
  if (!S.data.pk || curV == null || prev == null || !isFinite(curV) || !isFinite(prev)) return ""
  const good = (up) => (lowerIsBetter ? !up : up)
  if (kind === "pct") {
    const pts = (curV - prev) * 100
    if (Math.abs(pts) < 0.05) return `<span class="delta">No change</span>`
    return `<span class="delta ${good(pts > 0) ? "up" : "down"}">${pts > 0 ? "▲" : "▼"} ${Math.abs(pts).toFixed(1)} pts</span>`
  }
  if (!prev) return curV ? `<span class="delta up">▲ New</span>` : ""
  const ch = (curV - prev) / prev
  if (Math.abs(ch) < 0.005) return `<span class="delta">No change</span>`
  return `<span class="delta ${good(ch > 0) ? "up" : "down"}">${ch > 0 ? "▲" : "▼"} ${Math.abs(ch) >= 10 ? Math.round(Math.abs(ch)) + "×" : Math.round(Math.abs(ch) * 100) + "%"}</span>`
}
function prevWords() {
  const p = S.data.prev
  if (!p) return ""
  const n = Math.round((new Date(p.to) - new Date(p.from)) / 864e5) + 1
  return n === 1 ? "vs the day before" : `vs the ${n} days before`
}
function spark(fn) {
  const v = S.data.series.map(fn).filter((x) => x != null)
  if (v.length < 3 || !v.some(Boolean)) return ""
  const max = Math.max(...v), W = 240, H = 38, line = "M" + v.map((x, i) => `${((i / (v.length - 1)) * W).toFixed(1)},${(H - 2 - (x / max) * (H - 5)).toFixed(1)}`).join("L")
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="${line}L${W},${H}L0,${H}Z"/><path class="sl" d="${line}"/></svg>`
}
function kpi(label, key, fmt, o = {}) {
  const val = S.k[key], d = S.pk ? delta(val, S.pk[key], o.kind, o.lower) : ""
  return `<div class="card kpi${o.metric ? " pick" : ""}${o.metric && S.metric === o.metric ? " on" : ""}"${o.tip ? ` data-tip="${esc(o.tip)}"` : ""}${o.metric ? ` data-metric="${o.metric}" role="button" tabindex="0"` : ""}><div class="kpi__top">${ICON[o.icon] || ""}<span>${label}</span></div>
    <div class="kpi__val">${fmt(val)}</div><div class="kpi__foot">${d}<span>${o.foot || (d ? prevWords() : "")}</span></div>${o.spark ? spark(o.spark) : ""}</div>`
}
const fact = (label, val, tip, foot) => `<div class="card kpi sm"${tip ? ` data-tip="${esc(tip)}"` : ""}><div class="kpi__top"><span>${label}</span></div><div class="kpi__val">${val}</div>${foot ? `<div class="kpi__foot"><span>${foot}</span></div>` : ""}</div>`
const seg = (id, items, curV, attr, label) => `<div class="seg plain" data-seg="${id}" role="group" aria-label="${label}"><i class="thumb" data-fresh></i>${items.map(([k, l]) => `<button type="button" data-${attr}="${k}" aria-pressed="${curV === k}">${l}</button>`).join("")}</div>`
const nm = (s, sub, o = {}) => `<div class="cell">${o.lead || ""}<div><span class="nm">${o.fk ? `<button type="button" class="fl" data-filter="${esc(o.fk)}" data-fv="${esc(o.fv)}" title="Show only these visits">${esc(s)}</button>` : esc(s)}${o.tag || ""}</span>${sub ? `<span class="pth">${esc(sub)}</span>` : ""}${o.m || ""}</div></div>`
// a table. cols: h heading, f(row, bar) cell, v(row) number to sort by or t(row) text to sort by, tip, csv(row). Headings sort.
const TABLES = {}
function table(id, rows, cols, o = {}) {
  TABLES[id] = { rows: rows || [], cols }
  if (!rows || !rows.length) return `<p class="empty">${o.empty || "Nothing in this period yet."}</p>`
  const st = S.sort[id], sc = st && cols[st[0]]
  if (sc && (sc.v || sc.t)) rows = [...rows].sort(sc.v ? (a, b) => ((sc.v(a) ?? -Infinity) - (sc.v(b) ?? -Infinity)) * st[1] : (a, b) => String(sc.t(a)).localeCompare(String(sc.t(b))) * st[1])
  const shown = o.limit && !S.sort["all:" + id] ? rows.slice(0, o.limit) : rows
  const max = o.bar ? Math.max(...rows.map((r) => o.bar(r) || 0), 1) : 0
  const head = cols.map((c, i) => {
    const on = sc && st[0] === i, can = rows.length > 1 && (c.v || c.t)
    return `<th${on ? ` aria-sort="${st[1] > 0 ? "ascending" : "descending"}"` : ""}${c.tip ? ` data-tip="${esc(c.tip)}"` : ""}>${can ? `<button type="button" data-sort="${id}:${i}:${c.v ? "n" : "t"}">${c.h}${on ? `<i class="chev${st[1] > 0 ? " up" : ""}"></i>` : ""}</button>` : c.h}</th>`
  }).join("")
  const more = o.limit && rows.length > o.limit ? `<button type="button" class="more" data-more="${id}">${S.sort["all:" + id] ? "Show fewer" : `Show all ${f.n(rows.length)}`}</button>` : ""
  return `<div class="tw"><table><thead><tr>${head}</tr></thead><tbody>${shown.map((r) => `<tr>${cols.map((c, i) =>
    `<td>${c.f(r, i === 0 && o.bar ? `<span class="meter" style="width:${Math.max(0.5, ((o.bar(r) || 0) / max) * 100).toFixed(1)}%"></span>` : "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${more}`
}
const csvBtn = (id) => `<button type="button" class="mini" data-csv="${id}" data-tip="Download this table as a spreadsheet (CSV)" aria-label="Download as CSV">${ICON.dl}</button>`
const card = (cls, title, sub, body, head = "") => `<section class="card ${cls}"><div class="head"><div><h2>${title}</h2><p class="sub">${sub}</p></div>${head}</div>${body}</section>`
// columns for "visits grouped by something": the first cell filters the whole dashboard when clicked
const visitCols = (first, name, full, lead, fk) => [
  { h: first, t: (r) => name(r.k), csv: (r) => name(r.k), f: (r, m) => nm(name(r.k), "", { m, lead: lead ? lead(r) : "", fk: fk && r.k !== "Unknown" ? fk : "", fv: r.k }) },
  { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) },
  { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) },
  ...(full ? [{ h: "Bounce", tip: "Share of visits that saw one page and left.", v: (r) => ratio(r.bo, r.s), f: (r) => f.pct(ratio(r.bo, r.s)) },
    { h: "Engaged", tip: "Share of visits that stayed 10 seconds or more, opened a second page, or did something (a click, a form, a goal).", v: (r) => ratio(r.e, r.s), f: (r) => f.pct(ratio(r.e, r.s)) },
    { h: "Visit time", tip: "Average time a visit had the site on screen.", v: (r) => ratio(r.ms, r.s), f: (r) => f.dur(ratio(r.ms, r.s)) },
    { h: "Actions", tip: "Events, goals, outbound clicks, downloads and form sends.", v: (r) => r.a, f: (r) => f.n(r.a) }] : []),
]
const bar = { bar: (r) => r.s }
function shares(rows, slots, rest = "Other") {
  const at = (k) => { const i = slots.findIndex(([keys]) => keys.includes(String(k).toLowerCase())); return i < 0 ? slots.length : i }
  const parts = [...slots.map(([, label], i) => ({ k: label, c: `var(--c${i + 1})` })), { k: rest, c: "var(--c0)" }].map((p, i) => ({ ...p, n: (rows || []).filter((r) => at(r.k) === i).reduce((a, r) => a + (r.s || 0), 0) }))
  return { parts, dot: (k) => `<i class="dot" style="background:${parts[at(k)].c}"></i>` }
}
const CHANNELS = [[["direct"], "Direct"], [["organic search", "paid search"], "Search"], [["organic social", "paid social"], "Social"]]
const DEVICES = [[["phone", "mobile"], "Phone"], [["desktop"], "Desktop"], [["tablet"], "Tablet"]]
const KINDS = [[["new"], "New"], [["returning"], "Returning"]]
function mix(parts, unit) {
  const tot = parts.reduce((a, p) => a + p.n, 0), on = parts.filter((p) => p.n)
  if (!tot) return ""
  return `<div class="mix" role="img" aria-label="${esc(on.map((p) => `${p.k} ${f.pct(p.n / tot)}`).join(", "))}">${on.map((p) => `<i style="flex:${p.n};background:${p.c}" data-tip="<b>${esc(p.k)}</b><br>${f.n(p.n)} ${unit}, ${f.pct(p.n / tot)}"></i>`).join("")}</div>
    <ul class="key">${on.map((p) => `<li><i class="dot" style="background:${p.c}"></i>${esc(p.k)} <b>${f.pct(p.n / tot)}</b></li>`).join("")}</ul>`
}
function ring(v, word) {
  const r = 42, c = 2 * Math.PI * r, p = v == null || !isFinite(v) ? 0 : Math.max(0, Math.min(1, v))
  return `<div class="ring" role="img" aria-label="${word}: ${f.pct(v)}"><svg viewBox="0 0 104 104"><circle class="tr" cx="52" cy="52" r="${r}"/>${p ? `<circle class="arc" cx="52" cy="52" r="${r}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 52 52)"/>` : ""}</svg><b>${f.pct(v)}</b><small>${word.toLowerCase()}</small></div>`
}
const tile = (icon, dim) => `<span class="ph ic${dim ? " dim" : ""}" aria-hidden="true">${ICON[icon]}</span>`

// ---------------------------------------------------------------- overview
function readout(i) {
  const d = S.data, [label, fm] = METRICS[S.metric]
  if (i == null) {
    const tot = S.k[TOTAL_OF[S.metric]], days = d.series.length, one = d.from === d.to, rate = METRICS[S.metric][3]
    return `<span class="read__cap">${label}</span><span class="read__val">${fm(tot)}</span><span class="read__sub">${one ? f.day(d.from, { weekday: "long", day: "numeric", month: "long" }) + `, ${tzName()} time` : `${f.day(d.from)} to ${f.day(d.to)}`}${!one && !rate && days > 1 && tot != null ? `, ${tot / days < 10 && fm === f.n ? (tot > 0 && tot / days < 0.05 ? "under 0.1" : (tot / days).toFixed(1).replace(/\.0$/, "")) : fm(tot / days)} a day on average` : ""}${S.pk && S.compare ? `<span class="was"> · before: ${fm(S.pk[TOTAL_OF[S.metric]])}</span>` : ""}</span>`
  }
  const x = d.series[i], px = S.compare && d.pseries ? d.pseries[i] : null, val = METRICS[S.metric][2](x)
  const note = (d.notes || []).filter((n) => n.day === x.k)
  return `<span class="read__cap">${d.grain === "hour" ? `${f.hour(x.k)} to ${f.hour((x.k + 1) % 24)}` : f.day(x.k, { weekday: "long", day: "numeric", month: "long" })}</span><span class="read__val">${fm(val)}</span><span class="read__sub">${label}${px ? `<span class="was"> · ${d.grain === "hour" ? "the day before" : f.day(px.k)}: ${fm(METRICS[S.metric][2](px))}</span>` : ""}${note.length ? `<span class="was"> · ${esc(note.map((n) => n.text).join("; "))}</span>` : ""}</span>`
}
function trendCard() {
  const d = S.data
  const ctl = `<div class="ctl">${seg("metric", Object.entries(METRICS).map(([k, [l]]) => [k, l]), S.metric, "metric", "Measure")}<div class="row2">${d.pseries ? `<label class="check"><input type="checkbox" id="compare"${S.compare ? " checked" : ""}><span>Compare with the period before</span></label>` : ""}${seg("as", [["chart", "Chart"], ["table", "Table"]], S.asTable ? "table" : "chart", "as", "Show as")}</div></div>`
  const body = S.asTable
    ? table("trend", d.series, [{ h: d.grain === "hour" ? "Hour" : "Day", csv: (x) => x.k, f: (x) => nm(d.grain === "hour" ? f.hour(x.k) : f.day(x.k, { weekday: "short", day: "numeric", month: "short" }), "") },
        ...Object.entries(METRICS).map(([, [l, fm, val]]) => ({ h: l, v: val, f: (x) => fm(val(x)) }))])
    : `<div class="chart" id="trend" tabindex="0" role="img" aria-label="${METRICS[S.metric][0]} for each ${d.grain}. Use the left and right arrow keys to read one ${d.grain} at a time."></div>`
  return `<section class="card s8"><div class="head"><div class="read" id="read">${readout()}</div>${ctl}</div>${body}</section>`
}
function liveBody() {
  const L = S.live
  if (!L) return `<p class="empty">Checking…</p>`
  const max = Math.max(...L.mins, 1)
  return `<div class="now"><i class="livedot${L.n ? "" : " off"}"></i><b>${L.n}</b></div><p class="sub">${L.n === 1 ? "visitor has" : "visitors have"} had a page open in the last 5 minutes</p>
    <div class="mins" data-tip="Page views a minute over the last 30 minutes">${L.mins.map((n) => `<i class="${n ? "" : "z"}" style="height:${n ? Math.max(14, (n / max) * 100) : 8}%"></i>`).join("")}</div><p class="cap">Last 30 minutes</p>
    ${L.people.length ? `<ul class="people">${L.people.slice(0, 5).map((p) => `<li>${nm(pageName(p), `${regionName(p.c)}${p.city ? " · " + p.city : ""}, ${p.d || "device unknown"}`, { lead: `<span class="ph fl" aria-hidden="true">${flagOf(p.c)}</span>` })}<span class="meta">${esc(p.src || "Direct")}<br>${f.ago(Date.now() - p.ago * 1000)}</span></li>`).join("")}</ul>` : `<p class="empty" style="padding:8px 0 0">Nobody is browsing at this moment.</p>`}
    <a class="lnk" href="${tabHref("live")}">Open the live view</a>`
}
function qualityCard() {
  const k = S.k, pk = S.pk
  const row = (label, key, fmt, kind, tip, lower) => `<li${tip ? ` data-tip="${esc(tip)}"` : ""}><span>${label}</span><span>${pk ? delta(k[key], pk[key], kind, lower) : ""}<b>${fmt(k[key])}</b></span></li>`
  return card("s4", "Quality of visits", "What people did once they arrived", `<div class="quality">
    <div data-tip="Engaged visits stayed 10 seconds or more, opened a second page, or did something. The rest left straight away.">${ring(k.engRate, "Engaged")}</div>
    <ul class="stats">${row("Pages a visit", "ppv", f.dec)}${row("Visit time", "avgMs", f.dur, "", "Average time a visit had the site on screen.")}
      ${row("Bounce rate", "bounceRate", f.pct, "pct", "Visits that saw one page and left.", true)}${row("Visits that acted", "convRate", f.pct, "pct", "Visits with at least one action: a custom event, an outbound click, a download or a form.")}
      ${row("New visitors", "newShare", f.pct, "pct", "Share of visits from a browser that had not been here on an earlier day. Visitors in Europe are not checked.")}</ul></div>`)
}
function sourcesCard() {
  const rows = S.data.channels, sh = shares(rows, CHANNELS), tot = rows.reduce((a, r) => a + (r.s || 0), 0)
  return card("s4", "Where visitors come from", "Visits by channel", mix(sh.parts, "visits") + table("o-channels", rows.slice(0, 6), [
    { h: "Channel", t: (r) => r.k, f: (r) => nm(r.k, "", { lead: sh.dot(r.k), fk: "ch", fv: r.k }) },
    { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }, { h: "Share", v: (r) => r.s, f: (r) => f.pct(ratio(r.s, tot)) }]))
}
function goalsMini() {
  const g = S.data.goals
  if (!g.length) return card("s4", "Goals", "What counts as a success on this site", `<p class="empty">No goals yet. A goal is a page (like /thank-you) or an event (like Signup).</p>${S.data.role && S.data.role !== "viewer" ? `<a class="lnk" href="#/s/${S.route.site}/settings">Add a goal</a>` : ""}`)
  return card("s4", "Goals", "Visits that reached each goal", table("o-goals", g.slice(0, 6), [
    { h: "Goal", t: (r) => r.name, f: (r, m) => nm(r.name, "", { m, fk: "goal", fv: r.id }) },
    { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }, { h: "Rate", v: (r) => r.rate, f: (r) => f.pct(r.rate) }], { bar: (r) => r.s }))
}
const pageCols = (full) => [
  { h: "Page", t: (r) => pageName(r), csv: (r) => r.p, f: (r, m) => nm(pageName(r), r.ti || r.p === "/" ? r.p : "", { m, fk: "p", fv: r.p }) },
  { h: "Views", v: (r) => r.views, f: (r) => f.n(r.views) },
  { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v || null) },
  { h: "Time on page", tip: "Average time the page was on screen.", v: (r) => r.ms, f: (r) => f.dur(r.ms) },
  ...(full ? [{ h: "Scrolled", tip: "How far down the page visitors got, on average.", v: (r) => r.sc, f: (r) => (r.sc == null ? "–" : Math.round(r.sc) + "%") },
    { h: "Entries", tip: "Visits that began on this page.", v: (r) => r.entries || 0, f: (r) => f.n(r.entries || 0) },
    { h: "Bounce", tip: "Of the visits that began here, the share that saw no other page.", v: (r) => ratio(r.bounce, r.entries), f: (r) => f.pct(ratio(r.bounce, r.entries)) },
    { h: "Exits", tip: "Visits that ended on this page.", v: (r) => r.exits || 0, f: (r) => f.n(r.exits || 0) },
    { h: "Exit rate", tip: "Exits divided by views of the page.", v: (r) => ratio(r.exits, r.views), f: (r) => f.pct(ratio(r.exits || 0, r.views)) }] : []),
]
function overview() {
  const d = S.data, k = S.k
  return `<div class="grid">
    ${kpi("Visitors", "v", f.n, { icon: "person", metric: "v", spark: (x) => x.v, tip: "People who opened the site, counted once a day. Bots and automated browsers are left out." })}
    ${kpi("Page views", "pv", f.n, { icon: "eye", metric: "pv", spark: (x) => x.pv })}
    ${kpi("Visit time", "avgMs", f.dur, { icon: "clock", metric: "dur", spark: (x) => ratio(x.ms, x.s), tip: "Average time a visit had the site on screen." })}
    ${kpi("Bounce rate", "bounceRate", f.pct, { icon: "bounce", metric: "bounce", kind: "pct", lower: true, spark: (x) => ratio(x.bounce, x.s), tip: "Visits that saw one page and left. Lower is better." })}
  </div>
  <div class="grid">${trendCard()}${card("s4", "On the site now", "Refreshes every 5 seconds", `<div id="livebox">${liveBody()}</div>`)}</div>
  <div class="grid">${qualityCard()}${sourcesCard()}${goalsMini()}</div>
  <div class="grid">${card("", "Most viewed pages", `${f.n(d.pageCount)} different ${d.pageCount === 1 ? "page was" : "pages were"} opened`, table("o-pages", d.pages.slice(0, 7), pageCols(false), { bar: (r) => r.views }), `<a class="lnk" href="${tabHref("pages")}">All pages</a>`)}
    ${card("", "Top countries", `Visitors came from ${f.n(d.countries.length)} ${d.countries.length === 1 ? "country" : "countries"}`, table("o-countries", d.countries.slice(0, 7), visitCols("Country", regionName, false, (r) => flag(r.k), "c"), bar), `<a class="lnk" href="${tabHref("audience")}">Audience</a>`)}</div>`
}

// ---------------------------------------------------------------- live
function livePage() {
  const L = S.live
  if (!L) return `<p class="loading">Listening…</p>`
  const kinds = { view: ["Viewed", "pages"], event: ["Did", "bolt"], out: ["Left for", "out"], dl: ["Downloaded", "dl"], form: ["Sent a form", "form"], leave: ["Left", "pages"] }
  const t = L.today || {}
  const lst = (rows, name) => rows.length ? `<ul class="bars">${rows.map(([k, n]) => `<li><span>${esc(name(k))}</span><b>${n}</b><i style="width:${(n / Math.max(...rows.map((r) => r[1]))) * 100}%"></i></li>`).join("")}</ul>` : `<p class="empty">Nobody right now.</p>`
  return `<div class="grid">
    <section class="card s4 livehero"><div class="now"><i class="livedot${L.n ? "" : " off"}"></i><b>${L.n}</b></div><p class="sub">${L.n === 1 ? "person is" : "people are"} on the site now (last 5 minutes)</p>
      <ul class="stats"><li><span>Visitors today</span><span><b>${f.n(t.v)}</b></span></li><li><span>Visits today</span><span><b>${f.n(t.s)}</b></span></li><li><span>Page views today</span><span><b>${f.n(t.pv)}</b></span></li></ul>
      ${L.auto ? `<p class="aside">${f.n(L.auto)} automated ${L.auto === 1 ? "browser is" : "browsers are"} on the site too, set aside.</p>` : ""}</section>
    <section class="card s8"><div class="head"><div><h2>The last 30 minutes</h2><p class="sub">Page views a minute (bars) and visitors a minute (line). Updates every 5 seconds.</p></div></div><div class="chart" id="minutes"></div></section></div>
  <div class="grid">
    <section class="card s4"><h2>Pages open now</h2><p class="sub">The page each visitor is on</p>${lst(L.pages, (p) => p)}</section>
    <section class="card s4"><h2>Where they came from</h2><p class="sub">Source of each visit in progress</p>${lst(L.sources, (s) => s)}</section>
    <section class="card s4"><h2>Where they are</h2><p class="sub">Country, from the visitor's time zone</p>${lst(L.countries, (c) => flagOf(c) + "  " + regionName(c))}</section></div>
  <div class="grid">${card("s7", "As it happens", "Everything visitors did in the last 30 minutes, newest first", L.feed.length ? `<ol class="feed">${L.feed.map((e) => {
      const [verb, icon] = kinds[e.e] || ["", "pages"], what = e.e === "view" ? pageName(e) : e.name || ""
      return `<li>${tile(icon, e.e === "view")}<div class="cell"><div><span class="nm">${esc(verb)} ${esc(what)}${e.val ? ` <b>${f.money(e.val)}</b>` : ""}</span><span class="pth">${flagOf(e.c)} ${esc(regionName(e.c))}${e.city ? " · " + esc(e.city) : ""} · ${esc(e.d || "device unknown")} · ${esc(e.src || "Direct")}${e.e === "view" && e.p ? " · " + esc(e.p) : ""}</span></div></div><time>${f.ago(e.ts)}</time></li>`
    }).join("")}</ol>` : `<p class="empty">Nothing has happened in the last 30 minutes. Open your site in another tab to see yourself appear here.</p>`)}
    ${card("s5", "Visitors on the site", "One line for each person browsing", L.people.length ? `<ul class="people">${L.people.map((p) => `<li>${nm(pageName(p), `${regionName(p.c)}${p.city ? " · " + p.city : ""} · ${deviceName(p)}${p.b ? ", " + p.b : ""}`, { lead: `<span class="ph fl" aria-hidden="true">${flagOf(p.c)}</span>` })}<span class="meta">${esc(p.src || "Direct")} · ${f.n(p.views)} ${p.views === 1 ? "page" : "pages"}<br>${f.ago(Date.now() - p.ago * 1000)}</span></li>`).join("")}</ul>` : `<p class="empty">Nobody is browsing at this moment.</p>`)}</div>`
}
function drawMinutes() {
  const el = $("#minutes"), L = S.live
  if (!el || !L) return
  const W = el.clientWidth, H = 200, R = 30, T = 8, B = 22, PW = W - R, n = 30, slot = PW / n, max = niceMax(Math.max(...L.mins, ...L.vmins, 1))
  const Y = (v) => T + (1 - v / max) * (H - T - B), y0 = Y(0)
  let g = ""
  for (let i = 0; i <= 4; i++) { const y = Math.round(Y((max / 4) * i)) + 0.5; g += `<line class="${i ? "gl" : "base"}" x1="0" x2="${PW}" y1="${y}" y2="${y}"/><text x="${PW + 6}" y="${y + 4}">${f.n((max / 4) * i)}</text>` }
  for (let i = 0; i < n; i += 5) g += `<text x="${(slot * (i + 0.5)).toFixed(1)}" y="${H - 5}" text-anchor="middle">${30 - i}m</text>`
  g += `<text x="${(slot * (n - 0.5)).toFixed(1)}" y="${H - 5}" text-anchor="middle">now</text>`
  const bw = Math.max(2, slot * 0.62)
  L.mins.forEach((v, i) => { if (v) { const h = Math.max(2, y0 - Y(v)); g += `<rect class="b" x="${(slot * (i + 0.5) - bw / 2).toFixed(1)}" y="${(y0 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" data-tip="${30 - i} min ago: ${v} page ${v === 1 ? "view" : "views"}, ${L.vmins[i]} ${L.vmins[i] === 1 ? "visitor" : "visitors"}"/>` } })
  g += `<path class="line alt" d="${L.vmins.map((v, i) => `${i ? "L" : "M"}${(slot * (i + 0.5)).toFixed(1)},${Y(v).toFixed(1)}`).join("")}"/>`
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}">${g}</svg>`
}

// ---------------------------------------------------------------- acquisition
function acquisition() {
  const d = S.data, sh = shares(d.channels, CHANNELS)
  const which = { camp: ["Campaign", d.campaigns, "utm_campaign"], med: ["Medium", d.mediums, "utm_medium"], term: ["Term", d.terms, "utm_term"], cont: ["Content", d.contents, "utm_content"] }[S.camp]
  return `<div class="grid">${card("s12", "Channels", "Every visit, grouped by how it arrived", mix(sh.parts, "visits") + table("channels", d.channels, visitCols("Channel", (k) => k, true, (r) => sh.dot(r.k), "ch")), csvBtn("channels"))}</div>
  <div class="grid">${card("s12", "Sources", "The site, app, search engine or AI assistant a visit came from", table("sources", d.sources, visitCols("Source", (k) => k, true, null, "src"), { ...bar, limit: 15 }), csvBtn("sources"))}</div>
  <div class="grid">${card("", "Tagged links", `Visits from links with UTM tags, by ${which[2]}`, table("utm", which[1], visitCols(which[0], (k) => k, false, null, S.camp), { ...bar, empty: `No visit came through a link tagged with ${which[2]} in this period.` }),
      seg("camp", [["camp", "Campaign"], ["med", "Medium"], ["term", "Term"], ["cont", "Content"]], S.camp, "camp", "UTM tag"))}
    ${card("", "Referring sites", "Other websites that sent visitors", table("referrers", d.referrers, visitCols("Site", (k) => k, false, (r) => `<img referrerpolicy="no-referrer" class="fav" src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(r.k)}.ico" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`, "ref"), { ...bar, limit: 10, empty: "No visits from other websites in this period." }), csvBtn("referrers"))}</div>
  <div class="grid">${card("", "Landing pages", "The first page of each visit", table("landing", d.landing, visitCols("Page", (k) => k, true, null, "entry"), { ...bar, limit: 10 }), csvBtn("landing"))}
    ${card("", "Referring pages", "The exact page on another site that linked here", table("refpages", d.refpages, [{ h: "Page", t: (r) => r.k, f: (r, m) => nm(r.k, "", { m }) }, { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) }, { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }], { ...bar, limit: 10, empty: "No other site's page linked here in this period." }))}</div>`
}

// ---------------------------------------------------------------- pages
function pages() {
  const d = S.data
  return `<div class="grid">${card("s12", "Pages", `${f.n(d.pageCount)} different ${d.pageCount === 1 ? "page was" : "pages were"} opened. Click a page to see only the visits that opened it.`, table("pages", d.pages, pageCols(true), { bar: (r) => r.views, limit: 20 }), csvBtn("pages"))}</div>
  <div class="grid">${card("", "Exit pages", "The last page of each visit", table("exits", d.exits, visitCols("Page", (k) => k, false, null, "exit"), { ...bar, limit: 10 }), csvBtn("exits"))}
    ${card("", "Searches on the site", "What visitors typed into the site's search box", table("searches", d.searches, [
    { h: "Search", t: (r) => r.k, f: (r, m) => nm(r.k, "", { m }) }, { h: "Times", v: (r) => r.n, f: (r) => f.n(r.n) }, { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) }],
    { bar: (r) => r.n, limit: 10, empty: "Nobody searched in this period. Searches are read from addresses with ?q=, ?s= or ?search=." }))}</div>
  <div class="grid">${card("s12", "Broken links", "Addresses that showed a Not Found page", table("notfound", d.notfound, [
      { h: "Address", t: (r) => r.k, f: (r, m) => nm(r.k, r.ref ? "linked from " + r.ref : "", { m }) }, { h: "Times", v: (r) => r.n, f: (r) => f.n(r.n) }],
    { bar: (r) => r.n, empty: "No visitor hit a missing page in this period. A page counts as missing when its title says 404 or Not Found." }))}</div>`
}

// ---------------------------------------------------------------- goals and events
function goals() {
  const d = S.data, pg = {}
  for (const g of d.pgoals || []) pg[g.id] = g
  const canEdit = d.role && d.role !== "viewer"
  const add = canEdit ? `<a class="lnk" href="#/s/${S.route.site}/settings">Add goals and funnels</a>` : ""
  const funnels = d.funnels.map((fu, fi) => {
    const top = fu.steps[0] ? fu.steps[0].n : 0
    return `<section class="card ${d.funnels.length % 2 && fi === d.funnels.length - 1 ? "s12" : "s6"}"><div class="head"><div><h2>${esc(fu.name)}</h2><p class="sub">Visits that took these steps in this order</p></div></div>${top ? `<div class="funnel">${fu.steps.map((s, i) => `<div class="step"><span class="nm">${i + 1}. ${esc(s.label || s.match)}</span><span class="num">${f.n(s.n)}<small>${f.pct(s.n / top)}</small></span><span class="track">${s.n ? `<span class="fill" style="width:${((s.n / top) * 100).toFixed(1)}%"></span>` : ""}</span>
      ${i && fu.steps[i - 1].n ? `<span class="drop">${f.pct(s.n / fu.steps[i - 1].n)} carried on from the step above, ${f.n(fu.steps[i - 1].n - s.n)} dropped off</span>` : ""}</div>`).join("")}</div>` : `<p class="empty">No visit reached the first step (${esc(fu.steps[0] ? fu.steps[0].match : "")}) in this period.</p>`}</section>`
  }).join("")
  const evCols = (fk, label, name) => [
    { h: label, t: (r) => r.k, f: (r, m) => nm(name ? name(r.k) : r.k, name ? r.k : "", { m, fk, fv: r.k }) },
    { h: "Times", v: (r) => r.n, f: (r) => f.n(r.n) }, { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) },
    { h: "Rate", tip: "Share of all visits that did this.", v: (r) => ratio(r.s, S.k.s), f: (r) => f.pct(ratio(r.s, S.k.s)) },
    ...(fk === "ev" ? [{ h: "Value", v: (r) => r.val, f: (r) => (r.val ? f.money(r.val) : "–") }] : []),
  ]
  const host = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, "") + (x.pathname === "/" ? "" : x.pathname) } catch { return u } }
  return `<div class="grid">${card("s12", "Goals", "What counts as a success. Click a goal to see only the visits that reached it.", table("goals", d.goals, [
      { h: "Goal", t: (r) => r.name, f: (r, m) => nm(r.name, (r.kind === "event" ? "Event: " : "Page: ") + r.match, { m, fk: "goal", fv: r.id, lead: tile(r.kind === "event" ? "bolt" : "pages") }) },
      { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }, { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) },
      { h: "Conversion", tip: "Visits that reached the goal, as a share of all visits.", v: (r) => r.rate, f: (r) => `${f.pct(r.rate)} ${pg[r.id] ? delta(r.rate, pg[r.id].rate, "pct") : ""}` },
      { h: "Value", v: (r) => r.val, f: (r) => (r.val ? f.money(r.val) : "–") }],
    { bar: (r) => r.s, empty: "No goals yet. A goal is a page (like /thank-you) or an event (like Signup) that counts as a success." }), add)}</div>
  ${funnels ? `<div class="grid">${funnels}</div>` : ""}
  <div class="grid">${card("s7", "Custom events", "Sent by the site with weblytics(\"Name\") or a data-wl-event attribute", table("events", d.events, evCols("ev", "Event"), { bar: (r) => r.n, empty: "No custom events in this period. Settings, Install, shows how to send one." }), csvBtn("events"))}
    ${card("s5", "Event details", "The properties sent with each event", table("props", d.props, [
      { h: "Property", t: (r) => r.ev + r.k, f: (r, m) => nm(`${r.k}: ${r.v}`, r.ev, { m }) }, { h: "Times", v: (r) => r.n, f: (r) => f.n(r.n) }], { bar: (r) => r.n, limit: 12, empty: "No event carried properties in this period." }))}</div>
  <div class="grid">${card("s6", "Outbound links", "Links to other websites that visitors clicked", table("outbound", d.outbound, evCols("ev", "Link", host).slice(0, 3), { bar: (r) => r.n, limit: 10, empty: "No outbound clicks in this period." }))}
    ${card("s6", "Downloads", "Files visitors downloaded", table("downloads", d.downloads, evCols("ev", "File", (u) => u.split("/").pop() || u).slice(0, 3), { bar: (r) => r.n, limit: 10, empty: "No downloads in this period." }))}
  </div><div class="grid">${card("s12", "Forms", "Forms visitors sent", table("forms", d.forms, evCols("ev", "Form").slice(0, 3), { bar: (r) => r.n, limit: 10, empty: "No forms were sent in this period." }))}</div>`
}

// ---------------------------------------------------------------- audience
function heatCard() {
  const h = S.data.heat, max = Math.max(...h.map((x) => x[2]), 0)
  if (!max) return card("s12", "When people visit", `Visits by weekday and hour, ${tzName()} time`, `<p class="empty">No visits in this period yet.</p>`)
  const at = {}; for (const [dow, hr, n] of h) at[dow + "-" + hr] = n
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], steps = [0.22, 0.42, 0.62, 0.82, 1]
  let out = `<span></span>${Array.from({ length: 24 }, (_, i) => `<span class="h">${i % 3 === 0 ? f.hour(i).replace(" ", "") : ""}</span>`).join("")}`
  days.forEach((dn, r) => {
    out += `<span class="r">${dn}</span>`
    for (let i = 0; i < 24; i++) { const n = at[r + "-" + i] || 0; out += `<span class="c" data-tip="<b>${dn}, ${f.hour(i)}</b><br>${n} ${n === 1 ? "visit" : "visits"}">${n ? `<i style="opacity:${steps[Math.min(4, Math.ceil((n / max) * 5) - 1)]}"></i>` : ""}</span>` }
  })
  return card("s12", "When people visit", `Visits by weekday and hour, ${tzName()} time`, `<div class="heat">${out}</div><div class="ramp"><span>Fewer</span>${steps.map((o) => `<i style="opacity:${o}"></i>`).join("")}<span>More (up to ${max})</span></div>`)
}
function audience() {
  const d = S.data, dev = shares(d.devices, DEVICES), kind = shares(d.visitorType, KINDS, "Not known")
  return `<div class="grid">${card("s7", "Countries", `Visitors came from ${f.n(d.countries.length)} ${d.countries.length === 1 ? "country" : "countries"}`, table("countries", d.countries, visitCols("Country", regionName, true, (r) => flag(r.k), "c").slice(0, 5), { ...bar, limit: 12 }), csvBtn("countries"))}
    ${card("s5", "Regions", "From the visitor's time zone, so a city stands for its whole zone", table("cities", d.cities, visitCols("Region", (k) => k, false, null, "city"), { ...bar, limit: 12 }))}</div>
  <div class="grid">${card("s4", "Devices", "Visits by kind of device", mix(dev.parts, "visits") + table("devices", d.devices, visitCols("Device", cap, false, (r) => dev.dot(r.k), "d")))}
    ${card("s4", "Browsers", "In-app browsers are the ones inside Instagram, Facebook and the like", S.bv === "bv" ? table("bversions", d.bversions, visitCols("Version", (k) => k, false), bar) : table("browsers", d.browsers, visitCols("Browser", (k) => k, false, null, "b"), bar), seg("bv", [["b", "Browser"], ["bv", "Version"]], S.bv || "b", "bv", "Browser or version"))}
    ${card("s4", "Systems", "Operating system of the device", table("os", d.os, visitCols("System", (k) => k, false, null, "o"), bar))}</div>
  <div class="grid">${card("s4", "Screen sizes", "Width of the visitor's screen", table("screens", d.screens, [{ h: "Width", t: (r) => r.k, f: (r, m) => nm(r.k, "", { m }) }, { h: "Visitors", v: (r) => r.v, f: (r) => f.n(r.v) }, { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }], bar))}
    ${card("s4", "New and returning", "Whether this browser had been here on an earlier day. Visitors in Europe are not checked.", mix(kind.parts, "visits") + table("kinds", d.visitorType, visitCols("Visitor", (k) => (k === "Unknown" ? "Not known" : k), false, (r) => kind.dot(r.k), "ret")))}
    ${card("s4", "Languages", "The first language each visitor's browser asks for", table("langs", d.langs, visitCols("Language", langName, false, null, "l").slice(0, 2), bar))}</div>
  <div class="grid">${heatCard()}</div>`
}

// ---------------------------------------------------------------- speed and errors
const VNAME = { lcp: ["Largest paint", "LCP", "How long until the main content shows.", f.ms], inp: ["Response to taps", "INP", "How long the page takes to react when someone taps or clicks.", f.ms],
  cls: ["Layout shift", "CLS", "How much the page jumps around while it loads. Under 0.1 is good.", (v) => (v == null ? "–" : (+v).toFixed(3))],
  fcp: ["First paint", "FCP", "How long until anything shows.", f.ms], ttfb: ["Server answer", "TTFB", "How long the server takes to start sending the page.", f.ms] }
function speed() {
  const V = S.data.vitals
  const gauge = (m) => {
    const x = V.m[m], [name, abbr, tip, fm] = VNAME[m], tot = x.good + x.ni + x.poor
    const grade = x.p75 == null ? "" : x.p75 <= x.t[0] ? "good" : x.p75 <= x.t[1] ? "ni" : "poor"
    return `<div class="card kpi vital ${grade}" data-tip="${esc(tip + " The figure is what 3 visits in 4 did as well as or better than.")}"><div class="kpi__top"><span>${name}</span><span class="tag">${abbr}</span></div>
      <div class="kpi__val">${fm(x.p75)}</div><div class="kpi__foot"><span>${grade === "good" ? "Good" : grade === "ni" ? "Needs work" : grade === "poor" ? "Poor" : "Not measured yet"}${tot ? ` · ${f.n(tot)} page loads` : ""}</span></div>
      ${tot ? `<div class="mix vm"><i style="flex:${x.good};background:var(--good)" data-tip="Good: ${f.pct(x.good / tot)}"></i><i style="flex:${x.ni};background:var(--warn)" data-tip="Needs work: ${f.pct(x.ni / tot)}"></i><i style="flex:${x.poor};background:var(--bad)" data-tip="Poor: ${f.pct(x.poor / tot)}"></i></div>` : ""}</div>`
  }
  const vcols = (first, name) => [{ h: first, t: (r) => r.k, f: (r, m) => nm(name(r.k), "", { m }) }, { h: "Loads", v: (r) => r.n, f: (r) => f.n(r.n) },
    ...["lcp", "inp", "cls", "fcp", "ttfb"].map((m) => ({ h: VNAME[m][1], tip: VNAME[m][2], v: (r) => r[m], f: (r) => `<span class="g ${r[m] == null ? "" : r[m] <= V.m[m].t[0] ? "good" : r[m] <= V.m[m].t[1] ? "ni" : "poor"}">${VNAME[m][3](r[m])}</span>` }))]
  return `<div class="grid five">${["lcp", "inp", "cls", "fcp", "ttfb"].map(gauge).join("")}</div>
  <div class="grid">${card("s12", "Speed by page", "Core Web Vitals for the most opened pages, the 75th percentile of each", table("vpages", V.pages, vcols("Page", (k) => k), { bar: (r) => r.n, empty: "No page speed was measured in this period. Speed is measured by browsers that support it (Chrome, Edge and others)." }))}</div>
  <div class="grid">${card("s5", "Speed by device", "Phones are usually slower", table("vdev", V.devices, vcols("Device", cap).slice(0, 5), { bar: (r) => r.n, empty: "Nothing measured yet." }))}
    ${card("s7", "JavaScript errors", "Errors visitors' browsers hit on the site, grouped by message", table("errors", S.data.errors, [
      { h: "Error", t: (r) => r.k, f: (r, m) => nm(r.k, [r.p, (() => { try { return JSON.parse(r.props || "{}").src } catch { return "" } })(), r.b].filter(Boolean).join(" · "), { m, lead: tile("err") }) },
      { h: "Times", v: (r) => r.n, f: (r) => f.n(r.n) }, { h: "Visits", v: (r) => r.s, f: (r) => f.n(r.s) }], { bar: (r) => r.n, empty: "No JavaScript errors in this period." }))}</div>`
}

// ---------------------------------------------------------------- visit paths
const money = (v) => (v == null ? "" : `<b>${f.money(v)}</b>`)
const DID = {
  event: (s) => [s.name || "Event", "", money(s.val), "bolt"], out: (s) => ["Left for another site", s.name || "", "", "out"],
  dl: (s) => ["Downloaded a file", (s.name || "").split("/").pop(), "", "dl"], form: (s) => ["Sent a form", s.name || "", "", "form"],
}
function cameFrom(r) { return (r.src || "Direct") + (r.ref && r.src !== r.ref ? `, via ${r.ref}` : "") + (r.camp ? ` · campaign ${r.camp}` : "") }
function visitSteps(r) {
  let out = "", prev = null
  for (const s of r.steps) {
    if (prev && prev.e === "view" && prev.ms != null && s.ts - (prev.ts + prev.ms) > 120000) out += `<li class="away">Away for ${f.dur(s.ts - (prev.ts + prev.ms))}</li>`
    if (s.e === "view") {
      const name = pageName(s)
      out += `<li><time>${f.time(s.ts)}</time>${nm(name + (s.name === "404" ? " (not found)" : ""), name === s.p ? (s.q ? `searched for “${s.q}”` : "") : s.p + (s.q ? ` · searched for “${s.q}”` : ""), { lead: tile(s.q ? "search" : "pages", true) })}<span class="meta">${s.ms == null ? "Time not recorded" : `<b>${f.dur(s.ms)}</b> on screen`}${s.sc == null ? "" : `<br>scrolled ${Math.round(s.sc)}%`}</span></li>`
    } else if (DID[s.e]) {
      const [what, sub, num, icon] = DID[s.e](s)
      out += `<li class="act"><time>${f.time(s.ts)}</time>${nm(what, sub, { lead: tile(icon) })}<span class="meta">${num}</span></li>`
    }
    prev = s
  }
  return out
}
function visitRow(r) {
  const tags = (r.act ? `<span class="tag good">${f.n(r.act)} ${r.act === 1 ? "action" : "actions"}${r.rev ? " · " + f.money(r.rev) : ""}</span>` : "") + (r.ret === 1 ? `<span class="tag">Has been here before</span>` : "")
  return `<li class="visit"><div class="visit__head">${nm(f.stamp(r.t0), `${regionName(r.c)}${r.city ? " (" + r.city + ")" : ""} · ${deviceName(r)}${r.b ? ", " + r.b : ""} · ${cameFrom(r)}`, { lead: flag(r.c), tag: tags })}
    <span class="meta"><b>${f.dur(r.ms)}</b>${f.n(r.views)} ${r.views === 1 ? "page" : "pages"}</span></div><ol class="steps">${visitSteps(r)}</ol></li>`
}
function paths() {
  const P = S.data.paths, rows = S.pathf === "acted" ? P.visits.filter((r) => r.act) : S.pathf === "long" ? P.visits.filter((r) => r.views > 2) : P.visits
  const pick = seg("pathf", [["all", "All"], ["acted", "Did something"], ["long", "Three pages or more"]], S.pathf, "pathf", "Which visits")
  return `<div class="grid">${fact("Visits", f.n(S.k.s), "Visits by people in this period, with any filters applied.")}${fact("Engaged", f.pct(S.k.engRate), "Visits that stayed 10 seconds or more, opened a second page, or did something.")}
    ${fact("Visits that acted", f.n(S.k.conv), "Visits with at least one action.")}${fact("Pages a visit", f.dec(S.k.ppv))}</div>
  <div class="grid">${card("s12", "Visit paths", `Each visit, step by step, newest first. Times are ${tzName()} time.`, (rows.length ? `<ol class="visits">${rows.map(visitRow).join("")}</ol>` : `<p class="empty">No visits like that among the newest ${P.limit}.</p>`)
    + (P.n > P.limit ? `<p class="note"><b>These are the newest ${f.n(P.limit)} of ${f.n(P.n)} visits.</b> Choose a shorter period or add a filter to reach earlier ones.</p>` : "")
    + `<p class="aside">A visitor's anonymous code changes at midnight, so someone who comes back on a later day shows as a new visit.</p>`, pick)}</div>`
}

// ---------------------------------------------------------------- site health
function health() {
  const d = S.data, h = d.health, bots = h.bots, n = h.autoN
  return `<div class="grid">${fact("Page views by people", f.n(S.k.pv))}${fact("Bot requests", f.n(bots), "Crawlers, link previews and scripts that say what they are. Never counted as visitors.")}
    ${fact("Automated browsers", f.n(n), "Browsers that look real but are not people, such as ad platforms' page checkers. Left out of every figure.")}${fact("Events stored", f.n(h.events), "Everything Weblytics recorded for this site in the period.")}</div>
  <div class="grid">${card("s7", "Bots by day", "Most requests to a small site come from crawlers. They are counted here and nowhere else.", table("bots", [...h.days].reverse(), [
      { h: "Day", v: (x) => +new Date(x.d), f: (x, m) => nm(f.day(x.d, { weekday: "short", day: "numeric", month: "short" }), "", { m }) }, { h: "Bot requests", v: (x) => x.n, f: (x) => f.n(x.n) }],
    { bar: (x) => x.n, empty: "No bots were seen in this period." }))}
  ${card("s5", "How Weblytics counts", "What is in these numbers", `<ul class="notes">
    <li><b>Counted</b>Pages a real browser put on screen, on ${esc(d.site.domain)} and its subdomains.</li>
    <li><b>Left out</b>Bots, crawlers and link previews; browsers driven by software; ad platforms' page checkers; and any device that opened a page with ?wl-ignore once.</li>
    <li><b>Private by design</b>No cookies, no IP addresses, no emails. A visitor is an anonymous code that changes every midnight, so visitors over several days is the sum of each day.</li>
    <li><b>Where visitors are</b>Read from the browser's time zone, not its address. Accurate to the country, and to the time zone within it.</li>
    <li><b>First event</b>${d.since ? f.when(d.since) : "None yet"}.</li></ul>`)}</div>
  <div class="grid">${card("s12", "Automated browsers set aside", "Browsers that pass for visitors but are not people", table("auto", h.auto, [
    { h: "Page opened", t: (r) => r.entry || "", f: (r) => nm(r.entry || "Unknown page", `${regionName(r.c)} · ${[r.o, r.d, r.b].filter(Boolean).join(" ") || "device unknown"}${r.w ? `, ${f.n(r.w)} px wide` : ""}`, { lead: flag(r.c) }) },
    { h: "Arrived via", t: (r) => r.src || "", f: (r) => esc(r.src || "Direct") }, { h: "Pages", v: (r) => r.views, f: (r) => f.n(r.views) }, { h: "When", v: (r) => r.t0, f: (r) => f.when(r.t0) },
  ], { empty: "No automated browsers were spotted in this period." }))}</div>`
}

// ---------------------------------------------------------------- settings of a site
function snippet(site) {
  const host = API || location.origin
  return `<script defer data-site="${site.key}" src="${host}/w.js"></script>`
}
function settings() {
  const d = S.data, s = S.site, role = d.role
  if (!s) return `<p class="loading">Reading the site…</p>`
  const admin = role === "owner" || role === "admin"
  const last = s.last ? `<span class="ok">Receiving visits. The last one arrived ${f.ago(s.last)}.</span>` : `<span class="wait">Waiting for the first visit. Paste the line below on your site, then open it in a browser.</span>`
  const tzOpts = (S.me.zones || []).map((z) => `<option${z === s.tz ? " selected" : ""}>${esc(z)}</option>`).join("")
  const g = S.goalsEdit || { goals: [], funnels: [] }
  const team = S.team
  const shareUrl = s.share ? location.href.split("#")[0] + "#/share/" + s.share + "/overview" : ""
  return `<div class="grid">${card("s12", "Install", last, `<p class="sub">Paste this line just before <code>&lt;/head&gt;</code> on every page of <b>${esc(s.domain)}</b>. It weighs about 4 KB, sets no cookies and does not slow the page.</p>
      <div class="code"><code id="snip">${esc(snippet(s))}</code><button type="button" class="btn" data-copy="snip">${ICON.copy}<span>Copy</span></button></div>
      <details class="more-help"><summary>Custom events, goals, single-page apps and leaving yourself out</summary><ul class="notes">
        <li><b>Send an event from code</b><code>weblytics("Signup", {plan: "pro"})</code>, or with a value: <code>weblytics("Purchase", {order: "1042"}, 129.50)</code>. To call it before the script has loaded, add first: <code>&lt;script&gt;window.weblytics=window.weblytics||function(){(weblytics.q=weblytics.q||[]).push(arguments)}&lt;/script&gt;</code></li>
        <li><b>Count clicks without code</b>Add <code>data-wl-event="Book a call"</code> to a button or link. Extra detail: <code>data-wl-prop-place="header"</code>.</li>
        <li><b>Counted by itself</b>Page views (also in single-page apps), time on screen, scroll depth, outbound links, file downloads, form sends, email and phone links, JavaScript errors and page speed.</li>
        <li><b>Leave yourself out</b>Open any page of your site with <code>?wl-ignore</code> at the end of the address, once on each of your devices. <code>?wl-count</code> undoes it.</li>
        <li><b>Hash addresses</b>If your app's pages live after a #, add <code>data-hash="true"</code> to the script tag.</li>
        <li><b>Not found pages</b>A page whose title says 404 or Not Found is counted as a broken link. Or add <code>&lt;meta name="wl-404"&gt;</code> to it.</li></ul></details>`)}</div>
  ${admin ? `<div class="grid">${card("s6", "The site", "Name, address and the time zone its days are counted in", `<form class="form" data-form="site">
      <label><span>Name</span><input name="name" value="${esc(s.name)}" maxlength="80"></label>
      <label><span>Address</span><input name="domain" value="${esc(s.domain)}" required></label>
      <label><span>Time zone</span><select name="tz">${tzOpts}</select></label>
      <label><span>Currency sign for values</span><input name="currency" value="${esc((s.settings && s.settings.currency) || "$")}" maxlength="4"></label>
      <label><span>Also count these addresses <small>(one a line; subdomains of the address count already)</small></span><textarea name="hosts" rows="2">${esc(((s.settings && s.settings.hosts) || []).join("\n"))}</textarea></label>
      <label><span>Leave out these pages <small>(one a line; * matches anything, like /admin/*)</small></span><textarea name="exclude" rows="2">${esc(((s.settings && s.settings.exclude) || []).join("\n"))}</textarea></label>
      <label><span>Keep visits for</span><select name="keep">${[[90, "3 months"], [180, "6 months"], [400, "13 months"], [800, "26 months"]].map(([v, l]) => `<option value="${v}"${(+(s.settings && s.settings.keep) || 400) === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <div class="actions"><button class="btn key" type="submit">Save</button></div></form>`)}
    ${card("s6", "Share a read-only view", "Anyone with the link can see this site's figures, without signing in. They cannot change anything.", `<form class="form" data-form="share">
      ${s.share ? `<div class="code"><code id="shareurl">${esc(shareUrl)}</code><button type="button" class="btn" data-copy="shareurl">${ICON.copy}<span>Copy</span></button></div>
      <div class="actions"><button class="btn" type="submit" name="off">Turn the link off</button><button class="btn" type="submit" name="new">Make a new link</button></div>` :
      `<p class="empty">The link is off.</p><div class="actions"><button class="btn key" type="submit" name="on">Make a link</button></div>`}</form>`)}</div>
  <div class="grid">${card("s6", "Goals", "Pages or events that count as a success. Goals work on past visits too.", `${g.goals.length ? `<ul class="list">${g.goals.map((x) => `<li>${tile(x.kind === "event" ? "bolt" : "pages")}<div><b>${esc(x.name)}</b><small>${x.kind === "event" ? "Event" : "Page"}: ${esc(x.match)}${x.value ? " · worth " + f.money(x.value) : ""}</small></div><button type="button" class="mini" data-del-goal="${x.id}" aria-label="Remove goal ${esc(x.name)}">${ICON.trash}</button></li>`).join("")}</ul>` : `<p class="empty">No goals yet.</p>`}
      <form class="form row" data-form="goal"><label><span>Kind</span><select name="kind"><option value="page">A page is opened</option><option value="event">An event is sent</option></select></label>
      <label><span>Page or event name</span><input name="match" placeholder="/thank-you or Signup" required></label><label><span>Name of the goal</span><input name="name" placeholder="Signed up"></label>
      <label class="narrow"><span>Value (optional)</span><input name="value" inputmode="decimal" placeholder="0"></label><div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Add goal</span></button></div></form>
      <p class="aside">Pages may use * as a wildcard: /blog/* is every blog post.</p>`)}
    ${card("s6", "Funnels", "Steps a visit should take in order, such as shop, product, cart, checkout", `${g.funnels.length ? `<ul class="list">${g.funnels.map((x) => `<li>${tile("goals")}<div><b>${esc(x.name)}</b><small>${x.steps.map((st) => esc(st.label || st.match)).join(" → ")}</small></div><button type="button" class="mini" data-del-funnel="${x.id}" aria-label="Remove funnel ${esc(x.name)}">${ICON.trash}</button></li>`).join("")}</ul>` : `<p class="empty">No funnels yet.</p>`}
      <form class="form" data-form="funnel"><label><span>Name</span><input name="name" placeholder="Shop to purchase" required></label>
      <label><span>Steps, one a line <small>(a page like /shop/* or an event as event:Purchase)</small></span><textarea name="steps" rows="4" placeholder="/shop*\n/product/*\nevent:Add to cart\n/checkout\nevent:Purchase" required></textarea></label>
      <div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Add funnel</span></button></div></form>`)}</div>
  <div class="grid">${card("s6", "People who can see this site", "Add someone by email. If they have no account yet, they get an invite code to sign up with.", team ? `<ul class="list">
      ${team.owner ? `<li>${tile("person")}<div><b>${esc(team.owner.name || team.owner.email)}</b><small>${esc(team.owner.email)} · owner</small></div></li>` : ""}
      ${team.members.map((m) => `<li>${tile("person", true)}<div><b>${esc(m.name || m.email)}</b><small>${esc(m.email)} · ${m.role === "admin" ? "can change settings" : "can view"}</small></div><button type="button" class="mini" data-del-member="${m.id}" aria-label="Remove ${esc(m.email)}">${ICON.trash}</button></li>`).join("")}
      ${team.pending.map((m) => `<li>${tile("link", true)}<div><b>${esc(m.email)}</b><small>invited · ${m.role === "admin" ? "can change settings" : "can view"} · until ${f.day(new Date(m.expires).toISOString().slice(0, 10))}</small></div><button type="button" class="mini" data-del-member="${esc(m.email)}" aria-label="Cancel the invite for ${esc(m.email)}">${ICON.trash}</button></li>`).join("")}</ul>
      <form class="form row" data-form="team"><label><span>Email</span><input name="email" type="email" required placeholder="name@company.com"></label><label class="narrow"><span>They can</span><select name="role"><option value="viewer">View</option><option value="admin">View and change settings</option></select></label><div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Add</span></button></div></form>
      <div id="invitebox"></div>` : `<p class="loading">Reading…</p>`)}
    ${card("s6", "Notes on the chart", "Mark a day, like a launch or a sale, so the chart explains itself", `${(d.notes || []).length ? `<ul class="list">${d.notes.map((n) => `<li>${tile("note")}<div><b>${esc(n.text)}</b><small>${f.day(n.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</small></div><button type="button" class="mini" data-del-note="${n.id}" aria-label="Remove note">${ICON.trash}</button></li>`).join("")}</ul>` : `<p class="empty">No notes in this period.</p>`}
      <form class="form row" data-form="note"><label class="narrow"><span>Day</span><input name="day" type="date" value="${d.today}" required></label><label><span>Note</span><input name="text" maxlength="140" required placeholder="Winter sale starts"></label><div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Add note</span></button></div></form>`)}</div>` : ""}
  <div class="grid">${card("s6", "Download the data", "Every visit or every event in the period chosen above, as a spreadsheet (CSV)", `<div class="actions"><button type="button" class="btn" data-export="visits">${ICON.dl}<span>Visits</span></button><button type="button" class="btn" data-export="events">${ICON.dl}<span>Events</span></button></div>`)}
    ${role === "owner" ? card("s6 danger", "Danger zone", "These cannot be undone.", `<div class="actions"><button type="button" class="btn bad" data-danger="reset">Clear all visits</button><button type="button" class="btn bad" data-danger="delete">Delete this site</button></div>`) : ""}</div>`
}

// ---------------------------------------------------------------- all sites, account, admin
function sitesPage() {
  const me = S.me
  const cards = me.sites.map((s) => {
    const max = Math.max(...s.spark, 1), W = 200, H = 34, line = "M" + s.spark.map((x, i) => `${((i / (s.spark.length - 1)) * W).toFixed(1)},${(H - 2 - (x / max) * (H - 5)).toFixed(1)}`).join("L")
    return `<a class="card s4 sitecard" href="#/s/${s.id}/overview"><div class="sitecard__top"><img referrerpolicy="no-referrer" class="fav big" src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(s.domain)}.ico" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><h2>${esc(s.name)}</h2><p class="sub">${esc(s.domain)}${s.role !== "owner" ? ` · <span class="tag">${s.role === "admin" ? "admin" : "viewer"}</span>` : ""}</p></div>
      <span class="pill mini-pill${s.now ? " on" : ""}"><i></i><b>${s.now}</b>&nbsp;now</span></div>
      <div class="sitecard__num"><b>${f.n(s.today)}</b><span>${s.today === 1 ? "visitor" : "visitors"} today</span></div>
      ${s.spark.some(Boolean) ? `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="${line}L${W},${H}L0,${H}Z"/><path class="sl" d="${line}"/></svg>` : `<p class="aside">${s.last ? "Last visit " + f.ago(s.last) : "Waiting for the first visit"}</p>`}</a>`
  }).join("")
  const zones = (me.zones || []), guess = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return "America/New_York" } })()
  return `<div class="grid">${cards}
    <section class="card s4 addsite"><h2>Add a website</h2><p class="sub">You get one line of script to paste on it.</p><form class="form" data-form="newsite">
      <label><span>Address</span><input name="domain" placeholder="example.com" required autocomplete="off"></label>
      <label><span>Name <small>(optional)</small></span><input name="name" placeholder="My shop"></label>
      <label><span>Time zone for its days</span><select name="tz">${zones.map((z) => `<option${z === guess ? " selected" : ""}>${esc(z)}</option>`).join("")}</select></label>
      <div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Add website</span></button></div></form></section></div>`
}
function accountPage() {
  const u = S.me.user
  return `<div class="grid">${card("s6", "You", esc(u.email), `<form class="form" data-form="me"><label><span>Name</span><input name="name" value="${esc(u.name || "")}" maxlength="80"></label><div class="actions"><button class="btn key" type="submit">Save</button></div></form>`)}
    ${card("s6", "Password", "At least 10 characters. Changing it signs you out everywhere else.", `<form class="form" data-form="password"><label><span>Current password</span><input name="old" type="password" autocomplete="current-password" required></label><label><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="10" required></label><div class="actions"><button class="btn key" type="submit">Change password</button></div></form>`)}</div>
  <div class="grid">${card("s6", "Sign out", "Of this browser", `<div class="actions"><button type="button" class="btn" data-signout>${ICON.logout}<span>Sign out</span></button></div>`)}</div>`
}
function adminPage() {
  const A = S.admin
  if (!A) return `<p class="loading">Reading…</p>`
  return `<div class="grid">${fact("People", f.n(A.users.length))}${fact("Websites", f.n(A.sites.length))}${fact("Events stored", f.n(A.sites.reduce((a, s) => a + s.events, 0)))}${fact("Database", (A.bytes / 1048576).toFixed(1) + " MB")}</div>
  <div class="grid">${card("s6", "Who may sign up", A.signup === "open" ? "Anyone can make an account." : "Only people with an invite code can make an account.", `<form class="form" data-form="signupmode"><div class="actions">${seg("mode", [["invite", "Invite only"], ["open", "Anyone"]], A.signup, "mode", "Sign-up")}</div></form>`)}
    ${card("s6", "Invite codes", "A code lets one person make an account. Codes last 14 days.", `<form class="form row" data-form="invite"><label><span>For <small>(optional email)</small></span><input name="email" type="email" placeholder="name@company.com"></label><div class="actions"><button class="btn key" type="submit">${ICON.plus}<span>Make a code</span></button></div></form><div id="codebox"></div>
      ${A.codes.length ? `<ul class="list">${A.codes.slice(0, 8).map((c) => `<li>${tile("link", true)}<div><b>${esc(c.email || "Anyone")}</b><small>${c.used ? "used " + f.ago(c.used) : c.expires < Date.now() ? "expired" : "open until " + f.day(new Date(c.expires).toISOString().slice(0, 10))}</small></div></li>`).join("")}</ul>` : ""}`)}</div>
  <div class="grid">${card("s12", "People", "Everyone with an account", table("users", A.users, [
    { h: "Person", t: (r) => r.email, f: (r) => nm(r.name || r.email, r.email + (r.admin ? " · administrator" : ""), { lead: tile("person", !r.admin) }) },
    { h: "Websites", v: (r) => r.sites, f: (r) => f.n(r.sites) }, { h: "Joined", v: (r) => r.created, f: (r) => f.day(new Date(r.created).toISOString().slice(0, 10), { day: "numeric", month: "short", year: "numeric" }) },
    { h: "Last sign-in", v: (r) => r.last_login || 0, f: (r) => (r.last_login ? f.ago(r.last_login) : "never") },
    { h: "", f: (r) => r.id === S.me.user.id ? "" : `<span class="rowbtns"><button type="button" class="btn sm" data-resetlink="${r.id}">Reset link</button><button type="button" class="btn sm bad" data-deluser="${r.id}" data-email="${esc(r.email)}">Remove</button></span>` }]))}</div>
  <div class="grid">${card("s12", "Websites", "Every site on this Weblytics", table("allsites", A.sites, [
    { h: "Site", t: (r) => r.domain, f: (r) => nm(r.name || r.domain, r.domain) }, { h: "Owner", t: (r) => r.owner || "", f: (r) => esc(r.owner || "–") },
    { h: "Events", v: (r) => r.events, f: (r) => f.n(r.events) }, { h: "Last event", v: (r) => r.last || 0, f: (r) => (r.last ? f.ago(r.last) : "none yet") }]))}</div>`
}

// ---------------------------------------------------------------- sign in, sign up, reset
function gate() {
  const r = S.route, st = S.status || {}, first = st.firstRun
  const mode = first ? "signup" : r.kind
  const code = r.code || ""
  // the sign-in pages wear Carat Capital's identity (The Point, edition 1.1): Pearl White, Black, the red point
  const home = $('meta[name="wl-home"]'), homeUrl = home && home.content ? home.content : ""
  const logo = `<img class="cc-lk" src="static/brand/lockup.svg" alt="Carat Capital" width="214" height="34"><img class="cc-lk rev" src="static/brand/lockup-reverse.svg" alt="" width="214" height="34">`
  const top = `<header class="cc-top">${homeUrl ? `<a class="cc-logo" href="${esc(homeUrl)}" aria-label="Carat Capital, front page">${logo}</a>` : `<span class="cc-logo">${logo}</span>`}
    <span class="cc-tag">Weblytics</span>${homeUrl ? `<a class="cc-home" href="${esc(homeUrl)}">Back to the paper</a>` : ""}</header>`
  let title, dek, body
  if (mode === "signup") {
    title = first ? "Set up Weblytics" : "Make an account"
    dek = first ? "This first account runs Weblytics. It can invite people and see every site." : st.signup === "open" ? "Free. Add your website once you are in." : "You need an invite code. Ask the person who invited you."
    body = `<form class="form" data-form="signup"><label><span>Your name</span><input name="name" autocomplete="name"></label><label><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
    <label><span>Password <small>at least 10 characters</small></span><input name="password" type="password" autocomplete="new-password" minlength="10" required></label>
    ${first ? `<label><span>Setup code <small>in data/setup-code.txt on the Mac that runs Weblytics</small></span><input name="code" required autocomplete="off" spellcheck="false"></label>` : ""}
    ${first ? "" : `<label><span>Invite code${st.signup === "open" ? " <small>if you have one</small>" : ""}</span><input name="code" value="${esc(code)}" ${st.signup === "open" ? "" : "required"} autocomplete="off"></label>`}
    <button class="cc-btn" type="submit">${first ? "Create the account" : "Make my account"}</button></form>${first ? "" : `<p class="switch">Have an account? <a href="#/signin">Sign in</a></p>`}`
  } else if (mode === "reset") {
    title = "Choose a new password"
    dek = "The link you were given lets you set a new password once."
    body = `<form class="form" data-form="reset"><label><span>New password <small>at least 10 characters</small></span><input name="password" type="password" autocomplete="new-password" minlength="10" required></label>
    <input type="hidden" name="code" value="${esc(code)}"><button class="cc-btn" type="submit">Save and sign in</button></form><p class="switch"><a href="#/signin">Back to sign in</a></p>`
  } else {
    title = "Sign in"
    dek = "Your websites' visitors, as they arrive."
    body = `<form class="form" data-form="signin"><label><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
    <label><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
    <button class="cc-btn" type="submit">Sign in</button></form>
    <p class="switch">No account? <a href="#/signup">Make one</a>${st.signup === "open" ? "" : " with an invite code"}. Forgot your password? Ask your Weblytics administrator for a reset link.</p>`
  }
  const points = [["Live", "Who is on your site right now, and what they do."], ["Goals and funnels", "Which pages and clicks turn into sales."],
    ["Where they come from", "Search, social, email, campaigns and AI assistants."], ["Speed", "Core Web Vitals from real visitors."], ["Private", "No cookies. No IP addresses kept."]]
  return `${top}<div class="cc-body"><section class="cc-form"><p class="cc-kick">Weblytics<i class="pt" aria-hidden="true"></i> Live analytics</p><h1>${title}</h1><p class="cc-dek">${dek}</p>${st.unreachable ? `<p class="cc-note" role="alert"><span>${unreachable()}</span></p>` : ""}${body}<p class="err" id="gateerr" role="alert"></p></section>
    <aside class="cc-list" aria-label="What Weblytics shows"><h2>What it shows you</h2>${points.map(([t, d], i) => `<div class="cc-item"><span class="n">W&ndash;0${i + 1}</span><div><b>${t}</b><span>${d}</span></div></div>`).join("")}</aside></div>
    <footer class="cc-foot"><span>Carat Capital</span><span>The trade paper of the jewelry world</span><span>Weblytics</span></footer>`
}

// ---------------------------------------------------------------- trend chart
function niceMax(v) {
  if (v <= 4) return 4
  if (v <= 8) return 8
  for (let p = 0.001; ; p *= 10) for (const m of [1, 1.2, 1.6, 2, 2.5, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p
}
let drawnW = 0
function drawTrend(grow) {
  const el = $("#trend")
  if (!el) return
  drawnW = Math.round(el.clientWidth)
  const d = S.data, pts = d.series, n = pts.length, [, fm, val, rate] = METRICS[S.metric]
  const vals = pts.map((x) => val(x)), pv = S.compare && d.pseries ? d.pseries.map((x) => val(x)) : null
  const W = el.clientWidth, H = 236, R = 50, T = 10, B = 24, PW = W - R
  const top = Math.max(...vals.map((v) => v || 0), ...(pv || []).map((v) => v || 0), rate && S.metric === "bounce" ? 0.04 : 1)
  const max = S.metric === "bounce" ? Math.min(1, Math.max(0.2, Math.ceil(top * 5) / 5)) : niceMax(top), bars = n <= 40 && !rate, slot = PW / n
  const X = bars ? (i) => slot * (i + 0.5) : n > 1 ? (i) => 4 + (i * (PW - 8)) / (n - 1) : () => PW / 2, Y = (v) => T + (1 - v / max) * (H - T - B), y0 = Y(0)
  const tick = (v) => (S.metric === "bounce" ? Math.round(v * 100) + "%" : S.metric === "dur" ? f.dur(v) : S.metric === "rev" ? cur() + f.n(v) : f.n(v)), name = (x) => (d.grain === "hour" ? f.hour(x.k) : f.day(x.k))
  let g = ""
  for (let i = 0; i <= 4; i++) { const y = Math.round(Y((max / 4) * i)) + 0.5; g += `<line class="${i ? "gl" : "base"}" x1="0" x2="${PW}" y1="${y}" y2="${y}"/><text x="${PW + 8}" y="${y + 4}">${tick((max / 4) * i)}</text>` }
  const every = d.grain === "hour" ? 6 : Math.max(1, Math.ceil(64 / (PW / n)))
  pts.forEach((x, i) => { if (i % every === 0) g += `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${bars ? "middle" : i ? "middle" : "start"}">${name(x)}</text>` })
  for (const note of d.notes || []) { const i = pts.findIndex((x) => x.k === note.day); if (i >= 0) g += `<line class="notel" x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${T}" y2="${y0}"/><circle class="noted" cx="${X(i).toFixed(1)}" cy="${T + 2}" r="4"><title>${esc(note.text)}</title></circle>` }
  g += `<line class="rule" id="rule" y1="${T}" y2="${y0}" visibility="hidden"/>`
  if (bars) {
    const bw = Math.max(2, Math.min(34, slot * 0.64))
    vals.forEach((v, i) => {
      if (!v) return
      const h = Math.max(2, y0 - Y(v)), r = Math.min(4, bw / 2, h), x = X(i) - bw / 2
      g += `<path class="b" data-i="${i}" style="--i:${i}" d="M${x.toFixed(1)},${y0.toFixed(1)}v${(r - h).toFixed(1)}a${r},${r} 0 0 1 ${r},${-r}h${(bw - 2 * r).toFixed(1)}a${r},${r} 0 0 1 ${r},${r}v${(h - r).toFixed(1)}Z"/>`
    })
  } else {
    const path = vals.map((v, i) => (v == null ? "" : `${i && vals[i - 1] != null ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).join("")
    if (n > 1) g += `<path class="wash" d="${path}L${X(n - 1).toFixed(1)},${y0}L${X(0).toFixed(1)},${y0}Z"/>`
    g += `<path class="line" d="${path}"/><circle class="dot" id="hdot" r="4.5" cx="${X(n - 1)}" cy="${Y(vals[n - 1] || 0)}"/>`
  }
  if (pv) g += `<path class="line prev" d="${pv.slice(0, n).map((v, i) => (v == null ? "" : `${i && pv[i - 1] != null ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).join("")}"/>`
  el.classList.toggle("grow", !!grow)
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}">${g}<rect width="${W}" height="${H}" fill="transparent"/></svg>`
  const box = $("svg", el), rule = $("#rule", el), dot = $("#hdot", el), read = $("#read")
  let at = null
  const pick = (i) => {
    if (i === at) return
    at = i
    $$(".b.on", el).forEach((b) => b.classList.remove("on"))
    box.classList.toggle("sel", i != null)
    rule.setAttribute("visibility", i == null ? "hidden" : "visible")
    const j = i == null ? n - 1 : i
    if (dot) { dot.setAttribute("cx", X(j)); dot.setAttribute("cy", Y(vals[j] || 0)) }
    if (i != null) { rule.setAttribute("x1", X(i)); rule.setAttribute("x2", X(i)); const b = $(`.b[data-i="${i}"]`, el); if (b) b.classList.add("on") }
    read.innerHTML = readout(i)
  }
  const under = (e) => { const x = e.clientX - box.getBoundingClientRect().left; return Math.max(0, Math.min(n - 1, bars ? Math.floor(x / slot) : Math.round(((x - 4) / (PW - 8)) * (n - 1)))) }
  box.addEventListener("pointermove", (e) => pick(under(e)))
  box.addEventListener("pointerleave", () => pick(null))
  el.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const step = e.key === "ArrowLeft" ? -1 : 1; pick(Math.max(0, Math.min(n - 1, at == null ? (step < 0 ? n - 1 : 0) : at + step))) }
    else if (e.key === "Escape") pick(null)
  }
  el.onblur = () => pick(null)
}

// ---------------------------------------------------------------- segmented controls, pop-up help
const segAt = {}
function place(el) {
  const th = $(".thumb", el), on = $('[aria-pressed="true"]', el)
  if (!th) return
  if (!on) { th.style.opacity = 0; return }
  const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight }, id = el.dataset.seg
  const put = (p) => { th.style.transform = `translate(${p.x}px,${p.y}px)`; th.style.width = p.w + "px"; th.style.height = p.h + "px" }
  th.style.opacity = 1
  if (th.hasAttribute("data-fresh")) { th.style.transition = "none"; put(segAt[id] || to); void th.offsetWidth; th.style.transition = ""; th.removeAttribute("data-fresh") }
  put(to); segAt[id] = to
}
const segWatch = new ResizeObserver((es) => es.forEach((e) => place(e.target)))
function segs() { segWatch.disconnect(); for (const el of $$(".seg")) { place(el); segWatch.observe(el) } }
const tip = $("#tip")
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false
  const w = tip.offsetWidth, h = tip.offsetHeight
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px"
  tip.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + "px"
}
const hideTip = () => { tip.hidden = true }
document.addEventListener("mousemove", (e) => {
  const t = e.target.closest && e.target.closest("[data-tip],[data-rtip]")
  if (t && t.dataset.tip) showTip(t.dataset.tip, e.clientX, e.clientY)
  else if (t && t.dataset.rtip && $(".side").offsetWidth < 100) showTip(esc(t.dataset.rtip), e.clientX + 60, e.clientY + 30)
  else hideTip()
})

// ---------------------------------------------------------------- routes, shell, render
// #/signin  #/signup?code=  #/reset?code=  #/sites  #/account  #/admin  #/s/<site>/<tab>  #/share/<token>/<tab>
function parse() {
  const h = location.hash.replace(/^#\/?/, ""), [path, query] = h.split("?"), p = path.split("/"), q = new URLSearchParams(query || "")
  if (["signin", "signup", "reset"].includes(p[0])) return { kind: p[0], code: q.get("code") || "" }
  if (p[0] === "share" && p[1]) return { kind: "share", token: p[1], tab: TABS.some(([k]) => k === p[2]) && p[2] !== "settings" ? p[2] : "overview" }
  if (p[0] === "s" && /^\d+$/.test(p[1] || "")) return { kind: "site", site: +p[1], tab: TABS.some(([k]) => k === p[2]) ? p[2] : "overview" }
  if (["sites", "account", "admin"].includes(p[0])) return { kind: p[0] }
  return { kind: "home" }
}
function tabHref(k) { return S.route.kind === "share" ? `#/share/${S.route.token}/${k}` : `#/s/${S.route.site}/${k}` }
function shell() {
  const r = S.route, inSite = r.kind === "site" || r.kind === "share"
  const tabs = TABS.filter(([k]) => !(r.kind === "share" && k === "settings"))
  const links = (short) => inSite ? tabs.map(([k, l, s]) => `<a href="${tabHref(k)}" data-tab="${k}" data-rtip="${l}" aria-label="${l}"${r.tab === k ? ` aria-current="page"` : ""}>${ICON[k]}<span>${(short && s) || l}</span></a>`).join("") : ""
  $("#nav").innerHTML = links(false)
  $("#tabbar").innerHTML = inSite ? links(true) : (S.me ? [["sites", "Sites"], ["account", "Account"], ...(S.me.user.admin ? [["admin", "Admin"]] : [])].map(([k, l]) => `<a href="#/${k}" data-rtip="${l}"${r.kind === k ? ` aria-current="page"` : ""}>${ICON[k]}<span>${l}</span></a>`).join("") : "")
  $("#nav2").innerHTML = r.kind === "share" ? "" : S.me ? [["sites", "All websites"], ["account", "Account"], ...(S.me.user.admin ? [["admin", "Administration"]] : [])].map(([k, l]) => `<a href="#/${k}" data-rtip="${l}" aria-label="${l}"${r.kind === k ? ` aria-current="page"` : ""}>${ICON[k]}<span>${l}</span></a>`).join("") : ""
  const site = S.site
  $("#picker").innerHTML = r.kind === "site" && S.me ? `<button type="button" class="pick glass" id="pickbtn" aria-haspopup="true" aria-expanded="false" data-rtip="${esc(site ? site.domain : "")}"><img referrerpolicy="no-referrer" class="fav" src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(site ? site.domain : "")}.ico" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(site ? site.name : "")}</b><small>${esc(site ? site.domain : "")}</small></span>${ICON.down}</button>
    <div class="pickmenu glass" id="pickmenu" hidden>${S.me.sites.map((s) => `<a href="#/s/${s.id}/${r.tab}"${s.id === r.site ? ` aria-current="true"` : ""}><img referrerpolicy="no-referrer" class="fav" src="https://icons.duckduckgo.com/ip3/${encodeURIComponent(s.domain)}.ico" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(s.name)}</b><small>${esc(s.domain)}</small></span></a>`).join("")}<a href="#/sites" class="addl">${ICON.plus}<span>Add a website</span></a></div>` : r.kind === "share" && S.data ? `<div class="pick static">${ICON.eye}<span><b>${esc(S.data.site.name)}</b><small>Shared view · read only</small></span></div>` : ""
  $("#brandsub").textContent = r.kind === "share" ? "Shared view" : "Live analytics"
  $("#ranges").innerHTML = `<i class="thumb" data-fresh></i>` + RANGES.map(([k, l]) => `<button type="button" data-range="${k}" aria-pressed="${S.range === k}">${l}</button>`).join("")
  $("#live").href = inSite ? tabHref("live") : "#"
}
function chrome() {
  const r = S.route, inSite = r.kind === "site" || r.kind === "share"
  document.body.classList.toggle("nosite", !inSite)
  for (const a of $$("#nav a, #tabbar a")) a.dataset.tab === r.tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")
  const name = inSite ? TABS.find(([k]) => k === r.tab)[1] : { sites: "Your websites", account: "Account", admin: "Administration" }[r.kind] || "Weblytics"
  $("#title").textContent = name
  document.title = "Weblytics · " + (inSite && S.data ? S.data.site.name + " · " : "") + name
  for (const b of $$("#ranges button")) b.setAttribute("aria-pressed", b.dataset.range === S.range)
  $("#tools").hidden = !inSite || r.tab === "live" || (r.tab === "settings")
  const d = S.data
  const chips = $("#chips"), fl = d ? d.filters || [] : []
  chips.hidden = !inSite || !fl.length || r.tab === "live" || r.tab === "settings"
  chips.innerHTML = fl.map((x) => `<button type="button" class="chip glass" data-unfilter="${x.k}" aria-label="Remove filter">${ICON.filter}<span>${esc(x.label)}: <b>${esc(x.k === "c" ? regionName(x.v) : x.k === "l" ? langName(x.v) : x.k === "ret" ? (x.v === "1" || x.v === "Returning" ? "Returning" : "New") : x.text || x.v)}</b></span>${ICON.close}</button>`).join("") + (fl.length > 1 ? `<button type="button" class="chip plain" data-unfilter="*">Clear all</button>` : "")
  if (!inSite) { $("#period").textContent = r.kind === "sites" && S.me ? `${S.me.sites.length} ${S.me.sites.length === 1 ? "website" : "websites"} · signed in as ${S.me.user.email}` : r.kind === "account" && S.me ? S.me.user.email : r.kind === "admin" ? "People, invites and websites" : ""; return }
  if (r.tab === "live") { $("#period").textContent = d ? `${d.site.name} · updates every 5 seconds` : ""; return }
  if (r.tab === "settings") { $("#period").textContent = S.site ? `${S.site.name} · ${S.site.domain}` : ""; return }
  if (!d) return
  $("#from").value = d.from; $("#to").value = d.to; $("#from").max = $("#to").max = d.today
  const long = { day: "numeric", month: "short", year: "numeric" }
  $("#period").textContent = (d.from === d.to ? f.day(d.from, { weekday: "long", ...long }) : `${f.day(d.from)} to ${f.day(d.to, long)}`) + (d.prev ? `, compared with ${d.prev.from === d.prev.to ? f.day(d.prev.from) : f.day(d.prev.from) + " to " + f.day(d.prev.to)}` : "")
}
function render() {
  const r = S.route, v = $("#view")
  if (!r) return
  const gated = ["signin", "signup", "reset"].includes(r.kind)
  document.body.classList.toggle("gated", gated)
  document.body.classList.remove("booting")
  $("#gate").hidden = !gated
  if (gated) { $("#gate").innerHTML = gate(); const first = $("#gate input:not([type=hidden])"); if (first && !first.value) setTimeout(() => first.focus(), 50); return }
  chrome()
  let html
  if (r.kind === "sites") html = S.me ? sitesPage() : `<p class="loading">Reading your websites…</p>`
  else if (r.kind === "account") html = S.me ? accountPage() : ""
  else if (r.kind === "admin") html = adminPage()
  else if (r.tab === "live") html = `<div id="livepage">${livePage()}</div>`
  else if (r.tab === "settings") html = S.data && S.site ? settings() : `<p class="loading">Reading the site…</p>`
  else if (S.err && !S.data) html = `<p class="loading">Weblytics could not read the figures: ${esc(S.err)}</p>`
  else if (!S.data) html = `<p class="loading">Reading the visits…</p>`
  else {
    S.k = derive(S.data.k); S.pk = derive(S.data.pk)
    if (!S.data.k.s && !S.data.since && r.kind === "site") html = welcome()
    else html = VIEWS[r.tab]()
  }
  const key = [r.kind, r.site, r.tab, S.data && S.data.from, S.data && S.data.to].join("|"), fresh = key !== S.shown
  S.shown = key
  v.classList.remove("enter")
  v.innerHTML = html
  if (fresh) { void v.offsetWidth; v.classList.add("enter") }
  segs(); drawTrend(fresh || S.regrow); drawMinutes(); S.regrow = false
}
function welcome() {
  const s = S.site
  return `<div class="grid">${card("s12 hello", `Welcome. ${esc(s.name)} is ready for its first visitor.`, "Paste this one line before </head> on every page of the site. Visits show up here within seconds.", `<div class="code"><code id="snip">${esc(snippet(s))}</code><button type="button" class="btn" data-copy="snip">${ICON.copy}<span>Copy</span></button></div>
    <ol class="howto"><li>Paste the line into your site's template, or into the custom code or header box of your site builder (Shopify: Online Store → Themes → Edit code → theme.liquid; WordPress: a header plugin; Webflow, Squarespace and Wix: Custom code).</li><li>Open your site in a new tab.</li><li>Come back here. The live view shows you within five seconds.</li></ol>
    <div class="actions"><a class="btn key" href="#/s/${s.id}/live">${ICON.live}<span>Open the live view</span></a><a class="btn" href="#/s/${s.id}/settings">${ICON.settings}<span>Settings, goals and team</span></a></div>`)}</div>`
}
const VIEWS = { overview, acquisition, pages, goals, paths, audience, speed, health }

async function go() {
  const r = parse()
  const was = S.route
  S.route = r
  if (["signin", "signup", "reset"].includes(r.kind)) {
    if (S.token && r.kind === "signin") { location.hash = "#/sites"; return }
    if (!S.status) { try { S.status = await api("status", { quiet: true }) } catch (e) { S.status = { unreachable: !!e.unreachable } } }
    if (S.status.firstRun && r.kind !== "signup") { location.hash = "#/signup"; return }
    render(); return
  }
  if (r.kind === "share") {
    if (!was || was.kind !== "share" || was.token !== r.token) { S.data = null; S.live = null; S.filters = {} }
    shell(); render()
    if (!S.data) { await load(); shell(); render() }
    loadLive(); return
  }
  if (!S.token) { location.hash = "#/signin"; return }
  if (!S.me) { try { await loadMe() } catch (e) { if (!S.token) return; $("#view").innerHTML = `<p class="loading">${e.unreachable ? unreachable() : esc(e.message)}</p>`; document.body.classList.remove("booting"); return } }
  if (r.kind === "home") { location.hash = S.me.sites.length ? `#/s/${S.me.sites[0].id}/overview` : "#/sites"; return }
  if (r.kind === "site") {
    const site = S.me.sites.find((s) => s.id === r.site)
    if (!site) { location.hash = "#/sites"; return }
    const changed = !was || was.kind !== "site" || was.site !== r.site
    S.site = site
    if (changed) { S.data = null; S.live = null; S.filters = {}; S.team = null; S.goalsEdit = null }
    shell(); render()
    if (changed || !S.data) { load(); loadLive() }
    if (r.tab === "settings") settingsData()
    if (r.tab === "live") loadLive()
    return
  }
  S.site = null
  if (r.kind === "sites" && was) { shell(); render(); try { await loadMe() } catch (e) { } if (S.route && S.route.kind === "sites") { shell(); render() } return }
  if (r.kind === "admin") { if (!S.me.user.admin) { location.hash = "#/sites"; return } shell(); render(); try { S.admin = await api("admin") } catch (e) { toast(esc(e.message), true) } render(); return }
  shell(); render()
}
async function settingsData() {
  const id = S.route.site, s = S.site
  if (!s || s.role === "viewer") return
  try {
    const [g, fu, t] = await Promise.all([api(`sites/${id}/goals`), api(`sites/${id}/funnels`), api(`sites/${id}/team`)])
    S.goalsEdit = { goals: Array.isArray(g) ? g : [], funnels: Array.isArray(fu) ? fu : [] }; S.team = t
  } catch (e) { toast(esc(e.message), true) }
  if (S.route.tab === "settings") render()
}

// ---------------------------------------------------------------- what people click
function setFilter(k, v) {
  S.filters[k] = v
  S.sort = {}
  if (["settings", "live", "health"].includes(S.route.tab)) location.hash = tabHref("overview")
  load(); scrollTo({ top: 0, behavior: "smooth" })
}
function csvOf(id) {
  const t = TABLES[id]
  if (!t) return
  const plain = (h) => String(h).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
  const cell = (c, r) => (c.csv ? c.csv(r) : c.v ? c.v(r) : c.t ? c.t(r) : plain(c.f(r, "")))
  const rows = [t.cols.map((c) => plain(c.h)), ...t.rows.map((r) => t.cols.map((c) => cell(c, r)))]
  const text = rows.map((r) => r.map((x) => { const s = x == null ? "" : String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(",")).join("\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" }))
  a.download = `weblytics-${(S.data && S.data.site.domain) || "data"}-${id}-${S.data ? S.data.from + "-to-" + S.data.to : ""}.csv`
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function download(what) {
  try {
    const r = await api(`sites/${S.route.site}/export?what=${what}&${qs()}`, { raw: true })
    if (!r.ok) throw new Error("The download did not work (" + r.status + ").")
    const blob = await r.blob(), a = document.createElement("a")
    a.href = URL.createObjectURL(blob); a.download = `weblytics-${S.site.domain}-${what}-${S.data.from}-to-${S.data.to}.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  } catch (e) { toast(esc(e.message), true) }
}
document.addEventListener("click", async (e) => {
  const pickbtn = e.target.closest("#pickbtn"), menu = $("#pickmenu")
  if (pickbtn) { const open = menu.hidden; menu.hidden = !open; pickbtn.setAttribute("aria-expanded", String(open)); return }
  if (menu && !menu.hidden && !e.target.closest("#pickmenu")) menu.hidden = true
  const fl = e.target.closest("[data-filter]")
  if (fl) { e.preventDefault(); return setFilter(fl.dataset.filter, fl.dataset.fv) }
  const kp = e.target.closest(".kpi.pick")
  if (kp) { S.metric = kp.dataset.metric; S.regrow = true; return render() }
  const b = e.target.closest("button")
  if (!b) return
  if (b.dataset.range) { S.range = b.dataset.range; store.set("wl-range", S.range); chrome(); segs(); load() }
  else if (b.dataset.metric) { S.metric = b.dataset.metric; S.regrow = true; render() }
  else if (b.dataset.pathf) { S.pathf = b.dataset.pathf; render() }
  else if (b.dataset.camp) { S.camp = b.dataset.camp; render() }
  else if (b.dataset.bv) { S.bv = b.dataset.bv; render() }
  else if (b.dataset.as) { S.asTable = b.dataset.as === "table"; render() }
  else if (b.dataset.more) { const k = "all:" + b.dataset.more; S.sort[k] = !S.sort[k]; render() }
  else if (b.dataset.sort) { const [id, i, kind] = b.dataset.sort.split(":"), was = S.sort[id]; S.sort[id] = [+i, was && was[0] === +i ? -was[1] : kind === "t" ? 1 : -1]; render() }
  else if (b.dataset.unfilter) { if (b.dataset.unfilter === "*") S.filters = {}; else delete S.filters[b.dataset.unfilter]; load() }
  else if (b.dataset.csv) csvOf(b.dataset.csv)
  else if (b.dataset.export) download(b.dataset.export)
  else if (b.dataset.copy) { const t = $("#" + b.dataset.copy).textContent; try { await navigator.clipboard.writeText(t); toast("Copied.") } catch { const r = document.createRange(); r.selectNodeContents($("#" + b.dataset.copy)); getSelection().removeAllRanges(); getSelection().addRange(r); toast("Selected. Press Command-C to copy.") } }
  else if (b.dataset.mode) { try { await api("admin/signup", { method: "POST", body: { mode: b.dataset.mode } }); S.admin = await api("admin"); render() } catch (err) { toast(esc(err.message), true) } }
  else if (b.hasAttribute("data-signout")) signOut()
  else if (b.id === "theme") { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; store.set("wl-theme", t) }
  else if (b.id === "side") { const h = document.documentElement, rail = h.dataset.side !== "rail"; rail ? (h.dataset.side = "rail") : delete h.dataset.side; store.set("wl-side", rail ? "rail" : "wide"); setTimeout(fit, 420) }
  else if (b.dataset.delGoal || b.dataset.delFunnel || b.dataset.delNote || b.dataset.delMember) {
    const id = S.route.site
    try {
      if (b.dataset.delGoal) S.goalsEdit.goals = await api(`sites/${id}/goals/${b.dataset.delGoal}`, { method: "DELETE" })
      if (b.dataset.delFunnel) S.goalsEdit.funnels = await api(`sites/${id}/funnels/${b.dataset.delFunnel}`, { method: "DELETE" })
      if (b.dataset.delNote) { await api(`sites/${id}/notes/${b.dataset.delNote}`, { method: "DELETE" }); await load() }
      if (b.dataset.delMember) S.team = await api(`sites/${id}/team/${encodeURIComponent(b.dataset.delMember)}`, { method: "DELETE" })
      render(); if (b.dataset.delGoal || b.dataset.delFunnel) load()
    } catch (err) { toast(esc(err.message), true) }
  }
  else if (b.dataset.danger) {
    const s = S.site, del = b.dataset.danger === "delete"
    const typed = prompt(`${del ? "Delete " + s.domain + " and every visit it has recorded" : "Clear every visit recorded for " + s.domain}? This cannot be undone.\n\nType the site's address to confirm:`)
    if (typed == null) return
    if (typed.trim().toLowerCase() !== s.domain) return toast("The address did not match, so nothing was changed.", true)
    try {
      await api(`sites/${s.id}` + (del ? "" : "/reset"), { method: del ? "DELETE" : "POST", body: del ? undefined : {} })
      toast(del ? "The site was deleted." : "Every visit was cleared.")
      S.me = null; S.data = null; await loadMe(); location.hash = del ? "#/sites" : `#/s/${s.id}/overview`; if (!del) load()
    } catch (err) { toast(esc(err.message), true) }
  }
  else if (b.dataset.resetlink) {
    try { const r = await api("admin/reset", { method: "POST", body: { uid: +b.dataset.resetlink } }); const url = location.href.split("#")[0] + "#/reset?code=" + r.code
      $("#view").insertAdjacentHTML("afterbegin", `<div class="grid">${card("s12", "Reset link made", "Send this link to the person. It works once, for two days.", `<div class="code"><code id="rl">${esc(url)}</code><button type="button" class="btn" data-copy="rl">${ICON.copy}<span>Copy</span></button></div>`)}</div>`) } catch (err) { toast(esc(err.message), true) }
  }
  else if (b.dataset.deluser) {
    if (!confirm(`Remove ${b.dataset.email}, every website they own and all its visits? This cannot be undone.`)) return
    try { await api(`admin/users/${b.dataset.deluser}`, { method: "DELETE" }); S.admin = await api("admin"); render(); toast("Removed.") } catch (err) { toast(esc(err.message), true) }
  }
})
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".kpi.pick")) { e.preventDefault(); e.target.click() }
  if (e.key === "Escape") { const m = $("#pickmenu"); if (m) m.hidden = true }
})
document.addEventListener("change", (e) => {
  if (e.target.id === "compare") { S.compare = e.target.checked; store.set("wl-compare", S.compare ? "1" : "0"); S.regrow = true; render() }
})
document.addEventListener("submit", async (e) => {
  const form = e.target.closest("form[data-form]")
  if (!form) return
  e.preventDefault()
  const kind = form.dataset.form, fd = Object.fromEntries(new FormData(form)), btn = e.submitter || $("button[type=submit]", form), id = S.route && S.route.site
  const lines = (s) => String(s || "").split(/\n|,/).map((x) => x.trim()).filter(Boolean)
  if (btn) btn.disabled = true
  const err = $("#gateerr")
  if (err) err.textContent = ""
  try {
    if (kind === "signin" || kind === "signup" || kind === "reset") {
      const r = await api(kind === "signin" ? "login" : kind, { method: "POST", body: fd, quiet: true })
      S.token = r.token; store.set("wl-token", r.token); S.status = null; S.me = null
      location.hash = "#/sites"
      return
    }
    if (kind === "newsite") {
      const s = await api("sites", { method: "POST", body: fd })
      await loadMe(); location.hash = `#/s/${s.id}/overview`; toast(`${esc(s.domain)} is added. Paste the line below on it.`); return
    }
    if (kind === "site") {
      await api(`sites/${id}`, { method: "PATCH", body: { name: fd.name, domain: fd.domain, tz: fd.tz, hosts: lines(fd.hosts), exclude: lines(fd.exclude), keep: +fd.keep, currency: fd.currency } })
      await loadMe(); S.site = S.me.sites.find((x) => x.id === id); shell(); load(); toast("Saved.")
    }
    if (kind === "share") {
      const which = btn && btn.name
      await api(`sites/${id}`, { method: "PATCH", body: { share: which !== "off" } })
      await loadMe(); S.site = S.me.sites.find((x) => x.id === id); render(); toast(which === "off" ? "The link is off." : "The link is ready.")
    }
    if (kind === "goal") { S.goalsEdit.goals = await api(`sites/${id}/goals`, { method: "POST", body: fd }); render(); load(); toast("Goal added.") }
    if (kind === "funnel") {
      const steps = String(fd.steps || "").split("\n").map((x) => x.trim()).filter(Boolean).map((x) => /^event:/i.test(x) ? { kind: "event", match: x.slice(6).trim(), label: x.slice(6).trim() } : { kind: "page", match: x, label: x })
      S.goalsEdit.funnels = await api(`sites/${id}/funnels`, { method: "POST", body: { name: fd.name, steps } }); render(); load(); toast("Funnel added.")
    }
    if (kind === "note") { await api(`sites/${id}/notes`, { method: "POST", body: fd }); await load(); toast("Note added.") }
    if (kind === "team") {
      const r = await api(`sites/${id}/team`, { method: "POST", body: fd })
      S.team = await api(`sites/${id}/team`); render()
      if (r.code) { const url = location.href.split("#")[0] + "#/signup?code=" + r.code; $("#invitebox").innerHTML = `<p class="note"><b>${esc(r.email)} has no account yet.</b> Send them this link. It works once, for 14 days, and gives them this site as soon as they sign up.</p><div class="code"><code id="inv">${esc(url)}</code><button type="button" class="btn" data-copy="inv">${ICON.copy}<span>Copy</span></button></div>` }
      else toast(`${esc(r.email)} can now see this site.`)
    }
    if (kind === "me") { S.me = await api("me", { method: "PATCH", body: { name: fd.name } }); render(); toast("Saved.") }
    if (kind === "password") { await api("me", { method: "PATCH", body: fd }); form.reset(); toast("Your password is changed.") }
    if (kind === "invite") {
      const r = await api("admin/codes", { method: "POST", body: fd }); S.admin = await api("admin"); render()
      const url = location.href.split("#")[0] + "#/signup?code=" + r.code
      $("#codebox").innerHTML = `<p class="note"><b>Invite made${r.email ? " for " + esc(r.email) : ""}.</b> Send this link. It works once, for 14 days.</p><div class="code"><code id="code">${esc(url)}</code><button type="button" class="btn" data-copy="code">${ICON.copy}<span>Copy</span></button></div>`
    }
  } catch (x) {
    if (err) { if (x.unreachable) err.innerHTML = `<span>${unreachable()}</span>`; else err.textContent = x.message }
    else toast(x.unreachable ? unreachable() : esc(x.message), true)
  } finally { if (btn) btn.disabled = false }
})
for (const id of ["from", "to"]) $("#" + id).addEventListener("change", () => { if ($("#from").value && $("#to").value) { S.range = "custom"; S.from = $("#from").value; S.to = $("#to").value; chrome(); segs(); load() } })
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !S.route || !["site", "share"].includes(S.route.kind)) return
  const t = TABS[(e.key === "0" ? 10 : +e.key) - 1]
  if (t && !(S.route.kind === "share" && t[0] === "settings")) location.hash = tabHref(t[0])
})
addEventListener("hashchange", () => { go(); scrollTo(0, 0) })
let rz
function fit() {
  const el = $("#trend"), w = el ? Math.round(el.clientWidth) : 0
  if (w && w !== drawnW) { drawTrend(); segs() }
  drawMinutes()
}
const later = () => { clearTimeout(rz); rz = setTimeout(fit, 140) }
new ResizeObserver(later).observe($("#view"))
addEventListener("resize", later)
go()
if (document.fonts && document.fonts.ready) document.fonts.ready.then(segs)
setInterval(() => { if (!document.hidden) loadLive() }, 5000)
// the websites page: fresh counts every 30 seconds, unless someone is typing a new site
setInterval(async () => {
  if (document.hidden || !S.me || !S.route || S.route.kind !== "sites") return
  if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return
  try { await loadMe(); if (S.route.kind === "sites") render() } catch (e) { }
}, 30000)
setInterval(() => {
  if (document.hidden || !S.data || S.data.to !== S.data.today || !tip.hidden || $("#trend svg.sel") || !S.route || ["settings", "live"].includes(S.route.tab)) return
  if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return
  load()
}, 60000)
