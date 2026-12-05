# Contributing

Thanks for your interest in improving Pandang!

## Getting started
1. Fork the repo and branch from `main`: `git checkout -b feat/your-feature`
2. Open `Pandang.esproj` in **Lens Studio 5.25+** and use the Preview panel (right-drag or hold Shift to look; a click is the pinch).
3. The attention rules live in `Assets/Scripts/AttentionModel.ts`; every tunable number is in `Assets/Scripts/PandangConfig.ts`.

## Before you open a PR
- Run the LEAF scenarios from the LeafPlugin panel in Lens Studio (12 checks must pass).
- Without Lens Studio: `bash tests/node/run-pure.sh`, `bash tests/node/aim-sweep.sh` and `bash tests/reference/check-fixtures.sh` must pass.
- If you change a rule or a constant, regenerate the fixtures from the Python reference model (`python3 tests/reference/gen_fixtures.py`) and explain why in the PR.
- Site changes: `cd web-tests && npm ci && npm run ci`.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `ci:`). Releases are cut automatically from them: `fix:` → patch, `feat:` → minor, `feat!:` → major.

## Reporting bugs / requesting features
Open an issue using the templates. Include repro steps in the Lens Studio preview, expected vs. actual behaviour, and your Lens Studio version.
