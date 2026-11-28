// LEAF probe probe_ik_head: does LEAF's IKBodyInteractor (createIKInteractor) turn the head / camera?
// Triggers MainButton (about 22 deg below the start view, outside the IK 15 deg FOV half-angle, so the head
// controller is asked to aim) and records the largest angle the camera forward / GazeSource.viewDir() moved during
// the reach. Also records whether the press landed (phase running). Records a fact; it asserts only that it ran.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {createIKInteractor} from "Leaf.lspkg/Interactors/interactor/ik/visualizer/BitmojiAvatar"
import {IKBodyInteractor} from "Leaf.lspkg/Interactors/interactor/ik/IKBodyInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {GazeSource} from "../Scripts/GazeSource"
import {PandangController} from "../Scripts/PandangController"

const TAG = "PANDANG_TEST probe_ik_head"
const WAIT_MS = 30000
const RAD = Math.PI / 180

function angleDeg(a: vec3, b: vec3): number {
  return Math.acos(Math.max(-1, Math.min(1, a.normalize().dot(b.normalize())))) / RAD
}

@component
export class IKHeadProbeScenario extends Scenario {
  async run(): Promise<void> {
    const ctrlObj = findSceneObjectByName("PandangController")
    const rig = findSceneObjectByName("ViewRig")
    let ctrl: PandangController | null = null
    let gaze: GazeSource | null = null
    let button: Interactable | undefined
    await waitUntil(() => {
      ctrl = ctrlObj.getComponent(PandangController.getTypeName()) as PandangController
      gaze = rig.getComponent(GazeSource.getTypeName()) as GazeSource
      button = findInteractableByName("MainButton", undefined, true)
      return !!ctrl && !!gaze && !!button && (ctrl as any).ready === true && (ctrl as any).startPos !== null
    }, WAIT_MS, () => "Lens not ready")

    const ik: IKBodyInteractor = createIKInteractor()
    let avatarReady = true
    try {
      await ik.ready
    } catch (e) {
      avatarReady = false
    }

    const d0 = gaze.viewDir()
    let maxMoved = 0
    const ev = this.createEvent("UpdateEvent")
    ev.bind(() => {
      maxMoved = Math.max(maxMoved, angleDeg(gaze.viewDir(), d0))
    })
    let triggerError = ""
    try {
      await ik.trigger(button)
    } catch (e) {
      triggerError = "" + e
    }
    try {
      await waitUntil(() => ctrl.phase() === "running", WAIT_MS)
    } catch (e) {}
    ev.enabled = false
    print(TAG + " RESULT avatar_ready=" + avatarReady + " head_max_turn_deg=" + maxMoved.toFixed(2) +
      " phase=" + ctrl.phase() + " trigger_error=" + (triggerError || "none"))
    expect(isFinite(maxMoved), "measurement ran").toBe(true)
  }
}
