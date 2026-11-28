# CLAD turn 10: P4 round-3 polish — one clean silhouette per listener, a bored head that reads (sent 2026-11-29 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF, the logs and the captured frames showed.

Turns 08–09 (commits 1d1a51f, 7cae754; LEAF 12/12) made the listeners seated, solid and alive. The round-2 design review of
`<a stills folder outside the repo>/after-r2/` found two real defects and two nits:

1. **Translucent listeners must read as ONE silhouette, not stacked glass boxes.** In `right_fade.png` (faded, 30 %) and faintly
   in `start_default.png` (waiting, 95 %) the inside of the figure shows through: a light ellipse where the head meets the torso,
   a seam across the thighs, forearm outlines over the lap. Give every listener part a **depth pre-pass**: a depth-only copy of
   each part's mesh (colour writes off, depth writes on) drawn before the coloured pass, and the coloured pass depth-tested
   less-or-equal, so only the front-most surface of the figure is drawn and blended. The chest gem (in front of the chest) and
   the aim ring must stay fully visible; seats are separate objects and keep their own look. Do it for every state.
2. **The ignored head must change the silhouette.** Yaw and roll barely register on a round faceless head. As warmth drops
   (8 s → 15 s) the head should also **sink up to 3.5 cm** into the shoulders (`HEAD_SINK_CM = 3.5`) and pitch down **20°** at
   full fade (`LOOK_DOWN_DEG` 12 → 20). With the pre-pass, a head sunk into the shoulders no longer shows its inside, so the
   turn-09 `HEAD_CLEAR_CM` lift can give way to the sink (keep the head from visibly floating or popping). On win back the head
   rises and straightens over 0.4 s, then nods, as now.
3. **Seats less like glass cubes.** `SEAT_OPACITY` 0.55 → **0.7** for waiting/warm; the fade to `SEAT_FADED_OPACITY` 0.3 and the
   cooling toward `SEAT_COLD` stay.
4. **Ring as a halo, not a hoop over the shoulders.** Raise `RIM_CENTER_Y_CM` 71 → **74**, shrink `RIM_OUTER_CM` 30 → **27** and
   `RIM_INNER_CM` 25.5 → **23**, and raise `RIM_TRACK_ALPHA` 0.18 → **0.3** so the unfilled track still shows on an additive
   display. The fill behaviour and dwell meaning stay identical.

## Constraints (same as turns 08–09)
No change to AttentionModel/AimResolver/GazeSource or any timing constant; aim targets stay on SeatArc geometry constants.
Constants in `PandangConfig.ts` with a short comment. Do not save the scene, do not commit. Update a test only where a changed
constant changes its expected value; never loosen a tolerance or delete an assertion. Keep the draw cost sane (report the extra
visuals per listener).

## Verify (raw evidence)
1. Recompile succeeded + `RunAndCollectLogsTool` no errors.
2. `bash tests/node/run-pure.sh` from the build folder → summary lines.
3. Full LEAF suite in preview (all 12 check ids; `list_leaf_scenarios` first; long runs: read PASSED/FAILED from the Lens log).
   Append a "turn 10" section to `evidence/leaf-2026-11-29-p4.log` and update its final Verdict line.
4. Stills, Preview panel, `CapturePanelScreenshotTool` maxDimension 900, to
   `<a stills folder outside the repo>/after-r3/`: `start_default.png`, `land_L0.png`,
   `right_fade.png` (hold past t = 16 s), `debrief_default.png`, `overview.png` (setPosition (0, −17.4, 330), lookAt (0, −60, −250))
   — same poses as turn 09.
5. Close any Headless Preview you opened; leave the Preview 1 camera at the default eye pose (0, −17.4, 0).

Reply with: files changed, new constant values, how the pre-pass is built (and extra visuals per listener), compile/runtime result,
Node summary, LEAF table + log path, still paths, anything you could not do.
