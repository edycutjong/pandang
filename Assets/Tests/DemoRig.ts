// Shared helper for the demo-video capture runs (capture_take1, capture_take2). NOT a check and not a component.
// It turns the ViewRig with eased, head-like glides along the real path ViewRig -> Camera -> GazeSource ->
// AimResolver -> AttentionModel (no test-aim override; Live.init asserts that), hides the LEAF log overlay so the
// recording shows only the Lens, and prints PANDANG_DEMO marks that the video edit uses to find each beat.

import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Live, WAIT_MS, angleDeg, f3} from "./PandangLive"

/** Minimum-jerk ease (a natural head turn): 0 -> 1 with zero velocity and acceleration at both ends. */
export function ease(u: number): number {
  const x = Math.max(0, Math.min(1, u))
  return x * x * x * (10 - 15 * x + 6 * x * x)
}

/** Head-turn duration for an angle: "natural" for the uncut take, "quick" for the round-robin (turning straight on). */
export function turnSeconds(angDeg: number, quick: boolean): number {
  return quick ? 0.16 + angDeg / 240 : 0.35 + angDeg / 120
}

export class DemoRig {
  readonly live: Live
  readonly tag: string
  private owner: BaseScriptComponent
  rigTr: Transform
  private ev: SceneEvent | null = null
  private glideFrom: quat | null = null
  private glideTo: quat | null = null
  private posFrom: vec3 | null = null
  private posTo: vec3 | null = null
  private moveT0 = 0
  private moveDur = 0
  private moving = false

  constructor(live: Live, owner: BaseScriptComponent, tag: string) {
    this.live = live
    this.owner = owner
    this.tag = tag
  }

  start(): void {
    this.rigTr = this.live.rigTr
    this.ev = this.owner.createEvent("UpdateEvent")
    this.ev.bind(() => this.onUpdate())
  }

  stop(): void {
    this.moving = false
    if (this.ev) {
      this.owner.removeEvent(this.ev)
      this.ev = null
    }
  }

  mark(name: string, extra: string = ""): void {
    const m = this.live.model()
    const running = this.live.ctrl.phase() === "running"
    print(this.tag + " mark " + name + " t=" + f3(running ? this.live.t() : -1) + " wall=" + f3(getTime()) +
      " coverage=" + f3(m.coverage()) + (extra ? " " + extra : ""))
  }

  private onUpdate(): void {
    const overlay = findSceneObjectByName("LeafDebugUICamera")
    if (overlay && overlay.enabled) overlay.enabled = false
    if (!this.moving) return
    const u = this.moveDur > 0 ? (getTime() - this.moveT0) / this.moveDur : 1
    const k = ease(u)
    if (this.glideFrom && this.glideTo) this.rigTr.setWorldRotation(quat.slerp(this.glideFrom, this.glideTo, k))
    if (this.posFrom && this.posTo) this.rigTr.setWorldPosition(vec3.lerp(this.posFrom, this.posTo, k))
    if (u >= 1) this.moving = false
  }

  /** Rig world rotation that makes the camera look along dir (no roll); same math as Live.turnToDir. */
  rigRotationFor(dir: vec3): quat {
    const d = dir.normalize()
    const yaw = Math.atan2(-d.x, -d.z)
    const pitch = Math.asin(Math.max(-1, Math.min(1, d.y)))
    const want = quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right()))
    const camTr = this.live.gaze.camera.getTransform()
    const rel = this.rigTr.getWorldRotation().invert().multiply(camTr.getWorldRotation())
    return want.multiply(rel.invert())
  }

  async move(rot: quat | null, pos: vec3 | null, dur: number): Promise<void> {
    this.glideFrom = rot ? this.rigTr.getWorldRotation() : null
    this.glideTo = rot
    this.posFrom = pos ? this.rigTr.getWorldPosition() : null
    this.posTo = pos
    this.moveT0 = getTime()
    this.moveDur = dur
    this.moving = true
    await waitUntil(() => !this.moving, WAIT_MS, () => "glide did not finish")
  }

  /** Angle (deg) from the current view to listener i's head. */
  angleTo(i: number): number {
    return angleDeg(this.live.gaze.viewDir(), this.live.arc.aimPoint(i).sub(this.live.gaze.viewOrigin()).normalize())
  }

  /** Eased glide onto listener i's head, then the sub-degree snap that asserts the real resolver picks i. */
  async aimSeat(i: number, dur: number): Promise<void> {
    await this.move(this.rigRotationFor(this.live.arc.aimPoint(i).sub(this.live.gaze.viewOrigin())), null, dur)
    this.live.turnToSeat(i)
  }

  /** Glide onto listener i, wait for its contact to land (real resolver + model), then hold holdS more run-clock. */
  async look(i: number, holdS: number, dur: number): Promise<number> {
    const before = this.live.landingsOf(i).length
    await this.aimSeat(i, dur)
    const land = await this.live.waitLanding(i, before)
    await this.waitT(land.at + holdS)
    return land.at
  }

  async waitT(t: number): Promise<void> {
    await waitUntil(() => this.live.t() >= t, WAIT_MS)
  }

  delay(s: number): Promise<void> {
    return new Promise<void>((r) => {
      const d = this.owner.createEvent("DelayedCallbackEvent")
      d.bind(() => r())
      d.reset(s)
    })
  }

  /** Flat (no pitch) forward of a rig rotation: the start heading for the step-back. */
  static flatForward(rot: quat): vec3 {
    const fwd = rot.multiplyVec3(new vec3(0, 0, -1))
    return new vec3(fwd.x, 0, fwd.z).normalize()
  }
}
