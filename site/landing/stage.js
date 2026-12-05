// Pandang web stage: a drawing of the Lens's six listeners that runs the Lens's own attention rules.
// The rules are Assets/Scripts/AttentionModel.ts + PandangConfig.ts, compiled by tsc into ./lens/ (not hand-copied).
// Everything visual here (colours, nod, slump, ring, reveal, pulse, cheer) follows ListenerView.ts's constants,
// drawn in 2D: this is an illustration of the mechanic for a web page, not the Lens.
import {AttentionModel, formatCoverage} from "./lens/AttentionModel.js"
import * as C from "./lens/PandangConfig.js"

const NS = "http://www.w3.org/2000/svg"
const RAD = Math.PI / 180
export const VIEW = {w: 1000, h: 700}
// projection: the arc seen from behind and above the presenter (a balcony view, so the arc reads as an arc);
// CAM_H_CM is the camera height, HORIZON the screen row of the horizon. Seat geometry is PandangConfig's.
const F = 1300, BACK_CM = 550, CAM_H_CM = 357, HORIZON = -41, CX = 500, WALL_Z_CM = 400

export const RECORDED = {
  // build/evidence/demo-takes-2026-11-29.log, "mark debrief" lines (glow per seat, seat 0 = leftmost)
  take1: {glow: [0.448, 0.615, 0.713, 0.0, 0.0, 0.587], coverage: 0.394, pass: false, T: 28.633},
  take2: {glow: [0.907, 0.886, 0.864, 0.849, 0.832, 0.812], coverage: 0.858, pass: true, T: 90.336}
}

