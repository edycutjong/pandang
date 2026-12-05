/* Pandang attention rules, in the browser.
   A JavaScript copy of Assets/Scripts/AttentionModel.ts (the TypeScript with its types removed, same arithmetic,
   same order of operations) and the timing constants of Assets/Scripts/PandangConfig.ts.
   The Lens itself runs the TypeScript; this copy exists so the rules can be tried and checked on this page.
   Also loadable under Node (module.exports) to replay the repository's reference fixtures. */
(function (root) {
  "use strict";

  // PandangConfig.ts
  var DWELL_S = 1.5;       // a look this long on one listener lands contact
  var GRACE_S = 0.2;       // a gap shorter than this keeps the dwell
  var COOL_START_S = 8;    // warmth starts to drop this long after the last contact
  var FADE_END_S = 15;     // fully faded (and one chime) this long after the last contact
  var FADED_OPACITY = 0.3; // a faded listener stays findable at this opacity
  var PASS = 0.7;          // coverage at or above this is a pass
  var CONE_DEG = 10;       // the view centre must be within this angle of a figure to aim at it
  var SEATS = 6;
  var ARC_SPAN_DEG = 120;
  var ARC_RADIUS_CM = 250;

  function formatCoverage(coverage) {
    var c = isFinite(coverage) ? Math.max(0, coverage) : 0;
    return Math.floor(c * 100 + 1e-9) + "%";
  }

  function warmthAtAge(age) {
    if (age < COOL_START_S) return 1;
    if (age >= FADE_END_S) return 0;
    return 1 - (age - COOL_START_S) / (FADE_END_S - COOL_START_S);
  }

  function warmthIntegral(age) {
    if (age <= 0) return 0;
    if (age < COOL_START_S) return age;
    var span = FADE_END_S - COOL_START_S;
    var a = Math.min(age, FADE_END_S) - COOL_START_S;
    return COOL_START_S + a - (a * a) / (2 * span);
  }

  function AttentionModel(n) {
    this.n = n === undefined ? SEATS : n;
    this.reset(0);
  }

  AttentionModel.prototype.reset = function (nowS) {
    this.startS = nowS;
    this.nowS = nowS;
    this.lastContact = [];
    this.glowInt = [];
    this.nodCount = [];
    this.chimeCount = [];
    this.chimeArmed = [];
    for (var i = 0; i < this.n; i++) {
      this.lastContact.push(null);
      this.glowInt.push(0);
      this.nodCount.push(0);
      this.chimeCount.push(0);
      this.chimeArmed.push(true);
    }
    this.dwellIdx = null;
    this.dwellS = 0;
    this.gapS = 0;
    this.landedThisAim = false;
  };

  AttentionModel.prototype.step = function (dtS, aimed) {
    var dt = isFinite(dtS) && dtS > 0 ? dtS : 0;
    var res = { landed: [], chimed: [] };
    var prevNow = this.nowS;
    this.nowS = prevNow + dt;
    var i;

    // 1. integrate warmth exactly over [prevNow, now] using the contact time held during the step
    for (i = 0; i < this.n; i++) {
      var lc = this.lastContact[i];
      if (lc === null) continue;
      var a0 = prevNow - lc;
      this.glowInt[i] += warmthIntegral(a0 + dt) - warmthIntegral(a0);
    }

    // 2. dwell, grace, landing
    if (aimed !== null && aimed !== undefined && aimed >= 0 && aimed < this.n) {
      if (aimed === this.dwellIdx) {
        this.dwellS += dt;
      } else {
        this.dwellIdx = aimed;
        this.dwellS = 0;
        this.landedThisAim = false;
      }
      this.gapS = 0;
      if (!this.landedThisAim && this.dwellS >= DWELL_S) {
        this.landedThisAim = true;
        var landedAt = this.nowS - (this.dwellS - DWELL_S);
        var oldLc = this.lastContact[aimed];
        if (oldLc !== null) this.glowInt[aimed] -= warmthIntegral(this.nowS - oldLc) - warmthIntegral(landedAt - oldLc);
        this.lastContact[aimed] = landedAt;
        this.glowInt[aimed] += warmthIntegral(this.nowS - landedAt);
        this.nodCount[aimed]++;
        this.chimeArmed[aimed] = true;
        res.landed.push(aimed);
      } else if (this.landedThisAim) {
        this.lastContact[aimed] = this.nowS;
      }
    } else if (this.dwellIdx !== null) {
      this.gapS += dt;
      if (this.gapS >= GRACE_S) {
        this.dwellIdx = null;
        this.dwellS = 0;
        this.gapS = 0;
        this.landedThisAim = false;
      }
    }

    // 3. fade chimes: one per entry into faded, re-armed only by a landed contact
    for (i = 0; i < this.n; i++) {
      if (this.chimeArmed[i] && this.age(i) >= FADE_END_S) {
        this.chimeArmed[i] = false;
        this.chimeCount[i]++;
        res.chimed.push(i);
      }
    }
    return res;
  };

  AttentionModel.prototype.age = function (i) {
    var lc = this.lastContact[i];
    return this.nowS - (lc === null ? this.startS : lc);
  };
  AttentionModel.prototype.contacted = function (i) { return this.lastContact[i] !== null; };
  AttentionModel.prototype.state = function (i) {
    var age = this.age(i);
    if (age >= FADE_END_S) return "faded";
    if (age >= COOL_START_S) return "cooling";
    return this.contacted(i) ? "warm" : "waiting";
  };
  AttentionModel.prototype.fade = function (i) {
    var age = this.age(i);
    if (age <= COOL_START_S) return 0;
    return Math.min(1, (age - COOL_START_S) / (FADE_END_S - COOL_START_S));
  };
  AttentionModel.prototype.warmth = function (i) {
    return this.contacted(i) ? warmthAtAge(this.age(i)) : 0;
  };
  AttentionModel.prototype.runSeconds = function () { return this.nowS - this.startS; };
  AttentionModel.prototype.glow = function (i) {
    var T = this.runSeconds();
    if (!(T > 0)) return 0;
    return Math.max(0, Math.min(1, this.glowInt[i] / T));
  };
  AttentionModel.prototype.coverage = function () {
    if (this.n === 0) return 0;
    var s = 0;
    for (var i = 0; i < this.n; i++) s += this.glow(i);
    return s / this.n;
  };
  AttentionModel.prototype.nods = function (i) { return this.nodCount[i]; };
  AttentionModel.prototype.chimes = function (i) { return this.chimeCount[i]; };
  AttentionModel.prototype.dwellTarget = function () { return this.dwellIdx; };
  AttentionModel.prototype.dwellProgress = function (i) {
    if (this.dwellIdx !== i) return 0;
    if (this.landedThisAim) return 1;
    return Math.max(0, Math.min(1, this.dwellS / DWELL_S));
  };
  AttentionModel.prototype.debrief = function () {
    var T = this.runSeconds();
    var glow = [];
    var dim = [];
    for (var i = 0; i < this.n; i++) {
      var g = this.glow(i);
      glow.push(g);
      dim.push(g < PASS);
    }
    var coverage = this.coverage();
    return { T: T > 0 ? T : 0, glow: glow, coverage: coverage, pass: coverage >= PASS, dim: dim };
  };

  /* Replay one reference timeline at the reference's fixed step: the loop of Assets/Tests/PureChecks.ts replay(). */
  function replay(fx, dt, n) {
    var m = new AttentionModel(n);
    m.reset(0);
    var steps = Math.round(fx.T / dt);
    var seg = 0;
    for (var k = 0; k < steps; k++) {
      var t = k * dt;
      while (seg < fx.timeline.length && fx.timeline[seg][1] <= t) seg++;
      var cur = fx.timeline[seg];
      var aimed = cur && cur[0] <= t && t < cur[1] ? cur[2] : null;
      m.step(dt, aimed);
    }
    var d = m.debrief();
    var nods = [];
    var chimes = [];
    for (var i = 0; i < m.n; i++) {
      nods.push(m.nods(i));
      chimes.push(m.chimes(i));
    }
    return { coverage: d.coverage, glow: d.glow, nods: nods, chimes: chimes, pass: d.pass };
  }

  var api = {
    AttentionModel: AttentionModel,
    replay: replay,
    formatCoverage: formatCoverage,
    warmthAtAge: warmthAtAge,
    warmthIntegral: warmthIntegral,
    config: {
      DWELL_S: DWELL_S, GRACE_S: GRACE_S, COOL_START_S: COOL_START_S, FADE_END_S: FADE_END_S,
      FADED_OPACITY: FADED_OPACITY, PASS: PASS, CONE_DEG: CONE_DEG, SEATS: SEATS,
      ARC_SPAN_DEG: ARC_SPAN_DEG, ARC_RADIUS_CM: ARC_RADIUS_CM
    }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PandangAttention = api;
})(this);
