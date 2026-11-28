// SeatArc: the audience arc (stand-in for the user's sofa and chairs), on the authored `SeatArc` root.
// Owns: spawn(startPos, startYawRad) -> Seat_0..N-1 cushion blocks + Listener_0..N-1 (each with a ListenerView),
// spread over ARC_SPAN_DEG at ARC_RADIUS_CM, centred on the start yaw, fixed in the room; on that first spawn the
// listeners and seats are revealed centre-outward (visual only: the run clock and the model start at the press).
// Inputs: unlitMaterial (the project's unlit material; cloned per part).
// Must not: run attention logic or move after spawning (Rehearse again keeps the arc where it is).

import {
  ARC_RADIUS_CM,
  FIGURE_CM,
  HEAD_D_CM,
  LOG_TAG,
  NECK_Y_CM,
  REVEAL_S,
  REVEAL_STAGGER_S,
  RO_SEAT,
  SEATS,
  bearingsDeg,
  seatTopBelowEyeCm
} from "./PandangConfig"
import {AimFigure} from "./AimResolver"
import {buildSeat} from "./FacetMesh"
import {ListenerView, makeUnlitMaterial} from "./ListenerView"

const RAD = Math.PI / 180

@component
export class SeatArc extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">SeatArc – six cushion seats and listeners, spawned on Start</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Unlit material cloned for every listener / seat part (colour = baseColor, alpha-blended)")
  unlitMaterial: Material
  @ui.group_end

  private spawned = false
  private origin: vec3 = vec3.zero()
  private yawRad = 0
  private bearings: number[] = []
  private seats: SceneObject[] = []
  private listeners: ListenerView[] = []

  isSpawned(): boolean {
    return this.spawned
  }

  /** Place the arc at the start pose (position + horizontal yaw) and build seats + listeners once.
   *  Transactional: `spawned` latches only when all SEATS seats and listeners exist; a failed build destroys what it
   *  made and leaves the arc unspawned, so the next Start is a clean retry (the controller refuses Start meanwhile). */
  spawn(startPos: vec3, startYawRad: number): void {
    if (this.spawned) return
    if (!this.unlitMaterial) {
      print(LOG_TAG + " SeatArc: unlitMaterial not wired, cannot build listeners")
      return
    }
    this.origin = startPos
    this.yawRad = startYawRad
    const tr = this.sceneObject.getTransform()
    tr.setWorldPosition(startPos)
    tr.setWorldRotation(quat.angleAxis(startYawRad, vec3.up()))
    tr.setWorldScale(vec3.one())

    this.bearings = bearingsDeg()
    const seatTop = seatTopBelowEyeCm()
    const created: SceneObject[] = []
    try {
      for (let i = 0; i < SEATS; i++) {
        const b = this.bearings[i] * RAD
        const local = new vec3(Math.sin(b) * ARC_RADIUS_CM, seatTop, -Math.cos(b) * ARC_RADIUS_CM)
        const facing = quat.angleAxis(-b, vec3.up()) // +Z of the seat / listener faces the start position

        const seat = global.scene.createSceneObject("Seat_" + i)
        created.push(seat)
        seat.setParent(this.sceneObject)
        seat.getTransform().setLocalPosition(local)
        seat.getTransform().setLocalRotation(facing)
        const seatMats: Material[] = []
        for (const p of buildSeat()) {
          const m = makeUnlitMaterial(this.unlitMaterial, true)
          seatMats[p.bucket] = m
          const o = global.scene.createSceneObject("Seat_" + i + "_Shade" + p.bucket)
          o.setParent(seat)
          const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
          v.mesh = p.mesh
          v.mainMaterial = m
          v.setRenderOrder(RO_SEAT) // before the listener's depth pre-pass, so the figure blends over its cushion
        }
        this.seats.push(seat)

        const lo = global.scene.createSceneObject("Listener_" + i)
        created.push(lo)
        lo.setParent(this.sceneObject)
        lo.getTransform().setLocalPosition(local)
        lo.getTransform().setLocalRotation(facing)
        const view = lo.createComponent(ListenerView.getTypeName()) as ListenerView
        view.build(i, this.unlitMaterial, seatMats, seat)
        this.listeners.push(view)
      }
    } catch (e) {
      print(LOG_TAG + " SeatArc: spawn failed at seat " + this.seats.length + " (" + e + "); nothing kept, Start can retry")
    }
    if (this.seats.length !== SEATS || this.listeners.length !== SEATS) {
      const built = this.listeners.length
      for (const o of created) o.destroy()
      this.seats = []
      this.listeners = []
      print(LOG_TAG + " SeatArc: arc not spawned (built " + built + " of " + SEATS + " listeners)")
      return
    }
    this.spawned = true
    const yawDeg = Math.round(startYawRad / RAD * 10) / 10
    print(LOG_TAG + " arc spawned seats=" + SEATS + " radius=" + ARC_RADIUS_CM + " yaw=" + yawDeg + " bearings=" + this.bearings.join(","))
    const delays: string[] = []
    for (let i = 0; i < SEATS; i++) {
      const d = SeatArc.revealDelayS(i)
      this.listeners[i].reveal(d)
      delays.push((Math.round(d * 100) / 100).toFixed(2))
    }
    const done = Math.round((SeatArc.revealDelayS(0) + REVEAL_S) * 100) / 100
    print(LOG_TAG + " arc reveal centre-outward delays_s=" + delays.join(",") + " each=" + REVEAL_S + " done_by_s=" + done.toFixed(2))
  }

  /** Reveal delay of seat i: rings outward from the arc centre (6 seats: 2,3 at 0; 1,4 at one stagger; 0,5 at two). */
  static revealDelayS(i: number): number {
    return Math.floor(Math.abs(i - (SEATS - 1) / 2) + 1e-9) * REVEAL_STAGGER_S
  }

  count(): number {
    return this.listeners.length
  }

  /** The cushion seat SceneObject of listener i (the chime plays from here). */
  seat(i: number): SceneObject | null {
    return i >= 0 && i < this.seats.length ? this.seats[i] : null
  }

  listener(i: number): ListenerView | null {
    return this.listeners[i] || null
  }

  /** World-space aim figure of listener i (seat-top centre and the seat-top..head-top span). */
  figure(i: number): AimFigure | null {
    if (!this.spawned || i < 0 || i >= this.listeners.length) return null
    const base = this.toWorld(this.localSeatTop(i))
    return {base: base, seatTopY: base.y, headTopY: base.y + FIGURE_CM}
  }

  /** World point at the centre of listener i's head (useful to turn the view onto a listener). */
  aimPoint(i: number): vec3 | null {
    if (!this.spawned || i < 0 || i >= this.listeners.length) return null
    return this.toWorld(this.localSeatTop(i).add(new vec3(0, NECK_Y_CM + HEAD_D_CM / 2, 0)))
  }

  /** One entry per listener, index = seat index (a missing figure stays null, so later indices never shift). */
  figures(): (AimFigure | null)[] {
    const out: (AimFigure | null)[] = []
    for (let i = 0; i < this.listeners.length; i++) out.push(this.figure(i))
    return out
  }

  private localSeatTop(i: number): vec3 {
    const b = this.bearings[i] * RAD
    return new vec3(Math.sin(b) * ARC_RADIUS_CM, seatTopBelowEyeCm(), -Math.cos(b) * ARC_RADIUS_CM)
  }

  private toWorld(local: vec3): vec3 {
    return this.origin.add(quat.angleAxis(this.yawRad, vec3.up()).multiplyVec3(local))
  }
}
