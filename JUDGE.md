# Pandang — for judges

**Rehearse a talk to six listeners on cushion seats standing in for your sofa. Hold your head on one for 1.5 s and they nod; ignore them and they fade.**

The web version of this page, with the demo playing inline: **https://pandang.edycu.dev/judge**

## The 30-second path (nothing to install)
1. **Watch the 2:13 demo** on [pandang.edycu.dev/judge](https://pandang.edycu.dev/judge#demo) or [on YouTube](https://youtu.be/BbVBHtfD6Fc): one uncut run that fails (39 %), one that passes (85 %), how it was built, and what the preview cannot prove.
2. **See one look land:** a listener faded after 15 s is won back by a 1.5 s look ([`evidence/demo-takes-2026-11-29.log`](evidence/demo-takes-2026-11-29.log), `landed 5 t=24.61`).
3. **See the debrief:** favour one side and the room ends at 39 % (fail); look at everyone in turn and it ends at 85 % (pass, applause).
4. **Open the source:** the [10 CLAD prompts](prompts/), in order; the [plan-lens brief](devpost/design-brief.md); the [Lens project](Pandang.esproj).

## Receipts (every number is a line in a log in this repo)
| | Number | Source |
|---|---|---|
| LEAF scenarios in the Lens Studio preview | **12 passed / 12, 0 failed** (re-run 2026-12-05 with frame-time p95: 27–29 ms) | [`evidence/leaf-2026-12-05-p95.log`](evidence/leaf-2026-12-05-p95.log), [`evidence/leaf-2026-11-29-p6b.log`](evidence/leaf-2026-11-29-p6b.log) |
| Even attention vs ignoring half the room | **0.889 passes · 0.471 fails** | same log |
| Pure checks, also under Node | **21 + 17** | [`evidence/pure-node-2026-11-28.log`](evidence/pure-node-2026-11-28.log) |
| Exhaustive aim-resolver sweep | **6,413,381 view directions × 5 invariants, 0 violations** | [`evidence/aim-sweep-2026-12-05.log`](evidence/aim-sweep-2026-12-05.log) |
| TypeScript model vs independent Python reference | **within 0.001 on every fixture**; fixtures regenerate byte for byte | [`tests/reference/`](tests/reference/) |
| CLAD prompts published | **10, in the order sent** | [`prompts/`](prompts/) |

## Reproduce
- **The Lens:** Lens Studio 5.25+, open `Pandang.esproj`, Interactive Preview, press Start. Right-drag (or hold Shift) to look; a click is the pinch. Hold the view on a listener for 1.5 s. Run the 12 checks from the LEAF panel.
- **Without Lens Studio:** `tests/node/run-pure.sh` · `tests/node/aim-sweep.sh` · `tests/reference/check-fixtures.sh` (Node + Python 3).

## Honest limits
1. **Preview only.** No Spectacles device was available; the view is the mouse or a LEAF script, and head direction is not eye gaze.
2. **Feel unproven:** how 1.5 s feels on a real head while talking, how the number reads at 2.5 m, and whether you can hear which seat a chime comes from.
3. **Seats are stand-ins.** The Lens does not find your furniture.
4. **The pace is strict.** With the brief's timings a relaxed 3 s look per listener fails at every run length from 30 s to 3 minutes (0.489 to 0.612); we kept the brief's numbers rather than tune the result.

## Links
[Repository](https://github.com/edycutjong/pandang) · [Website](https://pandang.edycu.dev/) · [Judge page](https://pandang.edycu.dev/judge) · [Pitch deck](https://pandang.edycu.dev/pitch) · [Devpost project](https://devpost.com/software/pandang) · [Learn AR with SPECS on Devpost](https://learn-specs.devpost.com/) · [Write-up on dev.to](https://dev.to/edycutjong/an-ai-agent-built-my-spectacles-lens-a-second-model-i-wrote-showed-me-my-own-rules-were-the-problem-je)
