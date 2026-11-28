// LEAF scenario seat_coverage_fail_reset (design brief, done criterion 5).
// Real path: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel -> views -> End -> Rehearse again.
// A RUN_S run (>= 45 s) that keeps the left half warm (adaptive round-robin) and never looks at the right half, then
// End through the LEAF interactor: coverage < PASS, the ignored (dim) seats pulse once, the kept seats do not, no
// applause. Then Rehearse again through the interactor: every displayed glow 0 and the model glow cleared, every
// listener "waiting", label "End", phase "running".

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {DebriefUI} from "../Scripts/DebriefUI"
import {LABELS, PASS, SEATS} from "../Scripts/PandangConfig"
import {Live, WAIT_MS, f3, findDeep} from "./PandangLive"

const TAG = "PANDANG_TEST seat_coverage_fail_reset"
const RUN_S = 60 // >= 45 s (criterion 5 is checked with a run of at least 45 s)
const HOLD_AFTER_LAND_S = 0.3

@component
export class SeatCoverageFailResetScenario extends Scenario {
  async run(): Promise<void> {
    const keep: number[] = []
    const ignored: number[] = []
    for (let i = 0; i < SEATS; i++) (i < Math.floor(SEATS / 2) ? keep : ignored).push(i)
    expect(keep.length > 0 && ignored.length > 0, "both halves have seats").toBe(true)
    const live = new Live(TAG, this)
    try {
      await live.init()
      await live.freshRun()
      const m = live.model()
      await live.waitRun(0.2)
      const looks = await live.roundRobin(keep, RUN_S, HOLD_AFTER_LAND_S)
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)
      live.log("kept=" + keep.join(",") + " ignored=" + ignored.join(",") + " looks=" + looks.length + " T=" + f3(res.T) + " | " + live.dtStats())
      live.log("DEBRIEF coverage=" + f3(res.coverage) + " pass=" + res.pass + " number=" + live.debrief.numberText() + " glow=" + res.glow.map((g) => f3(g)).join(",") +
        " dim=" + res.dim.join(",") + " applause=" + live.ctrl.audio().applauseCount + " skipped=" + live.ctrl.audio().skipped)

      expect(res.T, "run length").toBeGreaterThan(RUN_S - 1e-3)
      expect(res.coverage, "coverage").toBeLessThan(PASS)
      expect(res.pass, "pass").toBe(false)
      expect(live.ctrl.audio().applauseCount, "applauseCount").toBe(0)
      expect(live.ctrl.audio().skipped, "audio().skipped (every chime had a source and a clip)").toBe(0)
      expect(live.debrief.numberText(), "number text").toBe(DebriefUI.format(res.coverage))
      for (const i of ignored) {
        const v = live.view(i)
        live.log("ignored seat " + i + " glow=" + f3(m.glow(i)) + " pulseCount=" + v.pulseCount + " nodCount=" + v.nodCount)
        expect(v.nodCount, "ignored seat " + i + " never landed").toBe(0)
        expect(res.dim[i], "ignored seat " + i + " is dim").toBe(true)
        expect(v.pulseCount, "pulseCount[" + i + "] (ignored)").toBe(1)
      }
      for (const i of keep) {
        const v = live.view(i)
        live.log("kept seat " + i + " glow=" + f3(m.glow(i)) + " pulseCount=" + v.pulseCount + " nodCount=" + v.nodCount)
        expect(res.dim[i], "kept seat " + i + " is not dim (glow " + f3(m.glow(i)) + ")").toBe(false)
        expect(v.pulseCount, "pulseCount[" + i + "] (kept)").toBe(0)
      }
      for (let i = 0; i < SEATS; i++) expect(live.view(i).cheerCount, "no cheer on a fail [" + i + "]").toBe(0)
      await waitUntil(() => live.label.text === LABELS.again, WAIT_MS, () => "label is " + live.label.text)

      // ---- Rehearse again ----
      await live.press("running")
      await waitUntil(() => m.runSeconds() > 0, WAIT_MS, () => "no model step after Rehearse again") // at least one rendered step
      const glows: string[] = []
      for (let i = 0; i < SEATS; i++) {
        const v = live.view(i)
        const glowObj = findDeep("ListenerGlow_" + i)
        glows.push(f3(live.debrief.displayedGlow(i)) + "/" + f3(m.glow(i)))
        expect(live.debrief.displayedGlow(i), "displayedGlow(" + i + ") after Rehearse again").toBe(0)
        expect(m.glow(i), "attention().glow(" + i + ") after Rehearse again").toBe(0)
        expect(v.visualState, "listener " + i + " after Rehearse again").toBe("waiting")
        expect(glowObj ? glowObj.enabled : false, "ListenerGlow_" + i + " hidden").toBe(false)
        expect(v.pulseCount + v.nodCount + v.cheerCount, "listener " + i + " counters reset").toBe(0)
      }
      const au = live.ctrl.audio()
      expect(au.chimeCount.reduce((a, b) => a + b, 0), "chimeCount cleared after Rehearse again").toBe(0)
      expect(au.applauseCount, "applauseCount after Rehearse again").toBe(0)
      expect(au.playLog.length, "playLog cleared after Rehearse again").toBe(0)
      expect(au.pending(), "no chime still queued after Rehearse again").toBe(0)
      expect(live.debrief.isShown(), "coverage number hidden").toBe(false)
      expect(live.label.text, "label after Rehearse again").toBe(LABELS.end)
      expect(live.ctrl.phase(), "phase after Rehearse again").toBe("running")
      live.log("RESET displayed/model glow=" + glows.join(",") + " states=" + keep.concat(ignored).map((i) => live.view(i).visualState).join(",") +
        " label=" + live.label.text + " phase=" + live.ctrl.phase() + " run_t=" + f3(live.t()))
      live.log("OK coverage=" + f3(res.coverage) + " number=" + DebriefUI.format(res.coverage) + " T=" + f3(res.T) + " looks=" + looks.length)
    } finally {
      live.dispose()
    }
  }
}
