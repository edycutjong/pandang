// LEAF scenario ignored_seat_cools (design brief, done criterion 3).
// Real path: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel -> ListenerView / AudioCues.
// Land contact on listener 0, turn to an empty direction, and measure on the run clock from the moment the view
// left (the model's last contact with listener 0): "warm" at COOL_START_S - 0.5, "cooling" at COOL_START_S + 0.5,
// "faded" at FADE_END_S + 0.5; exactly one chime (audio().chimeCount[0] === 1, still 1 at 20 s) and a seat-0 entry
// in playLog; then a 2.0 s look wins it back ("warm", 2 nods). Also: a never-contacted listener at 11 s after Start
// is "cooling", its opacity is the waiting->faded ramp at 11 s +/- 0.07 (0.60-0.74 with WAITING_OPACITY 0.95; 0.54-0.68
// with 0.85; the window was 0.40-0.55 around 0.47 with the old 0.6), and its colour is the pale never-contacted mix (WAITING_INK -> BEFORE),
// not amber.
// States are sampled by the per-frame recorder on the model clock of the step that rendered them; every frame of the
// ignored stretch is also checked against the age rule. A stall that jumps past a window restarts the run (logged).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {
  BEFORE,
  COOL_START_S,
  DWELL_S,
  FADED_OPACITY,
  FADE_END_S,
  SEATS,
  SHADES,
  WAITING_INK,
  WAITING_OPACITY,
  WARM_BODY,
  rgb
} from "../Scripts/PandangConfig"
import {LONG_WAIT_MS, Live, StallRetry, WAIT_MS, f3, findDeep} from "./PandangLive"

const TAG = "PANDANG_TEST ignored_seat_cools"
const SEAT = 0
const NC = SEATS - 1 // never contacted in this scenario
const MARGIN_S = 0.5 // window samples: COOL_START_S -/+ MARGIN_S, FADE_END_S + MARGIN_S
const STILL_ONE_AT_S = 20
const NC_AT_S = 11
const NC_OPACITY_HALF = 0.07 // window half-width; the old fixed window 0.40-0.55 sat -0.071/+0.079 around its 0.471, so this is not wider
const NC_OPACITY = [ncOpacity(NC_AT_S) - NC_OPACITY_HALF, ncOpacity(NC_AT_S) + NC_OPACITY_HALF] // follows WAITING_OPACITY
const HOLD_AFTER_LAND_S = 0.3
const WIN_BACK_HOLD_S = 2.0
const MAX_ATTEMPTS = 3

type State = "waiting" | "warm" | "cooling" | "faded"

function expectedState(age: number): State {
  return age < COOL_START_S ? "warm" : age < FADE_END_S ? "cooling" : "faded"
}

