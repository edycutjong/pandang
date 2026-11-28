// LEAF scenario start_spawns_arc (design brief, done criterion 1).
// Presses Start through a LEAF interactor (real InteractionKit hover -> trigger start -> trigger end on the button's
// Interactable, no direct onPress() call), then checks the phase, the spawned arc geometry and the label. Last, the
// controller's double-click guard is checked deterministically with two direct onPress() calls in one frame (End,
// then Rehearse again): the second call of each pair is inside MIN_PHASE_S and must change nothing.
// Waits are state polls with generous timeouts (the preview can stall for seconds); nothing asserts on timing.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {PandangController} from "../Scripts/PandangController"
import {ARC_RADIUS_CM, ARC_SPAN_DEG, BUTTON_DIST_CM, BUTTON_DROP_CM, LABELS, MIN_PHASE_S, SEATS} from "../Scripts/PandangConfig"

const TAG = "PANDANG_TEST start_spawns_arc"
const WAIT_MS = 30000
const BEARING_TOL_DEG = 1
const RADIUS_TOL_CM = 5
const RAD = Math.PI / 180

function f2(x: number): string {
  return (Math.round(x * 100) / 100).toFixed(2)
}

/** Bearing (deg, + = right of the start view) and horizontal distance of p seen from the start pose. */
function bearingFrom(origin: vec3, yawRad: number, p: vec3): {deg: number; distCm: number} {
  const local = quat.angleAxis(-yawRad, vec3.up()).multiplyVec3(p.sub(origin))
  return {deg: Math.atan2(local.x, -local.z) / RAD, distCm: Math.sqrt(local.x * local.x + local.z * local.z)}
}

@component
export class StartSpawnsArcScenario extends Scenario {
  async run(): Promise<void> {
    const N = SEATS
    expect(N >= 2, "SEATS must be >= 2 for the spread formula").toBe(true)

    // ---- wait for the Lens to be ready (state, not time) ----
    const ctrlObj = findSceneObjectByName("PandangController")
    expect(ctrlObj !== undefined, "PandangController scene object exists").toBe(true)
    let ctrl: PandangController | null = null
    await waitUntil(
      () => {
        ctrl = ctrlObj.getComponent(PandangController.getTypeName()) as PandangController
        return !!ctrl && ctrl.isReady() && ctrl.startPose() !== null
      },
      WAIT_MS,
      () => "PandangController not ready / start pose not captured"
    )
    expect(ctrl.phase(), "phase before the press").toBe("idle")

    let button: Interactable | undefined
    await waitUntil(
      () => {
        button = findInteractableByName("MainButton", undefined, true)
        return button !== undefined
      },
      WAIT_MS,
      () => "no enabled Interactable on MainButton"
    )
    const labelObj = findSceneObjectByName("MainButtonLabel")
    const label = labelObj.getComponent("Component.Text") as Text
    expect(label.text, "label before the press").toBe(LABELS.start)
    expect(findSceneObjectByName("Listener_0") === undefined, "no listeners before Start").toBe(true)

    // ---- press MainButton through the LEAF interactor ----
    const interactor = new DefaultLeafInteractor("PandangTestInteractor")
    interactor.eventTimeoutMs = WAIT_MS
    await interactor.trigger(button)
    await waitUntil(() => ctrl.phase() === "running", WAIT_MS, () => "phase is " + ctrl.phase())

    // 1. phase
    expect(ctrl.phase(), "phase after Start").toBe("running")
    // ---- the start pose: the controller's own, cross-checked against the world-locked button ----
    const pose = ctrl.startPose()
    expect(pose !== null, "start pose captured").toBe(true)
    const origin = pose.pos
    const yaw = pose.yawRad
    const btnTr = findSceneObjectByName("MainButton").getTransform()
    const fwd = quat.angleAxis(yaw, vec3.up()).multiplyVec3(new vec3(0, 0, -1))
    const btnExpected = origin.add(fwd.uniformScale(BUTTON_DIST_CM)).add(new vec3(0, -BUTTON_DROP_CM, 0))
    const btnErr = btnTr.getWorldPosition().distance(btnExpected)
    print(TAG + " start pose eye=(" + f2(origin.x) + "," + f2(origin.y) + "," + f2(origin.z) + ") yaw=" + f2(yaw / RAD) +
      " button_err_cm=" + f2(btnErr))
    expect(btnErr, "button sits at the start pose (cm)").toBeLessThan(1)

    // 2. Seat_i and Listener_i exist for i in 0..N-1, and no extra index N
    const bearings: number[] = []
    for (let i = 0; i < N; i++) {
      const seat = findSceneObjectByName("Seat_" + i)
      const lis = findSceneObjectByName("Listener_" + i)
      expect(seat !== undefined, "Seat_" + i + " exists").toBe(true)
      expect(lis !== undefined, "Listener_" + i + " exists").toBe(true)

      // 3. bearing and horizontal distance from the start pose
      const b = bearingFrom(origin, yaw, lis.getTransform().getWorldPosition())
      const want = -ARC_SPAN_DEG / 2 + (i * ARC_SPAN_DEG) / (N - 1)
      print(TAG + " listener " + i + " bearing=" + f2(b.deg) + " want=" + f2(want) + " dist_cm=" + f2(b.distCm) +
        " want=" + ARC_RADIUS_CM)
      expect(Math.abs(b.deg - want), "Listener_" + i + " bearing error (deg)").toBeLessThan(BEARING_TOL_DEG)
      expect(Math.abs(b.distCm - ARC_RADIUS_CM), "Listener_" + i + " radius error (cm)").toBeLessThan(RADIUS_TOL_CM)
      bearings.push(b.deg)
    }
    expect(findSceneObjectByName("Seat_" + N) === undefined, "no Seat_" + N).toBe(true)
    expect(findSceneObjectByName("Listener_" + N) === undefined, "no Listener_" + N).toBe(true)

    // 4. total spread
    const spread = Math.max(...bearings) - Math.min(...bearings)
    print(TAG + " spread=" + f2(spread) + " want=" + ARC_SPAN_DEG)
    expect(Math.abs(spread - ARC_SPAN_DEG), "spread error (deg)").toBeLessThan(BEARING_TOL_DEG)

    // 5. label
    await waitUntil(() => label.text === LABELS.end, WAIT_MS, () => "label is " + label.text)
    expect(label.text, "label after Start").toBe("End")
    print(TAG + " OK seats=" + N + " label=" + label.text + " phase=" + ctrl.phase())

    // 6. double-click guard: a second press in the same frame as a phase change is ignored, both ways
    await waitUntil(() => ctrl.phaseAgeSeconds() >= MIN_PHASE_S + 0.05, WAIT_MS, () => "phase age " + ctrl.phaseAgeSeconds())
    ctrl.onPress() // End
    ctrl.onPress() // same frame: inside MIN_PHASE_S
    expect(ctrl.phase(), "End + same-frame second press").toBe("debrief")
    expect(label.text, "label after End + same-frame second press").toBe(LABELS.again)
    await waitUntil(() => ctrl.phaseAgeSeconds() >= MIN_PHASE_S + 0.05, WAIT_MS, () => "phase age " + ctrl.phaseAgeSeconds())
    ctrl.onPress() // Rehearse again
    ctrl.onPress() // same frame: inside MIN_PHASE_S
    expect(ctrl.phase(), "Rehearse again + same-frame second press").toBe("running")
    expect(label.text, "label after Rehearse again + same-frame second press").toBe(LABELS.end)
    print(TAG + " double-click guard OK (End + same-frame press stayed in debrief; Rehearse again + same-frame press stayed running)")
  }
}
