# CLAD turn 07: coverage number on the arc centre + measured digit size (sent 2026-11-28 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF and the logs showed.

Lens Studio 5.25 has the Pandang project open (`.../pandang/build`). P1c found that `CoverageNumber` sat at the arc-local
position (-52, 0, -244.5), i.e. over seat 2, not "above the centre of the arc" (brief). I already changed
`Assets/Scripts/DebriefUI.ts` (onAwake now sets the local position to (0, seatTopBelowEyeCm() + FIGURE_CM + NUMBER_GAP_CM +
DIGIT_CM/2, -ARC_RADIUS_CM)) and `PandangConfig.ts` (DIGIT_CM 36, TEXT_SIZE_PER_CAP_CM 56.8, from a head-as-ruler
measurement: digits were ~24.5 cm tall at DIGIT_CM 40). Compile is clean. Do NOT change those numbers; verify them.

Tasks:
1. Add to the existing `start_spawns_arc` scenario (or a new `number_on_arc_centre` scenario registered in `LeafIndex.ts`, your
   call): after Start and again after End (debrief), the CoverageNumber world position is on the arc centre line
   (x within 1 cm of the arc origin x; distance from the arc origin = ARC_RADIUS_CM ± 1 cm) and its vertical centre is
   DIGIT_CM/2 + NUMBER_GAP_CM above the head tops (± 1 cm). Derive every number from PandangConfig.
2. Measure the real glyph height of the number in the preview (e.g. the Text's rendered bounds via the runtime scene query, or
   a Preview capture where the 24 cm head diameter is the ruler) and report digit cm vs DIGIT_CM 36, and the rendered width
   of a 3-glyph number such as "88%" vs the 145 cm the 32.284° hFOV shows at 250 cm. Save the raw measurement lines to
   `evidence/number-size-<date>.log` (what you measured, how, the numbers).
3. Run ALL registered scenarios (call `list_leaf_scenarios` first; read PASSED/FAILED from the Lens log for runs > 60 s)
   and save the output to `evidence/leaf-<date>-p1c-r2.log`. Close the Headless Preview afterwards.
Do not commit; do not touch anything outside the Lens project. Report PASS/FAIL per scenario, the measured numbers, files changed, in < 40 lines.
