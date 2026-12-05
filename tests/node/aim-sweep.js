// Exhaustive invariant sweep of AimResolver.resolveAim over every view direction on a 0.1 deg grid
// (yaw -180..180, pitch -89..89) at the synthetic start pose used by the aim_resolver_gaps LEAF check.
// Invariants checked on every ray:
//   I1 a returned seat is within CONE_DEG and has the smallest angular error of all seats
//   I2 no ray is ever within CONE_DEG of two seats (the aim cones never overlap)
//   I3 a returned seat is never behind the button (the button ray hit is not closer than the figure)
//   I4 a null result means no seat is in the cone, or the button is in front of the best seat
//   I5 left/right mirror symmetry: yaw -> -yaw maps seat i to seat (SEATS-1-i)
// Usage: node aim-sweep.js <compiled-dir>   (run via aim-sweep.sh)
const path = require("path")
const out = process.argv[2]
const A = require(path.join(out, "Scripts", "AimResolver.js"))
const C = require(path.join(out, "Scripts", "PandangConfig.js"))
const P = require(path.join(out, "Tests", "PureChecks.js"))
const figs = P.syntheticFigures()
const btn = P.syntheticButton()
const eye = P.EYE
const N = figs.length
const STEP = 10 // tenths of a degree
let rays = 0, aimed = 0, blocked = 0
const fails = {I1: 0, I2: 0, I3: 0, I4: 0, I5: 0}
const perSeat = new Array(N).fill(0)
const firstFail = []
function note(k, yaw, pitch, msg) {
  fails[k]++
  if (firstFail.length < 10) firstFail.push(`${k} yaw ${yaw.toFixed(1)} pitch ${pitch.toFixed(1)}: ${msg}`)
}
for (let pt = -890; pt <= 890; pt += 1) {
  const pitch = pt / STEP
  for (let yt = -1800; yt <= 1800; yt += 1) {
    const yaw = yt / STEP
    const dir = P.viewDir(yaw, pitch)
    const got = A.resolveAim(eye, dir, figs, btn)
    rays++
    const errs = figs.map(f => A.figureErrorDeg(eye, dir, f))
    let best = -1, inCone = 0
    for (let i = 0; i < N; i++) {
      if (errs[i] <= C.CONE_DEG) inCone++
      if (best < 0 || errs[i] < errs[best]) best = i
    }
    if (inCone > 1) note("I2", yaw, pitch, `${inCone} seats in the cone`)
    if (got !== null) {
      aimed++
      perSeat[got]++
      if (!(errs[got] <= C.CONE_DEG && got === best)) note("I1", yaw, pitch, `seat ${got} err ${errs[got].toFixed(3)} best ${best}`)
      const t = A.buttonHitDistance(eye, dir, btn)
      const f = figs[got]
      const h = Math.hypot(f.base.x - eye.x, f.base.z - eye.z)
      if (t > 0 && t < h) note("I3", yaw, pitch, `seat ${got} behind the button`)
    } else if (errs[best] <= C.CONE_DEG) {
      const t = A.buttonHitDistance(eye, dir, btn)
      const f = figs[best]
      const h = Math.hypot(f.base.x - eye.x, f.base.z - eye.z)
      if (!(t > 0 && t < h)) note("I4", yaw, pitch, `seat ${best} in cone but null without a button block`)
      else blocked++
    }
    if (yt > 0) {
      const mir = A.resolveAim(eye, P.viewDir(-yaw, pitch), figs, btn)
      const want = got === null ? null : N - 1 - got
      if (mir !== want) note("I5", yaw, pitch, `mirror gave ${mir}, want ${want}`)
    }
  }
}
const total = Object.values(fails).reduce((a, b) => a + b, 0)
console.log(`aim_sweep rays ${rays} (0.1 deg grid, yaw -180..180 x pitch -89..89)`)
console.log(`aim_sweep aimed ${aimed} · per seat ${perSeat.join(" ")} · button-blocked ${blocked}`)
for (const k of Object.keys(fails)) console.log(`aim_sweep ${k} violations ${fails[k]}`)
for (const m of firstFail) console.log(`aim_sweep FAIL ${m}`)
console.log(`aim_sweep summary ${total === 0 ? "PASS" : "FAIL"} · ${rays} rays · ${total} violations`)
process.exit(total ? 1 : 0)
