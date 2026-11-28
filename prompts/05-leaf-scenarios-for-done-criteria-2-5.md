# CLAD turn 05: LEAF scenarios for done criteria 2–5 (sent 2026-11-28 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF and the logs showed.

Lens Studio 5.25 has the Pandang project open (`<repo root>`,
LEAF 4.0.0 installed). Already green: `start_spawns_arc` (criterion 1). Already written and registered (run them, do not
rewrite): `model_reference` and `aim_resolver_gaps` (pure, in `Assets/Tests/PureChecks.ts`). Read first:
`devpost/design-brief.md` (done criteria), `Assets/Tests/StartSpawnsArcScenario.ts` (the working pattern: LEAF
interactor press on `MainButton`, state polls with `waitUntil`), `Assets/Tests/ViewRigGazeProbeScenario.ts` (turning the
view: rotate the `ViewRig` local rotation; proven to move `GazeSource.viewDir()` 1:1 in preview),
`Assets/Scripts/PandangController.ts` (`phase()`, `attention()` = the AttentionModel, `audio()` = AudioCues with
`chimeCount[]`, `applauseCount`, `playLog`, `lastDebrief()`, `runSeconds()`), `SeatArc.ts` (`listener(i)`, `aimPoint(i)`),
`ListenerView.ts` (readable `aimProgress`, `visualState`, `opacity`, `nodCount`, `pulseCount`, `cheerCount`),
`DebriefUI.ts` (`displayedGlow(i)`, `numberText()`), `PandangConfig.ts` (every number; derive, never hard-code 6 / 8 / 15).

Write, register in `LeafIndex.ts` and run until green, one scenario per done criterion:

1. **`dwell_lands`** (criterion 2). Start; turn the view onto listener 2 (aim at `aimPoint(2)`): rim visible
   (`aimProgress > 0.3` by about 0.6 s run-clock after the turn); turn away at 1.2 s → listener 2 `visualState`
   `"waiting"`, `nodCount` 0, model `nods(2)` 0; turn back and hold to 2.0 s → `"warm"`, nods 1, and the model's landing
   time (`attention().lastContactS(2)`) minus the turn-on time = 1.5 s + at most one frame (log the frame dt).
2. **`ignored_seat_cools`** (criterion 3). Land contact on listener 0, then turn to an empty direction (a gap between
   cones, or straight up). Measure on the run clock from the moment the view left: `"warm"` at 7.5 s, `"cooling"` at
   8.5 s, `"faded"` at 15.5 s; `audio().chimeCount[0] === 1` and still 1 at 20 s; `playLog` has a seat-0 entry. Win back
   (look 2.0 s) → `"warm"`, nods 2. Also: a never-contacted listener at 11 s after Start is `"cooling"`, opacity
   0.40–0.55, and its colour is not amber.
3. **`seat_coverage_pass`** (criterion 4). A 90 s round-robin over all seats, then press End through the LEAF interactor.
   Assert coverage ≥ 0.70, `applauseCount` 1, every `cheerCount` 1, label `Rehearse again`, `displayedGlow(i)` within 0.02
   of `attention().glow(i)` for every seat, number text = `DebriefUI.format(coverage)`.
4. **`seat_coverage_fail_reset`** (criterion 5). A run of at least 45 s that keeps seats 0–2 warm and never looks at 3–5,
   End → coverage < 0.70, `pulseCount` 1 on seats 3–5 and 0 on 0–2, `applauseCount` 0; then press Rehearse again →
   every `displayedGlow` 0 / glow cleared, every listener `"waiting"`, label `End`, phase `"running"`.

**This machine is heavily loaded (load average ~20 on 10 cores): the preview runs at 0.3–1.3 fps with multi-second
stalls.** Therefore:
- Every timing check is on the Lens run clock (`ctrl.runSeconds()` / model ages), never wall time or frame counts; wait
  with `waitUntil(() => runClock >= target)`. Tolerances: ± one frame dt (log it) for landing; state checks are taken
  inside the windows above with the margin they give.
- Drive looks ADAPTIVELY in the long runs (3 and 4): turn onto a listener, hold until its model `nods` increments
  (contact landed) plus 0.3 s run-clock, then turn to the next — so a stalled frame can never make a look miss its
  landing. Log each look (seat, on, landed, off). The exact 90 s fixture numbers are already proven by
  `model_reference`; this scenario proves the real camera → GazeSource → AimResolver → model → views → debrief path.
- Resume Preview 1 before each run if it is paused (symptom: "operation timed out" / "Scenario run cancelled").
- Generous `waitUntil` timeouts (whole-run scenarios may need several minutes of wall time).
- Restore the ViewRig rotation at the end of every scenario.

Save the full LEAF / Logger output of the final green run of ALL registered scenarios to
`build/evidence/leaf-<YYYY-MM-DD>-p1b.log` (append the date of the run). Report per scenario: PASS/FAIL, run time, the key
measured numbers (landing offset, cool/fade times, coverage, glows), and any flake you saw and how you fixed it. Do not
change gameplay numbers in `PandangConfig.ts`; if a scenario reveals a real bug in a script, fix the script, say exactly
what and why.
