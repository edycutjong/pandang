// PandangLive: shared driver for the live LEAF scenarios (done criteria 2-5). Not a scenario itself.
// Turns the view by rotating the ViewRig parent of the Camera (proven 1:1 on GazeSource.viewDir() by
// probe_viewrig_gaze), presses MainButton through a LEAF DefaultLeafInteractor, and records every frame on the
// Lens run clock: frame times, landings (the model's landing time, captured on the step that landed) and probes
// ("first sample at or after a run-clock target"). Every timing is the run clock (ctrl.runSeconds() / model ages),
// never wall time or frame counts, because preview frame rate varies run to run and single frames can stall for
// seconds (measured by this recorder: dt_p50 0.021-0.148 s, 5-44 fps, dt_max up to 1.78 s;
// evidence/leaf-2026-11-28-p1b-r2.log + leaf-2026-11-28-p1c-r2.log).
// The recorder runs once per frame, before or after the controller's own update: both orders are handled (a value
// read before the controller stepped is the previous step's, and is judged against the model clock of that step).

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {resolveAim} from "../Scripts/AimResolver"
import {AttentionModel} from "../Scripts/AttentionModel"
import {DebriefUI} from "../Scripts/DebriefUI"
import {GazeSource} from "../Scripts/GazeSource"
import {ListenerView} from "../Scripts/ListenerView"
import {MainButtonUI} from "../Scripts/MainButtonUI"
import {PandangController} from "../Scripts/PandangController"
import {LABELS, MIN_PHASE_S, SEATS} from "../Scripts/PandangConfig"
import {SeatArc} from "../Scripts/SeatArc"

export const WAIT_MS = 60000 // generous: a single preview stall can last 3-24 s
export const LONG_WAIT_MS = 300000
const RAD = Math.PI / 180
const EMPTY_PITCH_DEG = 60 // "an empty direction": well above every figure and the button

export function f3(x: number | null | undefined): string {
  if (x === null || x === undefined || !isFinite(x)) return "" + x
  return (Math.round(x * 1000) / 1000).toFixed(3)
}

export function angleDeg(a: vec3, b: vec3): number {
  return Math.acos(Math.max(-1, Math.min(1, a.normalize().dot(b.normalize())))) / RAD
}

/** Depth-first search of the whole scene for an object by exact name (runtime-created objects included). */
export function findDeep(name: string, root?: SceneObject): SceneObject | null {
  const walk = (o: SceneObject): SceneObject | null => {
    if (o.name === name) return o
    for (let k = 0; k < o.getChildrenCount(); k++) {
      const r = walk(o.getChild(k))
      if (r) return r
    }
    return null
  }
  if (root) return walk(root)
  for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
    const r = walk(global.scene.getRootObject(i))
    if (r) return r
  }
  return null
}

export interface Landing {
  seat: number
  at: number // model landing time on the run clock (lastContactS on the step that landed)
  stepT: number // model clock of the step that landed
  nods: number // model nods(seat) after this landing
}

export interface Look {
  seat: number
  on: number
  landed: number
  off: number
}

interface Probe {
  name: string
  ready: () => boolean
  take: () => any
  value: any
  taken: boolean
}

/** Thrown when a preview stall made a timing window impossible to sample; the scenario retries the run. */
export class StallRetry extends Error {
  constructor(msg: string) {
    super(msg)
    this.name = "StallRetry"
  }
}

export class Live {
  readonly tag: string
  ctrl: PandangController
  gaze: GazeSource
  arc: SeatArc
  debrief: DebriefUI
  buttonUI: MainButtonUI
  label: Text
  rigTr: Transform
  rot0: quat
  readonly interactor: DefaultLeafInteractor

  frames: number[] = [] // distinct run-clock frame times seen while running
  maxDt = 0
  landings: Landing[] = []
  orderAfter = 0 // frames where the controller had already stepped when the recorder ran
  orderBefore = 0
  private prevNods: number[] = []
  private probes: Probe[] = []
  private watchers: (() => void)[] = []
  private ev: SceneEvent | null = null
  private owner: BaseScriptComponent

