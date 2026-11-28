// LEAF probe probe_number_size (turn 07): measurement, not a pass/fail check of the layout.
// Drives Start -> End through the LEAF interactor, then shows "88%" on the real CoverageNumber (DebriefUI.show with a
// synthetic 0.88 result: a test display only) and prints what the Text component itself reports: its font size, the
// object's world scale, getBoundingBox() of the whole string and of each glyph (Text-local units), and the world position.
// The scenario ends with "88%" still displayed so the preview can be captured / queried afterwards. It asserts only that
// the probe ran and that a bounding box exists.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {DIGIT_CM, NUMBER_TEXT_SIZE, SEATS, TEXT_SIZE_PER_CAP_CM} from "../Scripts/PandangConfig"
import {Live, f3} from "./PandangLive"

const TAG = "PANDANG_TEST probe_number_size"

function rectStr(r: Rect): string {
  return "left=" + f3(r.left) + " right=" + f3(r.right) + " bottom=" + f3(r.bottom) + " top=" + f3(r.top) + " w=" + f3(r.right - r.left) + " h=" + f3(r.top - r.bottom)
}

@component
export class NumberSizeProbeScenario extends Scenario {
  async run(): Promise<void> {
    const live = new Live(TAG, this)
    try {
      await live.init()
      await live.freshRun()
      await live.press("debrief")
      const glow: number[] = []
      const dim: boolean[] = []
      for (let i = 0; i < SEATS; i++) {
        glow.push(0.88)
        dim.push(false)
      }
      live.debrief.show({T: 60, glow: glow, coverage: 0.88, pass: true, dim: dim})
      await sleep(1500)
      const obj = findSceneObjectByName("CoverageNumber")
      const t = live.debrief.numberTextComponent()
      expect(t !== null, "CoverageNumber has its Text").toBe(true)
      const ws = obj.getTransform().getWorldScale()
      const wp = obj.getTransform().getWorldPosition()
      live.log("text='" + t.text + "' size=" + t.size + " NUMBER_TEXT_SIZE=" + NUMBER_TEXT_SIZE + " world_scale=(" + f3(ws.x) + "," + f3(ws.y) + "," + f3(ws.z) + ") world_pos=(" + f3(wp.x) + "," + f3(wp.y) + "," + f3(wp.z) + ")")
      const whole = t.getBoundingBox()
      live.log("getBoundingBox() whole string (Text-local): " + rectStr(whole))
      live.log("  x world scale: whole string width_cm=" + f3((whole.right - whole.left) * ws.x) + " height_cm=" + f3((whole.top - whole.bottom) * ws.y))
      for (let k = 0; k < t.text.length; k++) {
        const r = t.getBoundingBox(k, k + 1)
        live.log("  glyph " + k + " '" + t.text.charAt(k) + "' (Text-local): " + rectStr(r) + " | cm: w=" + f3((r.right - r.left) * ws.x) + " h=" + f3((r.top - r.bottom) * ws.y))
      }
      live.log("config: DIGIT_CM=" + DIGIT_CM + " TEXT_SIZE_PER_CAP_CM=" + TEXT_SIZE_PER_CAP_CM + " hFOV_width_at_250cm=145")
      expect(whole.right - whole.left > 0, "the string has a bounding box").toBe(true)
    } finally {
      live.dispose()
    }
  }
}
