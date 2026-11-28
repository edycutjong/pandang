// LEAF capture run capture_take2: NOT a done-criterion check. The demo video's pass take, with the view driven by
// this script (labelled so in the video). Real path: ViewRig -> Camera -> GazeSource -> AimResolver -> AttentionModel
// -> views -> End (LEAF interactor) -> debrief; no test-aim override.
// A circular round-robin, left to right, holding each listener only until it nods (HOLD_S after the landing) and
// turning straight on, about 2 s door to door, for about RUN_S; every listener cools a little while the view is away
// (about 10 s per lap, past COOL_START_S) and none fades. Then the start pose, End (meant to pass), the debrief and
// applause held at the start pose, then a hard cut of the view straight back STEP_BACK_CM for the whole lit plan.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {PASS} from "../Scripts/PandangConfig"
import {DemoRig, turnSeconds} from "./DemoRig"
import {Live, angleDeg, f3} from "./PandangLive"

const TAG = "PANDANG_DEMO2"
const RR = [0, 1, 2, 3, 4, 5]
const LEAD_S = 1.5
const HOLD_S = 0.25 // after each landing: the nod starts, then on to the next
const RUN_S = 88.5 // stop starting looks after this run-clock; End lands at about 90 s
const DEBRIEF_HOLD_S = 8.0 // the film ends on this view
const STEP_BACK_CM = 400
const OVERVIEW_HOLD_S = 5.0

@component
export class DemoTake2Scenario extends Scenario {
  async run(): Promise<void> {
    const live = new Live(TAG, this)
    const rig = new DemoRig(live, this, TAG)
    let pos0: vec3 | null = null
    try {
      await live.init()
      rig.start()
      pos0 = rig.rigTr.getWorldPosition()
      const home = rig.rigTr.getWorldRotation()
      rig.mark("ready")
      await rig.delay(LEAD_S)
      await live.freshRun()
      const m = live.model()
      rig.mark("started")

      let k = 0
      while (live.t() < RUN_S) {
        const s = RR[k % RR.length]
        const at = await rig.look(s, HOLD_S, turnSeconds(rig.angleTo(s), true))
        k++
        if (k % RR.length === 0 || k <= RR.length) rig.mark("landed", "seat=" + s + " at=" + f3(at) + " look=" + k)
      }
      rig.mark("rr_end", "looks=" + k + " chimes=" + [0, 1, 2, 3, 4, 5].map((s) => m.chimes(s)).join(","))

      const back = angleDeg(live.gaze.viewDir(), home.multiplyVec3(new vec3(0, 0, -1)))
      await rig.move(home, null, turnSeconds(back, true))
      rig.mark("home")
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)
      rig.mark("debrief", "coverage=" + f3(res.coverage) + " pass=" + res.pass + " number=" + live.debrief.numberText() +
        " glow=" + res.glow.map((x) => f3(x)).join(",") + " chimes=" + [0, 1, 2, 3, 4, 5].map((s) => m.chimes(s)).join(",") +
        " applause=" + live.ctrl.audio().applauseCount + " T=" + f3(res.T))
      expect(res.coverage, "coverage").toBeGreaterThan(PASS - 1e-9)
      expect(res.pass, "pass").toBe(true)
      for (const s of RR) expect(m.chimes(s), "listener " + s + " never faded").toBe(0)
      await rig.delay(DEBRIEF_HOLD_S)

      rig.rigTr.setWorldPosition(pos0.sub(DemoRig.flatForward(home).uniformScale(STEP_BACK_CM)))
      rig.mark("overview", "step_back_cm=" + STEP_BACK_CM)
      await rig.delay(OVERVIEW_HOLD_S)
      rig.mark("done", live.dtStats())
    } finally {
      rig.stop()
      if (pos0 && rig.rigTr) rig.rigTr.setWorldPosition(pos0)
      live.dispose()
    }
  }
}
