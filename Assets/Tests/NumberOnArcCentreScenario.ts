// LEAF scenario number_on_arc_centre (turn 07).
// The coverage number (CoverageNumber) sits above the centre of the arc: on the arc centre line (x within 1 cm of the
// arc origin x, measured in the start-yaw frame so it also holds for a turned start), ARC_RADIUS_CM from the arc origin
// (+-1 cm), and its vertical centre DIGIT_CM / 2 + NUMBER_GAP_CM above the head tops (+-1 cm). Checked after Start and
// again after End (debrief). Every expected number derives from PandangConfig; the head tops are also cross-checked
// against SeatArc's own figure(i).headTopY. The number is hidden while running and shown with the floored percent in the
// debrief. Real path: MainButton is pressed through the LEAF interactor (Live.press), nothing is called directly.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {DebriefUI} from "../Scripts/DebriefUI"
import {ARC_RADIUS_CM, DIGIT_CM, FIGURE_CM, NUMBER_GAP_CM, SEATS, seatTopBelowEyeCm} from "../Scripts/PandangConfig"
import {Live, WAIT_MS, f3} from "./PandangLive"

const TAG = "PANDANG_TEST number_on_arc_centre"
const TOL_CM = 1

@component
export class NumberOnArcCentreScenario extends Scenario {
  async run(): Promise<void> {
    const live = new Live(TAG, this)
    try {
      await live.init()
      const numObj = findSceneObjectByName("CoverageNumber")
      expect(numObj !== undefined, "CoverageNumber exists").toBe(true)
      const pose = live.ctrl.startPose()
      expect(pose !== null, "start pose captured").toBe(true)
      const origin = pose.pos
      const yaw = pose.yawRad

      const wantHeadTopY = origin.y + seatTopBelowEyeCm() + FIGURE_CM
      const wantCentreY = wantHeadTopY + NUMBER_GAP_CM + DIGIT_CM / 2
      live.log("expected from PandangConfig: arc origin=(" + f3(origin.x) + "," + f3(origin.y) + "," + f3(origin.z) + ") yaw_deg=" + f3((yaw * 180) / Math.PI) +
        " ARC_RADIUS_CM=" + ARC_RADIUS_CM + " head_top_y=" + f3(wantHeadTopY) + " gap=" + NUMBER_GAP_CM + " digit/2=" + f3(DIGIT_CM / 2) + " centre_y=" + f3(wantCentreY))

      const check = (when: string): void => {
        const p = numObj.getTransform().getWorldPosition()
        const rel = quat.angleAxis(-yaw, vec3.up()).multiplyVec3(p.sub(origin)) // start-yaw frame: x = right, -z = forward
        const lateral = rel.x
        const dist = Math.sqrt(rel.x * rel.x + rel.z * rel.z)
        const headTopY = live.arc.figure(Math.floor(SEATS / 2)).headTopY
        const centreAboveHeads = p.y - headTopY
        live.log(when + " number world=(" + f3(p.x) + "," + f3(p.y) + "," + f3(p.z) + ") world_dx_from_arc_origin=" + f3(p.x - origin.x) +
          " lateral_cm=" + f3(lateral) + " dist_from_origin_cm=" + f3(dist) + " (want " + ARC_RADIUS_CM + ")" +
          " head_top_y(SeatArc)=" + f3(headTopY) + " centre_above_heads_cm=" + f3(centreAboveHeads) + " (want " + f3(DIGIT_CM / 2 + NUMBER_GAP_CM) + ")")
        expect(Math.abs(lateral), when + ": number on the arc centre line (cm)").toBeLessThan(TOL_CM)
        expect(Math.abs(p.x - origin.x), when + ": number world x vs arc origin x (cm, start yaw 0)").toBeLessThan(yaw === 0 ? TOL_CM : 1e9)
        expect(Math.abs(dist - ARC_RADIUS_CM), when + ": distance from the arc origin vs ARC_RADIUS_CM (cm)").toBeLessThan(TOL_CM)
        expect(Math.abs(headTopY - wantHeadTopY), when + ": SeatArc head top vs PandangConfig head top (cm)").toBeLessThan(TOL_CM)
        expect(Math.abs(centreAboveHeads - (DIGIT_CM / 2 + NUMBER_GAP_CM)), when + ": vertical centre above the head tops (cm)").toBeLessThan(TOL_CM)
      }

      // ---- after Start ----
      await live.freshRun()
      expect(live.ctrl.phase(), "phase after Start").toBe("running")
      expect(live.debrief.isShown(), "number hidden while running").toBe(false)
      check("after Start")

      // ---- after End (debrief) ----
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)
      await waitUntil(() => live.debrief.isShown(), WAIT_MS, () => "number not shown in debrief")
      expect(live.debrief.numberText(), "number text in debrief").toBe(DebriefUI.format(res.coverage))
      const numText = live.debrief.numberTextComponent()
      expect(numText !== null, "CoverageNumber has its Text").toBe(true)
      expect(numText.enabled, "number Text enabled in debrief").toBe(true)
      live.log("debrief number text=" + live.debrief.numberText())
      check("after End")

      // ---- Rehearse again keeps the number on the same spot (hidden, arc not moved) ----
      await live.press("running")
      expect(live.debrief.isShown(), "number hidden again after Rehearse again").toBe(false)
      check("after Rehearse again")
      live.log("OK number on the arc centre after Start, End and Rehearse again")
    } finally {
      live.dispose()
    }
  }
}
