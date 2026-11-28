# CLAD turn 08: P4 polish — warm, seated, alive listeners (sent 2026-11-29 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF, the logs and the captured frames showed.

The Lens at `<repo root>` (Pandang.esproj, open in Lens Studio 5.25, MCP up,
LEAF installed) works: every done criterion passes in LEAF. A five-judge lens-evaluation scored it 7/10 and agreed on one thing:
the attention logic is excellent, but the audience looks like six identical translucent chess pawns that never move. Asset and
visual quality scored lowest (6/10). This turn fixes how the listeners LOOK and MOVE. Design notes, in priority order:

## Design notes
1. **Waiting listeners read warm, not ghostly.** Today a waiting listener is `INK #F7EDE0` at 60 % opacity: the posters show
   through it. Add `WAITING_INK = "#EBD9C4"` (oat) and raise `WAITING_OPACITY` to 0.85. The button keeps `INK`. Never-contacted
   listeners cool from `WAITING_INK` (not INK) toward `BEFORE`. Widen the facet shade buckets `SHADES` to `[0.84, 0.92, 1.0]` so
   the facets read crafted. Every colour after shading stays ≥ #8C7F74 (additive display; never black).
2. **A nod you can see from 2.5 m.** Today: 18°, 0.18 s down + 0.24 s up, head only — a 3–5 px dip. Make it ~28° head pitch plus
   a ~10° forward lean of the upper body (add `NOD_LEAN_DEG`), 0.22 s down, 0.38 s back up with a gentle ease-out-back overshoot.
3. **Seated people, not pawns.** In `FacetMesh.ts` add, in the same faceted low-poly style and shade buckets: a lap (two thigh
   blocks from the hips forward to the seat's front edge), two shins from the knees down to the floor, and two forearm blocks
   resting on the thighs with the hands near the knees. No faces. Every new part must take the listener's state colour (waiting /
   warm / cooling / faded / debrief glow) exactly like the body does; the chest gem stays. Give each seat a small deterministic
   variation by seat index (no runtime randomness): shoulder width ×0.92–1.08, head diameter ×0.96–1.04, posture yaw ±4°. Keep
   each figure under ~1.5k triangles. Figure height (seat top to head top) stays 80 cm.
4. **Idle life.** Staggered breathing on every listener: torso Y-scale 1 + 0.012·sin(2πt/3.6 s + seat·1.1 rad), with the head
   riding it (~0.8 cm). Amplitude drops to 30 % as the listener fades.
5. **Being ignored shows in posture, not just colour.** As warmth drops (8 s → 15 s after last contact), the listener slumps
   (torso up to 8° forward) and turns its head up to 15° away from the user (toward the outside of the arc) and 6° down. On win
   back it straightens over 0.4 s, then nods.
6. **Lower the button so it clears the two centre listeners.** At 40 cm below eye at 1 m its plate sits across listeners 2–3's
   lower torsos in the default view. Set `BUTTON_DROP_CM` to 52 (about 27.5° down).
7. **The whole seat goes cold with its listener.** A faded figure (#BFD0F2 at 30 %) now looks dimmer than its seat (#A8998A at
   55 %). Make the seat opacity follow its listener's fade: `SEAT_OPACITY` → `SEAT_FADED_OPACITY = 0.3` by the same fade amount;
   it recovers when the listener is won back; Rehearse again resets it.
8. **See the whole audience once.** On Start, reveal the six listeners and seats centre-outward (seats 2·3, then 1·4, then 0·5):
   each scales 0.6 → 1 and fades in over 0.35 s, 0.12 s apart (all done within ~0.8 s). Visual only — the run clock and the
   attention model start at the press exactly as now. Silent (the chime means "ignored"; don't reuse it).
9. **A small burst at contact.** When contact lands, the aim ring scales out ~1.3× and fades over 0.35 s.
10. **Pressed label legibility.** During the 0.25 s press highlight use `WARM_BODY #FFD7A8` for the label instead of amber.

## Constraints
- Do not change `AttentionModel.ts`, `AimResolver.ts`, `GazeSource.ts` or any timing constant (DWELL_S, GRACE_S, COOL_START_S,
  FADE_END_S, FADED_OPACITY, PASS, CONE_DEG). Aim targets come from `SeatArc` geometry constants, not from animated transforms —
  keep it that way, so idle/slump motion never moves the aim target.
- All tuning numbers go in `PandangConfig.ts`, each with a short comment.
- Do not save `Assets/Scene.scene` (it carries unrelated helper churn) and do not commit. Script-only changes need no scene save.
- Tests: update a test only where a renamed constant changes the expected value (e.g. never-contacted colour now mixes
  `WAITING_INK` with `BEFORE`; the warm-vs-waiting threshold uses `WAITING_INK`); never loosen a tolerance or delete an assertion.
  If the reveal changes what `start_spawns_arc` sees at its first sample, wait out the reveal before visual assertions.

## Verify (report each with the raw evidence)
1. `RecompileTypeScriptTool` succeeded, then `RunAndCollectLogsTool` shows no errors.
2. Node pure checks: `bash tests/node/run-pure.sh` (from the build folder) — paste the summary line.
3. The full LEAF suite in preview: call `list_leaf_scenarios` first, then run every check scenario (all registered ids except
   `capture_broll`). Runs > 60 s may return "operation timed out" while still running — read PASSED/FAILED from the Lens log
   (`RunAndCollectLogsTool` mode tail). Save the PASSED/FAILED lines plus the run summaries to `evidence/leaf-2026-11-29-p4.log`.
4. After-stills at the same poses as the evaluation's before-stills, with `CapturePanelScreenshotTool` on the visible Preview
   panel (pluginId `Snap.Plugin.Gui.PreviewPanel`, maxDimension 900), saved OUTSIDE the repo to
   `<a stills folder outside the repo>/after/`:
   - `start_default.png` — `MovePreviewCamera` setPosition (0, −17.4, 0), lookAt (0, −41.4, −100); press Start (PreviewInteractTool
     Pinch on `MainButton`); capture ~1.5 s later (after the reveal).
   - `land_L0.png` — lookAt (−216.5, −66.4, −125); hold ~2.2 s so listener 0 lands; capture.
   - `right_fade.png` — lookAt (185.8, −66.4, −167.3) and hold until after t = 16 s of the run; capture (never-contacted listeners
     faded + slumped).
   - `debrief_default.png` — back to the default lookAt, press End; capture ~1.5 s later.
   Avoid `CaptureRuntimeViewTool` (its helper reloads every preview and loses Lens state).
5. Close any "Headless Preview" you opened.

Reply with: files changed (one line each), the new constants, compile + runtime result, the Node summary, the LEAF table
(scenario → PASSED/FAILED, with the log path), the four still paths, and anything you could not do.
