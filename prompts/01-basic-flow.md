# CLAD turn 01: basic flow (sent 2026-11-28 to `ls-clad:specs-experience-builder`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what the compiler, the logs and the preview showed.

Build the Lens described in `devpost/design-brief.md` for SPECS, in the Lens Studio project that is open right now
(`Pandang.esproj`, project root = the repo root), so it runs and can be demonstrated in Lens Studio's preview.
This turn gets the **basic flow** working end to end: Start → six listeners on cushion seats in the arc → looking at a
listener for 1.5 s lands contact → End → a debrief stub with the coverage number. Detail (chime audio, applause,
nod polish, count-up, pulse) comes in later turns, but leave clean hooks for them.

## Scene contract (names are a test surface; LEAF scenarios find objects by these names)
- Camera parented under an empty `ViewRig` (keep the Camera's existing DeviceTracking; head direction = the camera's
  view direction, read every frame).
- One button: scene object `MainButton` (UI Kit button with a SIK `Interactable`), label child `MainButtonLabel`.
  Label cycles Start → End → Rehearse again. About 100 cm in front of the start pose, 40 cm below eye height,
  30 × 22 cm, light face, dimmed (opacity, not a dark colour) during a run.
- `SeatArc` root with `Seat_0..5` (cushion blocks, 60 cm wide, 45 cm seat height) and `Listener_0..5`, each listener
  with `ListenerHead_i` (separate node, for the nod) and `ListenerGlow_i`. Index 0 = leftmost (bearing −60°),
  bearings −60, −36, −12, 12, 36, 60 at 250 cm, centred on the start pose yaw, spawned on Start, fixed in the room.
- `CoverageNumber` Text above the centre of the arc, about 40 cm digits, hidden until End.

## Scripts (`Assets/Scripts/`, TypeScript `@component`s)
| File | Public surface |
|---|---|
| `PandangConfig.ts` | every number, once: `DWELL_S=1.5`, `GRACE_S=0.2`, `COOL_START_S=8`, `FADE_END_S=15`, `FADED_OPACITY=0.3`, `PASS=0.70`, `CONE_DEG=10`, `SEATS=6`, `ARC_SPAN_DEG=120`, `ARC_RADIUS_CM=250`, `EYE_HEIGHT_CM=160`, `SEAT_H_CM=45`, `SEAT_W_CM=60`, `FIGURE_CM=80`, `HEAD_D_CM=24`, `BUTTON_DIST_CM=100`, `BUTTON_DROP_CM=40`, `BUTTON_W_CM=30`, `BUTTON_H_CM=22`, `DIGIT_CM=40`. Bearings derive from `SEATS` and `ARC_SPAN_DEG` (no hard-coded six anywhere else). |
| `AttentionModel.ts` | pure class, **no Lens API**: `reset(nowS)`, `step(dtS, aimed: number \| null): {landed:number[], chimed:number[]}`, `state(i)`, `warmth(i)`, `glow(i)`, `coverage()`, `nods(i)`, `chimes(i)`, `debrief()` → `{T, glow[], coverage, pass, dim[]}`. Listeners start "waiting" (warmth 0) and their clock runs from Start. A dwell of 1.5 s on one listener (a gap shorter than the 0.2 s grace keeps the dwell) lands contact: nod +1, warm. While aimed after landing, contact stays fresh. Warmth = 1 for age < 8 s, linear 1 → 0 from 8 to 15 s, 0 after; age = now − last contact (or − start if never contacted). Entering faded (age ≥ 15 s) emits one chime per fade; a new landed contact re-arms it. A short glance at a warm listener does nothing. glow_i = ∫warmth dt / T; coverage = mean glow; pass = coverage ≥ 0.70; dim = glow < 0.70; T = 0 → all zero, no NaN. Thresholds are computed from ages so a long frame cannot skip a chime. |
| `AimResolver.ts` | pure function `resolveAim(origin, dir, figures, buttonRect): number \| null`. Error per figure = √(yaw err² + pitch err²), pitch error 0 inside the seat-top…head-top span; smallest error ≤ `CONE_DEG` wins; `null` if the ray hits the button rectangle first. |
| `GazeSource.ts` | `viewOrigin()`, `viewDir()` from the real camera; `setTestAim(dir \| null)` used only when set, logs `GAZE_TEST_AIM on/off`. |
| `SeatArc.ts` | `spawn(startPos, startYawRad)`, `figure(i)`, `aimPoint(i)`, `listener(i)`. |
| `ListenerView.ts` | per listener: `render(state, warmth, dtS)`, `playNod()`, `showGlow(g)`, `pulseOnce()`; readable `aimProgress`, `visualState`, `opacity`, `nodCount`, `pulseCount`. Aimed listeners show a pale rim filling with dwell progress (never amber). |
| `MainButtonView.ts` | `setLabel(s)`, `setDimmed(b)`, `label()`. |
| `DebriefView.ts` | `show(result)`, `hide()`, `displayedGlow(i)`, `numberText()`; coverage floored to a whole percent. |
| `PandangController.ts` | `phase(): "idle" \| "running" \| "debrief"`, `onPress()`, `runSeconds()`; each `UpdateEvent`: read view → `resolveAim` → `model.step(dt, aimed)` → push states to the views. The run clock is `getTime()` − start (unclamped); only animations clamp dt. Logs one line per landing / fade / phase change with a `PANDANG` tag. |

## Look (the display is additive: black is transparent)
- Listeners: faceted low-poly, seated, real scale (about 80 cm seat top to head top): a low-poly icosphere head
  (24 cm, separate node) on a tapered six-sided torso, built at runtime with `MeshBuilder`, flat normals, an unlit
  material with three shade buckets (0.88 / 0.94 / 1.0) so the facets read. No faces, no eyes. Reference for the mesh
  code: `a scratch kill-test Lens outside the repo (`P0cKill.ts`)` (`icosphere`, `lathe`, style 0) — adapt it, do not
  import it.
- Colours: waiting `#F7EDE0` at 60 % opacity; warm `#FFB861`; cooling lerps `#FFB861` → `#BFD0F2` with opacity 100 % → 30 %;
  faded `#BFD0F2` at 30 %; a never-contacted listener cools from `#F7EDE0` 60 % to `#BFD0F2` 30 % without passing through
  amber; seats `#D9C7B5`. Every base colour is at least as light as `#8C7F74`; dimness only through opacity.
- Button label font: Lexend Bold (`a local copy of Lexend-Bold.ttf`, OFL). No other text in the Lens
  except the coverage number.
- No generated 3D models, music or SFX in this turn; no third-party assets.

## Done for this turn
1. TypeScript compiles; the Lens starts in the preview with no errors in the log.
2. Pressing `MainButton` in the preview spawns the six seats and listeners in the arc and the label reads End.
3. Holding the view on a listener for 1.5 s turns it warm (one `PANDANG landed i` log line); End shows the coverage number.
4. Project saved. Report the objects created, the scripts and their compile status, and anything you could not verify.
