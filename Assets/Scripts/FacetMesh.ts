// FacetMesh: runtime MeshBuilder geometry for the faceted low-poly listeners, seats and the aim rim.
// Owns: flat-normal triangle soup split into three shade buckets (the unlit material ignores light,
// so each bucket gets its own colour multiplier and the facets read), lathe, icosphere, ring.
// Adapted from the P0c scratch prototype (style A: icosphere head, tapered six-sided torso).
// Must not: create scene objects or materials.

import {FIGURE_CM, HEAD_D_CM, SEAT_BEVEL_CM, SEAT_D_CM, SEAT_H_CM, SEAT_W_CM} from "./PandangConfig"

export interface FacetPart {
  mesh: RenderMesh
  bucket: number // 0..2 -> SHADES[bucket]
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

  constructor(single: boolean = false) {
    this.single = single
    for (let k = 0; k < 3; k++) this.bs.push(newBuilder())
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
    this.bs[k].appendVerticesInterleaved([
      a.x, a.y, a.z, nrm.x, nrm.y, nrm.z,
      b.x, b.y, b.z, nrm.x, nrm.y, nrm.z,
      c.x, c.y, c.z, nrm.x, nrm.y, nrm.z
    ])
    this.bs[k].appendIndices([n, n + 1, n + 2])
    this.ns[k] += 3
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
}

/** Revolve a [radius, y] profile with n sides; sx/sz squash the cross-section. */
export function lathe(fm: FlatMesh, prof: number[][], n: number, rot: number, sx: number, sz: number, oy: number): void {
  const P = (r: number, y: number, k: number): vec3 => {
    const a = rot + (k / n) * Math.PI * 2
    return new vec3(Math.cos(a) * r * sx, oy + y, Math.sin(a) * r * sz)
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

// ---- the three listener parts (local origin = seat-top centre, +Y up, facing +Z) ----

/** Tapered six-sided torso with a short neck, from just above the seat to under the head. */
export function buildBody(): FacetPart[] {
  const fm = new FlatMesh()
  const neckTop = FIGURE_CM - HEAD_D_CM + 0.4
  lathe(fm, [[22, 0.3], [21, 16], [18.5, 36], [15.5, 48], [7, neckTop - 2], [6, neckTop]], 6, Math.PI / 6, 1, 0.8, 0)
  return fm.parts()
}

/** Icosphere head; its origin is the neck pivot (the head centre sits HEAD_D/2 above it). */
export function buildHead(): FacetPart[] {
  const fm = new FlatMesh()
  icosphere(fm, HEAD_D_CM / 2, 1, HEAD_D_CM / 2, 0)
  return fm.parts()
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
