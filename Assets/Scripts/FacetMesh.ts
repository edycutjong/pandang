// FacetMesh: runtime MeshBuilder geometry for the faceted low-poly listeners, seats and the aim rim.
// Owns: flat-normal triangle soup split into three shade buckets (the unlit material ignores light,
// so each bucket gets its own colour multiplier and the facets read), lathe, icosphere, chamfered prism, ring.
// Adapted from the P0c scratch prototype (style A: icosphere head, six-sided torso), seated in P4: a torso with
// shoulders and upper arms, and a lap (thighs, shins, feet, forearms resting on the thighs, hands near the knees).
// Listener triangle budget (counted from the builders): torso 84 + upper arms 56 + lap 280 + head 80 + gem 20 = 520, plus the
// depth pre-pass copies of torso + arms, lap and head (one merged mesh per part, 500) = 1020 per listener (the gem draws only in the debrief).
// Must not: create scene objects or materials.

import {FIGURE_CM, HEAD_D_CM, SEAT_BEVEL_CM, SEAT_D_CM, SEAT_H_CM, SEAT_W_CM} from "./PandangConfig"

export interface FacetPart {
  mesh: RenderMesh
  bucket: number // 0..2 -> SHADES[bucket]
}

/** A figure part: its shade-bucket meshes plus one merged mesh of every triangle for the depth pre-pass. */
export interface FacetBuild {
  parts: FacetPart[]
  depth: RenderMesh | null
}

function newBuilder(): MeshBuilder {
  const b = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3, normalized: true}
  ])
  b.topology = MeshTopology.Triangles
  b.indexType = MeshIndexType.UInt16
  return b
}

export class FlatMesh {
  private bs: MeshBuilder[] = []
  private ns: number[] = [0, 0, 0]
  private single: boolean
  private depthB: MeshBuilder | null = null // every triangle, same vertices and winding (depth pre-pass)
  private depthN = 0

  constructor(single: boolean = false, withDepth: boolean = false) {
    this.single = single
    for (let k = 0; k < 3; k++) this.bs.push(newBuilder())
    if (withDepth) this.depthB = newBuilder()
  }

  /** One triangle, wound outward relative to `inside`, assigned to a shade bucket by a fixed model-space light. */
  tri(a: vec3, b: vec3, c: vec3, inside: vec3): void {
    let nrm = b.sub(a).cross(c.sub(a))
    const cen = a.add(b).add(c).uniformScale(1 / 3)
    if (nrm.dot(cen.sub(inside)) < 0) {
      const t = b
      b = c
      c = t
      nrm = b.sub(a).cross(c.sub(a))
    }
    const l = nrm.length
    if (l < 1e-9) return
    nrm = nrm.uniformScale(1 / l)
    const lam = Math.max(0, nrm.x * -0.3 + nrm.y * 0.8 + nrm.z * 0.52) / 0.98
    const k = this.single ? 2 : Math.min(2, Math.floor(lam * 3))
    const n = this.ns[k]
    const verts = [
      a.x, a.y, a.z, nrm.x, nrm.y, nrm.z,
      b.x, b.y, b.z, nrm.x, nrm.y, nrm.z,
      c.x, c.y, c.z, nrm.x, nrm.y, nrm.z
    ]
    this.bs[k].appendVerticesInterleaved(verts)
    this.bs[k].appendIndices([n, n + 1, n + 2])
    this.ns[k] += 3
    if (this.depthB) {
      // identical positions + winding: the coloured pass lands on exactly the depth this copy wrote (LessEqual passes)
      this.depthB.appendVerticesInterleaved(verts)
      this.depthB.appendIndices([this.depthN, this.depthN + 1, this.depthN + 2])
      this.depthN += 3
    }
  }

  quad(a: vec3, b: vec3, c: vec3, d: vec3, inside: vec3): void {
    this.tri(a, b, c, inside)
    this.tri(a, c, d, inside)
  }