const hex = (h) => C.rgb(h).map((v) => v * 255)
const COL = {
  waiting: hex(C.WAITING_INK), before: hex(C.BEFORE), warmBody: hex(C.WARM_BODY), after: hex(C.AFTER),
  seat: hex(C.SEAT), seatCold: hex(C.SEAT_COLD), ink: hex(C.INK)
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(" ")})`
const clamp01 = (x) => Math.max(0, Math.min(1, x))
const easeOutBack = (t) => { const c = C.NOD_OVERSHOOT, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }

// ---- geometry -------------------------------------------------------------------------------------------------
export function pose(i) {
  const b = C.bearingsDeg()[i] * RAD
  const x = C.ARC_RADIUS_CM * Math.sin(b), zf = C.ARC_RADIUS_CM * Math.cos(b)
  const d = BACK_CM + zf, s = F / d
  // the listener faces the presenter; we see it turned by the angle between "to presenter" and "to camera"
  const ux = -x, uz = zf, vx = -x, vz = d
  const turn = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz))
  return {X: CX + (F * x) / d, Y: HORIZON + (F * (CAM_H_CM - C.SEAT_H_CM)) / d, s, d, turn, bearing: C.bearingsDeg()[i]}
}
const P = (pts) => pts.join(" ")
const LIGHT = [-0.55, -0.83]
function shadeOf(cx, cy, ox, oy, bias = 0) {
  const dx = cx - ox, dy = cy - oy, L = Math.hypot(dx, dy) || 1
  const dot = (dx * LIGHT[0] + dy * LIGHT[1]) / L + bias
  return dot > 0.3 ? 3 : dot > -0.25 ? 2 : 1
}
function headFacets(hv) {
  // a low-poly ball like the Lens's head: nine outer points, an inner triangle, shaded by each facet's sphere normal
  const R = 12.5 * hv, cy = -68, P = [], Q = []
  for (let k = 0; k < 9; k++) { const a = (-82 + 40 * k) * RAD, r = R * (k % 2 ? 0.965 : 1); P.push([r * Math.cos(a), cy + r * Math.sin(a)]) }
  for (const deg of [-118, 2, 122]) { const a = deg * RAD; Q.push([0.5 * R * Math.cos(a), cy + 0.5 * R * Math.sin(a)]) }
  const near = (deg) => [-118, 2, 122].map((q, j) => [Math.abs(((deg - q + 540) % 360) - 180), j]).sort((x, y) => x[0] - y[0])[0][1]
  const tris = [[Q[0], Q[1], Q[2]]], own = []
  for (let k = 0; k < 9; k++) { own[k] = near(-82 + 40 * k + 20); tris.push([P[k], P[(k + 1) % 9], Q[own[k]]]) }
  for (let k = 0; k < 9; k++) { const prev = own[(k + 8) % 9]; if (prev !== own[k]) tris.push([P[k], Q[prev], Q[own[k]]]) }
  const L = [-0.42, -0.58, 0.70], n = Math.hypot(...L)
  return tris.map((t) => {
    const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 / R, my = (t[0][1] + t[1][1] + t[2][1] - 3 * cy) / 3 / R
    const z = Math.sqrt(Math.max(0, 1 - mx * mx - my * my)), dot = (mx * L[0] + my * L[1] + z * L[2]) / n
    return {d: "M" + t.map((v) => v[0].toFixed(2) + " " + v[1].toFixed(2)).join("L") + "Z", sh: dot > 0.78 ? 3 : dot > 0.5 ? 2 : 1}
  })
}
function gemFacets() {
  const r = 6.5, cy = -34, out = [], sh = [3, 3, 2, 1, 1, 2]
  for (let k = 0; k < 6; k++) {
    const a1 = (-90 + 60 * k) * RAD, a2 = (-30 + 60 * k) * RAD
    out.push({d: `M0 ${cy}L${(r * Math.cos(a1)).toFixed(2)} ${(cy + r * Math.sin(a1)).toFixed(2)}L${(r * Math.cos(a2)).toFixed(2)} ${(cy + r * Math.sin(a2)).toFixed(2)}Z`, sh: sh[k]})
  }
  return out
}

function poly(cls, pts) { return `<polygon class="${cls}" points="${P(pts)}"/>` }
function listenerMarkup(i) {
  const v = C.seatVariation(i), sw = v.shoulder
  const seat = [
    poly("s3", [-27, -9, 27, -9, 30, 0, -30, 0]), poly("s2", [-30, 0, 30, 0, 30, 45, -30, 45]),
    poly("s1", [-30, 0, -26, 3, -26, 45, -30, 45]), poly("s1", [30, 0, 26, 3, 26, 45, 30, 45]),
    poly("s3", [-30, 0, 30, 0, 26, 3, -26, 3])
  ].join("")
  const lap = [
    poly("b3", [-16, -9, -2, -9, -2, 1, -17, 1]), poly("b2", [2, -9, 16, -9, 17, 1, 2, 1]),
    poly("b2", [-17, 1, -2, 1, -3, 6, -16, 6]), poly("b1", [2, 1, 17, 1, 16, 6, 3, 6]),
    poly("b2", [-15, 6, -4, 6, -4.5, 40, -14, 40]), poly("b1", [4, 6, 15, 6, 14, 40, 4.5, 40]),
    poly("b3", [-15.5, 40, -3, 40, -2, 45, -17, 45]), poly("b2", [3, 40, 15.5, 40, 17, 45, 2, 45])
  ].join("")
  const S = (x) => +(x * sw).toFixed(2)
  const torso = [
    poly("b2", [S(-19), -49, S(-9), -51, -8, -6, -15, -6]), poly("b1", [S(19), -49, S(9), -51, 8, -6, 15, -6]),
    poly("b3", [S(-9), -51, S(9), -51, 8, -28, -8, -28]), poly("b2", [-8, -28, 8, -28, 8, -6, -8, -6]),
    poly("b3", [S(-19), -49, -7, -55, 7, -55, S(19), -49, S(9), -51, S(-9), -51]),
    poly("b1", [-4.5, -57, 4.5, -57, 4, -52, -4, -52]),
    poly("b1", [S(-25), -47, S(-19), -49, S(-17), -23, S(-24), -21]), poly("b2", [S(-24), -21, S(-17), -23, -9, -9, -15, -5]),
    poly("b3", [-15, -5, -9, -9, -5, -5, -9, -1]),
    poly("b1", [S(25), -47, S(19), -49, S(17), -23, S(24), -21]), poly("b1", [S(24), -21, S(17), -23, 9, -9, 15, -5]),
    poly("b2", [15, -5, 9, -9, 5, -5, 9, -1])
  ].join("")
  const gem = gemFacets().map((f) => `<path class="g${f.sh}" d="${f.d}"/>`).join("")
  const head = headFacets(v.head).map((f) => `<path class="h${f.sh}" d="${f.d}"/>`).join("")
  const rimR = (C.RIM_OUTER_CM + C.RIM_INNER_CM) / 2, rimW = C.RIM_OUTER_CM - C.RIM_INNER_CM, rimY = -C.RIM_CENTER_Y_CM
  return `<g class="seat">${seat}</g>` +
    `<g class="fig"><g class="lap">${lap}</g><g class="torso">${torso}<circle class="bloom" cx="0" cy="-34" r="24"/><g class="gem">${gem}</g></g>` +
    `<g class="head">${head}</g></g>` +
    `<g class="rim" transform="translate(0 ${rimY})"><circle class="track" r="${rimR}" stroke-width="${rimW}"/>` +
    `<circle class="fill" r="${rimR}" stroke-width="${rimW}" pathLength="100" transform="rotate(-90)"/>` +
    `<circle class="burst" r="${rimR}" stroke-width="${rimW}"/></g>` +
    `<circle class="ripple" r="40" transform="translate(0 45) scale(1 0.32)"/>`
}

function floorArc() {
  let d = ""
  for (let a = -68; a <= 68; a += 4) {
    const b = a * RAD, x = C.ARC_RADIUS_CM * Math.sin(b), zf = C.ARC_RADIUS_CM * Math.cos(b), dd = BACK_CM + zf
    d += (a === -68 ? "M" : "L") + (CX + (F * x) / dd).toFixed(1) + " " + (HORIZON + (F * CAM_H_CM) / dd).toFixed(1)
  }
  return d
}

/** Build the stage SVG (static markup; state is applied by setLook / the Stage class). */
export function lookStyle(o) {
  return `--body:${css(o.body)};--head:${css(o.head)};--gem:${css(o.gem)};--fig-a:${o.alpha.toFixed(3)};--seat:${css(o.seat)};` +
    `--seat-a:${o.seatA.toFixed(3)};--bloom:${o.bloom.toFixed(3)};--ring:0;--ring-on:0`
}

/** Stylesheet rules that paint a recorded debrief before any script runs (the CSP allows no style attributes). */
export function recordedCss(id, rec) {
  return rec.glow.map((g, i) => `#${id} .lsn[data-i="${i}"] { ${lookStyle(debriefLook(g, g === 0 ? 1 : 0))} }`).join("\n")
}

