#!/usr/bin/env python3
"""Pandang attention model, reference implementation.

Independent of the Lens TypeScript. Its outputs are the expected values the LEAF
pure-model scenarios assert (Assets/Tests/AttentionFixtures.ts, written by gen_fixtures.py). Fixed-step, deterministic.

Rules (from devpost/design-brief.md):
- Aim is resolved upstream (Assets/Scripts/AimResolver.ts): the view is on a listener when it is
  within 10 deg of the seated figure. This model only receives the aimed seat index (or None) per step.
- dwell accumulates while aimed; leaving the listener for > GRACE resets it to 0.
- dwell >= DWELL lands contact (nod). While aimed after landing, last_contact = now.
- age = now - (last_contact if contacted else run_start)
- warmth: contacted & age < COOL_START -> 1.0 ; COOL_START <= age < FADE_END -> linear 1 -> 0 ;
  age >= FADE_END -> 0. Never contacted -> 0 (waiting), still cools/fades on the same clock.
- chime exactly once on entering FADED (age crosses FADE_END); re-armed by the next contact.
- glow_i = mean warmth over the run; coverage = mean of glow_i; pass = coverage >= PASS.
- dim seat (pulses on a fail) = glow_i < PASS.
"""
import json, sys

DWELL, COOL_START, FADE_END, GRACE = 1.5, 8.0, 15.0, 0.2
PASS, N, DT = 0.70, 6, 1 / 60

def run(timeline, T):
    """timeline: list of (t_start, t_end, seat_index) aim intervals; anything else = aimed at nothing."""
    dwell = [0.0] * N; off = [0.0] * N
    contacted = [False] * N; last = [0.0] * N
    integ = [0.0] * N; chimes = [0] * N; armed = [True] * N; nods = [0] * N
    steps = int(round(T / DT))
    for k in range(steps):
        t = k * DT
        aim = next((s for a, b, s in timeline if a <= t < b), None)
        for i in range(N):
            if aim == i:
                off[i] = 0.0
                before = dwell[i]
                dwell[i] += DT
                if before < DWELL <= dwell[i]:
                    nods[i] += 1; contacted[i] = True; armed[i] = True
                if dwell[i] >= DWELL:
                    last[i] = t
            else:
                off[i] += DT
                if off[i] > GRACE:
                    dwell[i] = 0.0
            age = t - (last[i] if contacted[i] else 0.0)
            if contacted[i] and age < COOL_START:
                w = 1.0
            elif contacted[i] and age < FADE_END:
                w = 1.0 - (age - COOL_START) / (FADE_END - COOL_START)
            else:
                w = 0.0
            if age >= FADE_END and armed[i]:
                chimes[i] += 1; armed[i] = False
            integ[i] += w * DT
    glow = [x / T for x in integ]
    cov = sum(glow) / N
    return {"T": T, "coverage": round(cov, 4), "pass": cov >= PASS,
            "glow": [round(g, 4) for g in glow], "dim": [i for i, g in enumerate(glow) if g < PASS],
            "nods": nods, "chimes": chimes}

def sweep(order, look, turn, T, start=0.5):
    tl, t, j = [], start, 0
    while t < T:
        tl.append((t, t + look, order[j % len(order)])); t += look + turn; j += 1
    return tl

def pingpong():
    return list(range(N)) + list(range(N - 2, 0, -1))   # N=6: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1]

RR = [0, 1, 2, 3, 4, 5]          # round-robin
LEFT = [0, 1, 2, 1]               # right half ignored

def build_scenarios():
    """Built after apply_overrides(), so --n/--cool/--fade change the timelines too."""
    return {
        # S1 dwell lands vs. short glance (done criterion 2)
        "S1_glance_1.2s_then_away": ([(0.5, 1.7, 2)], 6.0),
        "S1_dwell_1.6s": ([(0.5, 2.1, 2)], 6.0),
        # S2 contacted then left alone: cools at 8 s, faded at 15 s, one chime; win back (criterion 3)
        "S2_left_alone_20s": ([(0.5, 2.1, 0)], 20.0),
        "S2_win_back_at_19s": ([(0.5, 2.1, 0), (19.0, 20.7, 0)], 24.0),
        # S3 hero runs, 45 s, 1.8 s looks + 0.4 s turns (criteria 4 and 5)
        "S3_round_robin_45s": (sweep(RR, 1.8, 0.4, 45.0), 45.0),
        "S3_ignore_right_45s": (sweep(LEFT, 1.8, 0.4, 45.0), 45.0),
        "S3_pingpong_45s": (sweep(pingpong(), 1.8, 0.4, 45.0), 45.0),
        # S4 the same at 30 s and 60 s, plus a stare
        "S4_round_robin_30s": (sweep(RR, 1.8, 0.4, 30.0), 30.0),
        "S4_round_robin_fast_30s": (sweep(RR, 1.6, 0.3, 30.0), 30.0),
        "S4_ignore_right_30s": (sweep(LEFT, 1.8, 0.4, 30.0), 30.0),
        "S4_round_robin_60s": (sweep(RR, 1.8, 0.4, 60.0), 60.0),
        "S4_ignore_right_60s": (sweep(LEFT, 1.8, 0.4, 60.0), 60.0),
        "S4_pingpong_60s": (sweep(pingpong(), 1.8, 0.4, 60.0), 60.0),
        "S4_stare_centre_60s": ([(0.5, 60.0, 2)], 60.0),
        # S5 a short glance at a WARM listener does not refresh contact (brief: "Looking away before 1.5 seconds does nothing")
        "S5_warm_glance_no_refresh": ([(0.5, 2.1, 0), (6.0, 7.0, 0)], 20.0),
    }

