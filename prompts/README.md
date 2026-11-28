# CLAD prompts, in order

These are the ten prompts sent to CLAD (the `ls-clad` plugin) while it drove Lens Studio 5.25 over the Lens Studio MCP
to build this Lens. They are published so you can see how CLAD was used without access to the session.

| # | Prompt | Sent to | What it asked for | Output it names |
|---|---|---|---|---|
| 01 | [basic flow](01-basic-flow.md) | `ls-clad:specs-experience-builder` | Start → six listeners → 1.5 s look lands contact → End → coverage number | the scripts in `Assets/Scripts/` |
| 02 | [first LEAF scenario](02-first-leaf-scenario.md) | `ls-clad:live-lens-tester` | the first LEAF scenario, `start_spawns_arc`, for done criterion 1 | `Assets/Tests/` |
| 03 | [the fade chime](03-the-fade-chime.md) | `ls-clad:step-music` | the chime a listener plays as it fades | `Assets/GeneratedSFX/pandang_chime.wav` |
| 04 | [the applause](04-the-applause.md) | `ls-clad:step-sfx` | six people clapping, for a passing run | `Assets/GeneratedSFX/pandang_applause.wav` |
| 05 | [LEAF scenarios for done criteria 2–5](05-leaf-scenarios-for-done-criteria-2-5.md) | `ls-clad:live-lens-tester` | one live scenario per remaining done criterion in `devpost/design-brief.md` | `evidence/leaf-2026-11-28-p1b.log` |
| 06 | [audio queue + room-floor fit](06-lows-audio-queue-leaf-room-floor-fit.md) | `ls-clad:live-lens-tester` | chime-queue scenario, small fixes, seats fitted to the preview room's floor | `evidence/leaf-2026-11-28-p1c.log` |
| 07 | [coverage number on the arc centre](07-coverage-number-on-the-arc-centre.md) | `ls-clad:live-lens-tester` | move the number to the arc centre and measure its drawn size | `evidence/leaf-2026-11-28-p1c-r2.log`, `evidence/number-size-2026-11-28.log` |
| 08 | [polish: warm, seated, alive listeners](08-polish-warm-seated-alive-listeners.md) | `ls-clad:live-lens-tester` | design notes from a Lens evaluation: seated figures, nod, breathing, ignored slump | `evidence/leaf-2026-11-29-p4.log` |
| 09 | [polish: legible button, solid waiting](09-polish-legible-button-solid-waiting.md) | `ls-clad:live-lens-tester` | second round of design notes | `evidence/leaf-2026-11-29-p4.log` |
| 10 | [polish: one clean silhouette](10-polish-one-clean-silhouette.md) | `ls-clad:live-lens-tester` | third round of design notes | `evidence/leaf-2026-11-29-p4.log` |

The prompt text is as sent, with one change: absolute paths on the build machine are replaced by `<repo root>` or by a
plain description of a folder outside the repo. The first line of each file (turn number, date, CLAD agent) is a note
added when the prompt was saved.
