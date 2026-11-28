// ListenerView: the look of one seated listener (Listener_i), created at runtime by SeatArc.
// Owns: the faceted figure (ListenerUpper_i lean/turn pivot -> ListenerBody_i torso + upper arms (breathes),
// ListenerHead_i (nod / look-away pivot), ListenerGlow_i chest gem; ListenerLap_i thighs, shins, feet, forearms, hands),
// the aim rim + contact burst ring, colour + opacity per state for every part and for its seat (the seat's opacity and
// colour follow the listener's fade: SEAT -> SEAT_COLD), head lift, nod (with an upper-body lean), idle breathing, the ignored
// slump (posture: lean, head turned away, pitched down and sunk into the shoulders), the head-clearance lift (an upright listener's
// tilted head stays above the shoulder slope; it gives way to the sink as the slump grows), the first-Start reveal, debrief glow,
// dim-seat pulse, and the draw order: a depth-only pre-pass of the figure (torso + arms, lap, head) before its coloured parts, so a
// translucent listener blends only its front-most surface (one silhouette, no inner seams), then the chest gem, then the aim rim.
// Inputs: build(index, unlitMaterial, seatMaterials, seatObject) once, then render(...) every frame from the controller.
// Readable for tests: aimProgress, visualState, opacity, nodCount, pulseCount, cheerCount (reset every run).
// Must not: decide attention state (AttentionModel owns it), read the camera, or move the aim target (aim targets come
// from SeatArc geometry constants; every motion here is cosmetic).

import {
  AFTER,
  BEFORE,
  BLOOM_S,
  BREATH_AMP,
  BREATH_FADED_K,
  BREATH_PERIOD_S,
  BREATH_PHASE_RAD,
  BURST_S,
  BURST_SCALE,
  FADED_OPACITY,
  ANIM_DT_MAX_S,
  GLOW_MIN_OPACITY,
  GLOW_RADIUS_CM,
  GLOW_Y_CM,
  GLOW_Z_CM,
  HEAD_CLEAR_CM,
  HEAD_D_CM,
  HEAD_LIFT_CM,
  HEAD_LIFT_S,
  HEAD_SINK_CM,
  INK,
  LOOK_AWAY_DEG,
  LOOK_AWAY_ROLL_DEG,
  LOOK_DOWN_DEG,
  NECK_Y_CM,
  NOD_DEG,
  NOD_DOWN_S,
  NOD_LEAN_DEG,
  NOD_OVERSHOOT,
  NOD_UP_S,
  PULSE_PEAK_OPACITY,
  CHEER_BOBS,
  CHEER_DEG,
  CHEER_LIFT_CM,
  CHEER_S,
  PULSE_S,
  PULSE_SCALE,
  REVEAL_FROM_SCALE,
  REVEAL_S,
  RO_FIGURE,
  RO_FIGURE_DEPTH,
  RO_GEM,
  RO_RIM,
  RIM_CENTER_Y_CM,
  RIM_FORWARD_CM,
  RIM_INNER_CM,
  RIM_OUTER_CM,
  RIM_SEGMENTS,
  RIM_TRACK_ALPHA,
  SEAT,
  SEAT_COLD,
  SEAT_FADED_OPACITY,
  SEAT_OPACITY,
  SHADES,
  SLUMP_DEG,
  STRAIGHTEN_S,
  WAITING_INK,
  WAITING_OPACITY,
  WARM_BODY,
  bearingsDeg,
  rgb,
  seatVariation
} from "./PandangConfig"
import {FacetBuild, FacetPart, NECK_BASE_MIN_R_CM, NECK_BASE_Y_CM, Ring, buildBody, buildGlowCore, buildHead, buildLap} from "./FacetMesh"
import {ListenerState} from "./AttentionModel"

export type VisualState = ListenerState | "debrief"

export interface RenderExtra {
  contacted: boolean // ever contacted in this run (else the never-contacted palette, no amber)
  fade: number // 0..1 cooling fraction (age-based, used for never-contacted listeners)
}

