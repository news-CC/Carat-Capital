/* Start screen: the Carat Capital stone is drawn in light, becomes the T of "Terminal" (the stone, then "erminal"), and is
   carried to the logo in the sidebar as the app opens.
   Loaded straight after the #boot block, before the data files, so it can set the first frame before anything paints.
   boot.js calls JXC.intro.ready() once the app is built; until then the screen never lifts.
   Address switches: #intro plays the full version, introAt=1800 freezes it at 1800 ms, noboot skips the screen.
   JXC.intro.play() replays it. Uses the Web Animations API only (transform, opacity, stroke-dashoffset). */
(function () {
  'use strict';
  var boot = document.getElementById('boot');
  var url = location.hash + location.search;
  // Fallback when this file cannot run the motion: the old timed fade.
  var api = window.JXC_INTRO = {
    ready: function (o) { if (boot) setTimeout(function () { boot.classList.add('done'); }, o && o.first === false ? 250 : 1500); },
    play: function () {}, skip: function () {}
  };
  if (!boot || /[#&?]noboot\b/.test(url) || typeof boot.animate !== 'function') return;
  var lock = document.getElementById('bootLockup'), img = lock && lock.querySelector('img.cc-sym');
  if (!img) return;

  var at = /[#&?]introAt=(\d+)/.exec(url), freezeAt = at ? +at[1] : null;
  var forced = freezeAt !== null || /[#&?]intro\b/.test(url);
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var seen = false; try { seen = !!sessionStorage.getItem('jxc.seen'); } catch (e) { /* ignore */ }
  var mode = reduced ? 'still' : (forced || !seen) ? 'full' : 'short';

  /* ---------- the artwork: path data from assets/brand/carat-capital-lockup-no-tagline-reverse.svg, unchanged ---------- */
  var VB = '0 0 2143.31 344.56', PEARL = '#F3F1EC', POINT = '#BE3319';
  var STONE = 'M-224 0L224 0L400 120.96L0 520.96L-400 120.96Z';
  // Hairlines for the drawing: the stone's outline, then the cut lines the brand mask knocks out, trimmed to the stone.
  var CUTS = ['M-400 120.96L400 120.96', 'M-224 0L-144 120.96', 'M224 0L144 120.96', 'M-144 120.96L0 520.96', 'M144 120.96L0 520.96', 'M0 298.29L0 520.96'];

  var ln = function (d, cls) { return '<path class="ln' + (cls || '') + '" pathLength="1" stroke-dasharray="1" d="' + d + '"/>'; };
  // The stone stands for the T: its table is the cap line, its point sits on the baseline, and "erminal" follows.
  var box = document.createElement('span');
  box.className = 'cc-tt'; box.setAttribute('aria-hidden', 'true');
  var LETTERS = 'erminal'.split('');
  box.innerHTML =
    '<span class="slot"><svg class="cc-dia" viewBox="-400 0 800 520.96" focusable="false"><defs>' +
      '<mask id="ccIntroK" maskUnits="userSpaceOnUse" x="-510" y="-100" width="1020" height="720.96"><rect x="-510" y="-100" width="1020" height="720.96" fill="#fff"/>' +
        '<path d="M-424 120.96L424 120.96M-224 0L-144 120.96M224 0L144 120.96M-144 120.96L0 520.96M144 120.96L0 520.96M0 294.29L0 560.96" stroke="#000" stroke-width="11"/>' +
        '<circle cx="0" cy="254.29" r="44" fill="#000"/></mask>' +
      '<linearGradient id="ccIntroSwG"><stop offset="0" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
      '<mask id="ccIntroSw" maskUnits="userSpaceOnUse" x="-560" y="-100" width="1120" height="720.96"><g transform="skewX(-16)"><rect class="sw" x="-2000" y="-200" width="3000" height="920" fill="url(#ccIntroSwG)"/></g></mask>' +
    '</defs>' +
      '<g mask="url(#ccIntroSw)"><g mask="url(#ccIntroK)"><path d="' + STONE + '" fill="' + PEARL + '"/></g></g>' +
      '<g class="lines" fill="none" stroke="' + PEARL + '" stroke-linejoin="round">' + ln(STONE, ' ol') + CUTS.map(function (d) { return ln(d); }).join('') +
        '<circle class="ln" pathLength="1" stroke-dasharray="1" cx="0" cy="254.29" r="44" transform="rotate(-90 0 254.29)"/></g>' +
      '<circle class="pt pt1" cx="0" cy="254.29" r="31" fill="' + POINT + '"/>' +
    '</svg></span>' +
    '<span class="erm">' + LETTERS.map(function (c) { return '<span class="ch">' + c + '</span>'; }).join('') + '<span class="fs"></span></span>';
  while (lock.firstChild) lock.removeChild(lock.firstChild); lock.appendChild(box);   // the still lockup gives way to the animated one
  var bg = document.createElement('div'); bg.className = 'bg'; boot.prepend(bg);
  // Plain black behind the stone: no photograph.
  boot.classList.add('intro', 'm-' + mode);

  var q = function (s) { return boot.querySelector(s); }, qa = function (s) { return [].slice.call(boot.querySelectorAll(s)); };
  var dia = q('.cc-dia'), slot = q('.slot'), erm = q('.erm'), chars = qa('.ch'), fstop = q('.fs');

  /* ---------- the beat sheet (ms from the first frame) ---------- */
  var EASE = {
    draw: 'cubic-bezier(.65,0,.35,1)',      // even in-out for lines being drawn
    light: 'cubic-bezier(.45,.05,.2,1)',     // light passing: quick start, long soft finish
    glide: 'cubic-bezier(.6,0,.12,1)',       // slow in, long settle
    settle: 'cubic-bezier(.22,1,.36,1)',     // arrivals: fast then still, no overshoot
    away: 'cubic-bezier(.4,0,1,1)',          // leaving
    fly: 'cubic-bezier(.65,0,.3,1)'          // carried to the sidebar
  };
  var FULL_END = 3150, HOLD = { full: 380, short: 80 };
  // The stone's height is the cap height of the title face, so its table reads as the bar of the T.
  function setCap() {
    var cap = 0.7;
    try { var c = document.createElement('canvas').getContext('2d'); c.font = '400 200px "Instrument Sans", "IBM Plex Sans", sans-serif'; var m = c.measureText('E'); if (m.actualBoundingBoxAscent > 40) cap = m.actualBoundingBoxAscent / 200; } catch (e) { /* keep 0.7 */ }
    boot.style.setProperty('--cap', cap.toFixed(4));
  }
  setCap();

  var reaim = null, timer = 0, anims = [], gen = 0, isReady = false, first = !seen, running = false, handed = false, done = false, t0 = 0, listening = false;
  function add(el, kf, o) { var a = el.animate(kf, Object.assign({ fill: 'both' }, o)); anims.push(a); return a; }

  // Measured on the slot, which never moves: the stone at rest, as the T.
  function geometry() {
    var r = slot.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    var dW = r.width, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var S0 = Math.min(230, Math.max(110, vw * 0.2)) / dW;   // the opening stone: about a fifth of the screen's width
    var unit = dW / 800;                                     // screen px per unit of the stone's drawing at rest
    return { dx: vw / 2 - cx, dy: vh / 2 - cy, S0: S0, cx: cx, cy: cy, dW: dW, hair: 1.2 / (unit * S0) };
  }
  // Where the stone lands: the diamond in the sidebar lockup, when the sidebar is on screen.
  function target(g) {
    var sb = document.getElementById('sideBrand'); if (!sb) return null;
    var spots = [['img.cc-sym', 440 / 880, 290.48 / 580.96, 800 / 880]];
    for (var i = 0; i < spots.length; i++) {
      var el = sb.querySelector(spots[i][0]); if (!el) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.right <= 0 || r.left >= innerWidth || r.bottom <= 0) continue;
      // The stone's centre in the lockup art is its bounding-box centre (y 260.48 of 520.96 in the drawing).
      return { el: el, tx: r.left + r.width * spots[i][1] - g.cx, ty: r.top + r.height * spots[i][2] - g.cy, s: r.width * spots[i][3] / g.dW };
    }
    return null;
  }

  function entry(g) {
    qa('.lines').forEach(function (el) { el.setAttribute('stroke-width', g.hair.toFixed(2)); });
    var from = 'translate(' + g.dx.toFixed(1) + 'px,' + g.dy.toFixed(1) + 'px) ';
    // 1. Light draws the stone in the middle of the screen: outline, then the cut lines and the setting.
    add(dia, [{ transform: from + 'scale(' + (g.S0 * 0.94).toFixed(3) + ')', easing: 'cubic-bezier(.3,0,.25,1)' },
              { transform: from + 'scale(' + g.S0.toFixed(3) + ')', offset: 1600 / 2250, easing: EASE.glide },
              { transform: 'translate(0px,0px) scale(1)' }], { duration: 2250 });
    var lines = qa('.ln'), plan = [[100, 800], [380, 560], [460, 520], [500, 520], [540, 560], [580, 560], [640, 420], [700, 480]];
    lines.forEach(function (el, i) { var p = plan[i] || plan[plan.length - 1]; add(el, { strokeDashoffset: [1, 0] }, { delay: p[0], duration: p[1], easing: EASE.draw }); });
    // 2. A pass of light turns the drawing into the stone; the hairlines give way to the cut lines.
    add(q('.sw'), { transform: ['translateX(-1460px)', 'translateX(0px)'] }, { delay: 900, duration: 700, easing: EASE.light });
    add(q('.lines'), { opacity: [1, 0] }, { delay: 1000, duration: 560, easing: 'cubic-bezier(.4,0,.6,1)' });
    // 3. The stone glides down into its place as the T (1600 to 2250), and the rest of the word is written after it.
    chars.forEach(function (el, i) {
      add(el, { transform: ['translateY(.16em)', 'translateY(0)'], opacity: [0, 1] }, { delay: 1960 + i * 60, duration: 560, easing: EASE.settle });
    });
    // 4. The point arrives last: in the stone, then the full stop.
    add(q('.pt1'), { transform: ['scale(.4)', 'scale(1)'], opacity: [0, 1] }, { delay: 2560, duration: 460, easing: EASE.settle });
    add(fstop, { transform: ['scale(.4)', 'scale(1)'], opacity: [0, 1] }, { delay: 2660, duration: 460, easing: EASE.settle });
  }

  function handover(kind, H0) {
    if (handed) return 0; handed = true; reaim = null;
    var g = geometry(), t = kind === 'full' ? target(g) : null, end;
    var after = function (el, kf, o) { return add(el, kf, Object.assign({ fill: 'forwards' }, o)); };
    if (t) {   // the stone is carried to the sidebar, the rest of the lockup and the black lift away
      after(erm, { opacity: [1, 0], transform: ['translateX(0px)', 'translateX(-6px)'] }, { delay: H0, duration: 260, easing: EASE.away });
      var way = function (t) { return ['translate(0px,0px) scale(1)', 'translate(' + t.tx.toFixed(1) + 'px,' + t.ty.toFixed(1) + 'px) scale(' + t.s.toFixed(4) + ')']; };
      var fl = after(dia, { transform: way(t) }, { delay: H0, duration: 620, easing: EASE.fly });
      // Measured again just before take-off, so a window resized or a layout settled since the start is still met exactly.
      reaim = function () { var t2 = target(geometry()); if (t2 && t2.el === t.el) fl.effect.setKeyframes({ transform: way(t2) }); };
      after(bg, { opacity: [1, 0] }, { delay: H0 + 300, duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' });   // the black holds until the stone is nearly home
      after(dia, { opacity: [1, 0] }, { delay: H0 + 560, duration: 100, easing: 'linear' });
      add(t.el, { opacity: [0, 1] }, { delay: H0 + 560, duration: 100, easing: 'linear' });   // the real one takes over under it
      // The sidebar's own word is written as the stone arrives, so the mark ends where it began: the stone as the T.
      [].slice.call(document.querySelectorAll('#sideBrand .erm, #sideBrand .fs')).forEach(function (el, i) {
        if (el.getBoundingClientRect().width) add(el, { opacity: [0, 1], transform: ['translateX(-4px)', 'translateX(0px)'] }, { delay: H0 + 600 + i * 80, duration: 360, easing: EASE.settle });
      });
      end = H0 + 1060;
    } else if (kind === 'full') {   // no sidebar on screen: the lockup lifts and the screen opens
      after(lock, { opacity: [1, 0], transform: ['translateY(0px)', 'translateY(-10px)'] }, { delay: H0, duration: 340, easing: 'cubic-bezier(.3,0,.6,1)' });
      after(bg, { opacity: [1, 0] }, { delay: H0 + 140, duration: 440, easing: 'cubic-bezier(.4,0,.2,1)' });
      end = H0 + 580;
    } else {   // short and still versions: opacity only
      after(lock, { opacity: [1, 0] }, { delay: H0, duration: 260, easing: 'ease-out' });
      after(bg, { opacity: [1, 0] }, { delay: H0, duration: 300, easing: 'ease-out' });
      end = H0 + 300;
    }
    return end;
  }

  function run(kind) {
    stop();
    var my = ++gen; done = false; handed = false; running = true;
    boot.classList.remove('done', 'wait', 'm-full', 'm-short', 'm-still');
    boot.classList.add('run', 'm-' + kind);
    var g = geometry(), entryEnd = 0;
    if (kind === 'full') { entry(g); entryEnd = FULL_END; }
    var H0 = entryEnd + (kind === 'still' ? (first ? 800 : 80) : HOLD[kind]);
    var end = isReady ? handover(kind, H0) : 0;
    t0 = performance.now();
    run.kind = kind; run.H0 = H0; run.entryEnd = entryEnd;
    if (freezeAt !== null && kind === 'full') {
      anims.forEach(function (a) { a.pause(); a.currentTime = freezeAt; });
      if (reaim) timer = setTimeout(reaim, 300);
      if (isReady && freezeAt >= end) finish();
      else if (!isReady && freezeAt >= entryEnd) boot.classList.add('wait');
      return;
    }
    listen(true);
    if (reaim) timer = setTimeout(reaim, Math.max(0, H0 - 80));
    var settle = function () { if (my !== gen || done) return; if (handed) finish(); else waiting(); };
    Promise.all(anims.map(function (a) { return a.finished; })).then(settle, function () { /* cancelled */ });
    if (!anims.length) settle();
  }
  // The app did not open (no data files, or an error): keep the finished lockup and show the message under it.
  function waiting() { listen(false); boot.classList.add('wait'); }

  function finish() {
    if (done) return; done = true; running = false;
    listen(false); clearTimeout(timer);
    anims.forEach(function (a) { a.cancel(); }); anims = [];
    boot.classList.remove('run');
    boot.classList.add('done');
  }
  function stop() { clearTimeout(timer); anims.forEach(function (a) { a.cancel(); }); anims = []; listen(false); }

  // Any click, tap or key skips: to the app when it is ready, otherwise to the finished lockup and its message.
  function skip(e) {
    if (done || !running) return;
    if (e && e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); }
    listen(false);
    if (!isReady) { anims.forEach(function (a) { a.finish(); }); return; }
    var my = gen;
    anims.forEach(function (a) { a.pause(); });
    var fade = boot.animate({ opacity: [1, 0] }, { duration: 180, easing: 'ease-out' }), tm = 0;
    var end = function () { clearTimeout(tm); fade.cancel(); if (my === gen) finish(); };
    fade.finished.then(end, function () {});
    tm = setTimeout(end, 260);   // also when the page is not drawing frames (a background tab)
  }
  function listen(on) {
    if (on === listening) return; listening = on;
    var m = on ? 'addEventListener' : 'removeEventListener';
    window[m]('pointerdown', skip, true); window[m]('keydown', skip, true);
  }

  api.ready = function (o) {
    isReady = true; if (o && o.first === false && !forced) first = false;
    // Ready after the screen began (not the usual order): hand over at the planned moment, or now if that has passed.
    if (running && !handed && !done) {
      var end = handover(run.kind, Math.max(0, run.H0 - (performance.now() - t0))), my = gen;
      boot.classList.remove('wait'); listen(true);
      if (reaim) { clearTimeout(timer); timer = setTimeout(reaim, Math.max(0, run.H0 - (performance.now() - t0) - 80)); }
      Promise.all(anims.map(function (a) { return a.finished; })).then(function () { if (my === gen) finish(); }, function () {});
      return end;
    }
  };
  api.play = function () { if (freezeAt === null) run(reduced ? 'still' : 'full'); };
  api.skip = skip;

  // Begin once the page has run its scripts (the main thread is then free), with the title face loaded.
  function begin() {
    var go = function () { setCap(); requestAnimationFrame(function () { run(mode); }); };
    var f = document.fonts && document.fonts.load ? document.fonts.load('400 20px "Instrument Sans"') : null;
    var w = [f].filter(Boolean);
    if (w.length) Promise.race([Promise.all(w), new Promise(function (r) { setTimeout(r, 400); })]).then(go, go); else go();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
