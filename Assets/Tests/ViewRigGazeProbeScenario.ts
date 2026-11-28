// LEAF probe probe_viewrig_gaze: does rotating the ViewRig parent turn the view that GazeSource.viewDir() reads,
// or does DeviceTracking on the child Camera override it? Rotates ViewRig 30 deg about +Y, polls viewDir() for a
// change (state poll with a timeout), restores the rotation and logs the measured answer. It records a fact; the
// only assertions are that the measurement itself ran.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, nextFrame, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {GazeSource} from "../Scripts/GazeSource"

const TAG = "PANDANG_TEST probe_viewrig_gaze"
const TURN_DEG = 30
const WAIT_MS = 20000
const RAD = Math.PI / 180

function angleDeg(a: vec3, b: vec3): number {
  return Math.acos(Math.max(-1, Math.min(1, a.normalize().dot(b.normalize())))) / RAD
}

@component
export class ViewRigGazeProbeScenario extends Scenario {
  async run(): Promise<void> {
    const rig = findSceneObjectByName("ViewRig")
    expect(rig !== undefined, "ViewRig exists").toBe(true)
    let gaze: GazeSource | null = null
    await waitUntil(() => {
      gaze = rig.getComponent(GazeSource.getTypeName()) as GazeSource
      return !!gaze
    }, WAIT_MS, () => "no GazeSource on ViewRig")
    expect(gaze.isTestAim(), "no test aim override active").toBe(false)
    await nextFrame()

    const tr = rig.getTransform()
    const rot0 = tr.getLocalRotation()
    const d0 = gaze.viewDir()
    tr.setLocalRotation(quat.angleAxis(TURN_DEG * RAD, vec3.up()).multiply(rot0))
    let turned = true
    try {
      await waitUntil(() => angleDeg(gaze.viewDir(), d0) > TURN_DEG / 2, 5000)
    } catch (e) {
      turned = false
    }
    // a few more frames so a per-frame DeviceTracking write would have had the chance to undo it
    for (let i = 0; i < 10; i++) await nextFrame()
    const d1 = gaze.viewDir()
    const moved = angleDeg(d1, d0)
    const signed = (Math.atan2(-d1.x, -d1.z) - Math.atan2(-d0.x, -d0.z)) / RAD
    tr.setLocalRotation(rot0)
    print(TAG + " RESULT viewrig_turn_deg=" + TURN_DEG + " viewDir_moved_deg=" + moved.toFixed(2) +
      " viewDir_yaw_delta_deg=" + signed.toFixed(2) + " turned=" + (turned && moved > TURN_DEG / 2))
    expect(isFinite(moved), "measurement ran").toBe(true)
  }
}
