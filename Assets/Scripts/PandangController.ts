// PandangController: the rehearsal state machine, on the authored `PandangController` object.
// Owns: phase idle -> running -> debrief -> running ..., the start pose, the run clock (getTime() - start,
// unclamped), the per-frame loop: read view -> resolveAim -> model.step(dt, aimed) -> push states to the views,
// and the PANDANG log lines (one per landing / fade / phase change).
// Inputs (optional, discovered by name if not wired): gaze (ViewRig), seatArc (SeatArc), button (MainButton),
// debrief (CoverageNumber).
// Must not: draw anything itself or hold attention rules (AttentionModel owns them).
// Sound: AudioCues (spatial chime per seat through a FIFO, applause on a pass); readable via audio() for LEAF.

import {AttentionModel, DebriefResult} from "./AttentionModel"
import {AudioCues} from "./AudioCues"
import {resolveAim} from "./AimResolver"
import {DebriefUI} from "./DebriefUI"
import {GazeSource} from "./GazeSource"
import {MainButtonUI} from "./MainButtonUI"
import {ANIM_DT_MAX_S, BUTTON_DIST_CM, BUTTON_DROP_CM, CHEER_STAGGER_S, LABELS, LOG_TAG, MIN_PHASE_S, SEATS} from "./PandangConfig"
import {SeatArc} from "./SeatArc"

export type Phase = "idle" | "running" | "debrief"

function r2(x: number): string {
  return (Math.round(x * 100) / 100).toFixed(2)
}