  constructor(tag: string, owner: BaseScriptComponent) {
    this.tag = tag
    this.owner = owner
    this.interactor = new DefaultLeafInteractor("PandangLiveInteractor")
    this.interactor.eventTimeoutMs = WAIT_MS
  }

  log(msg: string): void {
    print(this.tag + " " + msg)
  }

  model(): AttentionModel {
    return this.ctrl.attention()
  }

  t(): number {
    return this.ctrl.runSeconds()
  }

  /** Listener i's view; fails the scenario (never returns null) if the arc has no listener i. */
  view(i: number): ListenerView {
    const v = this.arc.listener(i)
    expect(v !== null, "Listener_" + i + " exists").toBe(true)
    return v
  }

  /** Wait for the Lens (controller ready, start pose captured, button interactable) and capture the rig pose. */
  async init(): Promise<void> {
    const ctrlObj = findSceneObjectByName("PandangController")
    const rig = findSceneObjectByName("ViewRig")
    expect(ctrlObj !== undefined, "PandangController exists").toBe(true)
    expect(rig !== undefined, "ViewRig exists").toBe(true)
    await waitUntil(
      () => {
        this.ctrl = ctrlObj.getComponent(PandangController.getTypeName()) as PandangController
        this.gaze = rig.getComponent(GazeSource.getTypeName()) as GazeSource
        return !!this.ctrl && !!this.gaze && this.ctrl.isReady() && this.ctrl.startPose() !== null
      },
      WAIT_MS,
      () => "PandangController not ready"
    )
    this.arc = this.ctrl.arcView()
    this.debrief = this.ctrl.debriefView()
    this.buttonUI = this.ctrl.buttonView()
    this.label = findSceneObjectByName("MainButtonLabel").getComponent("Component.Text") as Text
    expect(this.gaze.isTestAim(), "no test aim override (the real camera drives the gaze)").toBe(false)
    this.rigTr = rig.getTransform()
    this.rot0 = this.rigTr.getLocalRotation()
    this.ev = this.owner.createEvent("UpdateEvent")
    this.ev.bind(() => this.onFrame())
  }

  /** Restore the ViewRig rotation and stop the recorder. Call in finally. */
  dispose(): void {
    if (this.rigTr && this.rot0) this.rigTr.setLocalRotation(this.rot0)
    if (this.ev) {
      this.owner.removeEvent(this.ev)
      this.ev = null
    }
  }

  /** Forget frames, landings and probes (a new run started). */
  resetRecorder(): void {
    this.frames = []
    this.maxDt = 0
    this.landings = []
    this.orderAfter = 0
    this.orderBefore = 0
    this.probes = []
    this.watchers = []
    this.prevNods = []
    const m = this.model()
    for (let i = 0; i < SEATS; i++) this.prevNods.push(m.nods(i))
  }

  private onFrame(): void {
    if (!this.ctrl || this.ctrl.phase() !== "running") return
    const t = this.t()
    const m = this.model()
    const n = this.frames.length
    if (n === 0 || t > this.frames[n - 1]) {
      if (n > 0) this.maxDt = Math.max(this.maxDt, t - this.frames[n - 1])
      this.frames.push(t)
      if (Math.abs(m.runSeconds() - t) < 1e-6) this.orderAfter++
      else this.orderBefore++
    }
    for (let i = 0; i < SEATS; i++) {
      const k = m.nods(i)
      if (this.prevNods[i] === undefined) this.prevNods[i] = k
      if (k > this.prevNods[i]) {
        this.landings.push({seat: i, at: m.lastContactS(i), stepT: m.runSeconds(), nods: k})
        this.prevNods[i] = k
      } else if (k < this.prevNods[i]) {
        this.prevNods[i] = k // model reset (Rehearse again)
      }
    }
    for (const w of this.watchers) w()
    for (const p of this.probes) {
      if (!p.taken && p.ready()) {
        p.value = p.take()
        p.taken = true
      }
    }
  }

