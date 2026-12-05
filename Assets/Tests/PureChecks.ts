// PureChecks: the two LEAF checks that need no scene, no camera and no clock (model_reference, aim_resolver_gaps).
// No Lens API in this file, so the same code also runs under Node against the same fixtures.
// Each check returns rows {name, ok, detail}; the LEAF scenarios assert every row and log the detail.

import {AttentionModel, formatCoverage} from "../Scripts/AttentionModel"
import {AimFigure, ButtonRect, resolveAim} from "../Scripts/AimResolver"
import {
  ARC_RADIUS_CM,
  ARC_SPAN_DEG,
  BUTTON_DIST_CM,
  BUTTON_DROP_CM,
  BUTTON_H_CM,
  BUTTON_W_CM,
  CONE_DEG,
  EYE_HEIGHT_CM,
  FIGURE_CM,
  SEATS,
  SEAT_H_CM
} from "../Scripts/PandangConfig"
import {ATTENTION_FIXTURES, AttentionFixture} from "./AttentionFixtures"

export interface CheckRow {
  name: string
  ok: boolean
  detail: string
}

const RAD = Math.PI / 180
const COVERAGE_TOL = 0.001

function f4(x: number): string {
  return (Math.round(x * 10000) / 10000).toFixed(4)
}

function sameInts(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** Replay one reference timeline through the TS model at the reference's fixed step. */
export function replay(fx: AttentionFixture, dt: number): {coverage: number; glow: number[]; nods: number[]; chimes: number[]; pass: boolean} {
  const m = new AttentionModel(ATTENTION_FIXTURES.params.N)
  m.reset(0)
  const steps = Math.round(fx.T / dt)
  let seg = 0
  for (let k = 0; k < steps; k++) {
    const t = k * dt
    while (seg < fx.timeline.length && fx.timeline[seg][1] <= t) seg++
    const cur = fx.timeline[seg]
    const aimed = cur && cur[0] <= t && t < cur[1] ? cur[2] : null
    m.step(dt, aimed)
  }
  const d = m.debrief()
  const nods: number[] = []
  const chimes: number[] = []
  for (let i = 0; i < m.n; i++) {
    nods.push(m.nods(i))
    chimes.push(m.chimes(i))
  }
  return {coverage: d.coverage, glow: d.glow, nods, chimes, pass: d.pass}
}

/** model_reference: the TS AttentionModel matches attention_ref.py on every reference timeline. */
export function modelReferenceRows(): CheckRow[] {
  const rows: CheckRow[] = []
  const p = ATTENTION_FIXTURES.params
  rows.push({
    name: "fixture params match PandangConfig",
    ok: p.N === SEATS,
    detail: "fixture N=" + p.N + " SEATS=" + SEATS + " (regenerate AttentionFixtures.ts if the config changed)"
  })
  const all: {[k: string]: AttentionFixture} = {}
  for (const k of Object.keys(ATTENTION_FIXTURES.scenarios)) all[k] = ATTENTION_FIXTURES.scenarios[k]
  for (const k of Object.keys(ATTENTION_FIXTURES.live)) all[k] = ATTENTION_FIXTURES.live[k]
  for (const name of Object.keys(all)) {
    const fx = all[name]
    const r = replay(fx, p.DT)
    const dc = Math.abs(r.coverage - fx.coverage)
    const ok = dc <= COVERAGE_TOL && sameInts(r.nods, fx.nods) && sameInts(r.chimes, fx.chimes) && r.pass === fx.pass
    rows.push({
      name: name,
      ok: ok,
      detail:
        "coverage ts=" + f4(r.coverage) + " ref=" + f4(fx.coverage) + " |d|=" + f4(dc) + " nods=" + r.nods.join(",") +
        (sameInts(r.nods, fx.nods) ? "" : " ref " + fx.nods.join(",")) + " chimes=" + r.chimes.join(",") +
        (sameInts(r.chimes, fx.chimes) ? "" : " ref " + fx.chimes.join(",")) + " pass=" + r.pass
    })
  }
  const fmt: [number, string][] = [
    [0.6999, "69%"],
    [0.7, "70%"],
    [0.0, "0%"],
    [1.0, "100%"]
  ]
  for (const [c, want] of fmt) {
    const got = formatCoverage(c)
    rows.push({name: "formatCoverage " + c, ok: got === want, detail: "got " + got + " want " + want})
  }
  return rows
}

// ---- aim_resolver_gaps: a synthetic start pose (eye at EYE_HEIGHT_CM above the floor, facing -Z) ----

export const EYE = {x: 0, y: EYE_HEIGHT_CM, z: 0}

export function bearingDeg(i: number): number {
  return -ARC_SPAN_DEG / 2 + (i * ARC_SPAN_DEG) / (SEATS - 1)
}

export function syntheticFigures(): AimFigure[] {
  const out: AimFigure[] = []
  for (let i = 0; i < SEATS; i++) {
    const b = bearingDeg(i) * RAD
    out.push({
      base: {x: Math.sin(b) * ARC_RADIUS_CM, y: SEAT_H_CM, z: -Math.cos(b) * ARC_RADIUS_CM},
      seatTopY: SEAT_H_CM,
      headTopY: SEAT_H_CM + FIGURE_CM
    })
  }
  return out
}

export function syntheticButton(): ButtonRect {
  return {
    center: {x: 0, y: EYE_HEIGHT_CM - BUTTON_DROP_CM, z: -BUTTON_DIST_CM},
    normal: {x: 0, y: 0, z: 1},
    right: {x: 1, y: 0, z: 0},
    up: {x: 0, y: 1, z: 0},
    halfW: BUTTON_W_CM / 2,
    halfH: BUTTON_H_CM / 2
  }
}

/** View direction for yaw (deg, + = right) and pitch (deg, + = up), -Z forward. */
export function viewDir(yawDeg: number, pitchDeg: number): {x: number; y: number; z: number} {
  const y = yawDeg * RAD
  const p = pitchDeg * RAD
  return {x: Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p)}
}