const RAD = Math.PI / 180
const HEAD_CENTRE_Y_CM = NECK_Y_CM + HEAD_D_CM / 2 // breathing lifts the head by this * (breath - 1) (~0.8 cm at full amplitude)
// Palette parsed once (render() runs per listener per frame; mix() and map() return new arrays, so these are never mutated)
const INK_RGB = rgb(INK)
const WAITING_INK_RGB = rgb(WAITING_INK)
const BEFORE_RGB = rgb(BEFORE)
const WARM_BODY_RGB = rgb(WARM_BODY)
const AFTER_RGB = rgb(AFTER)
const SEAT_RGB = rgb(SEAT)
const SEAT_COLD_RGB = rgb(SEAT_COLD)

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
/** Ease-out-back: 0 -> 1 with a gentle overshoot past 1 (c = NOD_OVERSHOOT) before settling. */
function easeOutBack(t: number): number {
  const u = clamp01(t) - 1
  return 1 + (NOD_OVERSHOOT + 1) * u * u * u + NOD_OVERSHOOT * u * u
}

@component
export class ListenerView extends BaseScriptComponent {
  // ---- readable state (tests) ----
  aimProgress = 0
  visualState: VisualState = "waiting"
  opacity = WAITING_OPACITY // the figure opacity as applied to its materials
  nodCount = 0
  pulseCount = 0
  cheerCount = 0
  index = -1

  private built = false
  private upperObj: SceneObject // lean + posture-yaw pivot at the seat-top centre
  private bodyObj: SceneObject // torso + upper arms (breathes)
  private lapObj: SceneObject
  private headPivot: SceneObject
  private glowObj: SceneObject
  private seatObj: SceneObject | null = null
  private rimTrackObj: SceneObject
  private rimFillObj: SceneObject
  private burstObj: SceneObject
  private rimFill: Ring
  private bodyMats: Material[] = [] // shared by the body and the lap: every part takes the same state colour
  private headMats: Material[] = []
  private glowMats: Material[] = []
  private seatMats: Material[] = []
  private depthMat: Material // depth-only pre-pass (colour writes off), shared by the torso, lap and head copies
  private rimTrackMat: Material
  private rimFillMat: Material
  private burstMat: Material

  // per-seat build variation (deterministic)
  private neckY = NECK_Y_CM
  private headR = HEAD_D_CM / 2
  private postureYawDeg = 0
  private awaySide = 1 // -1 = the outside of the arc is to the listener's local -X (left half of the arc)

  private aimed = false
  private lift = 0
  private warmBlend = 0 // 0 = never-contacted look, 1 = contacted look (blooms over BLOOM_S)
  private nodActive = false
  private nodT = 0 // seconds since the nod started (negative = waiting for a straighten to finish)
  private pulseT = -1
  private cheerT = 0 // seconds into the cheer (negative = staggered delay)
  private cheering = false
  private debriefGlow = -1 // >= 0 while showing the debrief glow
  private fadeAmt = 0 // 0..1 how far this listener has faded (drives the seat opacity + colour, breathing amplitude, slump)
  private slump = 0 // 0..1 posture (follows slumpTarget; eases back over STRAIGHTEN_S)
  private slumpTarget = 0
  private straightenT = -1
  private straightenFrom = 0
  private revealing = false
  private revealT = 0
  private revealA = 1 // opacity multiplier of the first-Start reveal (figure + seat)
  private revealS = 1 // scale of the first-Start reveal (figure + seat)
  private burstT = -1