  /** Register a probe: on the first frame where ready() holds, take() is called and its value kept. */
  probe(name: string, ready: () => boolean, take: () => any): Probe {
    const p: Probe = {name, ready, take, value: undefined, taken: false}
    this.probes.push(p)
    return p
  }

  /** A function run every frame by the recorder (after landings are recorded). */
  watch(fn: () => void): void {
    this.watchers.push(fn)
  }

  /** First recorded frame time strictly after t (or NaN). */
  frameAfter(t: number): number {
    for (const f of this.frames) if (f > t + 1e-9) return f
    return NaN
  }

  /** Frame dt before t (time of the frame at t minus the previous frame), or NaN. */
  frameDtAt(t: number): number {
    for (let k = 1; k < this.frames.length; k++) if (Math.abs(this.frames[k] - t) < 1e-9) return this.frames[k] - this.frames[k - 1]
    return NaN
  }

  landingsOf(seat: number): Landing[] {
    return this.landings.filter((l) => l.seat === seat)
  }

  dtStats(): string {
    const f = this.frames
    if (f.length < 2) return "frames=" + f.length
    const dts: number[] = []
    for (let k = 1; k < f.length; k++) dts.push(f[k] - f[k - 1])
    dts.sort((a, b) => a - b)
    const mean = (f[f.length - 1] - f[0]) / dts.length
    return "frames=" + f.length + " dt_mean=" + f3(mean) + " dt_p50=" + f3(dts[Math.floor(dts.length / 2)]) + " dt_p95=" + f3(dts[Math.min(dts.length - 1, Math.ceil(dts.length * 0.95) - 1)]) + " dt_max=" + f3(dts[dts.length - 1]) +
      " fps=" + f3(1 / mean) + " order(ctrl_before_recorder/after)=" + this.orderAfter + "/" + this.orderBefore
  }

  // ---------------- view ----------------