  /** One RenderMesh per non-empty bucket (getMesh before updateMesh: the reverse renders nothing). */
  parts(): FacetPart[] {
    const out: FacetPart[] = []
    for (let k = 0; k < 3; k++) {
      if (this.ns[k] === 0) continue
      const m = this.bs[k].getMesh()
      this.bs[k].updateMesh()
      out.push({mesh: m, bucket: k})
    }
    return out
  }

  /** Shade parts plus the merged depth mesh (null unless built withDepth). */
  build(): FacetBuild {
    const parts = this.parts()
    let depth: RenderMesh | null = null
    if (this.depthB && this.depthN > 0) {
      depth = this.depthB.getMesh()
      this.depthB.updateMesh()
    }
    return {parts: parts, depth: depth}
  }
}

/** Revolve a [radius, y] profile with n sides; sx/sz squash the cross-section (sx may vary with the profile y). */
export function lathe(fm: FlatMesh, prof: number[][], n: number, rot: number, sx: number | ((y: number) => number), sz: number, oy: number): void {
  const sxAt = (y: number): number => (typeof sx === "number" ? sx : sx(y))
  const P = (r: number, y: number, k: number): vec3 => {
    const a = rot + (k / n) * Math.PI * 2
    return new vec3(Math.cos(a) * r * sxAt(y), oy + y, Math.sin(a) * r * sz)
  }
  const midY = oy + (prof[0][1] + prof[prof.length - 1][1]) / 2
  for (let i = 0; i < prof.length - 1; i++) {
    const r0 = prof[i][0], y0 = prof[i][1], r1 = prof[i + 1][0], y1 = prof[i + 1][1]
    const inside = new vec3(0, oy + (y0 + y1) / 2, 0)
    for (let k = 0; k < n; k++) {
      const a = P(r0, y0, k), b = P(r0, y0, k + 1), c = P(r1, y1, k + 1), d = P(r1, y1, k)
      if (r0 < 1e-6) fm.tri(a, c, d, inside)
      else if (r1 < 1e-6) fm.tri(a, b, c, inside)
      else fm.quad(a, b, c, d, inside)
    }
  }
  const cap = (p: number[]): void => {
    if (p[0] < 1e-6) return
    const inside = new vec3(0, midY, 0)
    const ctr = new vec3(0, oy + p[1], 0)
    for (let k = 0; k < n; k++) fm.tri(ctr, P(p[0], p[1], k), P(p[0], p[1], k + 1), inside)
  }
  cap(prof[0])
  cap(prof[prof.length - 1])
}

/** Low-poly icosphere (subdiv 1 = 80 faces) centred at (0, cy, cz). */
export function icosphere(fm: FlatMesh, radius: number, subdiv: number, cy: number, cz: number): void {
  const t = (1 + Math.sqrt(5)) / 2
  let V: number[][] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
  let F: number[][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  const norm = (p: number[]): number[] => {
    const l = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2])
    return [p[0] / l, p[1] / l, p[2] / l]
  }
  V = V.map(norm)
  for (let s = 0; s < subdiv; s++) {
    const cache: {[k: string]: number} = {}
    const mid = (a: number, b: number): number => {
      const key = a < b ? a + "_" + b : b + "_" + a
      if (cache[key] !== undefined) return cache[key]
      V.push(norm([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]))
      cache[key] = V.length - 1
      return cache[key]
    }
    const NF: number[][] = []
    for (const f of F) {
      const a = mid(f[0], f[1]), b = mid(f[1], f[2]), c = mid(f[2], f[0])
      NF.push([f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c])
    }
    F = NF
  }
  const P = (i: number): vec3 => new vec3(V[i][0] * radius, cy + V[i][1] * radius, cz + V[i][2] * radius)
  const inside = new vec3(0, cy, cz)
  for (const f of F) fm.tri(P(f[0]), P(f[1]), P(f[2]), inside)
}

/**
 * Tapered prism between points a and b with a chamfered-rectangle cross-section (8 sides, 28 triangles, capped):
 * half width w / half height h at each end. `up` picks the cross-section's height direction (must not be parallel to b - a).
 */
