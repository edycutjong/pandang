# CLAD turn 06: P1b lows + audio-queue LEAF + room-floor fit (sent 2026-11-28 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF and the logs showed.

Lens Studio 5.25 has the Pandang project open (`<repo root>`,
LEAF 4.0.0). 9/9 registered scenarios are green on HEAD eb09cd3 (evidence `evidence/leaf-2026-11-28-p1b-r2.log`).
Read first: `Assets/Scripts/AudioCues.ts`, `Assets/Scripts/ListenerView.ts` (build()), `Assets/Scripts/PandangController.ts`,
`Assets/Tests/PandangLive.ts`, `Assets/Tests/IgnoredSeatCoolsScenario.ts` (the working live pattern),
`Assets/Scripts/PandangConfig.ts` (every number). Never hard-code 6 / 8 / 15; do not change gameplay numbers.

Tasks:
1. **Drop the unused `seatObj` parameter** of `ListenerView.build()` and its caller(s); update the header comment.
2. **New scenario `audio_cues_queue`** (register in `LeafIndex.ts`): through the controller's `audio()` on a live run,
   (a) ignore several seats so they fade in the same frame → `playLog` shows the chimes in fade order, ties by seat index,
   each ≥ CHIME_GAP_S apart, `chimeCount[i]` 1 each; (b) `cancel()` path: win a queued-but-not-yet-played listener back
   (look 2.0 s) before its chime plays → it is NOT in `playLog`, `chimeCount` still 1, queue shrinks; (c) `skipped === 0`.
   Drive looks adaptively on the run clock as in the other live scenarios; log every look.
3. **Assert `audio().skipped === 0`** at the end of `ignored_seat_cools`, `seat_coverage_pass`, `seat_coverage_fail_reset`.
4. **Seats vs the room floor.** The preview room is Evening Room on Preview 1; the headless start pose eye is y = 180 cm,
   EYE_HEIGHT_CM = 160. Measure (QueryRuntimeSceneTool / CaptureRuntimeViewTool / VirtualScene read) where the room floor
   is relative to the Camera/ViewRig and where the seat bases sit. If the seats float or sink relative to the floor at a
   160 cm eye, fix it by ONE constant or one ViewRig offset (not by hand-moving scene objects), re-run the LEAF scenarios
   that depend on geometry (`start_spawns_arc`, `aim_resolver_gaps`), and report floor y, eye y and seat base y with units.
   If the room has no readable floor, say so and change nothing.
5. **Ultra font.** Use FontSelector to look for "Ultra"; if it exists apply it to the coverage number only (Lexend Bold stays
   on the button), else report that it does not and leave Lexend. Do not touch other text.

Finally run ALL registered scenarios (call `list_leaf_scenarios` first; a first run after a recompile can time out; runs
> 60 s return "operation timed out" while still running, read PASSED/FAILED from the Lens log) and save the full output to
`evidence/leaf-<YYYY-MM-DD>-p1c.log`. Close the "Headless Preview" afterwards. Report per scenario PASS/FAIL, the key
measured numbers, and each file changed and why. If a scenario reveals a real bug in a script, fix it and say exactly what.
Do not commit; do not touch anything outside the Lens project.
