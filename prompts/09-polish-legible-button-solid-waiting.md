# CLAD turn 09: P4 round-2 polish — legible button, solid waiting, bored posture that reads (sent 2026-11-29 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF, the logs and the captured frames showed.

Turn 08 made the listeners seated and alive (commit 1d1a51f, LEAF 12/12). A design review of the after-stills
(`<a stills folder outside the repo>/after/`) found five things still weak. Design notes:

1. **"End" must read during a run without pulling the eyes.** Today the whole button drops to 0.5 opacity during a run and
   the label em is 4 cm, so "End" is a small grey word and the rim nearly disappears on the dark room. Keep the plate dimmed
   exactly as now, but draw the **label and the rim at 0.7** during the run (new `BUTTON_LABEL_RIM_DIMMED = 0.7`), and raise
   `LABEL_EM_CM` to **5**. "Rehearse again" must still fit inside the 30 cm plate with margin (measure it; if it would not,
   use the largest em that fits and say what it is). Keep `BUTTON_DROP_CM = 52`.
2. **Waiting listeners solid, not see-through.** `WAITING_INK` → `#E9D3B8` (a touch warmer oat), `WAITING_OPACITY` → **0.95**.
   The warm state (body #FFD7A8, head + gem #FFB861) must still read clearly different from waiting.
3. **Being ignored must read from the front.** In the faded still the figures look upright and symmetric. Raise
   `SLUMP_DEG` 8 → **12**, `LOOK_DOWN_DEG` 6 → **12**, `LOOK_AWAY_ROLL_DEG` 7 → **12** (keep `LOOK_AWAY_DEG` 15). Make sure the
   head never sinks into the torso and the straighten-then-nod on win-back still plays.
4. **The whole seat goes cold.** The seat already dims with its listener's fade; also lerp its colour from `SEAT #A8998A`
   toward a cold blue-grey `SEAT_COLD = "#A9B3C9"` by the same fade amount (recovers on win back; Rehearse again resets).
   After facet shading every colour stays at or above the brightness of #8C7F74.

## Constraints (same as turn 08)
No change to AttentionModel/AimResolver/GazeSource or any timing constant. Constants live in `PandangConfig.ts` with a short
comment. Do not save the scene, do not commit. Update a test only where a changed constant changes its expected value; never
loosen a tolerance or delete an assertion.

## Verify (raw evidence)
1. Recompile succeeded + `RunAndCollectLogsTool` no errors.
2. `bash tests/node/run-pure.sh` from the build folder → summary lines.
3. Full LEAF suite in preview (all 12 check ids; `list_leaf_scenarios` first; read PASSED/FAILED from the Lens log for long
   runs). Append the PASSED/FAILED lines + summaries as a new section "turn 09" at the end of `evidence/leaf-2026-11-29-p4.log`
   and update its final Verdict line to cover the turn-09 run.
4. Stills at the same four poses as turn 08 (Preview panel, `CapturePanelScreenshotTool` maxDimension 900), saved to
   `<a stills folder outside the repo>/after-r2/`: `start_default.png`, `land_L0.png`,
   `right_fade.png` (hold past t = 16 s), `debrief_default.png`. Plus one overview: `overview.png` from setPosition (0, −17.4, 330)
   lookAt (0, −60, −250) after Start, so a reviewer can see more of the arc and the per-seat variation.
5. Close any Headless Preview you opened.

Reply with: files changed, new constant values, compile/runtime result, Node summary, LEAF table + log path, still paths, the
label em you used and its measured fit, anything you could not do.