  /** Build the meshes under this SceneObject (Listener_i); seatObj is its cushion (scaled by the reveal). Idempotent. */
  build(index: number, unlit: Material, seatMats: Material[], seatObj?: SceneObject): void {
    if (this.built) return
    this.built = true
    this.index = index
    this.seatMats = seatMats
    this.seatObj = seatObj || null
    const vary = seatVariation(index)
    this.postureYawDeg = vary.yawDeg
    this.neckY = NECK_Y_CM + HEAD_D_CM * (1 - vary.head) // a larger head sits lower: the head top stays at the same height
    this.headR = (HEAD_D_CM * vary.head) / 2
    const b = bearingsDeg()[index]
    this.awaySide = b < 0 ? -1 : 1

    this.depthMat = makeDepthOnlyMaterial(unlit)
    this.upperObj = this.child("ListenerUpper_" + index, this.sceneObject)
    this.bodyObj = this.child("ListenerBody_" + index, this.upperObj)
    this.bodyMats = this.addFigurePart(this.bodyObj, buildBody(vary.shoulder), unlit, [])
    this.lapObj = this.child("ListenerLap_" + index, this.sceneObject)
    this.bodyMats = this.addFigurePart(this.lapObj, buildLap(), unlit, this.bodyMats)

    this.headPivot = this.child("ListenerHead_" + index, this.upperObj)
    this.headPivot.getTransform().setLocalPosition(new vec3(0, this.neckY, 0))
    this.headMats = this.addFigurePart(this.headPivot, buildHead(vary.head), unlit, [])

    // the gem is not in the pre-pass: it draws after the figure, depth-tested against the chest, so it sits on the chest
    this.glowObj = this.child("ListenerGlow_" + index, this.upperObj)
    this.glowObj.getTransform().setLocalPosition(new vec3(0, GLOW_Y_CM, GLOW_Z_CM))
    this.glowMats = this.addParts(this.glowObj, buildGlowCore(GLOW_RADIUS_CM), unlit, [], RO_GEM)
    this.glowObj.enabled = false

    const rimRoot = this.child("ListenerRim_" + index, this.sceneObject)
    rimRoot.getTransform().setLocalPosition(new vec3(0, RIM_CENTER_Y_CM, RIM_FORWARD_CM))
    const track = new Ring(RIM_OUTER_CM, RIM_INNER_CM, RIM_SEGMENTS)
    this.rimFill = new Ring(RIM_OUTER_CM, RIM_INNER_CM, RIM_SEGMENTS)
    const burst = new Ring(RIM_OUTER_CM, RIM_INNER_CM, RIM_SEGMENTS)
    this.rimTrackMat = this.makeMat(unlit, false)
    this.rimFillMat = this.makeMat(unlit, false)
    this.burstMat = this.makeMat(unlit, false)
    // the rim is an overlay: depth test off (drawn after the figure, RO_RIM), so it stays fully visible even where a slumped,
    // pitched head pokes in front of the rim plane
    for (const m of [this.rimTrackMat, this.rimFillMat, this.burstMat]) m.mainPass.depthTest = false
    this.setColor(this.rimTrackMat, INK_RGB, RIM_TRACK_ALPHA)
    this.setColor(this.rimFillMat, INK_RGB, 1)
    this.setColor(this.burstMat, INK_RGB, 0)
    this.rimTrackObj = this.child("RimTrack", rimRoot)
    this.addVisual(this.rimTrackObj, track.mesh(), this.rimTrackMat, RO_RIM)
    this.rimFillObj = this.child("RimFill", rimRoot)
    this.rimFillObj.getTransform().setLocalPosition(new vec3(0, 0, 0.5))
    this.addVisual(this.rimFillObj, this.rimFill.mesh(), this.rimFillMat, RO_RIM + 1)
    this.burstObj = this.child("RimBurst", rimRoot)
    this.burstObj.getTransform().setLocalPosition(new vec3(0, 0, 1))
    this.addVisual(this.burstObj, burst.mesh(), this.burstMat, RO_RIM + 2)
    this.rimFill.setFraction(0)
    this.rimTrackObj.enabled = false
    this.rimFillObj.enabled = false
    this.burstObj.enabled = false

    this.resetLook()
    this.createEvent("UpdateEvent").bind(() => this.animate(Math.min(ANIM_DT_MAX_S, Math.max(0, getDeltaTime()))))
  }