/** aim_resolver_gaps: cones, the 4 deg gaps, the level-view tolerance and the button block (spec, done criterion 2 support). */
export function aimResolverRows(): CheckRow[] {
  const figs = syntheticFigures()
  const btn = syntheticButton()
  const rows: CheckRow[] = []
  const last = SEATS - 1
  const gap = ARC_SPAN_DEG / (SEATS - 1) / 2 // half the bearing spacing: 12 deg with six seats
  const btnPitch = Math.atan2(-BUTTON_DROP_CM, BUTTON_DIST_CM) / RAD // the button centre's pitch from the eye (-27.5 deg at 52 cm down)
  const cases: [string, number, number, number | null][] = [
    // [name, yaw, pitch, expected listener or null]
    ["seat 0, pitch -16, yaw err +9.5 aims", bearingDeg(0) + 9.5, -16, 0],
    ["seat 0, pitch -16, yaw err -9.5 aims", bearingDeg(0) - 9.5, -16, 0],
    ["seat 0, pitch -16, yaw err +10.5 nobody", bearingDeg(0) + 10.5, -16, null],
    ["seat 0, pitch -16, yaw err -10.5 nobody", bearingDeg(0) - 10.5, -16, null],
    // a view that would aim seat 2 (6.6 deg error: yaw 6, 2.8 below its seat top) but meets the button first
    ["seat 2, button-centre pitch " + btnPitch.toFixed(1) + ", yaw -6: button blocks", -6, btnPitch, null],
    ["seat 2, pitch -11, yaw -6: face height aims", -6, -11, 2],
    ["level view, seat 0, yaw err +5.5 aims", bearingDeg(0) + 5.5, 0, 0],
    ["level view, seat 0, yaw err -5.5 aims", bearingDeg(0) - 5.5, 0, 0],
    ["level view, seat 0, yaw err +6.5 nobody", bearingDeg(0) + 6.5, 0, null],
    ["level view, seat 0, yaw err -6.5 nobody", bearingDeg(0) - 6.5, 0, null],
    ["level view, seat " + last + ", yaw err -6.5 nobody", bearingDeg(last) - 6.5, 0, null],
    ["gap between seats 3|4, pitch -16, mid", (bearingDeg(3) + bearingDeg(4)) / 2, -16, null],
    ["gap between seats 3|4, pitch -16, 10.5 past 3", bearingDeg(3) + 10.5, -16, null],
    ["gap between seats 3|4, pitch -16, 9.5 past 3 aims", bearingDeg(3) + 9.5, -16, 3],
    ["gap mid, pitch -40 (below the span) nobody", (bearingDeg(3) + bearingDeg(4)) / 2, -40, null],
    ["ray through the button centre nobody", 0, Math.atan2(-BUTTON_DROP_CM, BUTTON_DIST_CM) / RAD, null]
  ]
  rows.push({
    name: "gap width",
    // neighbouring aim cones never overlap (with the brief's 6 seats over 120 deg and a 10 deg cone: a 4.0 deg gap)
    ok: gap * 2 - 2 * CONE_DEG > 1e-6,
    detail: "bearing spacing " + (gap * 2).toFixed(1) + " deg, cones " + CONE_DEG + " deg, gap " + (gap * 2 - 2 * CONE_DEG).toFixed(1) + " deg"
  })
  for (const [name, yaw, pitch, want] of cases) {
    const got = resolveAim(EYE, viewDir(yaw, pitch), figs, btn)
    rows.push({
      name: name,
      ok: got === want,
      detail: "yaw " + yaw.toFixed(1) + " pitch " + pitch.toFixed(1) + " -> " + (got === null ? "nobody" : "seat " + got) +
        " (want " + (want === null ? "nobody" : "seat " + want) + ")"
    })
  }
  return rows
}
