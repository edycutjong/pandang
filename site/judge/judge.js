/* Pandang, the judge's page: behaviour. No dependencies; loaded with defer after attention.js.
   Everything here is an enhancement: with JS off, every number, frame and link is already in the HTML. */
(function () {
  "use strict";
  var doc = document;
  var root = doc.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return doc.getElementById(id); };
  var A = window.PandangAttention;
  var DWELL = A ? A.config.DWELL_S : 1.5;

  /* ------------------------------------------------------------------ the YouTube link (one constant) */
  // The demo's YouTube URL lives in ONE place: data-youtube="" on <figure id="demo"> in index.html.
  var demo = $("demo");
  var yt = demo ? (demo.getAttribute("data-youtube") || "").trim() : "";
  if (yt && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(yt)) {
    var ytl = $("yt-link");
    if (ytl) { ytl.href = yt; ytl.hidden = false; }
  }

  /* ------------------------------------------------------------------ hold to look (real preview frames) */
  (function lookCard() {
    var card = $("look-card"), stage = $("look-stage"), v = $("look-video"), btn = $("look-hold");
    var reset = $("look-reset"), status = $("look-status"), ring = $("look-ring"), tlabel = $("look-time");
    if (!card || !v || !btn) return;
    var LAND = 1.5; // the clip starts as listener 5's dwell ring leaves zero; contact lands 1.5 s in
    var state = "idle", raf = 0, label = btn.querySelector(".hold-label");
    var hover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (hover) status.textContent = "Rest the cursor on him, or press and hold, for 1.5 s. Let go early and nothing happens.";

    function paint(t) {
      var p = Math.max(0, Math.min(1, t / LAND));
      ring.style.strokeDashoffset = String(100 - p * 100);
      tlabel.textContent = (state === "landed" ? LAND : Math.min(t, LAND)).toFixed(1);
      btn.style.setProperty("--p", String(p));
    }
    function tick() {
      if (state !== "holding" && state !== "landed") return;
      var t = v.currentTime || 0;
      if (state === "holding" && t >= LAND) {
        state = "landed";
        card.classList.add("is-landed");
        label.textContent = "Contact landed";
        status.textContent = "Contact landed at 1.5 s: listener 5 warms and nods.";
        reset.hidden = false;
      }
      paint(t);
      if (!v.ended && !v.paused) raf = requestAnimationFrame(tick);
    }
    function start(e) {
      if (state !== "idle") return;
      if (e && e.cancelable && e.type !== "pointerenter") e.preventDefault();
      state = "holding";
      label.textContent = "Looking…";
      status.textContent = "Holding the view on listener 5…";
      try { v.currentTime = 0; } catch (err) { /* not loaded yet */ }
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () { state = "idle"; label.textContent = "Press and hold to look"; });
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }
    function release() {
      if (state !== "holding") return;
      var t = v.currentTime || 0;
      v.pause();
      try { v.currentTime = 0; } catch (err) { /* ignore */ }
      state = "idle";
      label.textContent = "Press and hold to look";
      status.textContent = "Let go at " + t.toFixed(1) + " s: a shorter glance does nothing. Hold for 1.5 s.";
      paint(0);
    }
    function lookAway() {
      v.pause();
      try { v.currentTime = 0; } catch (err) { /* ignore */ }
      state = "idle";
      card.classList.remove("is-landed");
      label.textContent = "Press and hold to look";
      status.textContent = "Back to the faded listener. Hold for 1.5 s.";
      reset.hidden = true;
      paint(0);
      btn.focus();
    }
    [stage, btn].forEach(function (el) {
      el.addEventListener("pointerdown", function (e) { if (e.button === 0) { start(e); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ } } });
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
    if (hover) {
      stage.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") start(e); });
      stage.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") release(); });
    }
    btn.addEventListener("keydown", function (e) {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); }
      else if (e.key === " " || e.key === "Enter") e.preventDefault();
    });
    btn.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); } });
    btn.addEventListener("blur", release);
    btn.addEventListener("click", function (e) { e.preventDefault(); });
    reset.addEventListener("click", lookAway);
    v.addEventListener("ended", function () { cancelAnimationFrame(raf); paint(LAND); });
    paint(0);
  })();

  /* ------------------------------------------------------------------ the 1.5 s rings on the four stops */
  (function stopRings() {
    var path = $("path");
    if (!path) return;
    var proto = path.querySelector(".ring-num svg");
    var stops = Array.prototype.slice.call(doc.querySelectorAll(".stop[data-stop]"));
    var mirrors = {};
    Array.prototype.forEach.call(path.querySelectorAll("li[data-stop]"), function (li) { mirrors[li.getAttribute("data-stop")] = li; });
    stops.forEach(function (sec) {
      var eb = sec.querySelector(".eyebrow");
      if (eb && proto) {
        var r = doc.createElement("span");
        r.className = "ring-num stop-ring";
        r.setAttribute("aria-hidden", "true");
        r.appendChild(proto.cloneNode(true));
        eb.insertBefore(r, eb.firstChild);
      }
    });
    if (!("IntersectionObserver" in window)) return;
    var timers = new Map();
    function land(sec) {
      var key = sec.getAttribute("data-stop");
      sec.classList.remove("dwell");
      sec.classList.add("landed");
      if (mirrors[key]) { mirrors[key].classList.remove("dwell"); mirrors[key].classList.add("landed"); }
    }
    var th = [];
    for (var i = 0; i <= 20; i++) th.push(i / 20);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var sec = en.target;
        if (sec.classList.contains("landed")) return;
        var vh = en.rootBounds ? en.rootBounds.height : window.innerHeight;
        var frac = en.intersectionRect.height / Math.max(1, Math.min(en.boundingClientRect.height, vh));
        var key = sec.getAttribute("data-stop");
        if (en.isIntersecting && frac >= 0.55) {
          if (!timers.has(sec)) {
            sec.classList.add("dwell");
            if (mirrors[key]) mirrors[key].classList.add("dwell");
            timers.set(sec, setTimeout(function () { timers.delete(sec); land(sec); }, reduce ? 0 : DWELL * 1000));
          }
        } else if (timers.has(sec)) { // looked away before 1.5 s: nothing lands
          clearTimeout(timers.get(sec));
          timers.delete(sec);
          sec.classList.remove("dwell");
          if (mirrors[key]) mirrors[key].classList.remove("dwell");
        }
      });
    }, { threshold: th });
    stops.forEach(function (s) { io.observe(s); });
  })();

  /* ------------------------------------------------------------------ receipts count up (final values are in the HTML) */
  (function countUp() {
    var band = $("receipts");
    var els = band ? band.querySelectorAll("[data-count]") : [];
    if (!els.length || reduce || !("IntersectionObserver" in window)) return;
    var done = false;
    var io = new IntersectionObserver(function (entries) {
      if (done || !entries.some(function (e) { return e.isIntersecting && e.intersectionRatio >= 0.3; })) return;
      done = true;
      io.disconnect();
      var t0 = performance.now(), dur = 1100;
      Array.prototype.forEach.call(els, function (el) { el.setAttribute("data-final", el.textContent); });
      (function frame(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        Array.prototype.forEach.call(els, function (el) {
          var to = parseFloat(el.getAttribute("data-count")), dec = parseInt(el.getAttribute("data-dec") || "0", 10);
          el.textContent = k >= 1 ? el.getAttribute("data-final") : (to * e).toFixed(dec);
        });
        if (k < 1) requestAnimationFrame(frame);
      })(t0);
    }, { threshold: [0, 0.3, 0.6] });
    io.observe(band);
  })();

  /* ------------------------------------------------------------------ demo chapters */
  (function chapters() {
    var v = $("demo-video");
    var btns = Array.prototype.slice.call(doc.querySelectorAll(".chapters button[data-t]"));
    if (!v || !btns.length) return;
    function mark() {
      var t = v.currentTime, on = null;
      btns.forEach(function (b) { if (t + 0.25 >= parseFloat(b.getAttribute("data-t"))) on = b; });
      btns.forEach(function (b) { b.classList.toggle("is-on", b === on && (t > 0 || !v.paused)); });
    }
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var t = parseFloat(b.getAttribute("data-t"));
        if (v.readyState < 1) {
          v.preload = "auto";
          v.addEventListener("loadedmetadata", function once() { v.removeEventListener("loadedmetadata", once); v.currentTime = t; }, { once: true });
          v.load();
        } else { v.currentTime = t; }
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
        mark();
      });
    });
    v.addEventListener("timeupdate", mark);
  })();

  /* ------------------------------------------------------------------ b-roll loop plays only while in view */
  (function broll() {
    var v = $("broll"), b = $("broll-btn");
    if (!v || !b) return;
    var userPaused = reduce, inView = false;
    function sync() {
      var want = inView && !userPaused;
      if (want && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      if (!want && !v.paused) v.pause();
      b.textContent = userPaused ? "Play loop" : "Pause loop";
      b.setAttribute("aria-pressed", userPaused ? "false" : "true");
    }
    b.addEventListener("click", function () { userPaused = !userPaused; if (!userPaused) inView = true; sync(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting && en[0].intersectionRatio >= 0.4; sync(); }, { threshold: [0, 0.4, 0.8] }).observe(v);
    }
    sync();
  })();

  /* ------------------------------------------------------------------ copy buttons */
  Array.prototype.forEach.call(doc.querySelectorAll(".copy[data-copy]"), function (b) {
    b.addEventListener("click", function () {
      var src = $(b.getAttribute("data-copy"));
      if (!src || !navigator.clipboard) return;
      navigator.clipboard.writeText(src.innerText.trim()).then(function () {
        b.textContent = "Copied";
        b.classList.add("done");
        setTimeout(function () { b.textContent = "Copy"; b.classList.remove("done"); }, 1800);
      });
    });
  });

  /* ------------------------------------------------------------------ the rules toy (top-down seat plan) */
  (function toy() {
    var svg = $("toy-svg");
    if (!svg || !A) return;
    var C = A.config, NS = "http://www.w3.org/2000/svg";
    var YOU = { x: 320, y: 380 }, R = 290, FOV_HALF = 16, VIEW_LEN = 340;
    var AFTER = [255, 184, 97], WARM_BODY = [255, 215, 168], OAT = [233, 211, 184], BEFORE = [191, 208, 242], SEAT = [92, 75, 64], SEAT_COLD = [70, 78, 98];
    var seatsG = $("toy-seats"), cone = $("toy-cone"), aimL = $("toy-aim"), btn = $("toy-btn"), tEl = $("toy-t");
    var cov = $("toy-cov"), meter = $("toy-meter"), verdict = $("toy-verdict"), vNum = $("toy-num"), vSub = $("toy-sub");
    cov.setAttribute("aria-live", "off");
    var live = doc.createElement("p");
    live.className = "vh";
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    svg.parentNode.appendChild(live);

    var model = new A.AttentionModel(C.SEATS);
    var phase = "idle", phaseAt = 0, yaw = 0, last = 0, raf = 0, aimed = null;
    var seats = [];
    function el(name, attrs, parent) {
      var n = doc.createElementNS(NS, name);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    }
    function bearing(i) { return -C.ARC_SPAN_DEG / 2 + (i * C.ARC_SPAN_DEG) / (C.SEATS - 1); }
    function polar(deg, r) { var a = deg * Math.PI / 180; return { x: YOU.x + r * Math.sin(a), y: YOU.y - r * Math.cos(a) }; }
    function mix(a, b, t) { return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")"; }

    // the arc of seats (2.5 m drawn as R px)
    var a0 = polar(bearing(0), R), a1 = polar(bearing(C.SEATS - 1), R);
    svg.querySelector(".toy-arc path").setAttribute("d", "M " + a0.x.toFixed(1) + " " + a0.y.toFixed(1) + " A " + R + " " + R + " 0 0 1 " + a1.x.toFixed(1) + " " + a1.y.toFixed(1));
    svg.querySelector(".toy-you circle").setAttribute("cy", YOU.y);

    for (var i = 0; i < C.SEATS; i++) {
      var b = bearing(i), p = polar(b, R);
      var g = el("g", { "class": "seat", transform: "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")" }, seatsG);
      var rot = el("g", { transform: "rotate(" + b + ")" }, g);
      var cushion = el("rect", { "class": "seat-cushion", x: -25, y: -18, width: 50, height: 38, rx: 8, fill: "#5C4B40" }, rot);
      var fig = el("g", { "class": "seat-fig" }, rot);
      var lap = el("rect", { x: -10, y: 1, width: 20, height: 15, rx: 4 }, fig);
      var body = el("ellipse", { cx: 0, cy: -6, rx: 17, ry: 8.5 }, fig);
      var head = el("circle", { cx: 0, cy: -6, r: 8, stroke: "#1C1310", "stroke-opacity": "0.55", "stroke-width": "2" }, fig);
      var track = el("circle", { "class": "seat-ring-track", r: 31 }, g);
      var ring = el("circle", { "class": "seat-ring", r: 31, pathLength: 100, "stroke-dasharray": "100 100", "stroke-dashoffset": 100, stroke: "#F7EDE0", transform: "rotate(-90)" }, g);
      var chime = el("circle", { "class": "seat-chime", r: 22 }, g);
      var lp = polar(b, R + 52);
      var label = el("text", { "class": "seat-label", x: (lp.x - p.x).toFixed(1), y: (lp.y - p.y + 4).toFixed(1), "text-anchor": "middle" }, g);
      seats.push({ g: g, cushion: cushion, fig: fig, lap: lap, body: body, head: head, ring: ring, track: track, chime: chime, label: label, b: b });
    }

    function drawView() {
      var l = polar(yaw - FOV_HALF, VIEW_LEN), r = polar(yaw + FOV_HALF, VIEW_LEN), c = polar(yaw, VIEW_LEN);
      cone.setAttribute("d", "M " + YOU.x + " " + YOU.y + " L " + l.x.toFixed(1) + " " + l.y.toFixed(1) + " A " + VIEW_LEN + " " + VIEW_LEN + " 0 0 1 " + r.x.toFixed(1) + " " + r.y.toFixed(1) + " Z");
      aimL.setAttribute("x2", c.x.toFixed(1));
      aimL.setAttribute("y2", c.y.toFixed(1));
    }
    function resolveAim() { // AimResolver in 2D: the nearest listener within CONE_DEG of the view centre, yaw only
      var best = null, bd = Infinity;
      for (var i = 0; i < seats.length; i++) {
        var d = Math.abs(yaw - seats[i].b);
        if (d <= C.CONE_DEG && d < bd) { bd = d; best = i; }
      }
      return best;
    }
    function render() {
      drawView();
      for (var i = 0; i < seats.length; i++) {
        var s = seats[i];
        if (phase === "idle") {
          s.fig.setAttribute("opacity", "0");
          s.cushion.setAttribute("fill", mix(SEAT, SEAT, 0));
          s.cushion.setAttribute("opacity", "0.55");
          s.ring.setAttribute("stroke-dashoffset", "100");
          s.track.setAttribute("opacity", "0");
          s.label.textContent = "";
          continue;
        }
        var contacted = model.contacted(i), fade = model.fade(i), st = model.state(i);
        var op = (contacted ? 1 : 0.95) + (C.FADED_OPACITY - (contacted ? 1 : 0.95)) * fade;
        var head = contacted ? mix(AFTER, BEFORE, fade) : mix(OAT, BEFORE, fade);
        var body = contacted ? mix(WARM_BODY, BEFORE, fade) : mix(OAT, BEFORE, fade);
        if (phase === "debrief") {
          var gl = model.glow(i);
          head = mix(BEFORE, AFTER, gl);
          body = mix(BEFORE, WARM_BODY, gl);
          op = 0.3 + 0.7 * gl;
          s.label.textContent = gl.toFixed(2);
        } else {
          s.label.textContent = st;
        }
        s.fig.setAttribute("opacity", op.toFixed(3));
        s.head.setAttribute("fill", head);
        s.body.setAttribute("fill", body);
        s.lap.setAttribute("fill", body);
        s.cushion.setAttribute("fill", mix(SEAT, SEAT_COLD, phase === "debrief" ? 0 : fade));
        s.cushion.setAttribute("opacity", (0.95 - 0.35 * (phase === "debrief" ? 0 : fade)).toFixed(3));
        var pr = phase === "running" ? model.dwellProgress(i) : 0;
        s.track.setAttribute("opacity", phase === "running" && model.dwellTarget() === i ? "1" : "0");
        s.ring.setAttribute("stroke-dashoffset", (100 - pr * 100).toFixed(2));
        s.ring.setAttribute("stroke", pr >= 1 ? "#FFB861" : "#F7EDE0");
        s.label.setAttribute("fill", st === "warm" && phase === "running" ? "#FFB861" : "#B5A595");
      }
      if (phase !== "idle") {
        var c = model.coverage();
        meter.style.transform = "scaleX(" + Math.min(1, c).toFixed(4) + ")";
        cov.innerHTML = (phase === "debrief" ? "coverage " : "coverage so far ") + "<b>" + A.formatCoverage(c) + "</b>";
        tEl.textContent = model.runSeconds().toFixed(1);
      }
    }
    function nod(i) { var g = seats[i].g; g.classList.remove("nodding"); void g.getBBox(); g.classList.add("nodding"); setTimeout(function () { g.classList.remove("nodding"); }, 700); }
    function ping(i) { var c = seats[i].chime; c.classList.remove("ping"); void c.getBBox(); c.classList.add("ping"); }
    function loop(now) {
      if (phase !== "running") return;
      var dt = (now - last) / 1000;
      last = now;
      aimed = resolveAim();
      var res = model.step(dt, aimed);
      res.landed.forEach(nod);
      res.chimed.forEach(ping);
      render();
      raf = requestAnimationFrame(loop);
    }
    function setPhase(p) {
      phase = p;
      phaseAt = performance.now();
      verdict.classList.remove("pass");
      vNum.textContent = "";
      vSub.textContent = "";
      if (p === "running") {
        model.reset(0);
        btn.textContent = "End";
        live.textContent = "Run started. Six listeners are seated. Hold your view on one for 1.5 seconds.";
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      } else if (p === "debrief") {
        cancelAnimationFrame(raf);
        var d = model.debrief();
        btn.textContent = "Rehearse again";
        vNum.textContent = A.formatCoverage(d.coverage);
        vSub.textContent = d.pass ? "pass · applause" : "below 70 % · dim seats pulse";
        if (d.pass) verdict.classList.add("pass");
        else d.dim.forEach(function (dim, i) { if (dim) { var g = seats[i].g; g.classList.remove("pulse"); void g.getBBox(); g.classList.add("pulse"); } });
        live.textContent = "Run ended after " + d.T.toFixed(1) + " seconds. Coverage " + A.formatCoverage(d.coverage) + (d.pass ? ", a pass." : ", below the 70 percent pass.");
      }
      render();
    }
    btn.addEventListener("click", function () {
      if (phase !== "idle" && performance.now() - phaseAt < 1000) return; // MIN_PHASE_S: a double click never ends a run at 0 %
      if (phase === "idle" || phase === "debrief") setPhase("running");
      else setPhase("debrief");
    });

    // turning the head: pointer, horizontal drag, or the arrow keys
    function fromPointer(e) {
      var r = svg.getBoundingClientRect();
      var x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 410 / r.height;
      var dx = x - YOU.x, dy = YOU.y - y;
      if (dy < 4) dy = 4;
      yaw = Math.max(-80, Math.min(80, Math.atan2(dx, dy) * 180 / Math.PI));
      if (phase !== "running") render();
    }
    svg.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || e.buttons) fromPointer(e); });
    svg.addEventListener("pointerdown", fromPointer);
    svg.addEventListener("keydown", function (e) {
      var k = e.key, step = e.shiftKey ? 12 : 4;
      if (k === "ArrowLeft") yaw = Math.max(-80, yaw - step);
      else if (k === "ArrowRight") yaw = Math.min(80, yaw + step);
      else if (k === "Home") yaw = 0;
      else if (/^[1-6]$/.test(k)) yaw = seats[parseInt(k, 10) - 1].b;
      else if (k === "Enter" || k === " ") { btn.click(); }
      else return;
      e.preventDefault();
      if (phase !== "running") render();
    });
    render();
  })();

  /* ------------------------------------------------------------------ replay the reference fixtures in this browser */
  (function replay() {
    var btn = $("replay-btn"), out = $("replay-out"), sum = $("replay-sum");
    if (!btn || !A) return;
    function f4(x) { return (Math.round(x * 10000) / 10000).toFixed(4); }
    function same(a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }
    function span(cls, text) { var s = doc.createElement("span"); if (cls) s.className = cls; s.textContent = text; return s; }
    btn.addEventListener("click", function () {
      btn.disabled = true;
      btn.textContent = "Running…";
      out.hidden = false;
      out.textContent = "";
      sum.textContent = "";
      Promise.all([
        fetch("/judge/fixtures.json").then(function (r) { if (!r.ok) throw new Error("fixtures " + r.status); return r.json(); }),
        fetch("/judge/fixtures-log.json").then(function (r) { if (!r.ok) throw new Error("log " + r.status); return r.json(); })
      ]).then(function (res) {
        var F = res[0], LOG = res[1], P = F.params, C = A.config;
        var rows = [], within = 0, identical = 0, n = 0;
        var paramsOk = P.N === C.SEATS && P.DWELL === C.DWELL_S && P.COOL_START === C.COOL_START_S && P.FADE_END === C.FADE_END_S && P.GRACE === C.GRACE_S && P.PASS === C.PASS;
        rows.push({ ok: paramsOk, text: "model_reference " + (paramsOk ? "OK  " : "FAIL") + " fixture params match the page's constants | N=" + P.N + " dwell=" + P.DWELL + " cool=" + P.COOL_START + " fade=" + P.FADE_END + " grace=" + P.GRACE + " pass=" + P.PASS });
        var all = {};
        Object.keys(F.scenarios).forEach(function (k) { all[k] = F.scenarios[k]; });
        Object.keys(F.live).forEach(function (k) { all[k] = F.live[k]; });
        var t0 = performance.now();
        Object.keys(all).forEach(function (name, idx) {
          var fx = all[name], r = A.replay(fx, P.DT, P.N), dc = Math.abs(r.coverage - fx.coverage);
          var ok = dc <= 0.001 && same(r.nods, fx.nods) && same(r.chimes, fx.chimes) && r.pass === fx.pass;
          var tail = " nods=" + r.nods.join(",") + " chimes=" + r.chimes.join(",") + " pass=" + r.pass;
          var asTs = "model_reference OK   " + name + " | coverage ts=" + f4(r.coverage) + " ref=" + f4(fx.coverage) + " |d|=" + f4(dc) + tail;
          var logged = LOG.lines[idx];
          var match = !!logged && logged.text === asTs;
          n++; if (ok) within++; if (match) identical++;
          rows.push({ ok: ok, match: match, line: logged ? logged.line : null, text: "model_reference " + (ok ? "OK  " : "FAIL") + " " + name + " | coverage js=" + f4(r.coverage) + " ref=" + f4(fx.coverage) + " |d|=" + f4(dc) + tail });
        });
        var fmt = [[0.6999, "69%"], [0.7, "70%"], [0, "0%"], [1, "100%"]], fmtOk = 0;
        fmt.forEach(function (c) { var got = A.formatCoverage(c[0]), ok = got === c[1]; if (ok) fmtOk++; rows.push({ ok: ok, text: "model_reference " + (ok ? "OK  " : "FAIL") + " formatCoverage " + c[0] + " | got " + got + " want " + c[1] }); });
        var ms = performance.now() - t0, total = rows.length, passed = rows.filter(function (r) { return r.ok; }).length;
        var k = 0;
        (function next() {
          if (k < rows.length) {
            var r = rows[k++];
            var line = doc.createElement("span");
            line.appendChild(span(r.ok ? "ok" : "bad", r.text));
            if (r.line) line.appendChild(span("dim", r.match ? "   same as log line " + r.line : "   differs from the log"));
            line.appendChild(doc.createTextNode("\n"));
            out.appendChild(line);
            out.scrollTop = out.scrollHeight;
            if (reduce) next(); else setTimeout(next, 45);
            return;
          }
          out.appendChild(span("dim", "model_reference summary " + passed + "/" + total + "   (" + ms.toFixed(0) + " ms in this browser)\n"));
          sum.innerHTML = "";
          sum.appendChild(doc.createTextNode("In your browser: "));
          var b1 = doc.createElement("b"); b1.textContent = within + "/" + n; sum.appendChild(b1);
          sum.appendChild(doc.createTextNode(" timelines within 0.001 of the Python reference, "));
          var b2 = doc.createElement("b"); b2.textContent = identical + "/" + n; sum.appendChild(b2);
          sum.appendChild(doc.createTextNode(" lines identical to the TypeScript run in " + LOG.source + ", " + fmtOk + "/4 number formats."));
          btn.disabled = false;
          btn.textContent = "Run again";
        })();
      }).catch(function (err) {
        out.textContent = "Could not load the fixtures: " + err.message;
        btn.disabled = false;
        btn.textContent = "Run the 16 fixtures";
      });
    });
  })();
})();