  /** Back to the waiting look (Start / Rehearse again). A reveal in progress keeps running; a slump straightens. */
  resetLook(): void {
    this.warmBlend = 0
    this.debriefGlow = -1
    this.nodActive = false
    this.pulseT = -1
    this.cheering = false
    this.nodCount = 0
    this.pulseCount = 0
    this.cheerCount = 0
    this.aimed = false
    this.aimProgress = 0
    this.visualState = "waiting"
    this.fadeAmt = 0
    this.slumpTarget = 0
    this.burstT = -1
    if (this.burstObj) this.burstObj.enabled = false
    this.applyFigure(WAITING_INK_RGB, WAITING_INK_RGB, WAITING_OPACITY, false, 0)
    this.applySeat(this.seatColour(), this.seatOpacity())
    this.applyScale(1)
  }

  /**
   * First-Start reveal (visual only): after delayS, the listener and its seat scale REVEAL_FROM_SCALE -> 1 and fade in
   * over REVEAL_S. Until then both are invisible. Silent.
   */
  reveal(delayS: number): void {
    if (!this.built) return
    this.revealing = true
    this.revealT = -Math.max(0, delayS)
    this.revealA = 0
    this.revealS = REVEAL_FROM_SCALE
    this.applyFigure(WAITING_INK_RGB, WAITING_INK_RGB, WAITING_OPACITY, false, 0)
    this.applySeat(this.seatColour(), this.seatOpacity())
    this.applyScale(1)
  }

  isRevealing(): boolean {
    return this.revealing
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

    // never-contacted palette: oat (WAITING_INK) 95 % -> before 30 %, never amber
    const waitCol = mix(WAITING_INK_RGB, BEFORE_RGB, fadeNever)
    const waitA = WAITING_OPACITY + (FADED_OPACITY - WAITING_OPACITY) * fadeNever
    // contacted palette: warm body / amber head -> before, opacity 100 % -> 30 %
    const warmBody = mix(WARM_BODY_RGB, BEFORE_RGB, fc)
    const warmHead = mix(AFTER_RGB, BEFORE_RGB, fc)
    const warmA = 1 + (FADED_OPACITY - 1) * fc

    const b = easeOutCubic(this.warmBlend)
    const body = mix(waitCol, warmBody, b)
    const head = mix(waitCol, warmHead, b)
    const a = waitA + (warmA - waitA) * b
    this.fadeAmt = fadeNever + (fc - fadeNever) * b
    this.slumpTarget = this.fadeAmt // ignored -> slumps; won back -> straightens (eased in animate)
    this.applyFigure(body, head, a, contacted, b)
    this.applySeat(this.seatColour(), this.seatOpacity())
    this.visualState = state
  }

  /** Contact landed: the ring bursts at once; the nod (head pitch + upper-body lean) waits for a slump to straighten. */
  playNod(): void {
    this.nodCount++
    this.nodActive = true
    this.nodT = this.slump > 0.02 || this.straightenT >= 0 ? -STRAIGHTEN_S : 0
    this.burstT = 0
    if (this.burstObj) {
      this.burstObj.enabled = true
      this.setColor(this.burstMat, INK_RGB, 1)
      this.burstObj.getTransform().setLocalScale(vec3.one())
    }
  }