function mix(a: number[], b: number[], t: number): number[] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Never-contacted opacity at a given age since Start (ListenerView's waiting -> faded ramp). */
function ncOpacity(age: number): number {
  const fade = age <= COOL_START_S ? 0 : Math.min(1, (age - COOL_START_S) / (FADE_END_S - COOL_START_S))
  return WAITING_OPACITY + (FADED_OPACITY - WAITING_OPACITY) * fade
}

@component
export class IgnoredSeatCoolsScenario extends Scenario {
  async run(): Promise<void> {
    expect(NC !== SEAT && SEATS >= 2, "a second listener exists to stay never-contacted").toBe(true)
    const live = new Live(TAG, this)
    try {
      await live.init()
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          await this.attempt(live, attempt)
          return
        } catch (e) {
          if (e instanceof StallRetry && attempt < MAX_ATTEMPTS) {
            live.log("RETRY attempt=" + attempt + " reason=" + e.message + " | " + live.dtStats())
            continue
          }
          throw e
        }
      }
    } finally {
      live.dispose()
    }
  }

  private async attempt(live: Live, attempt: number): Promise<void> {
    await live.freshRun()
    const m = live.model()
    const v = live.view(SEAT)
    const vn = live.view(NC)
    const audio = live.ctrl.audio()

    // never-contacted probe at NC_AT_S after Start (model clock of the rendered step)
    const ncProbe = live.probe("nc", () => m.runSeconds() >= NC_AT_S, () => this.sampleNC(live))

    // ---- land contact on listener 0 ----
    await live.waitRun(0.2)
    const tOn = live.turnToSeat(SEAT)
    const land = await live.waitLanding(SEAT, 0)
    await waitUntil(() => live.t() >= land.at + HOLD_AFTER_LAND_S, WAIT_MS)
    const tLeave = live.turnEmpty()
    live.log("attempt=" + attempt + " look seat=" + SEAT + " on=" + f3(tOn) + " landed=" + f3(land.at) + " off=" + f3(tLeave))
    await waitUntil(() => m.runSeconds() > tLeave + 1e-6, WAIT_MS)
    const tLeft = m.lastContactS(SEAT)
    live.log("view left listener " + SEAT + ": model last contact t=" + f3(tLeft) + " (turn at " + f3(tLeave) + ", gap " + f3(tLeave - tLeft) + ")")
    expect(tLeft <= tLeave + 1e-6, "last contact is not after the turn").toBe(true)

    // every frame of the ignored stretch obeys the age rule; record the chime step
    let checking = true
    let frames = 0
    let mismatch = ""
    let chimeStepT = NaN
    const seen: {[k: string]: number} = {}
    live.watch(() => {
      if (!checking) return
      const age = m.age(SEAT)
      const want = expectedState(age)
      frames++
      seen[want] = (seen[want] || 0) + 1
      if (!mismatch && (m.state(SEAT) !== want || v.visualState !== want))
        mismatch = "age=" + f3(age) + " want=" + want + " model=" + m.state(SEAT) + " view=" + v.visualState
      if (isNaN(chimeStepT) && m.chimes(SEAT) > 0) chimeStepT = m.runSeconds()
    })
    const w1 = live.probe("warm", () => m.age(SEAT) >= COOL_START_S - MARGIN_S, () => ({age: m.age(SEAT), model: m.state(SEAT), view: v.visualState, op: v.opacity}))
    const w2 = live.probe("cooling", () => m.age(SEAT) >= COOL_START_S + MARGIN_S, () => ({age: m.age(SEAT), model: m.state(SEAT), view: v.visualState, op: v.opacity}))
    const w3 = live.probe("faded", () => m.age(SEAT) >= FADE_END_S + MARGIN_S, () => ({
      age: m.age(SEAT), model: m.state(SEAT), view: v.visualState, op: v.opacity, chimes: audio.chimeCount[SEAT]
    }))

    await waitUntil(() => w1.taken, LONG_WAIT_MS)
    live.log("SAMPLE warm-window age=" + f3(w1.value.age) + " (target " + (COOL_START_S - MARGIN_S) + ") model=" + w1.value.model + " view=" + w1.value.view + " opacity=" + f3(w1.value.op))
    if (w1.value.age >= COOL_START_S) throw new StallRetry("warm window missed: first sample at age " + f3(w1.value.age))
    expect(w1.value.view, "listener " + SEAT + " at age " + f3(w1.value.age)).toBe("warm")
    expect(w1.value.model, "model state at age " + f3(w1.value.age)).toBe("warm")

    await waitUntil(() => w2.taken, LONG_WAIT_MS)
    live.log("SAMPLE cooling-window age=" + f3(w2.value.age) + " (target " + (COOL_START_S + MARGIN_S) + ") model=" + w2.value.model + " view=" + w2.value.view + " opacity=" + f3(w2.value.op))
    if (w2.value.age >= FADE_END_S) throw new StallRetry("cooling window missed: first sample at age " + f3(w2.value.age))
    expect(w2.value.view, "listener " + SEAT + " at age " + f3(w2.value.age)).toBe("cooling")
    expect(w2.value.model, "model state at age " + f3(w2.value.age)).toBe("cooling")

    await waitUntil(() => w3.taken, LONG_WAIT_MS)
    live.log("SAMPLE faded-window age=" + f3(w3.value.age) + " (target " + (FADE_END_S + MARGIN_S) + ") model=" + w3.value.model + " view=" + w3.value.view +
      " opacity=" + f3(w3.value.op) + " chimeCount=" + w3.value.chimes)
    expect(w3.value.view, "listener " + SEAT + " at age " + f3(w3.value.age)).toBe("faded")
    expect(w3.value.model, "model state at age " + f3(w3.value.age)).toBe("faded")
    expect(w3.value.op, "faded opacity").toBeCloseTo(FADED_OPACITY, 3)
    expect(w3.value.chimes, "chimeCount[" + SEAT + "] once faded").toBe(1)
    const chimeAge = chimeStepT - tLeft
    live.log("chime (model fade event) at step t=" + f3(chimeStepT) + " age=" + f3(chimeAge) + " want >= " + FADE_END_S + " (+ <= one frame, max frame dt " + f3(live.maxDt) + ")")
    expect(chimeAge, "fade chime not before FADE_END_S").toBeGreaterThan(FADE_END_S - 1e-3)
    expect(chimeAge, "fade chime within one frame of FADE_END_S").toBeLessThan(FADE_END_S + live.maxDt + 1e-3)

    // never-contacted listener
    await waitUntil(() => ncProbe.taken, LONG_WAIT_MS)
    const nc = ncProbe.value
    live.log("SAMPLE never-contacted listener " + NC + " at t=" + f3(nc.t) + " (target " + NC_AT_S + ") model=" + nc.model + " view=" + nc.view + " opacity=" + f3(nc.op) +
      " (expected " + f3(nc.wantOp) + ") colour_ok=" + nc.colourOk + " max_colour_err=" + f3(nc.maxErr) + " blue/red=" + f3(nc.ratio) + " amber_threshold=" + f3(nc.threshold) +
      " glow_on=" + nc.glowOn + " parts=" + nc.parts)
    const wantOpNC = ncOpacity(nc.t)
    if (wantOpNC < NC_OPACITY[0] || wantOpNC > NC_OPACITY[1]) throw new StallRetry("never-contacted sample at t=" + f3(nc.t) + " is outside the opacity window")
    expect(nc.view, "never-contacted listener at " + f3(nc.t) + " s").toBe("cooling")
    expect(nc.model, "never-contacted model state").toBe("cooling")
    expect(nc.op, "never-contacted opacity").toBeWithinRange(NC_OPACITY[0], NC_OPACITY[1])
    expect(nc.op, "never-contacted opacity = the waiting->faded ramp at its age").toBeCloseTo(nc.wantOp, 3)
    expect(nc.parts > 0, "never-contacted head/body materials found").toBe(true)
    expect(nc.maxErr, "never-contacted colour = mix(WAITING_INK, BEFORE, fade) per shade (max channel error)").toBeLessThan(0.01)
    expect(nc.ratio, "never-contacted colour is not amber (min blue/red over parts)").toBeGreaterThan(nc.threshold)
    expect(nc.glowOn, "never-contacted listener shows no glow").toBe(false)
    expect(vn.nodCount, "never-contacted listener never nodded").toBe(0)

    // chime stays at one; it is heard from seat 0
    await waitUntil(() => m.age(SEAT) >= STILL_ONE_AT_S, LONG_WAIT_MS)
    live.log("at age=" + f3(m.age(SEAT)) + " chimeCount[" + SEAT + "]=" + audio.chimeCount[SEAT] + " model chimes=" + m.chimes(SEAT))
    expect(audio.chimeCount[SEAT], "chimeCount[" + SEAT + "] still 1 at " + STILL_ONE_AT_S + " s").toBe(1)
    expect(m.chimes(SEAT), "model chimes still 1").toBe(1)
    await waitUntil(() => audio.playLog.some((p) => p.seat === SEAT), LONG_WAIT_MS, () => "no seat-" + SEAT + " entry in playLog")
    const play = audio.playLog.filter((p) => p.seat === SEAT)
    live.log("playLog=" + audio.playLog.map((p) => p.seat + "@" + f3(p.t)).join(","))
    expect(play.length, "one seat-" + SEAT + " chime played").toBe(1)
    expect(play[0].t >= chimeStepT - 1e-6, "seat-" + SEAT + " chime played after its fade event").toBe(true)
    expect(audio.chimeCount[SEAT], "chimeCount[" + SEAT + "] after the play").toBe(1)
    checking = false
    live.log("age rule held on " + frames + " frames (warm=" + (seen.warm || 0) + " cooling=" + (seen.cooling || 0) + " faded=" + (seen.faded || 0) + ") mismatch=" + (mismatch || "none"))
    expect(mismatch, "every frame of the ignored stretch matches the age rule").toBe("")

    // ---- win back ----
    const tWin = live.turnToSeat(SEAT)
    await waitUntil(() => live.landingsOf(SEAT).length >= 2 && live.t() >= tWin + WIN_BACK_HOLD_S && m.runSeconds() >= tWin + WIN_BACK_HOLD_S, WAIT_MS,
      () => "win back: landings=" + live.landingsOf(SEAT).length)
    const win = live.landingsOf(SEAT)[1]
    const dtNext = live.frameAfter(tWin) - tWin
    live.log("WIN BACK on=" + f3(tWin) + " landed=" + f3(win.at) + " offset=" + f3(win.at - tWin) + " (DWELL_S + [0, " + f3(dtNext) + "]) state=" + v.visualState +
      " nodCount=" + v.nodCount + " model_nods=" + m.nods(SEAT) + " chimeCount=" + audio.chimeCount[SEAT] + " skipped=" + audio.skipped)
    expect(win.at - tWin, "win-back landing >= DWELL_S").toBeGreaterThan(DWELL_S - 1e-3)
    expect(win.at - tWin, "win-back landing <= DWELL_S + one frame").toBeLessThan(DWELL_S + dtNext + 1e-3)
    expect(v.visualState, "listener " + SEAT + " after the win-back look").toBe("warm")
    expect(v.nodCount, "ListenerView nodCount after win back").toBe(2)
    expect(m.nods(SEAT), "model nods after win back").toBe(2)
    expect(audio.chimeCount[SEAT], "no extra chime on win back").toBe(1)
    expect(audio.skipped, "audio().skipped (every chime had a source and a clip)").toBe(0)
    live.restoreView()
    live.log("OK attempt=" + attempt + " t_left=" + f3(tLeft) + " warm@" + f3(w1.value.age) + " cooling@" + f3(w2.value.age) + " faded@" + f3(w3.value.age) +
      " chime@" + f3(chimeAge) + " | " + live.dtStats())
  }

  /** Sample the never-contacted listener: state, opacity and every head/body shade colour vs the expected mix. */
  private sampleNC(live: Live): any {
    const m = live.model()
    const vn = live.view(NC)
    const t = m.runSeconds()
    const fade = m.fade(NC)
    const want = mix(rgb(WAITING_INK), rgb(BEFORE), fade)
    // "not amber": blue/red must stay above the midpoint between the warm body and the waiting ink
    const ratio = (c: number[]) => c[2] / Math.max(1e-6, c[0])
    const threshold = (ratio(rgb(WARM_BODY)) + ratio(rgb(WAITING_INK))) / 2
    let maxErr = 0
    let minRatio = Infinity
    let parts = 0
    for (const partName of ["ListenerHead_" + NC, "ListenerBody_" + NC]) {
      const root = findDeep(partName)
      if (!root) continue
      for (let k = 0; k < root.getChildrenCount(); k++) {
        const c = root.getChild(k)
        const mm = /_Shade(\d+)$/.exec(c.name)
        if (!mm) continue
        const vis = c.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
        if (!vis || !vis.mainMaterial) continue
        const col = vis.mainMaterial.mainPass.baseColor as vec4
        const sh = SHADES[parseInt(mm[1])]
        const exp = want.map((x) => x * sh)
        maxErr = Math.max(maxErr, Math.abs(col.r - exp[0]), Math.abs(col.g - exp[1]), Math.abs(col.b - exp[2]), Math.abs(col.a - vn.opacity))
        minRatio = Math.min(minRatio, ratio([col.r, col.g, col.b]))
        parts++
      }
    }
    const glow = findDeep("ListenerGlow_" + NC)
    return {
      t: t,
      model: m.state(NC),
      view: vn.visualState,
      op: vn.opacity,
      wantOp: ncOpacity(m.age(NC)),
      maxErr: maxErr,
      ratio: minRatio,
      threshold: threshold,
      colourOk: maxErr < 0.01,
      glowOn: glow ? glow.enabled : false,
      parts: parts
    }
  }
}
