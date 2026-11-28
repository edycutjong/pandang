// ListenerView: the look of one seated listener (Listener_i), created at runtime by SeatArc.
// Owns: the faceted body / head (ListenerHead_i, nod pivot) / glow core (ListenerGlow_i) / aim rim meshes,
// colour + opacity per state, head lift, nod, bloom, debrief glow, the dim-seat pulse.
// Inputs: build(index, unlitMaterial, seatMaterials) once, then render(...) every frame from the controller.
// Readable for tests: aimProgress, visualState, opacity, nodCount, pulseCount, cheerCount (reset every run).
// Must not: decide attention state (AttentionModel owns it) or read the camera.

import {
  AFTER,
  BEFORE,
  BLOOM_S,
  FADED_OPACITY,
  ANIM_DT_MAX_S,
  GLOW_MIN_OPACITY,
  GLOW_RADIUS_CM,
  GLOW_Y_CM,
  GLOW_Z_CM,
  HEAD_LIFT_CM,
  HEAD_LIFT_S,
  INK,
  NECK_Y_CM,
  NOD_DEG,
  NOD_DOWN_S,
  NOD_UP_S,
  PULSE_PEAK_OPACITY,
  CHEER_BOBS,
  CHEER_DEG,
  CHEER_LIFT_CM,
  CHEER_S,
  PULSE_S,
  PULSE_SCALE,
  RIM_CENTER_Y_CM,
  RIM_FORWARD_CM,
  RIM_INNER_CM,
  RIM_OUTER_CM,
  RIM_SEGMENTS,
  RIM_TRACK_ALPHA,
  SEAT,
  SEAT_OPACITY,
  SHADES,
  WAITING_OPACITY,
  WARM_BODY,
  rgb
} from "./PandangConfig"
import {FacetPart, Ring, buildBody, buildGlowCore, buildHead} from "./FacetMesh"
import {ListenerState} from "./AttentionModel"

export type VisualState = ListenerState | "debrief"

export interface RenderExtra {
  contacted: boolean // ever contacted in this run (else the never-contacted palette, no amber)
  fade: number // 0..1 cooling fraction (age-based, used for never-contacted listeners)
}

const RAD = Math.PI / 180
// Palette parsed once (render() runs per listener per frame; mix() and map() return new arrays, so these are never mutated)
const INK_RGB = rgb(INK)
const BEFORE_RGB = rgb(BEFORE)
const WARM_BODY_RGB = rgb(WARM_BODY)
const AFTER_RGB = rgb(AFTER)
const SEAT_RGB = rgb(SEAT)