export function prism(fm: FlatMesh, a: vec3, b: vec3, w0: number, h0: number, w1: number, h1: number, up: vec3): void {
  const d = b.sub(a).normalize()
  const v = up.sub(d.uniformScale(up.dot(d))).normalize()
  const u = d.cross(v).normalize()
  const ring = (c: vec3, w: number, h: number): vec3[] => {
    const k = 0.35 * Math.min(w, h) // chamfer
    const xy = [[w, h - k], [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k], [-w + k, -h], [w - k, -h], [w, -h + k]]
    return xy.map((p) => c.add(u.uniformScale(p[0])).add(v.uniformScale(p[1])))
  }
  const ra = ring(a, w0, h0)
  const rb = ring(b, w1, h1)
  const inside = a.add(b).uniformScale(0.5)
  const n = ra.length
  for (let k = 0; k < n; k++) fm.quad(ra[k], ra[(k + 1) % n], rb[(k + 1) % n], rb[k], inside)
  for (let k = 1; k < n - 1; k++) {
    fm.tri(ra[0], ra[k], ra[k + 1], inside)
    fm.tri(rb[0], rb[k], rb[k + 1], inside)
  }
}

// ---- the listener parts (local origin = seat-top centre, +Y up, facing +Z toward the user; seat front edge at
// z = SEAT_D/2, floor at y = -SEAT_H). Left/right parts are mirrored by s = -1 / +1. ----

const UP = new vec3(0, 1, 0)
const FWD = new vec3(0, 0, 1)
const TORSO_SIDES = 6
const TORSO_DEPTH_K = 0.68 // torso cross-section depth / width
const NECK_TOP_Y_CM = FIGURE_CM - HEAD_D_CM + 0.4
const NECK_BASE_R_CM = 6.8

/** Where the neck meets the shoulder slope, above the seat top (unscaled by breathing). */
export const NECK_BASE_Y_CM = NECK_TOP_Y_CM - 3
/** The neck base ring's nearest distance to the body axis: the flat chest face of the six-sided lathe (r sin 60 x depth). */
export const NECK_BASE_MIN_R_CM = NECK_BASE_R_CM * Math.sin(Math.PI / 3) * TORSO_DEPTH_K

/**
 * Upper body: a six-sided torso (hips 30 cm, waist, chest, shoulders, neck) with a flat chest face toward the user,
 * plus two upper arms hanging from the shoulders to the elbows. shoulderK widens the chest and shoulders only (the hips
 * stay in the lap; the neck stays put). The ListenerView leans and breathes this part about its origin.
 */
export function buildBody(shoulderK: number = 1): FacetBuild {
  const fm = new FlatMesh(false, true)
  const neckTop = NECK_TOP_Y_CM
  const shoulderY = 41
  const sx = (y: number): number => {
    if (y <= 12) return 1
    if (y <= shoulderY) return 1 + (shoulderK - 1) * ((y - 12) / (shoulderY - 12))
    if (y <= 48) return shoulderK
    return 1
  }
  lathe(fm, [[15, 0.3], [14.2, 12], [16.6, 30], [18, shoulderY], [14, 47.5], [NECK_BASE_R_CM, NECK_BASE_Y_CM], [5.6, neckTop]], TORSO_SIDES, 0, sx, TORSO_DEPTH_K, 0)
  for (const s of [-1, 1]) {
    // upper arm: top buried in the shoulder, elbow at the waist beside the torso (it meets the lap's forearm)
    prism(fm, new vec3(s * (18 * shoulderK - 0.5), shoulderY, -0.5), new vec3(s * 17.8, 15.5, 5.5), 4.4, 4.8, 3.8, 4.2, FWD)
  }
  return fm.build()
}

/**
 * Seated lap (static): thighs from the hips forward to the seat's front edge, shins from the knees down to the floor,
 * feet on the floor, forearms resting on the thighs, hands near the knees. Coloured exactly like the body.
 */
