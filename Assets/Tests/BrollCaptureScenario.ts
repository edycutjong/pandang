// LEAF capture run capture_broll: NOT a done-criterion check. It drives one real session along a scripted gaze path
// with eased head turns so docs/broll.gif can be recorded from the Lens Studio preview window.
// Same real path as every live scenario: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel ->
// views -> End (LEAF interactor) -> debrief. No test-aim override (PandangLive.init asserts it off).
// Beats: land listeners 2, 3, 4 in turn while 5 is ignored; hold a view between 4 and 5 from about 6.5 s, so the whole
// cooling of 5 (COOL_START_S to FADE_END_S after Start) plays beside a freshly warmed 4, until 5 fades and chimes; land 5 (its first contact: it warms); a circular round-robin until the live coverage reaches TARGET;
// turn back to the start pose; End; after the cheer, step the view back STEP_BACK_CM for an overview of the debrief.
// It asserts what it shows (every look landed through the real resolver, 5 chimed once before its first contact, the
// debrief passed) and prints PANDANG_BROLL marks used to label the recording. The LEAF log overlay
// (LeafDebugUICamera) is hidden while it runs, so the recording shows only the Lens.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {resolveAim} from "../Scripts/AimResolver"
import {FADE_END_S, PASS} from "../Scripts/PandangConfig"
import {Live, WAIT_MS, angleDeg, f3} from "./PandangLive"

const TAG = "PANDANG_BROLL"
const FIRST = [2, 3, 4] // the tour; listeners 0, 1 and 5 are left alone until 5 chimes
const IGNORED = 5
const RR = [4, 3, 2, 1, 0, 5] // circular round-robin after 5 is back
const TARGET = 0.75 // end once the live coverage reaches this (pass is PASS = 0.7)
const MAX_T = 180
const HOLD_FIRST_S = 0.9 // after the first landing: the warm flip reads in real time
const HOLD_TOUR_S = 0.45 // after a landing on the tour: long enough to see the nod and the bloom
const HOLD_RR_S = 0.25
const AFTER_CHIME_S = 1.2
const CHEER_HOLD_S = 2.4
const STEP_BACK_CM = 400
const STEP_BACK_S = 2.6
const OVERVIEW_HOLD_S = 3.0

/** Minimum-jerk ease (a natural head turn): 0 -> 1 with zero velocity and acceleration at both ends. */
function ease(u: number): number {
  const x = Math.max(0, Math.min(1, u))
  return x * x * x * (10 - 15 * x + 6 * x * x)
}

@component
export class BrollCaptureScenario extends Scenario {
  private live: Live
  private rigTr: Transform
  private glideFrom: quat | null = null
  private glideTo: quat | null = null
  private posFrom: vec3 | null = null
  private posTo: vec3 | null = null
  private moveT0 = 0
  private moveDur = 0
  private moving = false

  private mark(name: string, extra: string = ""): void {
    const m = this.live.model()
    print(TAG + " mark " + name + " t=" + f3(this.live.ctrl.phase() === "running" ? this.live.t() : -1) + " wall=" + f3(getTime()) +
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
  private rigRotationFor(dir: vec3): quat {
    const d = dir.normalize()
    const yaw = Math.atan2(-d.x, -d.z)
    const pitch = Math.asin(Math.max(-1, Math.min(1, d.y)))
    const want = quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right()))
    const camTr = this.live.gaze.camera.getTransform()
    const rel = this.rigTr.getWorldRotation().invert().multiply(camTr.getWorldRotation())
    return want.multiply(rel.invert())
  }

  private async move(rot: quat | null, pos: vec3 | null, dur: number): Promise<void> {
    this.glideFrom = rot ? this.rigTr.getWorldRotation() : null
    this.glideTo = rot
    this.posFrom = pos ? this.rigTr.getWorldPosition() : null
    this.posTo = pos
    this.moveT0 = getTime()
    this.moveDur = dur
    this.moving = true
    await waitUntil(() => !this.moving, WAIT_MS, () => "glide did not finish")
  }

  /** Eased head turn onto a direction; duration grows with the angle like a real head turn. */
  private async glideDir(dir: vec3, quick: boolean): Promise<void> {
    const ang = angleDeg(this.live.gaze.viewDir(), dir.normalize())
    const dur = quick ? 0.16 + ang / 240 : 0.3 + ang / 150
    await this.move(this.rigRotationFor(dir), null, dur)
  }

