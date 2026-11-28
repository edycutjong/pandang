// LEAF scenario seat_coverage_pass (design brief, done criterion 4).
// Real path: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel -> views -> End -> debrief.
// A RUN_S round-robin over every seat (adaptive looks: hold until the contact landed + 0.3 s run-clock, then the next
// seat), then End through the LEAF interactor. Asserts: coverage >= PASS, one applause, every listener cheered once,
// label "Rehearse again", every displayed glow within 0.02 of the model's glow, number text = DebriefUI.format(coverage).
// The exact 90 s fixture numbers are proven by model_reference; this proves the live path end to end.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {DebriefUI} from "../Scripts/DebriefUI"
import {LABELS, PASS, SEATS} from "../Scripts/PandangConfig"
import {Live, WAIT_MS, f3} from "./PandangLive"

const TAG = "PANDANG_TEST seat_coverage_pass"
const RUN_S = 90
const HOLD_AFTER_LAND_S = 0.3
const GLOW_TOL = 0.02

@component
export class SeatCoveragePassScenario extends Scenario {
  async run(): Promise<void> {
    const live = new Live(TAG, this)
    try {
      await live.init()
      await live.freshRun()
      const m = live.model()
      const all: number[] = []
      for (let i = 0; i < SEATS; i++) all.push(i)
      await live.waitRun(0.2)
      const looks = await live.roundRobin(all, RUN_S, HOLD_AFTER_LAND_S)
      const tEndCall = live.t()
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)

      const perSeat: number[] = []
      for (let i = 0; i < SEATS; i++) perSeat.push(looks.filter((l) => l.seat === i).length)
      live.log("looks=" + looks.length + " per_seat=" + perSeat.join(",") + " end_pressed_from_t=" + f3(tEndCall) + " T=" + f3(res.T) + " | " + live.dtStats())
      live.log("DEBRIEF coverage=" + f3(res.coverage) + " pass=" + res.pass + " number=" + live.debrief.numberText() + " glow=" + res.glow.map((g) => f3(g)).join(",") +
        " applause=" + live.ctrl.audio().applauseCount + " skipped=" + live.ctrl.audio().skipped + " label=" + live.label.text)

      expect(res.T, "run length").toBeGreaterThan(RUN_S - 1e-3)
      for (let i = 0; i < SEATS; i++) expect(perSeat[i] > 0, "listener " + i + " was looked at").toBe(true)
      expect(res.coverage, "coverage").toBeGreaterThan(PASS - 1e-9)
      expect(res.pass, "pass").toBe(true)
      expect(res.coverage, "debrief coverage = model coverage").toBeCloseTo(m.coverage(), 6)
      expect(live.ctrl.audio().applauseCount, "applauseCount").toBe(1)
      expect(live.ctrl.audio().skipped, "audio().skipped (every chime had a source and a clip)").toBe(0)
      for (let i = 0; i < SEATS; i++) {
        const v = live.view(i)
        const shown = live.debrief.displayedGlow(i)
        const g = m.glow(i)
        live.log("seat " + i + " glow=" + f3(g) + " displayed=" + f3(shown) + " cheerCount=" + v.cheerCount + " pulseCount=" + v.pulseCount + " visual=" + v.visualState)
        expect(v.cheerCount, "cheerCount[" + i + "]").toBe(1)
        expect(v.pulseCount, "no pulse on a pass [" + i + "]").toBe(0)
        expect(Math.abs(shown - g), "displayedGlow(" + i + ") vs attention().glow(" + i + ")").toBeLessThan(GLOW_TOL)
      }
      await waitUntil(() => live.label.text === LABELS.again, WAIT_MS, () => "label is " + live.label.text)
      expect(live.label.text, "label after End").toBe("Rehearse again")
      expect(live.debrief.isShown(), "coverage number shown").toBe(true)
      expect(live.debrief.numberText(), "number text").toBe(DebriefUI.format(res.coverage))
      expect(live.ctrl.phase(), "phase").toBe("debrief")
      live.log("OK coverage=" + f3(res.coverage) + " number=" + live.debrief.numberText() + " T=" + f3(res.T) + " looks=" + looks.length)
    } finally {
      live.dispose()
    }
  }
}