export function stageMarkup({id = "stage", label = "", rec = null} = {}) {
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => pose(b).d - pose(a).d)
  const you = {x: CX, y: VIEW.h - 22}
  const wallY = HORIZON + (F * CAM_H_CM) / (BACK_CM + WALL_Z_CM)
  let boards = ""
  for (let dd = BACK_CM + WALL_Z_CM - 70; dd > 520; dd -= 62) {
    const y = HORIZON + (F * CAM_H_CM) / dd
    if (y < VIEW.h) boards += `<line x1="0" x2="${VIEW.w}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>`
  }
  const ls = order.map((i) => {
    const p = pose(i)
    return `<g class="lsn" data-i="${i}" transform="translate(${p.X.toFixed(1)} ${p.Y.toFixed(1)}) scale(${(p.s * p.turn).toFixed(4)} ${p.s.toFixed(4)})">` +
      `<ellipse class="pool" cx="0" cy="47" rx="64" ry="15" fill="url(#${id}-pool)"/><ellipse class="shadow" cx="0" cy="46" rx="40" ry="8"/>` +
      listenerMarkup(i).replace('<circle class="bloom"', `<circle class="bloom" fill="url(#${id}-chest)"`) +
      `<rect class="hit" x="-34" y="-104" width="68" height="152" rx="14" tabindex="${i === 0 ? 0 : -1}" role="button" ` +
      `aria-label="Listener ${i + 1} of 6, ${C.bearingsDeg()[i]} degrees"/></g>`
  }).join("")
  return `<svg class="stage-svg" id="${id}" data-phase="${rec ? "recorded" : "idle"}" viewBox="0 0 ${VIEW.w} ${VIEW.h}" role="group" aria-label="${label}">` +
    `<defs><radialGradient id="${id}-bulb" cx="50%" cy="0%" r="70%"><stop offset="0" stop-color="#FFB861" stop-opacity=".30"/>` +
    `<stop offset=".45" stop-color="#FFB861" stop-opacity=".07"/><stop offset="1" stop-color="#FFB861" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${id}-pool"><stop offset="0" stop-color="#FFB861" stop-opacity=".55"/><stop offset="1" stop-color="#FFB861" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${id}-chest"><stop offset="0" stop-color="#FFB861" stop-opacity=".9"/><stop offset=".5" stop-color="#FFB861" stop-opacity=".28"/>` +
    `<stop offset="1" stop-color="#FFB861" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}-cone" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#F7EDE0" stop-opacity=".16"/>` +
    `<stop offset="1" stop-color="#F7EDE0" stop-opacity="0"/></linearGradient></defs>` +
    `<rect class="bulbglow" x="0" y="0" width="${VIEW.w}" height="${VIEW.h}" fill="url(#${id}-bulb)"/>` +
    `<rect class="wall" x="0" y="0" width="${VIEW.w}" height="${wallY.toFixed(1)}"/><line class="skirting" x1="0" x2="${VIEW.w}" y1="${wallY.toFixed(1)}" y2="${wallY.toFixed(1)}"/>` +
    `<g class="boards">${boards}</g><path class="arcline" d="${floorArc()}"/>` +
    `<path class="cone" d="M${you.x} ${you.y}Z" fill="url(#${id}-cone)"/>` +
    `<text class="num${rec && rec.pass ? " pass" : ""}" x="${CX}" y="262" text-anchor="middle">${rec ? formatCoverage(rec.coverage) : ""}</text>` +
    `<g class="arc">${ls}</g>` +
    `<g class="you" transform="translate(${you.x} ${you.y})"><circle r="7"/><text y="-14" text-anchor="middle">you</text></g></svg>`
}

