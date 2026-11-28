// LEAF capture run capture_take1: NOT a done-criterion check. The demo video's uncut Start -> End take, with the view
// driven by this script (labelled so in the video). Real path: ViewRig -> Camera -> GazeSource -> AimResolver ->
// AttentionModel -> views -> End (LEAF interactor) -> debrief; no test-aim override.
// Seats 0..5 run left to right (bearings -60..60). Beats: a 1 s glance at the nearest left listener (2) lands nothing;
// hold on the rightmost (5) until it lands; then favour the left (2, 1, 0, 1, rest on 2) while 3 and 4, never looked
// at, fade and chime at FADE_END_S and 5 cools, slumps, fades and chimes FADE_END_S after its look; right after that
// chime, a slow turn wins 5 back (it warms and nods, no extra chime); back to the start pose; End (meant to fail);
// hold the debrief; then a hard cut of the view straight back STEP_BACK_CM for the whole lit seating plan.
// The left-hand look holds stretch so that 2 lands just before 5's chime; the order and timing were planned on the
// reference model so that no left listener fades before End. It asserts what it shows and prints PANDANG_DEMO marks.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {resolveAim} from "../Scripts/AimResolver"
import {DWELL_S, FADE_END_S} from "../Scripts/PandangConfig"
import {DemoRig, turnSeconds} from "./DemoRig"
import {Live, WAIT_MS, angleDeg, f3} from "./PandangLive"

const TAG = "PANDANG_DEMO1"
const GLANCE = 2 // nearest left listener: a 1 s glance does nothing
const GLANCE_S = 0.6 // after the glide settles; the aim also crosses the figure during both glides (about 1 s on it in all)
const RIGHT = 5 // rightmost: landed first, then ignored, then won back
const LEFT_SEQ = [2, 1, 0, 1] // favour the left
const REST = 2 // the warm left listener the view rests on when 5 chimes
const LEAD_S = 1.5 // idle Start view before the press (the video's ~2 s lead)
const REVEAL_S = 1.2 // stay at the start pose while the listeners appear
const HOLD_FIRST_S = 1.0 // after 5's first landing: warm + nod in real time
const HOLD_MIN_S = 0.3 // after a left landing
const REST_BEFORE_CHIME_S = 0.7 // 2 lands this long before 5's predicted chime
const AFTER_CHIME_S = 1.0
const WINBACK_TURN_S = 1.8 // the slow turn right onto the faded listener
const WARM_S = 3.0 // after the win-back lands: it breathes warm
const DEBRIEF_HOLD_S = 4.0
const STEP_BACK_CM = 400
const OVERVIEW_HOLD_S = 5.0

@component
export class DemoTake1Scenario extends Scenario {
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
      await rig.waitT(REVEAL_S)
      const aimedHome = resolveAim(live.gaze.viewOrigin(), live.gaze.viewDir(), live.arc.figures(), live.buttonUI.buttonRect())
      expect(aimedHome === null, "the start pose aims at nobody").toBe(true)

      // a glance: GLANCE_S on the nearest left listener lands nothing
      const g0 = live.landingsOf(GLANCE).length
      await rig.aimSeat(GLANCE, turnSeconds(rig.angleTo(GLANCE), false))
      const tg = live.t()
      rig.mark("glance_on", "seat=" + GLANCE)
      await rig.waitT(tg + GLANCE_S)
      rig.mark("glance_off", "seat=" + GLANCE)

      // the rightmost listener: hold until it lands
      const at5 = await rig.look(RIGHT, HOLD_FIRST_S, turnSeconds(rig.angleTo(RIGHT), false))
      expect(live.landingsOf(GLANCE).length, "the glance landed nothing").toBe(g0)
      rig.mark("landed", "seat=" + RIGHT + " at=" + f3(at5))
      const leave5 = live.t()
      const chimePred = leave5 + 0.15 + FADE_END_S // the aim leaves 5 early in the glide
      const restLand = chimePred - REST_BEFORE_CHIME_S

      // favour the left; stretch the holds so REST lands just before 5's chime
      let cur = RIGHT
      for (let k = 0; k < LEFT_SEQ.length; k++) {
        let fixed = 0
        let prev = cur
        const rest = LEFT_SEQ.slice(k).concat([REST])
        for (const s of rest) {
          fixed += turnSeconds(angleDeg(live.arc.aimPoint(prev).sub(live.gaze.viewOrigin()).normalize(),
            live.arc.aimPoint(s).sub(live.gaze.viewOrigin()).normalize()), false) + DWELL_S + 0.03
          prev = s
        }
        const n = LEFT_SEQ.length - k
        const extra = Math.max(0, (restLand - live.t() - fixed - n * HOLD_MIN_S) / n)
        const s = LEFT_SEQ[k]
        const at = await rig.look(s, HOLD_MIN_S + extra, turnSeconds(rig.angleTo(s), false))
        rig.mark("landed", "seat=" + s + " at=" + f3(at) + " hold=" + f3(HOLD_MIN_S + extra))
        cur = s
      }
      const atRest = await rig.look(REST, 0, turnSeconds(rig.angleTo(REST), false))
      rig.mark("rest", "seat=" + REST + " at=" + f3(atRest) + " chime_pred=" + f3(chimePred))

      await waitUntil(() => m.chimes(RIGHT) >= 1, WAIT_MS, () => "listener " + RIGHT + " has not chimed")
      const tChime = live.t()
      rig.mark("chimed", "seat=" + RIGHT + " chimes=" + m.chimes(RIGHT) + " c3=" + m.chimes(3) + " c4=" + m.chimes(4))
      for (const s of [0, 1, 2]) expect(m.chimes(s), "left listener " + s + " has not chimed").toBe(0)
      await rig.waitT(tChime + AFTER_CHIME_S)

      // win it back: a slow turn right, hold until it lands, let it breathe warm
      rig.mark("winback_turn")
      const atW = await rig.look(RIGHT, WARM_S, WINBACK_TURN_S)
      rig.mark("winback", "seat=" + RIGHT + " at=" + f3(atW) + " chimes=" + m.chimes(RIGHT))
      expect(m.chimes(RIGHT), "listener " + RIGHT + " chimed exactly once (no extra chime on the win-back)").toBe(1)

      // back to the start pose; End
      const back = angleDeg(live.gaze.viewDir(), home.multiplyVec3(new vec3(0, 0, -1)))
      await rig.move(home, null, turnSeconds(back, false))
      rig.mark("home")
      for (const s of [0, 1, 2]) expect(m.chimes(s), "left listener " + s + " never faded").toBe(0)
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)
      rig.mark("debrief", "coverage=" + f3(res.coverage) + " pass=" + res.pass + " number=" + live.debrief.numberText() +
        " glow=" + res.glow.map((x) => f3(x)).join(",") + " chimes=" + [0, 1, 2, 3, 4, 5].map((s) => m.chimes(s)).join(",") +
        " T=" + f3(res.T))
      expect(res.pass, "this take is meant to fail").toBe(false)
      await rig.delay(DEBRIEF_HOLD_S)

      // labelled hard cut: the view straight back along the start heading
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