SCENARIOS = build_scenarios()

# Live gate replay (seat_coverage_pass): a 90 s round-robin; exported by --json under "live".
def build_live():
    return {"seat_coverage_pass_90s": (sweep(RR, 1.8, 0.4, 90.0), 90.0)}

# Natural-pace sweeps. NOT LEAF fixtures (the 15 SCENARIOS above stay the fixture set); printed with --pace.
# They show what the brief's numbers do to an even presenter. "look" = hold per listener; each turn to the next adds 0.4 s.
PACE = {f"P_round_robin_{look}s_{T}s": (sweep(RR, look, 0.4, float(T)), float(T))
        for look in (1.6, 1.8, 2.0, 2.5, 3.0, 4.0) for T in (30, 45, 60, 90, 120, 180)}

def apply_overrides(argv):
    """--n N --cool S --fade S: rerun every table under a candidate change to the brief's numbers (what-if only)."""
    global N, COOL_START, FADE_END, RR, LEFT
    def val(flag, cast):
        return cast(argv[argv.index(flag) + 1]) if flag in argv else None
    n, c, f = val("--n", int), val("--cool", float), val("--fade", float)
    if n: N = n; RR[:] = list(range(n)); LEFT[:] = list(range(n // 2)) + list(range(n // 2 - 2, 0, -1))
    if c: COOL_START = c
    if f: FADE_END = f

def run_attentive(timeline, T):
    """Rejected design variant, kept for comparison (--attentive): every listener starts warm (as if contacted at t=0)."""
    dwell=[0.0]*N; off=[0.0]*N; last=[0.0]*N; integ=[0.0]*N
    for k in range(int(round(T / DT))):
        t = k * DT; aim = next((s for a, b, s in timeline if a <= t < b), None)
        for i in range(N):
            if aim == i:
                off[i] = 0.0; dwell[i] += DT
                if dwell[i] >= DWELL: last[i] = t
            else:
                off[i] += DT
                if off[i] > GRACE: dwell[i] = 0.0
            age = t - last[i]
            w = 1.0 if age < COOL_START else (1 - (age - COOL_START) / (FADE_END - COOL_START) if age < FADE_END else 0.0)
            integ[i] += w * DT
    return round(sum(x / T for x in integ) / N, 4)

if __name__ == "__main__":
    apply_overrides(sys.argv)
    if "--pace" in sys.argv:
        PACE = {f"P_round_robin_{look}s_{T}s": (sweep(RR, look, 0.4, float(T)), float(T))
                for look in (1.6, 1.8, 2.0, 2.5, 3.0, 4.0) for T in (30, 45, 60, 90, 120, 180)}
        PACE.update({f"P_ignore_half_{look}s_{T}s": (sweep(LEFT, look, 0.4, float(T)), float(T))
                     for look in (1.8, 3.0) for T in (45, 60)})
        PACE["P_stare_one_60s"] = ([(0.5, 60.0, N // 2 - 1)], 60.0)
        print(f"N={N} cool={COOL_START} fade={FADE_END} ignore_half_order={LEFT}")
        for k, (tl, T) in PACE.items():
            r = run(tl, T)
            print(f"{k:28s} cov={r['coverage']:.4f} pass={r['pass']!s:5s} dim={r['dim']} chimes={sum(r['chimes'])}")
        sys.exit(0)
    SCENARIOS = build_scenarios()
    out = {k: run(tl, T) for k, (tl, T) in SCENARIOS.items()}
    if "--attentive" in sys.argv:
        for k, (tl, T) in SCENARIOS.items():
            print(f"{k:28s} waiting-start cov={out[k]['coverage']:.4f}   attentive-start cov={run_attentive(tl, T):.4f}")
    elif "--json" in sys.argv:
        # Fixture file for the TS model_reference + live scenarios: params, every timeline, every expected result.
        live = {k: dict(run(tl, T), timeline=tl) for k, (tl, T) in build_live().items()}
        print(json.dumps({"params": {"N": N, "DWELL": DWELL, "COOL_START": COOL_START, "FADE_END": FADE_END,
                                     "GRACE": GRACE, "PASS": PASS, "DT": DT},
                          "scenarios": {k: dict(out[k], timeline=SCENARIOS[k][0]) for k in out},
                          "live": live}, indent=1))
    else:
        for k, r in out.items():
            print(f"{k:28s} cov={r['coverage']:.4f} pass={r['pass']!s:5s} dim={r['dim']} nods={r['nods']} chimes={r['chimes']}")