export function buildLap(): FacetBuild {
  const fm = new FlatMesh(false, true)
  const floorY = -SEAT_H_CM
  const kneeZ = SEAT_D_CM / 2 + 1.5 // the knee sits just past the seat's front edge
  for (const s of [-1, 1]) {
    // thigh: hip -> knee, resting on the seat top
    prism(fm, new vec3(s * 8.6, 6.4, -2), new vec3(s * 9.4, 6.0, kneeZ), 7.2, 6.2, 6.2, 5.6, UP)
    // shin: knee -> ankle, hanging just in front of the seat face
    prism(fm, new vec3(s * 9.6, 5, kneeZ + 0.5), new vec3(s * 10, floorY + 5.5, kneeZ + 5), 5.2, 5.4, 3.8, 3.8, FWD)
    // foot: heel -> toe, flat on the floor
    prism(fm, new vec3(s * 10, floorY + 3.8, kneeZ + 1), new vec3(s * 10.8, floorY + 2.4, kneeZ + 15), 4.4, 3.6, 4.6, 2.2, UP)
    // forearm: elbow (beside the waist) -> wrist, lying on the thigh
    prism(fm, new vec3(s * 17.8, 15.5, 5.5), new vec3(s * 10.5, 15.2, 21), 3.6, 3.2, 3.0, 2.6, UP)
    // hand: wrist -> fingertips, resting near the knee
    prism(fm, new vec3(s * 10.5, 15.2, 21), new vec3(s * 9.3, 13.4, kneeZ + 3), 3.8, 1.9, 3.4, 1.4, UP)
  }
  return fm.build()
}

/** Icosphere head of diameter HEAD_D * headK; its origin is the neck pivot (the head centre sits one radius above it). */
export function buildHead(headK: number = 1): FacetBuild {
  const fm = new FlatMesh(false, true)
  const r = (HEAD_D_CM * headK) / 2
  icosphere(fm, r, 1, r, 0)
  return fm.build()
}

/** Glow core: a small faceted gem centred at its origin. */
export function buildGlowCore(radius: number): FacetPart[] {
  const fm = new FlatMesh()
  icosphere(fm, radius, 0, 0, 0)
  return fm.parts()
}

/** Cushion block: 60 wide x 50 deep x 45 high with a 4 cm bevel; origin = seat-top centre. */
export function buildSeat(): FacetPart[] {
  const fm = new FlatMesh()
  const hw = (SEAT_W_CM / 2) * Math.SQRT2 // corner radius for the half width
  const b = SEAT_BEVEL_CM * Math.SQRT2
  lathe(fm, [[hw - b, -SEAT_H_CM], [hw, -SEAT_H_CM + SEAT_BEVEL_CM], [hw, -SEAT_BEVEL_CM], [hw - b, 0]], 4, Math.PI / 4, 1, SEAT_D_CM / SEAT_W_CM, 0)
  return fm.parts()
}

/** Annulus in the XY plane facing +Z, drawn as `segs` wedges clockwise from 12 o'clock; fill shows a prefix. */
export class Ring {
  readonly b: MeshBuilder
  readonly segs: number
  private all: number[] = []
  private shown = -1

  constructor(rOut: number, rIn: number, segs: number) {
    this.segs = segs
    this.b = newBuilder()
    const v: number[] = []
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2
      const s = Math.sin(a), c = Math.cos(a)
      v.push(rOut * s, rOut * c, 0, 0, 0, 1, rIn * s, rIn * c, 0, 0, 0, 1)
    }
    this.b.appendVerticesInterleaved(v)
    for (let k = 0; k < segs; k++) {
      const o = k * 2, i = o + 2
      this.all.push(o, i, o + 1, o + 1, i, i + 1)
    }
    this.b.getMesh()
    this.setFraction(1)
  }

  mesh(): RenderMesh {
    return this.b.getMesh()
  }

  setFraction(f: number): void {
    const k = Math.max(0, Math.min(this.segs, Math.round(f * this.segs)))
    if (k === this.shown) return
    this.shown = k
    const cnt = this.b.getIndicesCount()
    if (cnt > 0) this.b.eraseIndices(0, cnt)
    if (k > 0) this.b.appendIndices(this.all.slice(0, k * 6))
    this.b.updateMesh()
  }
}