function mix(a: number[], b: number[], t: number): number[] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x))
}
function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t)
  return 1 - u * u * u
}
function easeInOut(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

@component
export class ListenerView extends BaseScriptComponent {
  // ---- readable state (tests) ----
  aimProgress = 0
  visualState: VisualState = "waiting"
  opacity = WAITING_OPACITY
  nodCount = 0
  pulseCount = 0
  cheerCount = 0
  index = -1

  private built = false
  private bodyObj: SceneObject
  private headPivot: SceneObject
  private glowObj: SceneObject
  private rimTrackObj: SceneObject
  private rimFillObj: SceneObject
  private rimFill: Ring
  private bodyMats: Material[] = []
  private headMats: Material[] = []
  private glowMats: Material[] = []
  private seatMats: Material[] = []
  private rimTrackMat: Material
  private rimFillMat: Material

  private aimed = false
  private lift = 0
  private warmBlend = 0 // 0 = never-contacted look, 1 = contacted look (blooms over BLOOM_S)
  private nodT = -1 // seconds since the nod started, -1 = idle
  private pulseT = -1
  private cheerT = 0 // seconds into the cheer (negative = staggered delay)
  private cheering = false
  private debriefGlow = -1 // >= 0 while showing the debrief glow

  /** Build the meshes under this SceneObject (Listener_i). Idempotent. */
  build(index: number, unlit: Material, seatMats: Material[]): void {
    if (this.built) return
    this.built = true
    this.index = index
    this.seatMats = seatMats

    this.bodyObj = this.child("ListenerBody_" + index, this.sceneObject)
    this.bodyMats = this.addParts(this.bodyObj, buildBody(), unlit, true)

    this.headPivot = this.child("ListenerHead_" + index, this.sceneObject)
    this.headPivot.getTransform().setLocalPosition(new vec3(0, NECK_Y_CM, 0))
    this.headMats = this.addParts(this.headPivot, buildHead(), unlit, true)

    this.glowObj = this.child("ListenerGlow_" + index, this.sceneObject)
    this.glowObj.getTransform().setLocalPosition(new vec3(0, GLOW_Y_CM, GLOW_Z_CM))
    this.glowMats = this.addParts(this.glowObj, buildGlowCore(GLOW_RADIUS_CM), unlit, true)
    this.glowObj.enabled = false

    const rimRoot = this.child("ListenerRim_" + index, this.sceneObject)
    rimRoot.getTransform().setLocalPosition(new vec3(0, RIM_CENTER_Y_CM, RIM_FORWARD_CM))
    const track = new Ring(RIM_OUTER_CM, RIM_INNER_CM, RIM_SEGMENTS)
    this.rimFill = new Ring(RIM_OUTER_CM, RIM_INNER_CM, RIM_SEGMENTS)
    this.rimTrackMat = this.makeMat(unlit, false)
    this.rimFillMat = this.makeMat(unlit, false)
    this.setColor(this.rimTrackMat, INK_RGB, RIM_TRACK_ALPHA)
    this.setColor(this.rimFillMat, INK_RGB, 1)
    this.rimTrackObj = this.child("RimTrack", rimRoot)
    this.addVisual(this.rimTrackObj, track.mesh(), this.rimTrackMat)
    this.rimFillObj = this.child("RimFill", rimRoot)
    this.rimFillObj.getTransform().setLocalPosition(new vec3(0, 0, 0.5))
    this.addVisual(this.rimFillObj, this.rimFill.mesh(), this.rimFillMat)
    this.rimFill.setFraction(0)
    this.rimTrackObj.enabled = false
    this.rimFillObj.enabled = false

    this.resetLook()
    this.createEvent("UpdateEvent").bind(() => this.animate(Math.min(ANIM_DT_MAX_S, Math.max(0, getDeltaTime()))))
  }

  /** Back to the waiting look (Start / Rehearse again). */
  resetLook(): void {
    this.warmBlend = 0
    this.debriefGlow = -1
    this.nodT = -1
    this.pulseT = -1
    this.cheering = false
    this.nodCount = 0
    this.pulseCount = 0
    this.cheerCount = 0
    this.aimed = false
    this.aimProgress = 0
    this.visualState = "waiting"
    this.applyFigure(INK_RGB, INK_RGB, WAITING_OPACITY, false, 0)
    this.applySeat(SEAT_RGB, SEAT_OPACITY)
    this.sceneObject.getTransform().setLocalScale(vec3.one())
  }

  /** Aim feedback: progress 0..1 while aimed (rim fills, head lifts); null = not aimed. Never amber. */
  setAim(progress: number | null): void {
    this.aimed = progress !== null
    this.aimProgress = progress === null ? 0 : clamp01(progress)
    if (!this.built) return
    this.rimTrackObj.enabled = this.aimed
    this.rimFillObj.enabled = this.aimed && this.aimProgress > 0
    this.rimFill.setFraction(this.aimProgress)
  }

  /** Per-frame look from the model. warmth = contacted warmth 0..1; extra carries the never-contacted fade. */
  render(state: ListenerState, warmth: number, dtS: number, extra?: RenderExtra): void {
    if (!this.built || this.debriefGlow >= 0) return
    const contacted = extra ? extra.contacted : warmth > 0
    const fadeNever = extra ? clamp01(extra.fade) : state === "faded" ? 1 : 0
    this.warmBlend = contacted ? Math.min(1, this.warmBlend + Math.max(0, dtS) / BLOOM_S) : 0
    const fc = 1 - clamp01(warmth) // contacted cooling fraction (warmth is linear in age)

    // never-contacted palette: ink 60 % -> before 30 %, never amber
    const waitCol = mix(INK_RGB, BEFORE_RGB, fadeNever)
    const waitA = WAITING_OPACITY + (FADED_OPACITY - WAITING_OPACITY) * fadeNever
    // contacted palette: warm body / amber head -> before, opacity 100 % -> 30 %
    const warmBody = mix(WARM_BODY_RGB, BEFORE_RGB, fc)
    const warmHead = mix(AFTER_RGB, BEFORE_RGB, fc)
    const warmA = 1 + (FADED_OPACITY - 1) * fc

    const b = easeOutCubic(this.warmBlend)
    const body = mix(waitCol, warmBody, b)
    const head = mix(waitCol, warmHead, b)
    const a = waitA + (warmA - waitA) * b
    this.applyFigure(body, head, a, contacted, b)
    this.visualState = state
  }

  /** Nod: head pitches NOD_DEG down then back. */
  playNod(): void {
    this.nodCount++
    this.nodT = 0
  }

  /** Debrief glow 0..1: bright amber for kept listeners, faint pale blue for lost ones. */
  showGlow(g: number): void {
    const gg = clamp01(g)
    this.debriefGlow = gg
    this.visualState = "debrief"
    const a = GLOW_MIN_OPACITY + (1 - GLOW_MIN_OPACITY) * gg
    this.applyFigure(mix(BEFORE_RGB, WARM_BODY_RGB, gg), mix(BEFORE_RGB, AFTER_RGB, gg), a, true, gg)
    this.setAim(null)
  }

  /** Leave the debrief look (Rehearse again). */
  clearGlow(): void {
    this.resetLook()
  }

  /** Dim-seat pulse (failed debrief): flash pale blue to 90 % and scale 1 -> 1.08 -> 1, once. */
  pulseOnce(): void {
    this.pulseCount++
    this.pulseT = 0
  }

  /** Applause (passed debrief): CHEER_BOBS quick head bobs with a small lift, starting after delayS (staggered seats). */
  cheer(delayS: number): void {
    this.cheerCount++
    this.cheerT = -Math.max(0, delayS)
    this.cheering = true
  }

  // ---------------- internals ----------------

  private animate(dt: number): void {
    if (!this.built) return
    // head lift while aimed
    const tgt = this.aimed ? HEAD_LIFT_CM : 0
    const k = HEAD_LIFT_S > 0 ? Math.min(1, dt / HEAD_LIFT_S) : 1
    this.lift += (tgt - this.lift) * k
    // nod
    let nod = 0
    if (this.nodT >= 0) {
      this.nodT += dt
      if (this.nodT < NOD_DOWN_S) nod = NOD_DEG * easeInOut(this.nodT / NOD_DOWN_S)
      else if (this.nodT < NOD_DOWN_S + NOD_UP_S) nod = NOD_DEG * (1 - easeInOut((this.nodT - NOD_DOWN_S) / NOD_UP_S))
      else this.nodT = -1
    }
    // cheer: CHEER_BOBS quick bobs over CHEER_S, enveloped so it starts and ends at rest
    let cheerLift = 0
    if (this.cheering) {
      this.cheerT += dt
      if (this.cheerT >= CHEER_S) this.cheering = false
      else if (this.cheerT > 0) {
        const p = this.cheerT / CHEER_S
        const env = Math.sin(p * Math.PI)
        const bob = Math.abs(Math.sin(p * Math.PI * CHEER_BOBS))
        nod += CHEER_DEG * bob * env
        cheerLift = CHEER_LIFT_CM * bob * env
      }
    }
    const ht = this.headPivot.getTransform()
    ht.setLocalPosition(new vec3(0, NECK_Y_CM + this.lift + cheerLift, 0))
    ht.setLocalRotation(quat.angleAxis(nod * RAD, vec3.right()))
    // pulse
    if (this.pulseT >= 0) {
      this.pulseT += dt
      const p = this.pulseT / PULSE_S
      if (p >= 1) {
        this.pulseT = -1
        this.sceneObject.getTransform().setLocalScale(vec3.one())
        if (this.debriefGlow >= 0) this.showGlow(this.debriefGlow)
        this.applySeat(SEAT_RGB, SEAT_OPACITY)
      } else {
        const w = Math.sin(p * Math.PI) // 0 -> 1 -> 0
        const s = 1 + (PULSE_SCALE - 1) * w
        this.sceneObject.getTransform().setLocalScale(new vec3(s, s, s))
        const base = this.debriefGlow >= 0 ? GLOW_MIN_OPACITY + (1 - GLOW_MIN_OPACITY) * this.debriefGlow : this.opacity
        const a = base + (PULSE_PEAK_OPACITY - base) * w
        const col = BEFORE_RGB
        for (let i = 0; i < 3; i++) {
          if (this.bodyMats[i]) this.setColor(this.bodyMats[i], col.map((c) => c * SHADES[i]), a)
          if (this.headMats[i]) this.setColor(this.headMats[i], col.map((c) => c * SHADES[i]), a)
        }
        this.applySeat(mix(SEAT_RGB, BEFORE_RGB, w), SEAT_OPACITY + (PULSE_PEAK_OPACITY - SEAT_OPACITY) * w)
      }
    }
  }

  private applyFigure(body: number[], head: number[], a: number, glowOn: boolean, glowScale: number): void {
    this.opacity = a
    for (let i = 0; i < 3; i++) {
      if (this.bodyMats[i]) this.setColor(this.bodyMats[i], body.map((c) => c * SHADES[i]), a)
      if (this.headMats[i]) this.setColor(this.headMats[i], head.map((c) => c * SHADES[i]), a)
      if (this.glowMats[i]) this.setColor(this.glowMats[i], head.map((c) => c * SHADES[i]), Math.min(1, a + 0.1))
    }
    if (this.glowObj) {
      this.glowObj.enabled = glowOn && glowScale > 0.001
      const s = 0.4 + 0.6 * clamp01(glowScale)
      this.glowObj.getTransform().setLocalScale(new vec3(s, s, s))
    }
  }

  private applySeat(col: number[], a: number): void {
    for (let i = 0; i < 3; i++) if (this.seatMats[i]) this.setColor(this.seatMats[i], col.map((c) => c * SHADES[i]), a)
  }

  private child(name: string, parent: SceneObject): SceneObject {
    const o = global.scene.createSceneObject(name)
    o.setParent(parent)
    return o
  }

  private addParts(parent: SceneObject, parts: FacetPart[], unlit: Material, depthWrite: boolean): Material[] {
    const mats: Material[] = []
    for (const p of parts) {
      const m = this.makeMat(unlit, depthWrite)
      mats[p.bucket] = m
      this.addVisual(this.child(parent.name + "_Shade" + p.bucket, parent), p.mesh, m)
    }
    return mats
  }

  private addVisual(o: SceneObject, mesh: RenderMesh, m: Material): void {
    const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    v.mesh = mesh
    v.mainMaterial = m
  }

  private makeMat(base: Material, depthWrite: boolean): Material {
    return makeUnlitMaterial(base, depthWrite)
  }

  private setColor(m: Material, c: number[], a: number): void {
    m.mainPass.baseColor = new vec4(c[0], c[1], c[2], a)
  }
}

/** Clone the project's unlit material for one part: alpha-blended, two-sided off. */
export function makeUnlitMaterial(base: Material, depthWrite: boolean): Material {
  const m = base.clone()
  m.mainPass.blendMode = BlendMode.Normal
  m.mainPass.depthWrite = depthWrite
  m.mainPass.twoSided = !depthWrite
  return m
}
