<div align="center">
  <img src="docs/assets/icon-animated.svg" alt="Pandang Icon" width="144">
  <h1>Pandang 👀</h1>
  <p><em>Rehearse a talk to a room of listeners on cushion seats standing in for your sofa and chairs. Turn your head to one for 1.5 seconds to hold their attention, then see who you kept and who you lost.</em></p>
  <img src="docs/assets/readme-hero-animated.svg" alt="Real Lens Studio preview frames: a look lands on a seated listener" width="100%">

  Rehearsing alone, you end up talking to one wall; a real audience notices who you ignore. Pandang is a Spectacles Lens that seats six listeners on cushion seats standing in for your sofa and chairs: hold your head on one for 1.5 s and they warm and nod; neglect them and they fade, each with a chime from its own seat. Built for the Learn AR with SPECS hackathon with CLAD (the coding-agent plugin for Lens Studio) over the Lens Studio MCP, and checked in Lens Studio's preview (no headset): 12 of 12 tests in LEAF, a Lens testing framework, pass. Every measured number below comes from a run log in [`evidence/`](evidence/); configured thresholds are in `Assets/Scripts/PandangConfig.ts`.

  <br/>

  [![For Judges](https://img.shields.io/badge/⚖️_For-Judges-22c55e?style=for-the-badge)](https://pandang.edycu.dev/judge)
  [![Live Site](https://img.shields.io/badge/🚀_Live-Site-06b6d4?style=for-the-badge)](https://pandang.edycu.dev/)
  [![Pitch Deck](https://img.shields.io/badge/📊_Pitch-Deck-f59e0b?style=for-the-badge)](https://pandang.edycu.dev/pitch)
  [![Demo Video](https://img.shields.io/badge/🎬_Demo-Video-ef4444?style=for-the-badge)](https://youtu.be/BbVBHtfD6Fc)
  [![Devpost Project](https://img.shields.io/badge/Devpost-Project-003E54?style=for-the-badge&logo=devpost&logoColor=white)](https://devpost.com/software/pandang)
  [![dev.to Write-up](https://img.shields.io/badge/dev.to-Write--up-0A0A0A?style=for-the-badge&logo=devdotto&logoColor=white)](https://dev.to/edycutjong/an-ai-agent-built-my-spectacles-lens-a-second-model-i-wrote-showed-me-my-own-rules-were-the-problem-je)
  [![Post on X](https://img.shields.io/badge/X-Post-000000?style=for-the-badge&logo=x&logoColor=white)](https://x.com/edycutjong/status/2129233043080765855)
  [![Built for Learn AR with SPECS](https://img.shields.io/badge/Devpost-Learn_AR_with_SPECS-8b5cf6?style=for-the-badge)](https://learn-specs.devpost.com/)

  <br/>

  ![Lens Studio](https://img.shields.io/badge/Lens_Studio_5.25-FFFC00?style=flat&logoColor=black)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
  ![Spectacles](https://img.shields.io/badge/Spectacles_Interaction_Kit-black?style=flat)
  ![LEAF](https://img.shields.io/badge/LEAF_12%2F12_in_preview-22c55e?style=flat)
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)
  [![CI](https://github.com/edycutjong/pandang/actions/workflows/ci.yml/badge.svg)](https://github.com/edycutjong/pandang/actions/workflows/ci.yml)
  [![Release](https://img.shields.io/github/v/release/edycutjong/pandang?sort=semver)](https://github.com/edycutjong/pandang/releases/latest)

</div>

---

## 📸 See it in Action

<div align="center">
  <img src="docs/broll.gif" alt="Lens Studio preview: a look lands on a seated listener and warms it, listeners left alone fade out of view, the view turns back and one look wins one back, then the 39% debrief and, from 4 m back, the cold seats" width="720">
  <p><em>Lens Studio preview · scripted view from a LEAF test run, no headset · silent. An 11.5 s cut of the demo video's uncut take 1, 28.6 s from Start to End (<a href="evidence/demo-takes-2026-11-29.log">log</a>): speeds are shown on every frame, with one labelled skip before the stepped-back debrief.</em></p>
</div>

## 💡 The Problem & Solution

### The Problem
Rehearsing a pitch to a wall or a laptop makes you stare at one spot. A real audience sits around you, and the people you ignore are the ones you lose. A screen puts the whole audience in one rectangle, so there is nothing to turn your head toward.

### The Solution
Six plain low-poly listeners sit on cushion seats in a 120° arc, 2.5 m in front of you (the stand-in for your real sofa and chairs). Head direction is the only input while you talk:

- **Hold your view on a listener for 1.5 s** and they warm up and nod. A shorter glance does nothing.
- **Ignored listeners cool** from 8 s after your last look and are fully faded at 15 s. Each one chimes once as it fades, from a sound source placed at its seat.
- **End the run** and every listener keeps a glow for how long they stayed warm, with one big coverage number above the arc. At **70 % or more** the audience applauds; below that, the dim seats pulse once.

The product is the audience; no hand input is needed while you talk (Start and End are one pinch each). No speech is recorded or analysed, and nothing is saved.

VR public-speaking trainers put you in a virtual venue: [VirtualSpeech](https://virtualspeech.com/) has you "present to a virtual audience, from a 1:1 pitch to a conference stage", and [Ovation](https://www.ovationvr.com/) offers venues from a boardroom and a classroom to a hotel conference room. On glasses, the audience would sit in your own room (the preview shows Lens Studio's stock room). The glasses show only one or two listeners at a time, so the ones out of view need another way to reach you: each fading listener plays a chime from a sound source at its own seat.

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

The Lens was built with the CLAD plugin driving Lens Studio over MCP, from a design brief ([`devpost/design-brief.md`](devpost/design-brief.md)). CLAD built the Lens in ten prompted turns (the first flow, the LEAF scenarios for the done criteria, the chime and applause, and the polish); every prompt is in [`prompts/`](prompts/), in order. Between turns, smaller code changes (review fixes, test seams and helpers, the b-roll capture scenario) were made directly with Claude Code rather than through CLAD; the commit history shows both. Each done criterion in the brief has a LEAF scenario. The attention logic is checked against fixtures (`Assets/Tests/AttentionFixtures.ts`) generated by an independent Python reference model, [`tests/reference/attention_ref.py`](tests/reference/attention_ref.py), written with Claude Code from the brief's rules (CLAD wrote the TypeScript model separately, in its first turn, and the only later edit to it added a display helper; the two agree to within 0.001 coverage on every fixture, [`evidence/leaf-2026-11-29-p6b.log`](evidence/leaf-2026-11-29-p6b.log)); `tests/reference/check-fixtures.sh` regenerates them and confirms they match byte for byte ([`evidence/reference-model-2026-11-29.log`](evidence/reference-model-2026-11-29.log)).

Prompt 08 was written from CLAD's own `lens-evaluation` skill: its five AI judge personas rated visual and asset quality lowest, and one called the listeners "six chess pawns that blush on cue" ([`evidence/lens-evaluation-2026-11-29.md`](evidence/lens-evaluation-2026-11-29.md)). Prompts 09 and 10 followed from design reviews of the preview stills after each turn. Together they made the listeners seated, solid and alive (nod, lean, breathing, a slump when ignored); LEAF stayed 12/12 after each turn (one log, a section per turn). Turns 05–10 went to CLAD's `live-lens-tester` agent, which wrote the scenarios and the polish changes (turn 07 verified two edits already made directly) and re-ran the LEAF suite in the same turn. By lines added to TypeScript files, the commits that landed CLAD turns account for 2,428 in `Assets/Scripts/` and 1,470 in `Assets/Tests/` (some also carry small direct edits); all other commits for 211 and 531.

## 🧪 Engineering Rigor

Last full LEAF run in the Lens Studio preview, 12 scenarios, **12 passed, 0 failed** ([`evidence/leaf-2026-12-05-p95.log`](evidence/leaf-2026-12-05-p95.log); the earlier run is [`evidence/leaf-2026-11-29-p6b.log`](evidence/leaf-2026-11-29-p6b.log)). Frame time in the preview, over the five timed scenarios (176 to 4,045 frames each): **p50 21 ms, p95 27–29 ms**, worst single frame 65–267 ms, 42.6–45.4 fps. That is Lens Studio on a Mac, not a Spectacles device:

| Scenario | Checks | Result |
|---|---|---|
| `start_spawns_arc` | Start spawns six listeners in the arc, button becomes End | PASSED |
| `dwell_lands` | A shorter look does nothing; a 1.5 s look lands contact and one nod (measured on a 45 fps frame clock) | PASSED |
| `ignored_seat_cools` | Cools at 8 s, fades at 15 s, one chime; a 1.5 s look wins it back with a nod and no extra chime | PASSED |
| `audio_cues_queue` | Chimes play in fade order at least 0.8 s apart; a won-back seat's queued chime is cancelled; no play skipped | PASSED |
| `number_on_arc_centre` | Coverage number sits above the arc centre | PASSED |
| `seat_coverage_pass` | Even attention ends at 0.889 coverage (0.888 on two earlier runs): pass, one applause, no pulses, the button reads Rehearse again | PASSED |
| `seat_coverage_fail_reset` | Ignoring half the room ends at 0.471: fail, no applause, the three ignored seats pulse once; Rehearse again clears every glow, count and queued chime | PASSED |
| `model_reference` | Attention model matches the reference oracle (21 checks) | PASSED |
| `aim_resolver_gaps` | Aim resolver edge cases (17 checks) | PASSED |
| `probe_viewrig_gaze`, `probe_ik_head`, `probe_number_size` | Probes: preview view rig, head pose, drawn digit size | PASSED |

The 21 + 17 pure checks also run under Node outside Lens Studio: `tests/node/run-pure.sh` ([`evidence/pure-node-2026-11-28.log`](evidence/pure-node-2026-11-28.log)).

**Exhaustive aim sweep: 6,413,381 view directions, 0 violations.** `tests/node/aim-sweep.sh` runs the aim resolver on every direction on a 0.1° grid (yaw −180…180 × pitch −89…89) at the same start pose the `aim_resolver_gaps` check uses, and checks five invariants on each: a returned listener is inside the 10° cone and the nearest one; no direction is ever inside two cones; a listener behind the End button is never returned; a miss means no cone or a button block; left/right mirror symmetry. 378,124 directions aim a listener, 11,406 are blocked by the button ([`evidence/aim-sweep-2026-12-05.log`](evidence/aim-sweep-2026-12-05.log)).

### Logic proven, feel unproven

- **Logic proven** (LEAF in the Lens Studio preview, [`evidence/leaf-2026-11-29-p6b.log`](evidence/leaf-2026-11-29-p6b.log), run on 49405e0; the later commits change docs only): Start spawns six listeners (`start_spawns_arc`); a 1.5 s look lands and a shorter one does not (`dwell_lands`); an ignored listener cools, fades and chimes once, and a look wins it back (`ignored_seat_cools`, `audio_cues_queue`); even attention passes at 0.889 (`seat_coverage_pass`); ignoring half the room fails at 0.471 and Rehearse again resets (`seat_coverage_fail_reset`); the attention model matches the reference oracle (`model_reference`, 21 checks).
- **Feel unproven** (needs real glasses): how a 1.5 s head dwell feels while really talking, comfort over time, real hand tracking for the pinch, and chime direction by ear.

### Honest limits (4)

1. **Preview only.** No Spectacles device was available. Gaze in the preview is the mouse-driven view or a scripted view, so how 1.5 s of head direction feels while really talking is untested. Each chime plays from a sound source placed at its seat (play order, spacing and cancel are tested; the position is set in code, not asserted), and whether you can hear its direction is not verified.
2. **A relaxed pace fails.** With six listeners cooling at 8 s and fading at 15 s, a pass needs a brisk round-robin. In the reference model, a 2 s look per listener (about 2.4 s with the turn) passes a run of 60 s to 3 minutes (0.732 to 0.795) but not a 30 s one (0.637); a relaxed 3 s look fails at every length from 30 s to 3 minutes (0.489 to 0.612). Short talks are hardest because every listener starts cold. And even a brisk round-robin leaves each listener about 10 to 12 s between looks, past the 8 s cooling start, so every listener starts to cool on every lap; the fade and chime at 15 s is the real warning. Numbers: `python3 tests/reference/attention_ref.py --pace` ([log](evidence/reference-model-2026-11-29.log)). We kept the brief's numbers rather than tune the result.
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
tests/node/run-pure.sh                 # the 21 + 17 pure checks, no Lens Studio needed
tests/node/aim-sweep.sh                # 6,413,381 view directions x 5 invariants on the aim resolver
tests/reference/check-fixtures.sh      # the Python reference model regenerates the LEAF fixtures byte for byte
cd web-tests && npm ci && npm run ci   # the website: link check, Playwright E2E, Lighthouse
```

LEAF scenarios run from the LEAF panel in Lens Studio (`Assets/Tests/LeafIndex.ts` registers 15: the 12 above plus three screen-recording helpers, not checks: `capture_broll` for the first GIF cut and `capture_take1` / `capture_take2` for the demo video (the current GIF is cut from `capture_take1`), which drive the view by script; their runs are logged in `evidence/broll-capture-2026-11-29.log` and `evidence/demo-takes-2026-11-29.log`). LEAF needs Lens Studio, so it runs on the desktop, not in hosted CI.

Hosted CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push in six stages: (1) the pure checks, the aim sweep, the reference fixtures and a strict typecheck of the pure modules; (2) gitleaks over the full history and `npm audit`; (3) a link check of the website; (4) Playwright E2E, including `/judge` with no session; (5) Lighthouse CI with accessibility as a hard gate; (6) deploy of `site/` to [pandang.edycu.dev](https://pandang.edycu.dev/) and a live smoke test. CodeQL, Dependabot and a weekly gitleaks scan run alongside. Releases are cut automatically from Conventional Commits ([`release.yml`](.github/workflows/release.yml)): `fix:` → patch, `feat:` → minor, `feat!:` → major.

## 📁 Project Structure

```
Assets/Scripts/   gameplay: gaze, model, listeners, audio, UI
Assets/Tests/     LEAF scenarios + shared fixtures
tests/node/       the pure checks under Node
tests/reference/  the Python reference model the fixtures come from
prompts/          the ten CLAD prompts, in order
evidence/         LEAF and measurement logs the numbers above come from
docs/             architecture diagram, b-roll, brand assets
devpost/          the design brief the Lens was built from
site/             the website: landing (/), judge guide (/judge), pitch deck (/pitch)
web-tests/        link check, Playwright E2E and Lighthouse config for site/
.github/          CI, CodeQL, gitleaks, release, Dependabot, community files
licenses/fonts/   licences of the two bundled fonts
```

## 📽️ Demo Materials

- **Demo video (2:13, English subtitles):** [youtu.be/BbVBHtfD6Fc](https://youtu.be/BbVBHtfD6Fc)
- **Devpost project:** [devpost.com/software/pandang](https://devpost.com/software/pandang)
- **Write-up:** [An AI agent built my Spectacles Lens. A second model I wrote showed me my own rules were the problem](https://dev.to/edycutjong/an-ai-agent-built-my-spectacles-lens-a-second-model-i-wrote-showed-me-my-own-rules-were-the-problem-je) (dev.to) · [thread on X](https://x.com/edycutjong/status/2129233043080765855)
- **Website:** [pandang.edycu.dev](https://pandang.edycu.dev/)
- **For judges, the 30-second path:** [pandang.edycu.dev/judge](https://pandang.edycu.dev/judge)
- **Pitch deck:** [pandang.edycu.dev/pitch](https://pandang.edycu.dev/pitch)
- **Plan:** [`devpost/design-brief.md`](devpost/design-brief.md) · **CLAD prompts, in order:** [`prompts/`](prompts/)

## 📄 License

[MIT](LICENSE) © 2026 Edy Cu. The bundled fonts keep their own licences: Ultra (Apache 2.0) and Lexend (SIL OFL 1.1), see [`licenses/fonts/`](licenses/fonts/).