@component
export class PandangController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">PandangController – rehearsal state machine</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @allowUndefined
  @hint("GazeSource on ViewRig (found by name if empty)")
  gaze: GazeSource
  @input
  @allowUndefined
  @hint("SeatArc on SeatArc (found by name if empty)")
  seatArc: SeatArc
  @input
  @allowUndefined
  @hint("MainButtonUI on MainButton (found by name if empty)")
  button: MainButtonUI
  @input
  @allowUndefined
  @hint("DebriefUI on CoverageNumber (found by name if empty)")
  debrief: DebriefUI
  @ui.group_end

  private model = new AttentionModel(SEATS)
  private cues = new AudioCues()
  private _phase: Phase = "idle"
  private runStart = 0
  private lastRunT = 0
  private frozenT = 0
  private startPos: vec3 | null = null
  private startYaw = 0
  private lastResult: DebriefResult | null = null
  private ready = false
  private phaseChangedAt = -Infinity // Lens time of the last phase change (presses inside MIN_PHASE_S are ignored)

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    if (!this.gaze) this.gaze = this.discover<GazeSource>("ViewRig", GazeSource.getTypeName())
    if (!this.seatArc) this.seatArc = this.discover<SeatArc>("SeatArc", SeatArc.getTypeName())
    if (!this.button) this.button = this.discover<MainButtonUI>("MainButton", MainButtonUI.getTypeName())
    if (!this.debrief) this.debrief = this.discover<DebriefUI>("CoverageNumber", DebriefUI.getTypeName())
    const missing: string[] = []
    if (!this.gaze) missing.push("GazeSource")
    if (!this.seatArc) missing.push("SeatArc")
    if (!this.button) missing.push("MainButtonUI")
    if (!this.debrief) missing.push("DebriefUI")
    if (missing.length > 0) {
      print(LOG_TAG + " controller missing: " + missing.join(", "))
      return
    }
    this.ensureAudioListener()
    this.button.onPress.add(() => this.onPress())
    this.debrief.hide()
    this.ready = true
    print(LOG_TAG + " phase idle (ready)")
  }

  phase(): Phase {
    return this._phase
  }

  /** Seconds since Start of the current run (frozen at End; 0 when idle). */
  runSeconds(): number {
    if (this._phase === "running") return getTime() - this.runStart
    if (this._phase === "debrief") return this.frozenT
    return 0
  }

  attention(): AttentionModel {
    return this.model
  }

  audio(): AudioCues {
    return this.cues
  }

  lastDebrief(): DebriefResult | null {
    return this.lastResult
  }

  // ---- read-only seams (tests and tools read state through these, never through private fields) ----

  /** True once every reference resolved and the button is wired. */
  isReady(): boolean {
    return this.ready
  }

  /** The start pose the button and the arc are fixed to (captured on the first frame), or null before it. */
  startPose(): {pos: vec3; yawRad: number} | null {
    return this.startPos ? {pos: this.startPos, yawRad: this.startYaw} : null
  }

  arcView(): SeatArc {
    return this.seatArc
  }

  debriefView(): DebriefUI {
    return this.debrief
  }

  buttonView(): MainButtonUI {
    return this.button
  }

  /** Seconds (Lens time) since the last phase change; Infinity before the first Start. */
  phaseAgeSeconds(): number {
    return getTime() - this.phaseChangedAt
  }

  /** The one button: Start (idle) / End (running) / Rehearse again (debrief). */
  onPress(): void {
    if (!this.ready) return
    const age = this.phaseAgeSeconds()
    if (age < MIN_PHASE_S) {
      print(LOG_TAG + " press ignored (" + this._phase + " began " + r2(age) + " s ago, < " + MIN_PHASE_S + " s)")
      return
    }
    if (this._phase === "running") this.endRun()
    else this.startRun()
  }

  private startRun(): void {
    const again = this._phase === "debrief"
    this.capturePose()
    this.seatArc.spawn(this.startPos, this.startYaw)
    if (!this.seatArc.isSpawned()) {
      print(LOG_TAG + " start refused: the seat arc did not spawn (see SeatArc log)")
      return
    }
    const seats: SceneObject[] = []
    if (this.seatArc.count() !== SEATS) {
      print(LOG_TAG + " start refused: the arc built " + this.seatArc.count() + " of " + SEATS + " listeners")
      return
    }
    for (let i = 0; i < this.seatArc.count(); i++) seats.push(this.seatArc.seat(i))
    this.cues.attach(seats, this.seatArc.getSceneObject()) // sources once; counters and queue reset every run
    this.debrief.hide()
    for (let i = 0; i < this.seatArc.count(); i++) {
      const v = this.seatArc.listener(i)
      if (v) {
        v.clearGlow()
        v.setAim(null)
      }
    }
    this.model.reset(0)
    this.runStart = getTime()
    this.lastRunT = 0
    this.lastResult = null
    this._phase = "running"
    this.phaseChangedAt = getTime()
    this.button.setLabel(LABELS.end)
    this.button.setDimmed(true)
    this.button.confirmPress()
    print(LOG_TAG + " phase running (" + (again ? "Rehearse again" : "Start") + ")")
  }

  private endRun(): void {
    this.stepModel() // count the time up to the press
    const res = this.model.debrief()
    this.frozenT = res.T
    this.lastResult = res
    this._phase = "debrief"
    this.phaseChangedAt = getTime()
    this.debrief.show(res)
    for (let i = 0; i < this.seatArc.count(); i++) {
      const v = this.seatArc.listener(i)
      if (!v) continue
      v.showGlow(res.glow[i])
      if (!res.pass && res.dim[i]) v.pulseOnce()
    }
    if (res.pass) this.onPass()
    else this.cues.endRun()
    this.button.setLabel(LABELS.again)
    this.button.setDimmed(false)
    this.button.confirmPress()
    print(
      LOG_TAG + " phase debrief (End) T=" + r2(res.T) + " coverage=" + r2(res.coverage) + " number=" + this.debrief.numberText() +
        " pass=" + res.pass + " glow=" + res.glow.map((g) => r2(g)).join(",")
    )
  }

  private onUpdate(): void {
    if (!this.ready) return
    if (!this.startPos) this.capturePose() // world-lock the button at the first frame's view
    if (this._phase !== "running") return
    this.stepModel()
  }

  /** read view -> resolveAim -> model.step(dt, aimed) -> push states to the views */
  private stepModel(): void {
    const t = getTime() - this.runStart
    const dt = t - this.lastRunT // unclamped run clock
    this.lastRunT = t
    const aimed = resolveAim(this.gaze.viewOrigin(), this.gaze.viewDir(), this.seatArc.figures(), this.button.buttonRect())
    const res = this.model.step(dt, aimed)
    for (const i of res.landed) {
      this.cues.cancel(i) // won back before its queued chime played: stay quiet
      const v = this.seatArc.listener(i)
      if (v) v.playNod()
      const at = this.model.lastContactS(i)
      print(LOG_TAG + " landed " + i + " t=" + r2(at !== null ? at : t) + " frame_t=" + r2(t) + " nods=" + this.model.nods(i))
    }
    for (const i of res.chimed) {
      print(LOG_TAG + " faded " + i + " t=" + r2(t) + " chimes=" + this.model.chimes(i))
      this.onChime(i)
    }
    this.cues.update(t)
    const animDt = Math.min(ANIM_DT_MAX_S, Math.max(0, getDeltaTime()))
    const target = this.model.dwellTarget()
    for (let i = 0; i < this.seatArc.count(); i++) {
      const v = this.seatArc.listener(i)
      if (!v) continue
      v.setAim(target === i ? this.model.dwellProgress(i) : null)
      v.render(this.model.state(i), this.model.warmth(i), animDt, {contacted: this.model.contacted(i), fade: this.model.fade(i)})
    }
  }

  /** A listener entered faded: one spatial chime from its seat (queued, so a whole side fading is a soft run). */
  protected onChime(i: number): void {
    this.cues.chime(i)
  }

  /** Coverage passed: the audience applauds once and every listener cheers, seat by seat. */
  protected onPass(): void {
    this.cues.applause()
    for (let i = 0; i < this.seatArc.count(); i++) {
      const v = this.seatArc.listener(i)
      if (v) v.cheer(i * CHEER_STAGGER_S)
    }
    print(LOG_TAG + " applause count=" + this.cues.applauseCount)
  }

  /** Spatial chimes need an AudioListener on the head camera; add one if the scene has none. */
  private ensureAudioListener(): void {
    const cam = this.gaze.camera
    if (!cam) return
    const o = cam.getSceneObject()
    if (o.getComponent("Component.AudioListenerComponent")) return
    o.createComponent("Component.AudioListenerComponent")
    print(LOG_TAG + " audio listener added on " + o.name)
  }

  private capturePose(): void {
    if (this.startPos) return
    const o = this.gaze.viewOrigin()
    const f = this.gaze.viewDir()
    const h = new vec3(f.x, 0, f.z)
    this.startYaw = h.length > 1e-4 ? Math.atan2(-h.x, -h.z) : 0 // rotation about +Y that turns -Z onto the view
    this.startPos = o
    const rot = quat.angleAxis(this.startYaw, vec3.up())
    const fwd = rot.multiplyVec3(new vec3(0, 0, -1))
    this.button.placeAt(o.add(fwd.uniformScale(BUTTON_DIST_CM)).add(new vec3(0, -BUTTON_DROP_CM, 0)), rot)
    print(
      LOG_TAG + " start pose eye=(" + r2(o.x) + "," + r2(o.y) + "," + r2(o.z) + ") yaw=" + r2((this.startYaw * 180) / Math.PI)
    )
  }

  private discover<T>(name: string, type: any): T | null {
    const n = global.scene.getRootObjectsCount()
    for (let i = 0; i < n; i++) {
      const hit = this.findByName(global.scene.getRootObject(i), name)
      if (hit) {
        const c = hit.getComponent(type)
        if (c) return c as unknown as T
      }
    }
    return null
  }

  private findByName(o: SceneObject, name: string): SceneObject | null {
    if (o.name === name) return o
    for (let i = 0; i < o.getChildrenCount(); i++) {
      const r = this.findByName(o.getChild(i), name)
      if (r) return r
    }
    return null
  }
}