  /** Rotate ViewRig so the camera looks along dir (no roll). Returns the run clock at the turn. */
  turnToDir(dir: vec3): number {
    const d = dir.normalize()
    const yaw = Math.atan2(-d.x, -d.z)
    const pitch = Math.asin(Math.max(-1, Math.min(1, d.y)))
    const want = quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right()))
    const camTr = this.gaze.camera.getTransform()
    // camera world = rig world * rel  ->  rig world = want * rel^-1 (rel = whatever DeviceTracking / children add)
    const rel = this.rigTr.getWorldRotation().invert().multiply(camTr.getWorldRotation())
    this.rigTr.setWorldRotation(want.multiply(rel.invert()))
    const err = angleDeg(this.gaze.viewDir(), d)
    expect(err, "view turned onto the requested direction (deg)").toBeLessThan(0.5)
    return this.t()
  }

  /** Turn the view onto listener i's head (SeatArc.aimPoint) and check the real resolver picks i. */
  turnToSeat(i: number): number {
    let tOn = 0
    const head = this.arc.aimPoint(i)
    expect(head !== null, "aim point of listener " + i).toBe(true)
    for (let k = 0; k < 2; k++) tOn = this.turnToDir(head.sub(this.gaze.viewOrigin())) // 2nd pass absorbs any origin offset
    const aimed = resolveAim(this.gaze.viewOrigin(), this.gaze.viewDir(), this.arc.figures(), this.buttonUI.buttonRect())
    expect(aimed, "AimResolver on the real camera after turning onto listener " + i).toBe(i)
    return tOn
  }

  /** Turn to an empty direction (EMPTY_PITCH_DEG above the start heading) and check nobody is aimed. */
  turnEmpty(): number {
    const pose = this.ctrl.startPose()
    expect(pose !== null, "start pose captured").toBe(true)
    const yaw = pose.yawRad
    const p = EMPTY_PITCH_DEG * RAD
    const dir = quat.angleAxis(yaw, vec3.up()).multiplyVec3(new vec3(0, Math.sin(p), -Math.cos(p)))
    const tOff = this.turnToDir(dir)
    const aimed = resolveAim(this.gaze.viewOrigin(), this.gaze.viewDir(), this.arc.figures(), this.buttonUI.buttonRect())
    expect(aimed === null, "AimResolver on the real camera aims at nobody in the empty direction").toBe(true)
    return tOff
  }

  restoreView(): void {
    this.rigTr.setLocalRotation(this.rot0)
  }

  // ---------------- waits ----------------

  async waitRun(target: number, timeoutMs: number = WAIT_MS): Promise<void> {
    await waitUntil(() => this.ctrl.phase() === "running" && this.t() >= target, timeoutMs, () => "run clock " + f3(this.t()) + " < " + f3(target))
  }

  /** Wait for the next landing on seat i after `afterCount` landings on it; returns that landing. */
  async waitLanding(i: number, afterCount: number, timeoutMs: number = WAIT_MS): Promise<Landing> {
    await waitUntil(() => this.landingsOf(i).length > afterCount, timeoutMs, () => "no landing on listener " + i + " (nods=" + this.model().nods(i) + ")")
    return this.landingsOf(i)[afterCount]
  }

  /**
   * Adaptive round-robin over `seats` until the run clock reaches untilT: turn onto a listener, hold until its model
   * nods increment (contact landed) plus holdAfterS run-clock, then turn to the next. A stalled frame therefore can
   * never make a look miss its landing. Every look is logged (seat, on, landed, off).
   */
  async roundRobin(seats: number[], untilT: number, holdAfterS: number): Promise<Look[]> {
    const looks: Look[] = []
    let k = 0
    while (this.t() < untilT) {
      const s = seats[k % seats.length]
      const before = this.landingsOf(s).length
      const on = this.turnToSeat(s)
      const land = await this.waitLanding(s, before)
      await waitUntil(() => this.t() >= land.at + holdAfterS, WAIT_MS)
      const look: Look = {seat: s, on: on, landed: land.at, off: this.t()}
      looks.push(look)
      this.log("look " + looks.length + " seat=" + s + " on=" + f3(look.on) + " landed=" + f3(look.landed) + " off=" + f3(look.off) +
        " dwell_offset=" + f3(look.landed - look.on))
      k++
    }
    return looks
  }

  // ---------------- button ----------------

  /** Press MainButton through the LEAF interactor (view restored first) and wait for the phase change. */
  async press(expectPhase: "running" | "debrief"): Promise<void> {
    this.restoreView()
    let button: Interactable | undefined
    await waitUntil(
      () => {
        button = findInteractableByName("MainButton", undefined, true)
        return button !== undefined
      },
      WAIT_MS,
      () => "no enabled Interactable on MainButton"
    )
    // the controller ignores a press inside MIN_PHASE_S of the last phase change (double-click guard): wait it out
    await waitUntil(() => this.ctrl.phaseAgeSeconds() >= MIN_PHASE_S + 0.05, WAIT_MS, () => "phase age " + this.ctrl.phaseAgeSeconds())
    await this.interactor.trigger(button)
    await waitUntil(() => this.ctrl.phase() === expectPhase, WAIT_MS, () => "phase is " + this.ctrl.phase() + ", want " + expectPhase)
  }

  /** From idle: press Start; from running: End + Rehearse again. Leaves a fresh run with the recorder reset. */
  async freshRun(): Promise<void> {
    if (this.ctrl.phase() === "running") await this.press("debrief")
    await this.press("running")
    await waitUntil(() => this.label.text === LABELS.end, WAIT_MS, () => "label is " + this.label.text)
    this.resetRecorder()
  }
}
