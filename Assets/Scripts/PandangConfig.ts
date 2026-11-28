// PandangConfig: every tuning number of the Lens, defined once.
// Owns: timing, geometry, palette, typography and animation constants.
// Must not: import Lens scene state or hold runtime values. Bearings derive from SEATS and ARC_SPAN_DEG.

// ---- attention model (seconds, ratios, degrees) ----
export const DWELL_S = 1.5 // a look this long on one listener lands contact
export const GRACE_S = 0.2 // a gap shorter than this keeps the dwell
export const COOL_START_S = 8 // warmth starts to drop this long after the last contact
export const FADE_END_S = 15 // fully faded (and one chime) this long after the last contact
export const FADED_OPACITY = 0.3 // a faded listener stays findable at this opacity
export const PASS = 0.7 // coverage at or above this is a pass
export const CONE_DEG = 10 // the view centre must be within this angle of a figure to aim at it

// ---- the audience arc ----
export const SEATS: number = 6
export const ARC_SPAN_DEG = 120
export const ARC_RADIUS_CM = 250
export const EYE_HEIGHT_CM = 160 // assumed standing eye height above the floor
export const SEAT_H_CM = 45
export const SEAT_W_CM = 60
export const SEAT_D_CM = 50
export const SEAT_BEVEL_CM = 4
export const FIGURE_CM = 80 // seat top to head top
export const HEAD_D_CM = 24
export const NECK_Y_CM = FIGURE_CM - HEAD_D_CM - 2 // head pivot height above the seat top (head sits on it)

// ---- the one button ----
export const BUTTON_DIST_CM = 100
export const BUTTON_DROP_CM = 40
export const BUTTON_W_CM = 30
export const BUTTON_H_CM = 22
export const BUTTON_RIM_CM = 1
export const BUTTON_CORNER_CM = 2
export const BUTTON_PLATE_ALPHA = 0.15 // idle plate opacity
export const BUTTON_PLATE_AIMED_ALPHA = 0.3 // plate opacity while hovered / aimed
export const BUTTON_DIMMED = 0.5 // whole-button opacity during a run (rubric P1d, F3: 0.35 left the End glyph hard to read)
export const BUTTON_PRESS_S = 0.25 // press highlight duration
export const MIN_PHASE_S = 1.0 // a press this soon after Start / End / Rehearse again is ignored (a double click never ends a run at 0%)
export const BUTTON_PRESS_SCALE = 0.96
export const LABEL_BOX_W_CM = 26
export const LABEL_BOX_H_CM = 11
export const LABEL_EM_CM = 4 // label em height at 1 m
export const LABELS = {start: "Start", end: "End", again: "Rehearse again"}

// ---- the coverage number ----
export const DIGIT_CM = 36 // digit height, readable from 2.5 m (brief: about 40; 3 glyphs of Ultra at 40 cm are ~122 cm wide (110.2 × 40/36), too close to the 145 cm the glasses show at that distance)
export const NUMBER_GAP_CM = 15 // bottom of the digits above the head tops
// World-space Text.size per cm, measured in the preview (turn 01): size 40 -> "9%" glyph box 1.15 cm tall,
// size 4 -> "Start" 0.11 cm tall (Lexend Bold). Cap height ~0.7 em.
// P1c re-measurement (Ultra, head diameter 24 cm as the ruler in the same preview frame): the old 34.8 drew the digits ~24.5 cm tall for DIGIT_CM 40 (earlier reading); the logged re-measurement is evidence/number-size-2026-11-28.log.
export const TEXT_SIZE_PER_CAP_CM = 56.8
export const TEXT_SIZE_PER_EM_CM = 25.5
export const NUMBER_TEXT_SIZE = 100 // the number is drawn at this size and scaled up to DIGIT_CM

// ---- palette (the display is additive: black is transparent; every base colour >= #8C7F74) ----
export const INK = "#F7EDE0" // waiting listener, button
export const AFTER = "#FFB861" // warm glow core / head, pass number
export const WARM_BODY = "#FFD7A8" // warm body
export const BEFORE = "#BFD0F2" // cooled / faded
export const SEAT = "#A8998A" // darker than the listener ink so the figure separates from its cushion (rubric P1d, F2); still >= #8C7F74
export const WAITING_OPACITY = 0.6
export const SEAT_OPACITY = 0.55 // was 0.7; lower so the figure stands off its cushion (rubric P1d round 3)
export const SHADES = [0.88, 0.94, 1.0] // facet shade buckets so the facets read on an unlit material

// ---- aim rim (halo around the head, fills with dwell) ----
export const RIM_OUTER_CM = 30
export const RIM_INNER_CM = 25.5
export const RIM_CENTER_Y_CM = 71
export const RIM_FORWARD_CM = 14
export const RIM_SEGMENTS = 48
export const RIM_TRACK_ALPHA = 0.18

// ---- motion ----
export const HEAD_LIFT_CM = 2
export const HEAD_LIFT_S = 0.15
export const BLOOM_S = 0.3
export const NOD_DEG = 18
export const NOD_DOWN_S = 0.18
export const NOD_UP_S = 0.24
export const PULSE_S = 0.6
export const PULSE_SCALE = 1.08
export const PULSE_PEAK_OPACITY = 0.9
export const CHEER_S = 1.4 // applause: head bobs per listener on a pass
export const CHEER_BOBS = 4
export const CHEER_DEG = 9
export const CHEER_LIFT_CM = 3
export const CHEER_STAGGER_S = 0.09 // seat i starts its cheer i * this later
export const CHIME_GAP_S = 0.8 // queued chimes play at least this far apart
export const CHIME_VOLUME = 0.9
export const APPLAUSE_VOLUME = 0.8
export const GLOW_RADIUS_CM = 7 // debrief glow core radius
export const GLOW_Y_CM = 34 // glow height above the seat top (chest)
export const GLOW_Z_CM = 13 // glow offset toward the user
export const GLOW_MIN_OPACITY = 0.3 // debrief glow opacity = min + (1 - min) * glow
export const ANIM_DT_MAX_S = 0.1 // only animations clamp dt; the run clock never does

export const LOG_TAG = "PANDANG"

/** Seat bearings in degrees, index 0 = leftmost, evenly spread over ARC_SPAN_DEG. */
export function bearingsDeg(): number[] {
  const out: number[] = []
  if (SEATS === 1) return [0]
  for (let i = 0; i < SEATS; i++) out.push(-ARC_SPAN_DEG / 2 + (i * ARC_SPAN_DEG) / (SEATS - 1))
  return out
}

/** Seat-top height relative to the eye (negative = below the eye). */
export function seatTopBelowEyeCm(): number {
  return -(EYE_HEIGHT_CM - SEAT_H_CM)
}

/** "#RRGGBB" -> [r, g, b] in 0..1. */
export function rgb(hex: string): number[] {
  const h = hex.replace("#", "")
  return [parseInt(h.substring(0, 2), 16) / 255, parseInt(h.substring(2, 4), 16) / 255, parseInt(h.substring(4, 6), 16) / 255]
}
