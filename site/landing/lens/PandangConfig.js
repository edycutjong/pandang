// Compiled for the browser from Assets/Scripts/PandangConfig.ts (last changed in commit 6d5ade1) by tsc --target es2019 --module es2020.
// Not hand-edited; the only change after tsc is the .js extension on the import path, which browsers need.
// PandangConfig: every tuning number of the Lens, defined once.
// Owns: timing, geometry, palette, typography and animation constants.
// Must not: import Lens scene state or hold runtime values. Bearings derive from SEATS and ARC_SPAN_DEG.
// ---- attention model (seconds, ratios, degrees) ----
export const DWELL_S = 1.5; // a look this long on one listener lands contact
export const GRACE_S = 0.2; // a gap shorter than this keeps the dwell
export const COOL_START_S = 8; // warmth starts to drop this long after the last contact
export const FADE_END_S = 15; // fully faded (and one chime) this long after the last contact
export const FADED_OPACITY = 0.3; // a faded listener stays findable at this opacity
export const PASS = 0.7; // coverage at or above this is a pass
export const CONE_DEG = 10; // the view centre must be within this angle of a figure to aim at it
// ---- the audience arc ----
export const SEATS = 6;
export const ARC_SPAN_DEG = 120;
export const ARC_RADIUS_CM = 250;
export const EYE_HEIGHT_CM = 160; // assumed standing eye height above the floor
export const SEAT_H_CM = 45;
export const SEAT_W_CM = 60;
export const SEAT_D_CM = 50;
export const SEAT_BEVEL_CM = 4;
export const FIGURE_CM = 80; // seat top to head top
export const HEAD_D_CM = 24;
export const NECK_Y_CM = FIGURE_CM - HEAD_D_CM - 2; // head pivot height above the seat top (head sits on it)
// ---- the one button ----
export const BUTTON_DIST_CM = 100;
export const BUTTON_DROP_CM = 52; // ~27.5 deg below the eye at 1 m: the plate clears the two centre listeners in the default view (was 40)
export const BUTTON_W_CM = 30;
export const BUTTON_H_CM = 22;
export const BUTTON_RIM_CM = 1;
export const BUTTON_CORNER_CM = 2;
export const BUTTON_PLATE_ALPHA = 0.15; // idle plate opacity
export const BUTTON_PLATE_AIMED_ALPHA = 0.3; // plate opacity while hovered / aimed
export const BUTTON_DIMMED = 0.5; // plate opacity multiplier during a run (rubric P1d, F3: 0.35 left the End glyph hard to read)
export const BUTTON_LABEL_RIM_DIMMED = 0.7; // label + rim opacity during a run: "End" reads on the dark room while the plate stays at BUTTON_DIMMED (P4 r2)
export const BUTTON_PRESS_S = 0.25; // press highlight duration
export const MIN_PHASE_S = 1.0; // a press this soon after Start / End / Rehearse again is ignored (a double click never ends a run at 0%)
export const BUTTON_PRESS_SCALE = 0.96;
export const LABEL_BOX_W_CM = 26;
export const LABEL_BOX_H_CM = 11;
export const LABEL_EM_CM = 5; // label em height at 1 m (was 4; "Rehearse again" still fits the 26 cm label box on the 30 cm plate, measured turn 09)
export const LABELS = { start: "Start", end: "End", again: "Rehearse again" };
// ---- the coverage number ----
export const DIGIT_CM = 36; // digit height, readable from 2.5 m (brief: about 40; 3 glyphs of Ultra at 40 cm are ~122 cm wide (110.2 × 40/36), too close to the 145 cm the glasses show at that distance)
export const NUMBER_GAP_CM = 15; // bottom of the digits above the head tops
// World-space Text.size per cm, measured in the preview (turn 01): size 40 -> "9%" glyph box 1.15 cm tall,
// size 4 -> "Start" 0.11 cm tall (Lexend Bold). Cap height ~0.7 em.
// P1c re-measurement (Ultra, head diameter 24 cm as the ruler in the same preview frame): the old 34.8 drew the digits ~24.5 cm tall for DIGIT_CM 40 (earlier reading); the logged re-measurement is evidence/number-size-2026-11-28.log.
export const TEXT_SIZE_PER_CAP_CM = 56.8;
export const TEXT_SIZE_PER_EM_CM = 25.5;
export const NUMBER_TEXT_SIZE = 100; // the number is drawn at this size and scaled up to DIGIT_CM
// ---- palette (the display is additive: black is transparent; every base colour >= #8C7F74) ----
export const INK = "#F7EDE0"; // button face + label, aim rim
export const WAITING_INK = "#E9D3B8"; // warmer oat: a waiting listener reads warm and solid, not ghostly (was #EBD9C4; INK at 60 % before P4)
export const AFTER = "#FFB861"; // warm glow core / head, pass number
export const WARM_BODY = "#FFD7A8"; // warm body
export const BEFORE = "#BFD0F2"; // cooled / faded
export const SEAT = "#A8998A"; // darker than the listener ink so the figure separates from its cushion (rubric P1d, F2); still >= #8C7F74
export const SEAT_COLD = "#A9B3C9"; // cold blue-grey: the seat lerps SEAT -> SEAT_COLD by its listener's fade (every channel >= SEAT, so never darker)
export const WAITING_OPACITY = 0.95; // waiting listener: solid, the room does not show through (was 0.85; 0.6 before P4)
export const SEAT_OPACITY = 0.7; // waiting / warm seat (was 0.55, P1d r3): reads as a cushion, not a glass cube; the depth pre-pass keeps the figure one clean silhouette in front of it (P4 r3)
export const SEAT_FADED_OPACITY = 0.3; // the seat fades with its listener (same fade amount), so a faded figure is never dimmer than its cushion
export const SHADES = [0.84, 0.92, 1.0]; // facet shade buckets so the facets read on an unlit material (darkest SEAT facet = #8D8174, still >= #8C7F74; darkest SEAT_COLD facet = #8E96A9)
// ---- aim rim (halo around the head, fills with dwell) ----
export const RIM_OUTER_CM = 27; // was 30: a halo around the head, not a hoop over the shoulders (P4 r3)
export const RIM_INNER_CM = 23; // was 25.5; an upright head stays inside the hole (its lowest point is 19-21 cm below the rim centre, by seat)
export const RIM_CENTER_Y_CM = 74; // was 71: the band bottom sits 47 cm above the seat top (was 41 = across the shoulder tops); only the slope by the neck is behind it
export const RIM_FORWARD_CM = 14;
export const RIM_SEGMENTS = 48;
export const RIM_TRACK_ALPHA = 0.3; // was 0.18: the unfilled track still shows on the additive display
// ---- motion ----
export const HEAD_LIFT_CM = 2;
export const HEAD_LIFT_S = 0.15;
export const BLOOM_S = 0.3;
export const NOD_DEG = 28; // head pitch at the bottom of a nod (on top of the lean): readable from 2.5 m (was 18)
export const NOD_LEAN_DEG = 10; // the upper body leans forward with the nod
export const NOD_DOWN_S = 0.22; // nod: down
export const NOD_UP_S = 0.38; // nod: back up, ease-out-back
export const NOD_OVERSHOOT = 1.3; // ease-out-back constant on the way up: ~6 % past upright, then settles
export const STRAIGHTEN_S = 0.4; // a slumped listener won back straightens over this, then nods
export const SLUMP_DEG = 12; // ignored: torso leans forward up to this as warmth drops (COOL_START_S -> FADE_END_S) (was 8: read upright from the front)
export const LOOK_AWAY_DEG = 15; // ignored: head turns away from the user, toward the outside of the arc
export const LOOK_DOWN_DEG = 20; // ignored: head pitches down this much at full fade (was 12; 6 before P4 r2)
export const LOOK_AWAY_ROLL_DEG = 12; // ignored: head also tilts toward the outside, because a 15 deg turn of a faceless head does not read from the front (was 7)
export const HEAD_CLEAR_CM = 0.3; // a tilted head (nod, cheer, early look-down) is lifted just enough to keep this gap above the shoulder slope; the lift gives way to HEAD_SINK_CM as the slump grows
export const HEAD_SINK_CM = 3.5; // ignored: the head sinks this far into the shoulders at full fade (with the slump, COOL_START_S -> FADE_END_S); the depth pre-pass hides its inside (P4 r3)
export const BREATH_AMP = 0.012; // idle breathing: torso Y-scale 1 + amp * sin(2 pi t / period + seat * phase); head rides it (~0.8 cm)
export const BREATH_PERIOD_S = 3.6;
export const BREATH_PHASE_RAD = 1.1; // per-seat phase step, so the audience never breathes in unison
export const BREATH_FADED_K = 0.3; // breathing amplitude multiplier when fully faded
export const REVEAL_S = 0.35; // first Start: each listener + seat scales up and fades in over this
export const REVEAL_STAGGER_S = 0.12; // centre-outward: seats 2-3, then 1-4, then 0-5 (visual only; the run clock starts at the press)
export const REVEAL_FROM_SCALE = 0.6;
export const BURST_S = 0.35; // contact landed: a copy of the full aim ring scales out and fades over this
export const BURST_SCALE = 1.3;
export const PULSE_S = 0.6;
export const PULSE_SCALE = 1.08;
export const PULSE_PEAK_OPACITY = 0.9;
export const CHEER_S = 1.4; // applause: head bobs per listener on a pass
export const CHEER_BOBS = 4;
export const CHEER_DEG = 9;
export const CHEER_LIFT_CM = 3;
export const CHEER_STAGGER_S = 0.09; // seat i starts its cheer i * this later
export const CHIME_GAP_S = 0.8; // queued chimes play at least this far apart
export const CHIME_VOLUME = 0.9;
export const APPLAUSE_VOLUME = 0.8;
export const GLOW_RADIUS_CM = 7; // debrief glow core radius
export const GLOW_Y_CM = 34; // glow height above the seat top (chest)
export const GLOW_Z_CM = 13; // glow offset toward the user
export const GLOW_MIN_OPACITY = 0.3; // debrief glow opacity = min + (1 - min) * glow
export const ANIM_DT_MAX_S = 0.1; // only animations clamp dt; the run clock never does
// ---- per-seat figure variation (deterministic by seat index, no runtime randomness) ----
export const SHOULDER_VAR = 0.08; // shoulder width x (1 +/- this)
export const HEAD_VAR = 0.04; // head diameter x (1 +/- this); the head top stays at the same height
export const POSTURE_YAW_DEG = 4; // upper-body turn +/- this
// ---- draw order (Visual.renderOrder: lower draws first; the button, labels and number stay at the default 0, so the arc draws before them) ----
export const RO_SEAT = -40; // cushions first: the translucent figure blends over its seat
export const RO_FIGURE_DEPTH = -30; // listener depth pre-pass: depth-only copies (colour writes off) of torso + arms, lap and head
export const RO_FIGURE = -20; // coloured figure parts, depth test LessEqual (PandangUnlit.mat): only the front-most surface of the figure is blended
export const RO_GEM = -15; // chest gem, after the figure so it sits on the chest; its front (everything ahead of the chest face) shows
export const RO_RIM = -10; // aim rim track (+0), fill (+1), contact burst (+2): depth test off, so a slumped head never hides the ring
export const LOG_TAG = "PANDANG";
/** Seat bearings in degrees, index 0 = leftmost, evenly spread over ARC_SPAN_DEG. */
export function bearingsDeg() {
    const out = [];
    if (SEATS === 1)
        return [0];
    for (let i = 0; i < SEATS; i++)
        out.push(-ARC_SPAN_DEG / 2 + (i * ARC_SPAN_DEG) / (SEATS - 1));
    return out;
}
/** Seat-top height relative to the eye (negative = below the eye). */
export function seatTopBelowEyeCm() {
    return -(EYE_HEIGHT_CM - SEAT_H_CM);
}
/** Deterministic per-seat variation (golden-ratio sequence by index): shoulder and head scale factors, posture yaw in degrees. */
export function seatVariation(i) {
    const PHI = 0.6180339887;
    const v = (offset) => {
        const x = (i + 1) * PHI + offset;
        return 2 * (x - Math.floor(x)) - 1; // -1..1
    };
    return { shoulder: 1 + SHOULDER_VAR * v(0), head: 1 + HEAD_VAR * v(0.37), yawDeg: POSTURE_YAW_DEG * v(0.71) };
}
/** "#RRGGBB" -> [r, g, b] in 0..1. */
export function rgb(hex) {
    const h = hex.replace("#", "");
    return [parseInt(h.substring(0, 2), 16) / 255, parseInt(h.substring(2, 4), 16) / 255, parseInt(h.substring(4, 6), 16) / 255];
}
