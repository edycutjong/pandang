// AimResolver: which listener (if any) the view centre is on. Pure function, no scene access.
// Error per figure = sqrt(yawErr^2 + pitchErr^2); pitch error is 0 inside the seat-top..head-top span.
// The smallest error <= CONE_DEG wins; null if the ray hits the button rectangle first.
// Must not: read the camera or the scene; callers pass plain points and directions.

import {CONE_DEG} from "./PandangConfig"

export interface V3 {
  x: number
  y: number
  z: number
}

/** A seated figure: base = seat-top centre in world space; the aimable span runs seatTopY..headTopY. */
export interface AimFigure {
  base: V3
  seatTopY: number
  headTopY: number
}

/** The button face: centre, unit normal, unit right/up axes and half extents (cm). */
export interface ButtonRect {
  center: V3
  normal: V3
  right: V3
  up: V3
  halfW: number
  halfH: number
}

const DEG = 180 / Math.PI

function dot(a: V3, b: V3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function wrapDeg(d: number): number {
  let x = d % 360
  if (x > 180) x -= 360
  if (x < -180) x += 360
  return x
}

/** Yaw (deg, clockwise from -Z seen from above) and pitch (deg, up positive) of a direction. */
export function yawPitchDeg(dir: V3): {yaw: number; pitch: number} {
  const len = Math.sqrt(dot(dir, dir)) || 1
  const y = Math.max(-1, Math.min(1, dir.y / len))
  return {yaw: Math.atan2(dir.x, -dir.z) * DEG, pitch: Math.asin(y) * DEG}
}

/** Angular error (deg) of a view direction from one figure. */
export function figureErrorDeg(origin: V3, dir: V3, f: AimFigure): number {
  const v = yawPitchDeg(dir)
  const dx = f.base.x - origin.x
  const dz = f.base.z - origin.z
  const h = Math.sqrt(dx * dx + dz * dz)
  const figYaw = Math.atan2(dx, -dz) * DEG
  const yawErr = Math.abs(wrapDeg(v.yaw - figYaw))
  const lo = Math.atan2(f.seatTopY - origin.y, h) * DEG
  const hi = Math.atan2(f.headTopY - origin.y, h) * DEG
  let pitchErr = 0
  if (v.pitch > hi) pitchErr = v.pitch - hi
  else if (v.pitch < lo) pitchErr = lo - v.pitch
  return Math.sqrt(yawErr * yawErr + pitchErr * pitchErr)
}

/** Distance along the ray to the button face, or -1 if the ray misses the rectangle. */
export function buttonHitDistance(origin: V3, dir: V3, b: ButtonRect): number {
  const len = Math.sqrt(dot(dir, dir)) || 1
  const d = {x: dir.x / len, y: dir.y / len, z: dir.z / len}
  const denom = dot(d, b.normal)
  if (Math.abs(denom) < 1e-6) return -1
  const oc = {x: b.center.x - origin.x, y: b.center.y - origin.y, z: b.center.z - origin.z}
  const t = dot(oc, b.normal) / denom
  if (t <= 0) return -1
  const p = {x: origin.x + d.x * t - b.center.x, y: origin.y + d.y * t - b.center.y, z: origin.z + d.z * t - b.center.z}
  if (Math.abs(dot(p, b.right)) > b.halfW || Math.abs(dot(p, b.up)) > b.halfH) return -1
  return t
}

/** Index of the aimed figure (index = seat index; null entries are skipped, never compacted), or null. */
export function resolveAim(origin: V3, dir: V3, figures: (AimFigure | null)[], buttonRect: ButtonRect | null): number | null {
  let best: number | null = null
  let bestErr = Infinity
  for (let i = 0; i < figures.length; i++) {
    const f = figures[i]
    if (!f) continue
    const e = figureErrorDeg(origin, dir, f)
    if (e <= CONE_DEG && e < bestErr) {
      best = i
      bestErr = e
    }
  }
  if (best === null) return null
  if (buttonRect) {
    const t = buttonHitDistance(origin, dir, buttonRect)
    if (t > 0) {
      const f = figures[best] as AimFigure // non-null: best only ever indexes a non-null entry
      const dx = f.base.x - origin.x
      const dz = f.base.z - origin.z
      if (t < Math.sqrt(dx * dx + dz * dz)) return null // the button is in front of the figure
    }
  }
  return best
}