  /** Debrief glow 0..1: bright amber for kept listeners, faint pale blue for lost ones. The posture holds. */
  showGlow(g: number): void {
    const gg = clamp01(g)
    this.debriefGlow = gg
    this.visualState = "debrief"
    this.fadeAmt = 1 - gg
    const a = GLOW_MIN_OPACITY + (1 - GLOW_MIN_OPACITY) * gg
    this.applyFigure(mix(BEFORE_RGB, WARM_BODY_RGB, gg), mix(BEFORE_RGB, AFTER_RGB, gg), a, true, gg)
    this.applySeat(this.seatColour(), this.seatOpacity())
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

  /** Applause (passed debrief): sit up, then CHEER_BOBS quick head bobs with a small lift, after delayS (staggered seats). */
  cheer(delayS: number): void {
    this.cheerCount++
    this.cheerT = -Math.max(0, delayS)
    this.cheering = true
    this.slumpTarget = 0
  }

  // ---------------- internals ----------------

  private animate(dt: number): void {
    if (!this.built) return
    // first-Start reveal
    if (this.revealing) {
      this.revealT += dt
      const p = clamp01(this.revealT / REVEAL_S)
      this.revealA = p
      this.revealS = REVEAL_FROM_SCALE + (1 - REVEAL_FROM_SCALE) * easeOutCubic(p)
      if (this.revealT >= REVEAL_S) {
        this.revealing = false
        this.revealA = 1
        this.revealS = 1
      }
    }
    // head lift while aimed
    const tgt = this.aimed ? HEAD_LIFT_CM : 0
    const k = HEAD_LIFT_S > 0 ? Math.min(1, dt / HEAD_LIFT_S) : 1
    this.lift += (tgt - this.lift) * k
    // ignored slump: follows the fade; a drop (won back, Rehearse again, cheer) eases back over STRAIGHTEN_S
    if (this.straightenT < 0 && this.slumpTarget < this.slump - 0.005) {
      this.straightenT = 0
      this.straightenFrom = this.slump
    }
    if (this.straightenT >= 0) {
      this.straightenT += dt
      const p = clamp01(this.straightenT / STRAIGHTEN_S)
      this.slump = this.slumpTarget + (this.straightenFrom - this.slumpTarget) * (1 - easeInOut(p))
      if (p >= 1) this.straightenT = -1
    } else {
      this.slump = this.slumpTarget
    }
    // nod: 0 -> 1 over NOD_DOWN_S, back to 0 over NOD_UP_S with an ease-out-back overshoot
    let nodK = 0
    if (this.nodActive) {
      this.nodT += dt
      if (this.nodT < 0) nodK = 0
      else if (this.nodT < NOD_DOWN_S) nodK = easeInOut(this.nodT / NOD_DOWN_S)
      else if (this.nodT < NOD_DOWN_S + NOD_UP_S) nodK = 1 - easeOutBack((this.nodT - NOD_DOWN_S) / NOD_UP_S)
      else this.nodActive = false
    }
    // cheer: CHEER_BOBS quick bobs over CHEER_S, enveloped so it starts and ends at rest
    let cheerPitch = 0
    let cheerLift = 0
    if (this.cheering) {
      this.cheerT += dt
      if (this.cheerT >= CHEER_S) this.cheering = false
      else if (this.cheerT > 0) {
        const p = this.cheerT / CHEER_S
        const env = Math.sin(p * Math.PI)
        const bob = Math.abs(Math.sin(p * Math.PI * CHEER_BOBS))
        cheerPitch = CHEER_DEG * bob * env
        cheerLift = CHEER_LIFT_CM * bob * env
      }
    }
    // idle breathing, staggered per seat; shallower as the listener fades
    const amp = BREATH_AMP * (1 - (1 - BREATH_FADED_K) * clamp01(this.fadeAmt))
    const breath = 1 + amp * Math.sin((2 * Math.PI * getTime()) / BREATH_PERIOD_S + this.index * BREATH_PHASE_RAD)

    // upper body: posture yaw, then the slump + nod lean (forward = toward the user, +Z)
    const lean = SLUMP_DEG * this.slump + NOD_LEAN_DEG * nodK
    this.upperObj.getTransform().setLocalRotation(quat.angleAxis(this.postureYawDeg * RAD, vec3.up()).multiply(quat.angleAxis(lean * RAD, vec3.right())))
    this.bodyObj.getTransform().setLocalScale(new vec3(1, breath, 1))
    this.glowObj.getTransform().setLocalPosition(new vec3(0, GLOW_Y_CM * breath, GLOW_Z_CM))
    // head: rides the breath; looks away (outside of the arc), down, and sinks into the shoulders while ignored; nods / cheers on top
    const ht = this.headPivot.getTransform()
    const yaw = this.awaySide * LOOK_AWAY_DEG * this.slump
    const pitch = LOOK_DOWN_DEG * this.slump + NOD_DEG * nodK + cheerPitch
    const roll = -this.awaySide * LOOK_AWAY_ROLL_DEG * this.slump // about local +Z: the head top tips toward the outside
    const q = quat.angleAxis(yaw * RAD, vec3.up()).multiply(quat.angleAxis(pitch * RAD, vec3.right())).multiply(quat.angleAxis(roll * RAD, vec3.forward()))
    const pivotY = this.neckY + HEAD_CENTRE_Y_CM * (breath - 1) + this.lift + cheerLift
    // the clearance lift gives way to the sink as the slump grows (both follow the eased slump, so the head never pops):
    // upright = lifted clear of the shoulders; full fade = sunk HEAD_SINK_CM, its inside hidden by the depth pre-pass
    const sl = clamp01(this.slump)
    ht.setLocalPosition(new vec3(0, pivotY + this.headClearLift(q, pivotY, breath) * (1 - sl) - HEAD_SINK_CM * sl, 0))
    ht.setLocalRotation(q)

    // contact burst: the full ring scales out and fades
    if (this.burstT >= 0) {
      this.burstT += dt
      const p = this.burstT / BURST_S
      if (p >= 1) {
        this.burstT = -1
        this.burstObj.enabled = false
      } else {
        const s = 1 + (BURST_SCALE - 1) * easeOutCubic(p)
        this.burstObj.getTransform().setLocalScale(new vec3(s, s, 1))
        this.setColor(this.burstMat, INK_RGB, 1 - p)
      }
    }

    // pulse
    let pulseS = 1
    if (this.pulseT >= 0) {
      this.pulseT += dt
      const p = this.pulseT / PULSE_S
      if (p >= 1) {
        this.pulseT = -1
        if (this.debriefGlow >= 0) this.showGlow(this.debriefGlow)
        this.applySeat(this.seatColour(), this.seatOpacity())
      } else {
        const w = Math.sin(p * Math.PI) // 0 -> 1 -> 0
        pulseS = 1 + (PULSE_SCALE - 1) * w
        const base = this.debriefGlow >= 0 ? GLOW_MIN_OPACITY + (1 - GLOW_MIN_OPACITY) * this.debriefGlow : this.opacity
        const a = base + (PULSE_PEAK_OPACITY - base) * w
        const col = BEFORE_RGB
        for (let i = 0; i < 3; i++) {
          if (this.bodyMats[i]) this.setColor(this.bodyMats[i], col.map((c) => c * SHADES[i]), a)
          if (this.headMats[i]) this.setColor(this.headMats[i], col.map((c) => c * SHADES[i]), a)
        }
        const seatA = this.seatOpacity()
        this.applySeat(mix(this.seatColour(), BEFORE_RGB, w), seatA + (PULSE_PEAK_OPACITY - seatA) * w)
      }
    }
    this.applyScale(pulseS)
  }

  /**
   * Head-clearance lift (cm): the head pivots at its bottom, so a tilt swings the sphere's underside down toward the
   * shoulder slope. Lift the pivot just enough that the sphere (radius headR, centre pivot + headR * up) stays HEAD_CLEAR_CM
   * above the neck base ring (height NECK_BASE_Y_CM * breath, every point at least NECK_BASE_MIN_R_CM from the axis).
   * Zero when upright; the neck itself sits inside the head by design. Cosmetic: the aim target never moves.
   */
  private headClearLift(q: quat, pivotY: number, breath: number): number {
    const r = this.headR
    const up = q.multiplyVec3(vec3.up())
    const h = r * Math.sqrt(up.x * up.x + up.z * up.z) // horizontal offset of the head centre from the body axis
    const dh = Math.max(0, NECK_BASE_MIN_R_CM - h) // nearest horizontal distance from the centre to the ring (conservative)
    const need = NECK_BASE_Y_CM * breath + Math.sqrt(Math.max(0, r * r - dh * dh)) + HEAD_CLEAR_CM
    return Math.max(0, need - (pivotY + r * up.y))
  }

  /** Seat colour: SEAT -> SEAT_COLD by the listener's fade (recovers on win back; Rehearse again resets fadeAmt to 0). */
  private seatColour(): number[] {
    return mix(SEAT_RGB, SEAT_COLD_RGB, clamp01(this.fadeAmt))
  }

  /** Seat opacity: follows the listener's fade (SEAT_OPACITY -> SEAT_FADED_OPACITY), times the reveal. */
  private seatOpacity(): number {
    return (SEAT_OPACITY + (SEAT_FADED_OPACITY - SEAT_OPACITY) * clamp01(this.fadeAmt)) * this.revealA
  }

  /** Root scale = reveal x pulse; the seat takes the reveal scale. */
  private applyScale(pulseS: number): void {
    const s = this.revealS * pulseS
    this.sceneObject.getTransform().setLocalScale(new vec3(s, s, s))
    if (this.seatObj) this.seatObj.getTransform().setLocalScale(new vec3(this.revealS, this.revealS, this.revealS))
  }

  private applyFigure(body: number[], head: number[], a: number, glowOn: boolean, glowScale: number): void {
    const aa = a * this.revealA
    this.opacity = aa
    for (let i = 0; i < 3; i++) {
      if (this.bodyMats[i]) this.setColor(this.bodyMats[i], body.map((c) => c * SHADES[i]), aa)
      if (this.headMats[i]) this.setColor(this.headMats[i], head.map((c) => c * SHADES[i]), aa)
      if (this.glowMats[i]) this.setColor(this.glowMats[i], head.map((c) => c * SHADES[i]), Math.min(1, aa + 0.1))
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

  /** One visual per shade bucket under parent (draw order `order`); reuses mats[bucket] when given (shared state colour), else makes one. */
  private addParts(parent: SceneObject, parts: FacetPart[], unlit: Material, mats: Material[], order: number): Material[] {
    const out = mats.slice()
    for (const p of parts) {
      if (!out[p.bucket]) out[p.bucket] = this.makeMat(unlit, true)
      this.addVisual(this.child(parent.name + "_Shade" + p.bucket, parent), p.mesh, out[p.bucket], order)
    }
    return out
  }

  /**
   * A figure part (torso + arms, lap, head): its coloured shade visuals at RO_FIGURE plus one depth-only copy of the whole part
   * (`<parent>_Depth`, same transform) at RO_FIGURE_DEPTH, which draws first. The coloured pass then passes the LessEqual depth
   * test only on the front-most surface of the figure, so inner faces (head base in the neck, thigh joints, forearms over the
   * lap) are never blended on top of the outer ones.
   */
  private addFigurePart(parent: SceneObject, part: FacetBuild, unlit: Material, mats: Material[]): Material[] {
    const out = this.addParts(parent, part.parts, unlit, mats, RO_FIGURE)
    if (part.depth) this.addVisual(this.child(parent.name + "_Depth", parent), part.depth, this.depthMat, RO_FIGURE_DEPTH)
    return out
  }

  private addVisual(o: SceneObject, mesh: RenderMesh, m: Material, order: number): void {
    const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    v.mesh = mesh
    v.mainMaterial = m
    v.setRenderOrder(order)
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

/**
 * Depth-only clone of the unlit material for the listener pre-pass: every colour channel masked off, depth written and
 * tested, back faces culled like the coloured parts. Blend mode Normal keeps it in the same blended queue as the rest of the
 * arc, so Visual.renderOrder alone puts it after the seats and before the coloured figure. Its depth function is the
 * material's LessEqual (PandangUnlit.mat), which the coloured clones share, so the coloured front surface passes at equal depth.
 */
export function makeDepthOnlyMaterial(base: Material): Material {
  const m = base.clone()
  m.mainPass.blendMode = BlendMode.Normal
  m.mainPass.colorMask = new vec4b(false, false, false, false)
  m.mainPass.depthWrite = true
  m.mainPass.depthTest = true
  m.mainPass.twoSided = false
  m.mainPass.baseColor = new vec4(1, 1, 1, 1)
  return m
}