// ---- state → look ---------------------------------------------------------------------------------------------
/** Apply one listener's look. o: {body, head, gem, alpha, seat, seatA, bloom, torso, headT, ring, burst, ripple} */
function applyLook(g, o) {
  const st = g.style
  st.setProperty("--body", css(o.body)); st.setProperty("--head", css(o.head)); st.setProperty("--gem", css(o.gem))
  st.setProperty("--fig-a", o.alpha.toFixed(3)); st.setProperty("--seat", css(o.seat)); st.setProperty("--seat-a", o.seatA.toFixed(3))
  st.setProperty("--bloom", o.bloom.toFixed(3)); st.setProperty("--ring", o.ring.toFixed(3)); st.setProperty("--ring-on", o.ringOn ? "1" : "0")
  g._torso.setAttribute("transform", o.torso || "")
  g._head.setAttribute("transform", o.headT || "")
  g._fig.setAttribute("transform", o.figT || "")
  g._burst.style.opacity = o.burst ? (1 - o.burst).toFixed(3) : "0"
  g._burst.setAttribute("r", (25 * (1 + (C.BURST_SCALE - 1) * (o.burst || 0))).toFixed(2))
  g._ripple.style.opacity = o.ripple ? (0.9 * (1 - o.ripple)).toFixed(3) : "0"
  g._ripple.setAttribute("r", (30 + 70 * (o.ripple || 0)).toFixed(1))
}

/** The debrief look of a listener with glow g (ListenerView: mix(before, warm, g), opacity GLOW_MIN + (1 - min) g). */
export function debriefLook(g, fadeAmt = 0) {
  const a = C.GLOW_MIN_OPACITY + (1 - C.GLOW_MIN_OPACITY) * g
  return {
    body: mix(COL.before, COL.warmBody, g), head: mix(COL.before, COL.after, g), gem: mix(COL.before, COL.after, g),
    alpha: a, seat: mix(COL.seat, COL.seatCold, fadeAmt), seatA: C.SEAT_OPACITY + (C.SEAT_FADED_OPACITY - C.SEAT_OPACITY) * fadeAmt,
    bloom: 0.85 * g, ring: 0, ringOn: false
  }
}

