// LEAF scenario dwell_lands (design brief, done criterion 2).
// Real path: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel -> ListenerView.
// Start; turn onto listener 2: its rim shows (aimProgress > 0.3) about 0.6 s run-clock after the turn; turn away at
// 1.2 s -> listener 2 still "waiting", 0 nods; turn back and hold 2.0 s -> "warm", 1 nod, and the model's landing time
// minus the turn-on time = DWELL_S + at most one frame (the frame dt is logged).
// Every time is the Lens run clock. If a preview stall jumps a frame past a window (e.g. the "away at 1.2 s" frame
// arrives after DWELL_S, so the look really lasted 1.5 s), the run is restarted (End + Rehearse again) and logged.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {DWELL_S, GRACE_S, SEATS} from "../Scripts/PandangConfig"
import {Live, StallRetry, WAIT_MS, f3, findDeep} from "./PandangLive"

const TAG = "PANDANG_TEST dwell_lands"
const SEAT = 2
const RIM_AT_S = 0.6 // rim check, run-clock seconds after the turn
const RIM_MIN = 0.3
const AWAY_AT_S = 1.2 // turn away this long after the turn (< DWELL_S)
const AWAY_HOLD_S = 0.5 // stay away at least this long (> GRACE_S) so the dwell resets
const HOLD_S = 2.0
const MAX_ATTEMPTS = 4

@component
export class DwellLandsScenario extends Scenario {
  async run(): Promise<void> {
    expect(SEAT < SEATS, "listener " + SEAT + " exists").toBe(true)
    expect(AWAY_AT_S < DWELL_S && AWAY_HOLD_S > GRACE_S, "fixture timings straddle DWELL_S / GRACE_S").toBe(true)
    const live = new Live(TAG, this)
    try {
      await live.init()
      expect(live.ctrl.phase(), "phase before Start").toBe("idle")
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
    await live.waitRun(0.2)
    expect(v.visualState, "listener " + SEAT + " before any look").toBe("waiting")

    // ---- look 1: rim fills, turn away before DWELL_S ----
    const tOn1 = live.turnToSeat(SEAT)
    live.log("attempt=" + attempt + " look1 on t=" + f3(tOn1))
    await waitUntil(() => v.aimProgress > RIM_MIN || live.t() >= tOn1 + AWAY_AT_S, WAIT_MS, () => "rim never filled")
    const tRim = live.t()
    const prog = v.aimProgress
    const stepT = m.runSeconds()
    if (!(prog > RIM_MIN)) throw new StallRetry("rim not above " + RIM_MIN + " before " + AWAY_AT_S + " s (frame at +" + f3(tRim - tOn1) + ")")
    const tNext1 = live.frameAfter(tOn1)
    live.log("rim progress=" + f3(prog) + " seen_at=+" + f3(tRim - tOn1) + "s (target ~" + RIM_AT_S + ") step_t=" + f3(stepT) +
      " first_frame_after_turn=+" + f3(tNext1 - tOn1))
    expect(prog, "rim progress while aimed, before landing").toBeLessThan(1)
    expect(prog, "rim progress = model dwell progress").toBeCloseTo(m.dwellProgress(SEAT), 4)
    // the dwell counts run-clock time from the first aimed step (the turn frame or the next one)
    const dwellS = prog * DWELL_S
    expect(dwellS, "dwell <= run time since the turn").toBeLessThan(stepT - tOn1 + 1e-3)
    if (isFinite(tNext1)) expect(dwellS, "dwell >= run time since the first frame after the turn").toBeGreaterThan(stepT - tNext1 - 1e-3)
    const rim = this.rimFillEnabled(SEAT)
    expect(rim, "ListenerRim_" + SEAT + "/RimFill enabled (rim visible)").toBe(true)
    expect(m.nods(SEAT), "no landing yet").toBe(0)

    await live.waitRun(tOn1 + AWAY_AT_S)
    const tAwayFrame = live.t()
    if (m.nods(SEAT) > 0) {
      // only legitimate if the frame that should have been at 1.2 s arrived after DWELL_S (a stall)
      expect(tAwayFrame - tOn1, "a landing before turning away needs a held look >= DWELL_S").toBeGreaterThan(DWELL_S - 1e-3)
      throw new StallRetry("away frame arrived at +" + f3(tAwayFrame - tOn1) + " s >= DWELL_S, the look really lasted that long")
    }
    const tOff = live.turnEmpty()
    live.log("look1 off t=" + f3(tOff) + " held=" + f3(tOff - tOn1) + "s nods=" + m.nods(SEAT))
    await waitUntil(() => live.t() >= tOff + AWAY_HOLD_S && m.dwellTarget() === null && m.runSeconds() > tOff, WAIT_MS,
      () => "dwell target still " + m.dwellTarget())
    expect(v.visualState, "listener " + SEAT + " after a " + AWAY_AT_S + " s look").toBe("waiting")
    expect(v.nodCount, "ListenerView nodCount after the short look").toBe(0)
    expect(m.nods(SEAT), "model nods after the short look").toBe(0)
    expect(live.landingsOf(SEAT).length, "no landing recorded").toBe(0)
    expect(v.aimProgress, "rim cleared after looking away").toBe(0)
    live.log("short look: state=" + v.visualState + " nodCount=" + v.nodCount + " model_nods=" + m.nods(SEAT) + " t=" + f3(live.t()))

    // ---- look 2: hold HOLD_S, contact lands at DWELL_S ----
    const tOn2 = live.turnToSeat(SEAT)
    live.log("look2 on t=" + f3(tOn2))
    await waitUntil(() => live.t() >= tOn2 + HOLD_S && live.landingsOf(SEAT).length > 0 && m.runSeconds() >= tOn2 + HOLD_S, WAIT_MS,
      () => "hold: t=" + f3(live.t()) + " landings=" + live.landingsOf(SEAT).length)
    const land = live.landingsOf(SEAT)[0]
    const tNext2 = live.frameAfter(tOn2)
    const frameDt = tNext2 - tOn2
    const offset = land.at - tOn2
    live.log("LANDING on=" + f3(tOn2) + " landed_at=" + f3(land.at) + " offset=" + f3(offset) + " want=" + DWELL_S +
      " + [0, frame_dt=" + f3(frameDt) + "] (landing step t=" + f3(land.stepT) + ", step overshoot=" + f3(land.stepT - land.at) + ")")
    expect(offset, "landing - turn-on >= DWELL_S").toBeGreaterThan(DWELL_S - 1e-3)
    expect(offset, "landing - turn-on <= DWELL_S + one frame dt (" + f3(frameDt) + ")").toBeLessThan(DWELL_S + frameDt + 1e-3)
    expect(v.visualState, "listener " + SEAT + " after a " + HOLD_S + " s look").toBe("warm")
    expect(v.nodCount, "ListenerView nodCount").toBe(1)
    expect(m.nods(SEAT), "model nods").toBe(1)
    for (let i = 0; i < SEATS; i++) if (i !== SEAT) expect(m.nods(i), "no other listener landed (" + i + ")").toBe(0)
    live.restoreView()
    live.log("OK attempt=" + attempt + " offset_minus_dwell=" + f3(offset - DWELL_S) + " frame_dt=" + f3(frameDt) + " | " + live.dtStats())
  }

  private rimFillEnabled(i: number): boolean {
    const lis = findDeep("ListenerRim_" + i)
    if (!lis) return false
    for (let k = 0; k < lis.getChildrenCount(); k++) {
      const c = lis.getChild(k)
      if (c.name === "RimFill") return c.enabled && c.isEnabledInHierarchy
    }
    return false
  }
}
