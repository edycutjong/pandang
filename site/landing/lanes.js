// Six warmth lanes: one reference timeline replayed through the Lens's AttentionModel (compiled), one lane per
// listener, warmth sampled every 0.25 s. Pure string output, so the same code draws the static markup and the live page.
import {AttentionModel, formatCoverage} from "./lens/AttentionModel.js"
import {SEATS, PASS} from "./lens/PandangConfig.js"
import {TIMELINES} from "./lens/timelines.js"

const LANE = 50, TOP = 18

/** Replay a timeline exactly as PureChecks.ts does (fixed step DT), sampling warmth and events. */
export function replay(name) {
  const run = TIMELINES.runs[name], dt = TIMELINES.DT, m = new AttentionModel(SEATS)
  m.reset(0)
  const steps = Math.round(run.T / dt), every = Math.round(0.25 / dt)
  const samples = [], lands = [], fades = []
  let seg = 0
  for (let k = 0; k < steps; k++) {
    const t = k * dt
    while (seg < run.timeline.length && run.timeline[seg][1] <= t) seg++
    const cur = run.timeline[seg]
    const r = m.step(dt, cur && cur[0] <= t && t < cur[1] ? cur[2] : null)
    for (const i of r.landed) lands.push([i, m.runSeconds()])
    for (const i of r.chimed) fades.push([i, m.runSeconds()])
    if (k % every === 0) samples.push({t: m.runSeconds(), w: [...Array(SEATS).keys()].map((i) => m.warmth(i)), f: [...Array(SEATS).keys()].map((i) => m.fade(i))})
  }
  const d = m.debrief()
  return {name, run, samples, lands, fades, debrief: d, ts: (Math.round(d.coverage * 10000) / 10000).toFixed(4), shown: formatCoverage(d.coverage)}
}

export function lanesMarkup(name, {narrow = false} = {}) {
  const W = narrow ? 440 : 760, LEFT = narrow ? 76 : 92, PLOT = W - LEFT - 14, STEP = narrow ? 15 : 5
  const r = replay(name), T = r.run.T, x = (t) => LEFT + (PLOT * t) / T
  const H = TOP + SEATS * LANE + 34
  let s = `<svg class="lanes-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Warmth of each listener over a ${T} second reference talk: coverage ${r.shown}">`
  for (let t = 0; t <= T; t += STEP) {
    s += `<line class="tick" x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${TOP - 6}" y2="${TOP + SEATS * LANE}"/>` +
      `<text class="tlab" x="${x(t).toFixed(1)}" y="${TOP + SEATS * LANE + 20}" text-anchor="middle">${t} s</text>`
  }
  for (let i = 0; i < SEATS; i++) {
    const y0 = TOP + i * LANE, base = y0 + LANE - 8, h = LANE - 14
    let area = `M${x(0).toFixed(1)} ${base}`
    for (const p of r.samples) area += `L${x(p.t).toFixed(1)} ${(base - h * p.w[i]).toFixed(1)}`
    area += `L${x(T).toFixed(1)} ${base}Z`
    // aim intervals for this listener
    let aims = ""
    for (const [a, b, seat] of r.run.timeline) if (seat === i && a < T) aims += `<rect class="aim" x="${x(a).toFixed(1)}" y="${base + 2}" width="${(x(Math.min(b, T)) - x(a)).toFixed(1)}" height="3"/>`
    s += `<text class="llab" x="${LEFT - 12}" y="${base - 6}" text-anchor="end">listener ${i + 1}</text>` +
      `<line class="base" x1="${LEFT}" x2="${LEFT + PLOT}" y1="${base}" y2="${base}"/>` +
      `<path class="warm" d="${area}"/>${aims}`
  }
  for (const [i, t] of r.fades) {
    const y = TOP + i * LANE + LANE - 8
    s += `<circle class="fadept" cx="${x(t).toFixed(1)}" cy="${y}" r="5"/>`
  }
  s += `</svg>`
  return {svg: s, r}
}

export const LANE_RUNS = [
  {name: "S3_round_robin_45s", label: "Round-robin", note: "1.8 s on each listener in turn, left to right"},
  {name: "S3_ignore_right_45s", label: "Left half only", note: "the same looks, but only ever on the three left seats"},
  {name: "S3_pingpong_45s", label: "Ping-pong", note: "left to right and back again, so the two end seats wait longest"}
]
export {PASS}