function bind(svg) {
  const ls = []
  svg.querySelectorAll(".lsn").forEach((g) => {
    g._torso = g.querySelector(".torso"); g._head = g.querySelector(".head"); g._fig = g.querySelector(".fig")
    g._burst = g.querySelector(".burst"); g._ripple = g.querySelector(".ripple"); g._hit = g.querySelector(".hit")
    ls[+g.dataset.i] = g
  })
  return ls
}

/** Draw a recorded debrief (static): glow per seat + the number. */
export function showDebrief(svg, rec) {
  const ls = svg._ls || (svg._ls = bind(svg))
  rec.glow.forEach((g, i) => applyLook(ls[i], debriefLook(g, g === 0 ? 1 : 0)))
  const num = svg.querySelector(".num")
  num.textContent = formatCoverage(rec.coverage)
  num.classList.toggle("pass", rec.pass)
  svg.dataset.phase = "debrief"
}

// ---- the live stage -----------------------------------------------------------------------------------------
export class Stage {
  constructor(svg, {onPhase = () => {}, onTick = () => {}, onEvent = () => {}, reduce = false} = {}) {
    this.svg = svg; this.ls = svg._ls || (svg._ls = bind(svg)); this.n = this.ls.length
    this.onPhase = onPhase; this.onTick = onTick; this.onEvent = onEvent; this.reduce = reduce
    this.model = new AttentionModel(C.SEATS)
    this.phase = "recorded"; this.aim = null; this.focusAim = null; this.last = null; this.raf = 0
    this.vis = []; this.chimeQ = []; this.lastChimeAt = -1e9; this.anim = 0; this.phaseAt = -1e9; this.audio = null
    this.cone = svg.querySelector(".cone"); this.num = svg.querySelector(".num")
    this.wire()
  }

