"""Write Assets/Tests/AttentionFixtures.ts from attention_ref.py --json (LEAF model_reference fixtures)."""
import json, subprocess, sys, pathlib
here = pathlib.Path(__file__).resolve().parent
out = here.parent.parent / "Assets/Tests/AttentionFixtures.ts"  # tests/reference/ -> repo root
d = json.loads(subprocess.check_output([sys.executable, str(here / "attention_ref.py"), "--json", *sys.argv[1:]]))
def fx(v):
    return {"T": v["T"], "coverage": v["coverage"], "pass": v["pass"], "glow": v["glow"], "nods": v["nods"],
            "chimes": v["chimes"], "timeline": v["timeline"]}
body = {"params": d["params"], "scenarios": {k: fx(v) for k, v in d["scenarios"].items()},
        "live": {k: fx(v) for k, v in d["live"].items()}}
ts = """// AttentionFixtures: reference timelines and expected results from the Python reference model of the attention rules.
// GENERATED, do not hand-edit. Timelines are [start s, end s, seat] aim intervals; anything else = aimed at nobody.
// Expected values are the reference model's at a fixed step of params.DT seconds.

export interface AttentionFixture {
  T: number
  coverage: number
  pass: boolean
  glow: number[]
  nods: number[]
  chimes: number[]
  timeline: [number, number, number][]
}

export interface AttentionFixtureSet {
  params: {N: number; DWELL: number; COOL_START: number; FADE_END: number; GRACE: number; PASS: number; DT: number}
  scenarios: {[name: string]: AttentionFixture}
  live: {[name: string]: AttentionFixture}
}

export const ATTENTION_FIXTURES: AttentionFixtureSet = """ + json.dumps(body, separators=(",", ":")) + "\n"
out.write_text(ts)
print(out, len(ts), "bytes,", len(body["scenarios"]), "scenarios +", len(body["live"]), "live")
