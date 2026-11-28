# CLAD turn 02: first LEAF scenario (sent 2026-11-28 to `ls-clad:live-lens-tester`)

Don't hold back. Give it your all: aim for the best possible result, not a safe or average one.
No faked, mocked or unmeasured claims: report only what LEAF and the logs showed.

LEAF 4.0.0 is installed in the open project. Write and run, in the Lens Studio preview, the first LEAF scenario for
done criterion 1 of `devpost/design-brief.md`:

**`start_spawns_arc`** — press `MainButton` through LEAF's interactor (a real Interactable trigger, not a direct method
call), then assert:
1. `PandangController` phase is `"running"` (find it with `getComponent(PandangController.getTypeName())`).
2. `Seat_0..N-1` and `Listener_0..N-1` exist, with N = `PandangConfig.SEATS` (derive it; do not hard-code 6).
3. Each listener's bearing from the start pose matches `−ARC_SPAN_DEG/2 + i·ARC_SPAN_DEG/(N−1)` within 1°, and its
   horizontal distance matches `ARC_RADIUS_CM` within 5 cm.
4. The total spread (rightmost − leftmost bearing) is `ARC_SPAN_DEG` within 1°.
5. `MainButtonLabel` text is `End`.

Put scenarios in `Assets/Tests/`, register them in a `LeafIndex`, and run them in preview until green. Keep the scenario
deterministic and fast; wait for state by polling with a timeout, never by a fixed long sleep.

While doing this, record which of these LEAF APIs exist and work in 5.25 / LEAF 4.0.0 (compile and use each once, or
report the actual name): the interactor `trigger` on an Interactable, `findInteractableByName`, `findSceneObjectByName`,
`getTypeName()` for component lookup, `IKBodyInteractor` (and whether it can turn the head / camera), and whether
rotating the `ViewRig` parent turns the view that `GazeSource.viewDir()` reads (DeviceTracking may override it).