  wire() {
    const svg = this.svg
    const pick = (e) => { const h = e.target.closest && e.target.closest(".lsn"); return h ? +h.dataset.i : null }
    const wake = () => { if (this.phase === "recorded") this.press() } // first contact with the stage starts a live run
    svg.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return
      this.aim = pick(e); this.pointAt(e)
      if (this.aim !== null) wake()
    })
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") { this.aim = null; this.pointer = null } })
    // touch: a tap puts your gaze on that listener and leaves it there; tap another to move it, tap the floor to look away
    svg.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return
      const i = pick(e)
      this.aim = i
      if (i !== null) { this.pointAt(e); wake() } else this.pointer = null
    })
    svg.addEventListener("contextmenu", (e) => { if (e.target.closest(".lsn")) e.preventDefault() })
    // keyboard: one tab stop (the leftmost listener), arrows move the gaze along the arc
    this.ls.forEach((g, i) => {
      g._hit.addEventListener("focus", () => { this.focusAim = i; wake() })
      g._hit.addEventListener("blur", () => { if (this.focusAim === i) this.focusAim = null })
      g._hit.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return
        e.preventDefault()
        const j = e.key === "Home" ? 0 : e.key === "End" ? this.n - 1 : Math.max(0, Math.min(this.n - 1, i + (e.key === "ArrowRight" ? 1 : -1)))
        this.ls.forEach((o, k) => o._hit.setAttribute("tabindex", k === j ? "0" : "-1"))
        this.ls[j]._hit.focus()
      })
    })
    document.addEventListener("visibilitychange", () => { this.last = null })
  }

  pointAt(e) {
    const m = this.svg.getScreenCTM()
    if (!m) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    this.pointer = {x: p.x, y: p.y}
  }

  aimed() { return this.aim !== null ? this.aim : this.focusAim }

  press(now = performance.now()) {
    if ((now - this.phaseAt) / 1000 < C.MIN_PHASE_S) return
    this.phaseAt = now
    if (this.phase === "running") this.end(now)
    else this.start(now)
  }

  start(now) {
    this.model.reset(0); this.phase = "running"; this.svg.dataset.phase = "running"; this.last = now; this.t0 = now
    this.chimeQ = []; this.lastChimeAt = -1e9
    this.num.textContent = ""; this.num.classList.remove("pass")
    const delays = this.revealDelays()
    this.vis = this.ls.map((_, i) => ({warmBlend: 0, nodT: -1, burstT: -1, rippleT: -1, lift: 0, reveal: this.reduce ? 1e9 : -delays[i], pulseT: -1, cheerT: -1, endGlow: 0}))
    this.onPhase("running")
    this.loop()
  }

  revealDelays() {
    // centre-outward, as SeatArc.ts logs it: delays_s=0.24,0.12,0.00,0.00,0.12,0.24
    const mid = (this.n - 1) / 2
    return this.ls.map((_, i) => Math.floor(Math.abs(i - mid)) * C.REVEAL_STAGGER_S)
  }

  end(now) {
    this.step(now)
    const d = this.model.debrief()
    this.result = d; this.phase = "debrief"; this.svg.dataset.phase = "debrief"
    this.chimeQ = []
    this.vis.forEach((v, i) => {
      v.endGlow = d.glow[i]
      v.debriefT = 0
      if (d.pass) v.cheerT = -i * C.CHEER_STAGGER_S
      else if (d.dim[i]) v.pulseT = 0
    })
    this.countUp(d)
    if (d.pass) this.play("applause", 0)
    this.onPhase("debrief", d)
    this.loop()
  }

  countUp(d) {
    const target = Math.floor(Math.max(0, d.coverage) * 100 + 1e-9)
    this.num.classList.toggle("pass", d.pass)
    if (this.reduce) { this.num.textContent = formatCoverage(d.coverage); return }
    const t0 = performance.now(), dur = 900
    const tick = (t) => {
      const k = clamp01((t - t0) / dur), e = 1 - Math.pow(1 - k, 3)
      this.num.textContent = (k < 1 ? Math.round(target * e) : target) + "%"
      if (k < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  loop() {
    if (this.raf) return
    const f = (t) => {
      this.raf = 0
      const keep = this.step(t)
      if (keep) this.raf = requestAnimationFrame(f)
    }
    this.raf = requestAnimationFrame(f)
  }

  play(name, bearing) {
    if (this.audio) this.audio(name, bearing)
  }

  step(now) {
    const dtRaw = this.last === null ? 0 : (now - this.last) / 1000
    this.last = now
    const dtA = Math.min(dtRaw, C.ANIM_DT_MAX_S)
    const m = this.model
    if (this.phase === "running") {
      const res = m.step(dtRaw, this.aimed())
      const tRun = m.runSeconds()
      for (const i of res.landed) {
        const v = this.vis[i]
        v.nodT = 0; v.burstT = 0
        this.chimeQ = this.chimeQ.filter((q) => q !== i) // a won-back seat's queued chime is cancelled (AudioCues.ts)
        this.onEvent("landed", i)
      }
      for (const i of res.chimed) { this.chimeQ.push(i); this.onEvent("faded", i) }
      if (this.chimeQ.length && tRun - this.lastChimeAt >= C.CHIME_GAP_S) {
        const i = this.chimeQ.shift(); this.lastChimeAt = tRun
        this.vis[i].rippleT = 0
        this.play("chime", C.bearingsDeg()[i])
      }
      this.onTick(tRun, m.coverage())
    }
    let busy = this.phase === "running"
    for (let i = 0; i < this.n; i++) busy = this.render(i, dtA, now) || busy
    this.drawCone()
    return busy
  }

  render(i, dt, now) {
    const m = this.model, v = this.vis[i], g = this.ls[i]
    if (!v) return false
    const t = (now - this.t0) / 1000
    let busy = false
    let o
    const fade = m.fade(i), contacted = m.contacted(i)
    if (this.phase === "debrief") {
      o = debriefLook(v.endGlow, fade)
    } else {
      v.warmBlend = contacted ? Math.min(1, v.warmBlend + (this.reduce ? 1 : dt / C.BLOOM_S)) : 0
      const waitCol = mix(COL.waiting, COL.before, fade), waitA = C.WAITING_OPACITY + (C.FADED_OPACITY - C.WAITING_OPACITY) * fade
      const body = mix(COL.warmBody, COL.before, fade), head = mix(COL.after, COL.before, fade), warmA = 1 + (C.FADED_OPACITY - 1) * fade
      const w = v.warmBlend
      o = {
        body: mix(waitCol, body, w), head: mix(waitCol, head, w), gem: mix(waitCol, head, w), alpha: waitA + (warmA - waitA) * w,
        seat: mix(COL.seat, COL.seatCold, fade), seatA: C.SEAT_OPACITY + (C.SEAT_FADED_OPACITY - C.SEAT_OPACITY) * fade,
        bloom: 0.9 * w * m.warmth(i)
      }
    }
    // aim rim + burst
    const prog = this.phase === "running" ? m.dwellProgress(i) : 0
    o.ring = prog; o.ringOn = this.phase === "running" && m.dwellTarget() === i
    if (v.burstT >= 0 && !this.reduce) { busy = true; v.burstT += dt; o.burst = clamp01(v.burstT / C.BURST_S); if (v.burstT >= C.BURST_S) v.burstT = -1 }
    if (v.rippleT >= 0) { busy = true; v.rippleT += dt; o.ripple = clamp01(v.rippleT / 1.2); if (v.rippleT >= 1.2) v.rippleT = -1 }
    // body language (2D): breathing, slump + head sink/roll when ignored, nod on contact, lift while aimed
    const motion = !this.reduce
    const breath = motion ? C.BREATH_AMP * Math.sin((2 * Math.PI * t) / C.BREATH_PERIOD_S + i * C.BREATH_PHASE_RAD) * (1 - (1 - C.BREATH_FADED_K) * fade) : 0
    const slump = this.phase === "debrief" ? 0 : fade
    let nod = 0
    if (v.nodT >= 0) {
      busy = true; v.nodT += dt
      const d1 = C.NOD_DOWN_S, d2 = C.NOD_UP_S
      if (!motion || v.nodT >= d1 + d2) v.nodT = -1
      else nod = v.nodT < d1 ? Math.sin((v.nodT / d1) * Math.PI / 2) : 1 - easeOutBack((v.nodT - d1) / d2)
    }
    const aimedNow = this.phase === "running" && this.aimed() === i
    v.lift += ((aimedNow ? 1 : 0) - v.lift) * Math.min(1, dt / C.HEAD_LIFT_S)
    let cheer = 0
    if (v.cheerT !== -1 && motion) {
      busy = true; v.cheerT += dt
      if (v.cheerT >= C.CHEER_S) v.cheerT = -1
      else if (v.cheerT > 0) cheer = Math.abs(Math.sin((v.cheerT / C.CHEER_S) * Math.PI * C.CHEER_BOBS))
    }
    const side = C.bearingsDeg()[i] < 0 ? -1 : 1
    const lean = (C.NOD_LEAN_DEG / 40) * nod
    const torsoSy = 1 + breath - 0.05 * slump - 0.03 * lean
    o.torso = `translate(0 -6) scale(1 ${torsoSy.toFixed(4)}) translate(0 6)`
    const headY = -C.HEAD_LIFT_CM * v.lift + C.HEAD_SINK_CM * slump + 5 * nod - C.CHEER_LIFT_CM * cheer + (1 - torsoSy) * 50
    const roll = side * C.LOOK_AWAY_ROLL_DEG * slump + side * C.CHEER_DEG * cheer * (v.cheerT > 0 && Math.sin((v.cheerT / C.CHEER_S) * Math.PI * C.CHEER_BOBS * 2) > 0 ? 1 : -1)
    o.headT = `translate(${(side * 2.5 * slump).toFixed(2)} ${headY.toFixed(2)}) rotate(${roll.toFixed(2)} 0 -56) translate(0 -68) scale(1 ${(1 - 0.12 * nod - 0.06 * slump).toFixed(4)}) translate(0 68)`
    // pulse (dim seats on a fail), reveal on Start
    let sc = 1, alphaK = 1
    if (v.pulseT >= 0 && this.phase === "debrief") {
      busy = true; v.pulseT += dt
      const w = v.pulseT >= C.PULSE_S || !motion ? 0 : Math.sin((v.pulseT / C.PULSE_S) * Math.PI)
      if (v.pulseT >= C.PULSE_S) v.pulseT = -1
      o.alpha = o.alpha + (C.PULSE_PEAK_OPACITY - o.alpha) * w; o.body = mix(o.body, COL.before, w); o.head = mix(o.head, COL.before, w)
      sc = 1 + (C.PULSE_SCALE - 1) * w
    }
    if (v.reveal < 1e8) {
      v.reveal += dt
      const k = clamp01(v.reveal / C.REVEAL_S)
      if (k < 1) busy = true; else v.reveal = 1e9
      sc *= C.REVEAL_FROM_SCALE + (1 - C.REVEAL_FROM_SCALE) * (1 - Math.pow(1 - k, 3)); alphaK = k
      o.seatA *= alphaK
    }
    o.alpha *= alphaK
    o.figT = sc !== 1 ? `translate(0 45) scale(${sc.toFixed(4)}) translate(0 -45)` : ""
    applyLook(g, o)
    return busy
  }

  drawCone() {
    const you = {x: CX, y: VIEW.h - 22}
    let target = null
    const a = this.phase === "running" ? this.aimed() : null
    if (a !== null) { const p = pose(a); target = {x: p.X, y: p.Y - 70 * p.s} }
    else if (this.pointer && this.phase === "running") target = this.pointer
    if (!target) { this.cone.setAttribute("d", `M${you.x} ${you.y}Z`); return }
    const dx = target.x - you.x, dy = target.y - you.y, L = Math.hypot(dx, dy) + 60, ang = Math.atan2(dy, dx), h = C.CONE_DEG * RAD
    const p1 = [you.x + L * Math.cos(ang - h), you.y + L * Math.sin(ang - h)], p2 = [you.x + L * Math.cos(ang + h), you.y + L * Math.sin(ang + h)]
    this.cone.setAttribute("d", `M${you.x} ${you.y}L${p1[0].toFixed(1)} ${p1[1].toFixed(1)}L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}Z`)
    this.cone.classList.toggle("on", a !== null)
  }
}

// ---- top-down seat plan (the debrief as a box-office plan) ------------------------------------------------------
export function seatPlanMarkup(glow, {pass = false, id = "plan"} = {}) {
  const W = 420, H = 250, cx = W / 2, cy = 226, k = 0.74
  let s = `<svg class="plan-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seat plan from above: glow per seat ${glow.map((g) => g.toFixed(3)).join(", ")}">`
  s += `<path class="plan-arc" d="M${cx - C.ARC_RADIUS_CM * k * Math.sin(66 * RAD)} ${cy - C.ARC_RADIUS_CM * k * Math.cos(66 * RAD)} A${C.ARC_RADIUS_CM * k} ${C.ARC_RADIUS_CM * k} 0 0 1 ${cx + C.ARC_RADIUS_CM * k * Math.sin(66 * RAD)} ${cy - C.ARC_RADIUS_CM * k * Math.cos(66 * RAD)}"/>`
  C.bearingsDeg().forEach((b, i) => {
    const r = b * RAD, x = cx + C.ARC_RADIUS_CM * k * Math.sin(r), y = cy - C.ARC_RADIUS_CM * k * Math.cos(r), g = glow[i]
    const fill = css(mix(COL.before, COL.after, g)), a = (C.GLOW_MIN_OPACITY + (1 - C.GLOW_MIN_OPACITY) * g).toFixed(3)
    s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${b})"><rect x="-21" y="-17" width="42" height="34" rx="7" fill="${fill}" fill-opacity="${a}"/>` +
      `${g > 0.5 ? `<rect class="halo" x="-27" y="-23" width="54" height="46" rx="11" stroke="${fill}" stroke-opacity="${(0.55 * g).toFixed(3)}"/>` : ""}</g>` +
      `<text class="plan-v${g > 0 ? "" : " cold"}" x="${x.toFixed(1)}" y="${(y + 34).toFixed(1)}" text-anchor="middle">${g.toFixed(3)}</text>`
  })
  s += `<circle class="plan-you" cx="${cx}" cy="${cy}" r="5"/><text class="plan-lab" x="${cx}" y="${cy + 20}" text-anchor="middle">you</text></svg>`
  return s
}
