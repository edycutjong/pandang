<div align="center">
  <img src="docs/assets/icon.svg" alt="Pandang Icon" width="144">
  <h1>Pandang 👀</h1>
  <p><em>Rehearse a talk to a room of listeners seated where your sofa and chairs would be. Look at one for 1.5 seconds to hold their attention, then see where your eyes went.</em></p>
  <img src="docs/assets/readme-hero.png" alt="Pandang: rehearse a talk to a room of listeners" width="100%">

  A Spectacles Lens for the Learn AR with SPECS hackathon, built and checked in Lens Studio's preview (no headset). Every measured number below comes from a run log in [`evidence/`](evidence/); configured thresholds are in `Assets/Scripts/PandangConfig.ts`.

  <br/>

  [![Built for Learn AR with SPECS](https://img.shields.io/badge/Devpost-Learn_AR_with_SPECS-8b5cf6?style=for-the-badge)](https://learn-specs.devpost.com/)

  <br/>

  ![Lens Studio](https://img.shields.io/badge/Lens_Studio_5.25-FFFC00?style=flat&logoColor=black)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
  ![Spectacles](https://img.shields.io/badge/Spectacles_Interaction_Kit-black?style=flat)
  ![LEAF](https://img.shields.io/badge/LEAF_12%2F12_in_preview-22c55e?style=flat)

</div>

---

## 📸 See it in Action

<div align="center">
  <img src="docs/broll.gif" alt="Lens Studio preview: listeners warm as the view lands on them, a cold seat fades and chimes, then the debrief number" width="720">
  <p><em>Lens Studio preview · scripted gaze, no headset. 12 s cut of a longer real run (about 95 s) of the <code>capture_broll</code> LEAF scenario (<a href="evidence/broll-capture-2026-11-29.log">log</a>).</em></p>
</div>

## 💡 The Problem & Solution

### The Problem
Rehearsing a pitch to a wall or a laptop makes you stare at one spot. A real audience sits around you, and the people you ignore are the ones you lose. A screen puts the whole audience in one rectangle, so there is nothing to turn your head toward.

### The Solution
Six plain low-poly listeners sit on cushion seats in a 120° arc, 2.5 m in front of you (the stand-in for your real sofa and chairs). Head direction is the only input while you talk:

- **Hold your view on a listener for 1.5 s** and they warm up and nod. A shorter glance does nothing.
- **Ignored listeners cool** from 8 s after your last look and are fully faded at 15 s. Each one chimes once, from its own seat, as it fades.
- **End the run** and every listener keeps a glow for how long they stayed warm, with one big coverage number above the arc. At **70 % or more** the audience applauds; below that, the dim seats pulse once.

The product is the audience; no hand input is needed while you talk (Start and End are one pinch each). No speech is recorded or analysed, and nothing is saved.

## 🏗️ Architecture & Tech Stack

<div align="center">
  <img src="docs/architecture.png" alt="Pandang architecture: gaze source, aim resolver, attention model, listeners, audio cues, debrief UI, LEAF scenarios" width="100%">
</div>

Source of the diagram: [`docs/architecture.html`](docs/architecture.html). Every box names a file under `Assets/`.

| Layer | What | Where |
|---|---|---|
| Engine | Lens Studio 5.25, TypeScript | [`Assets/Scripts/`](Assets/Scripts/) |
| Input | Head-direction gaze, with the mouse-driven view in the preview | `GazeSource.ts`, `AimResolver.ts` |
| Logic | Dwell, cooling, fade and coverage as a pure model | `AttentionModel.ts`, `PandangConfig.ts` |
| Scene | Seat arc and faceted low-poly listeners | `SeatArc.ts`, `ListenerView.ts`, `FacetMesh.ts` |
| UI | One button (Start, End, Rehearse again) and the coverage number | `MainButtonUI.ts` (Spectacles Interaction Kit + UI Kit), `DebriefUI.ts` |
| Audio | Spatial chime per faded seat, applause on a pass | `AudioCues.ts` |
| Tests | LEAF scenarios, plus the pure checks under Node | [`Assets/Tests/`](Assets/Tests/), [`tests/node/`](tests/node/) |

All thresholds (1.5 s dwell, 8 s / 15 s cooling, 70 % pass, six seats over 120° at 250 cm) live in `Assets/Scripts/PandangConfig.ts`.

### How it was built

The Lens was built with the CLAD plugin driving Lens Studio over MCP, from a design brief ([`devpost/design-brief.md`](devpost/design-brief.md)). CLAD wrote the scripts and scene in turns; each done criterion in the brief has a LEAF scenario, and the plain-logic parts are checked against fixtures generated from an independent Python reference model (the fixtures are in `Assets/Tests/AttentionFixtures.ts`; the reference itself is not included).

## 🧪 Engineering Rigor

Last full LEAF run in the Lens Studio preview, 12 scenarios, **12 passed, 0 failed** ([`evidence/leaf-2026-11-28-p1e-r2.log`](evidence/leaf-2026-11-28-p1e-r2.log)):

| Scenario | Checks | Result |
|---|---|---|
| `start_spawns_arc` | Start spawns six listeners in the arc, button becomes End | PASSED |
| `dwell_lands` | A 1.5 s look lands contact (measured on a 45 fps frame clock) | PASSED |
| `ignored_seat_cools` | Cools at 8 s, fades at 15 s, one chime | PASSED |
| `audio_cues_queue` | Chimes play in fade order at least 0.8 s apart; a won-back seat's queued chime is cancelled; no play skipped | PASSED |
| `number_on_arc_centre` | Coverage number sits above the arc centre | PASSED |
| `seat_coverage_pass` | Even attention ends at 0.889 coverage (pass; 0.887 on another run) | PASSED |
| `seat_coverage_fail_reset` | Ignoring half the room ends at 0.471 (fail), Rehearse again clears it | PASSED |
| `model_reference` | Attention model matches the reference oracle (21 checks) | PASSED |
| `aim_resolver_gaps` | Aim resolver edge cases (17 checks) | PASSED |
| `probe_viewrig_gaze`, `probe_ik_head`, `probe_number_size` | Probes: preview view rig, head pose, drawn digit size | PASSED |

The 21 + 17 pure checks also run under Node outside Lens Studio: `tests/node/run-pure.sh` ([`evidence/pure-node-2026-11-28.log`](evidence/pure-node-2026-11-28.log)).

### Honest limits (4)

1. **Preview only.** No Spectacles device was available. Gaze in the preview is the mouse-driven view or a scripted view, so how 1.5 s of head direction feels while really talking is untested.
2. **A natural pace can fail.** With six listeners cooling at 8 s and fading at 15 s, the pace matters: in the reference fixtures a 1.9 s-per-listener round-robin passes a 30 s run (0.732) while 2.2 s fails it (0.674). We kept the brief's numbers rather than tune the result.
3. **Seats are stand-ins.** The six cushion blocks stand in for your real sofa and chairs; the Lens does not find furniture.
4. **Coverage number is configured at 36 cm, not the brief's 40 cm** (measured about 34–35 cm). Three glyphs at 40 cm would be about 122 cm wide, 84 % of the ~145 cm the display shows at 2.5 m (from the preview's 32° field of view, not a device); at 36 cm about 110 cm ( [`evidence/number-size-2026-11-28.log`](evidence/number-size-2026-11-28.log)).

## 🚀 Getting Started

### Prerequisites
- Lens Studio 5.25 or newer, with the Spectacles preview
- LEAF 4.0.0 and the Interaction Kit, already installed under `Packages/`

### Installation
```bash
git clone https://github.com/edycutjong/pandang.git
# open Pandang.esproj in Lens Studio, press Start in the Interactive Preview
```

In the preview, look around with right-drag (or hold Shift); a click acts as the pinch.

## 🧪 Testing & CI

```bash
tests/node/run-pure.sh        # the 21 + 17 pure checks, no Lens Studio needed
```

LEAF scenarios run from the LEAF panel in Lens Studio (`Assets/Tests/LeafIndex.ts` registers 13: the 12 above plus `capture_broll`, a screen-recording helper, not a check). There is no hosted CI.

## 📁 Project Structure

```
Assets/Scripts/   gameplay: gaze, model, listeners, audio, UI
Assets/Tests/     LEAF scenarios + shared fixtures
tests/node/       the pure checks under Node
evidence/         LEAF and measurement logs the numbers above come from
docs/             architecture diagram, b-roll, brand assets
devpost/          the design brief the Lens was built from
```

## 📄 License

No license file has been added yet; all rights reserved until the author chooses one.