  /** Glide onto listener i, hold until its contact lands (real resolver + model), then holdS more run-clock. */
  private async look(i: number, holdS: number, quick: boolean): Promise<number> {
    const live = this.live
    const before = live.landingsOf(i).length
    await this.glideDir(live.arc.aimPoint(i).sub(live.gaze.viewOrigin()), quick)
    live.turnToSeat(i) // sub-degree correction + asserts AimResolver picks i on the real camera
    const land = await live.waitLanding(i, before)
    await waitUntil(() => live.t() >= land.at + holdS, WAIT_MS)
    return land.at
  }

  async run(): Promise<void> {
    const live = new Live(TAG, this)
    this.live = live
    const ev = this.createEvent("UpdateEvent")
    ev.bind(() => this.onUpdate())
    let pos0: vec3 | null = null
    try {
      await live.init()
      this.rigTr = live.rigTr
      pos0 = this.rigTr.getWorldPosition()
      const home = this.rigTr.getWorldRotation()
      this.mark("ready")
      await live.freshRun()
      const m = live.model()
      this.mark("started")

      for (let j = 0; j < FIRST.length; j++) {
        const s = FIRST[j]
        const at = await this.look(s, j === 0 ? HOLD_FIRST_S : HOLD_TOUR_S, false)
        this.mark("landed", "seat=" + s + " at=" + f3(at))
      }
      expect(m.contacted(IGNORED), "listener " + IGNORED + " not contacted on the tour").toBe(false)

      // the view between 4 and 5: both in frame, neither aimed; 5 cools and chimes at FADE_END_S
      const mid = live.arc.aimPoint(4).add(live.arc.aimPoint(IGNORED)).uniformScale(0.5)
      await this.glideDir(mid.sub(live.gaze.viewOrigin()), false)
      const aimed = resolveAim(live.gaze.viewOrigin(), live.gaze.viewDir(), live.arc.figures(), live.buttonUI.buttonRect())
      expect(aimed === null, "the between view aims at nobody").toBe(true)
      this.mark("between")
      await waitUntil(() => m.chimes(IGNORED) >= 1, WAIT_MS, () => "listener " + IGNORED + " has not chimed")
      const tChime = live.t()
      this.mark("chimed", "seat=" + IGNORED + " age=" + f3(m.age(IGNORED)) + " chimes=" + m.chimes(IGNORED))
      expect(tChime, "chime run clock").toBeGreaterThan(FADE_END_S - 0.1)
      await waitUntil(() => live.t() >= tChime + AFTER_CHIME_S, WAIT_MS)

      const at5 = await this.look(IGNORED, 0.6, false)
      this.mark("landed", "seat=" + IGNORED + " at=" + f3(at5) + " (warm again)")
      expect(m.chimes(IGNORED), "listener " + IGNORED + " chimed exactly once").toBe(1)

      this.mark("rr_start")
      let k = 0
      while (live.t() < MAX_T && m.coverage() < TARGET) {
        await this.look(RR[k % RR.length], HOLD_RR_S, true)
        k++
      }
      this.mark("rr_end", "looks=" + k)

      // turn back to the start pose (where the button is), then End through the LEAF interactor
      const back = angleDeg(live.gaze.viewDir(), home.multiplyVec3(new vec3(0, 0, -1)))
      await this.move(home, null, 0.3 + back / 150)
      this.mark("home")
      await live.press("debrief")
      const res = live.ctrl.lastDebrief()
      expect(res !== null, "debrief result").toBe(true)
      this.mark("debrief", "coverage=" + f3(res.coverage) + " pass=" + res.pass + " number=" + live.debrief.numberText() +
        " glow=" + res.glow.map((g) => f3(g)).join(",") + " applause=" + live.ctrl.audio().applauseCount + " T=" + f3(res.T))
      expect(res.coverage, "coverage").toBeGreaterThan(PASS - 1e-9)
      expect(res.pass, "pass").toBe(true)

      await new Promise<void>((r) => {
        const d = this.createEvent("DelayedCallbackEvent")
        d.bind(() => r())
        d.reset(CHEER_HOLD_S)
      })
      // step back along the start heading for an overview of the whole debrief
      const fwd = home.multiplyVec3(new vec3(0, 0, -1))
      const flat = new vec3(fwd.x, 0, fwd.z).normalize()
      this.mark("step_back")
      await this.move(null, pos0.sub(flat.uniformScale(STEP_BACK_CM)), STEP_BACK_S)
      this.mark("overview")
      await new Promise<void>((r) => {
        const d = this.createEvent("DelayedCallbackEvent")
        d.bind(() => r())
        d.reset(OVERVIEW_HOLD_S)
      })
      this.mark("done", live.dtStats())
    } finally {
      this.moving = false
      if (pos0 && this.rigTr) this.rigTr.setWorldPosition(pos0)
      live.dispose()
      this.removeEvent(ev)
    }
  }
}
