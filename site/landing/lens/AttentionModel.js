// Compiled for the browser from Assets/Scripts/AttentionModel.ts (last changed in commit 29f7e45) by tsc --target es2019 --module es2020.
// Not hand-edited; the only change after tsc is the .js extension on the import path, which browsers need.
// AttentionModel: the attention rules of a rehearsal, as a pure class with NO Lens API.
// Owns: per-listener contact clock, dwell/grace, warmth curve, fade chimes, glow integral, debrief numbers.
// Inputs: reset(nowS) at Start, then step(dtS, aimedIndexOrNull) once per frame with the unclamped run-clock delta.
// Must not: touch scene objects, read the camera, or clamp time. Every threshold is computed from ages,
// so a long frame can never skip a landing or a chime.
import { COOL_START_S, DWELL_S, FADE_END_S, GRACE_S, PASS, SEATS } from "./PandangConfig.js";
/** The coverage number as shown: floored to a whole percent, so "70%" appears only on a pass. */
export function formatCoverage(coverage) {
    const c = isFinite(coverage) ? Math.max(0, coverage) : 0;
    return Math.floor(c * 100 + 1e-9) + "%";
}
/** Warmth for a contacted listener at a given age: 1 before COOL_START, linear to 0 at FADE_END. */
export function warmthAtAge(age) {
    if (age < COOL_START_S)
        return 1;
    if (age >= FADE_END_S)
        return 0;
    return 1 - (age - COOL_START_S) / (FADE_END_S - COOL_START_S);
}
/** Closed-form integral of warmthAtAge from 0 to age (so a long frame integrates exactly). */
export function warmthIntegral(age) {
    if (age <= 0)
        return 0;
    if (age < COOL_START_S)
        return age;
    const span = FADE_END_S - COOL_START_S;
    const a = Math.min(age, FADE_END_S) - COOL_START_S;
    return COOL_START_S + a - (a * a) / (2 * span);
}
export class AttentionModel {
    constructor(n = SEATS) {
        this.startS = 0;
        this.nowS = 0;
        this.lastContact = [];
        this.glowInt = [];
        this.nodCount = [];
        this.chimeCount = [];
        this.chimeArmed = [];
        // a single dwell target at a time
        this.dwellIdx = null;
        this.dwellS = 0;
        this.gapS = 0;
        this.landedThisAim = false;
        this.n = n;
        this.reset(0);
    }
    /** Start a fresh run at nowS: every listener waiting, clocks run from here. */
    reset(nowS) {
        this.startS = nowS;
        this.nowS = nowS;
        this.lastContact = [];
        this.glowInt = [];
        this.nodCount = [];
        this.chimeCount = [];
        this.chimeArmed = [];
        for (let i = 0; i < this.n; i++) {
            this.lastContact.push(null);
            this.glowInt.push(0);
            this.nodCount.push(0);
            this.chimeCount.push(0);
            this.chimeArmed.push(true);
        }
        this.dwellIdx = null;
        this.dwellS = 0;
        this.gapS = 0;
        this.landedThisAim = false;
    }
    /** Advance by dtS seconds with `aimed` = the listener the view is on (or null). */
    step(dtS, aimed) {
        const dt = isFinite(dtS) && dtS > 0 ? dtS : 0;
        const res = { landed: [], chimed: [] };
        const prevNow = this.nowS;
        this.nowS = prevNow + dt;
        // 1. integrate warmth exactly over [prevNow, now] using the contact time held during the step
        for (let i = 0; i < this.n; i++) {
            const lc = this.lastContact[i];
            if (lc === null)
                continue;
            const a0 = prevNow - lc;
            this.glowInt[i] += warmthIntegral(a0 + dt) - warmthIntegral(a0);
        }
        // 2. dwell, grace, landing
        if (aimed !== null && aimed >= 0 && aimed < this.n) {
            if (aimed === this.dwellIdx) {
                this.dwellS += dt; // a gap inside the grace keeps the dwell but is not counted in it
            }
            else {
                this.dwellIdx = aimed;
                this.dwellS = 0; // the first aimed frame is not counted, so contact never lands early
                this.landedThisAim = false;
            }
            this.gapS = 0;
            if (!this.landedThisAim && this.dwellS >= DWELL_S) {
                this.landedThisAim = true;
                // contact lands at the instant the dwell reached DWELL_S (exact even across a long frame)
                const landedAt = this.nowS - (this.dwellS - DWELL_S);
                const oldLc = this.lastContact[aimed];
                if (oldLc !== null)
                    this.glowInt[aimed] -= warmthIntegral(this.nowS - oldLc) - warmthIntegral(landedAt - oldLc);
                this.lastContact[aimed] = landedAt;
                this.glowInt[aimed] += warmthIntegral(this.nowS - landedAt);
                this.nodCount[aimed]++;
                this.chimeArmed[aimed] = true; // a new contact re-arms the fade chime
                res.landed.push(aimed);
            }
            else if (this.landedThisAim) {
                this.lastContact[aimed] = this.nowS; // while aimed after landing, contact stays fresh
            }
        }
        else if (this.dwellIdx !== null) {
            this.gapS += dt;
            if (this.gapS >= GRACE_S) {
                this.dwellIdx = null;
                this.dwellS = 0;
                this.gapS = 0;
                this.landedThisAim = false;
            }
        }
        // 3. fade chimes: one per entry into faded, re-armed only by a landed contact
        for (let i = 0; i < this.n; i++) {
            if (this.chimeArmed[i] && this.age(i) >= FADE_END_S) {
                this.chimeArmed[i] = false;
                this.chimeCount[i]++;
                res.chimed.push(i);
            }
        }
        return res;
    }
    /** Seconds since the last contact, or since Start if never contacted. */
    age(i) {
        const lc = this.lastContact[i];
        return this.nowS - (lc === null ? this.startS : lc);
    }
    /** Run-clock time of the last landed / fresh contact (null = never contacted). */
    lastContactS(i) {
        const lc = this.lastContact[i];
        return lc === null ? null : lc - this.startS;
    }
    contacted(i) {
        return this.lastContact[i] !== null;
    }
    state(i) {
        const age = this.age(i);
        if (age >= FADE_END_S)
            return "faded";
        if (age >= COOL_START_S)
            return "cooling";
        return this.contacted(i) ? "warm" : "waiting";
    }
    /** 0 = not yet cooling, 1 = fully faded (applies to never-contacted listeners too). */
    fade(i) {
        const age = this.age(i);
        if (age <= COOL_START_S)
            return 0;
        return Math.min(1, (age - COOL_START_S) / (FADE_END_S - COOL_START_S));
    }
    /** Warmth 0..1; a never-contacted listener is waiting at warmth 0. */
    warmth(i) {
        return this.contacted(i) ? warmthAtAge(this.age(i)) : 0;
    }
    runSeconds() {
        return this.nowS - this.startS;
    }
    glow(i) {
        const T = this.runSeconds();
        if (!(T > 0))
            return 0;
        return Math.max(0, Math.min(1, this.glowInt[i] / T));
    }
    coverage() {
        if (this.n === 0)
            return 0;
        let s = 0;
        for (let i = 0; i < this.n; i++)
            s += this.glow(i);
        return s / this.n;
    }
    nods(i) {
        return this.nodCount[i];
    }
    chimes(i) {
        return this.chimeCount[i];
    }
    /** The listener currently being dwelt on (also during the grace gap), or null. */
    dwellTarget() {
        return this.dwellIdx;
    }
    /** Rim fill 0..1 for listener i: dwell progress, 1 once landed on this look, 0 when not the target. */
    dwellProgress(i) {
        if (this.dwellIdx !== i)
            return 0;
        if (this.landedThisAim)
            return 1;
        return Math.max(0, Math.min(1, this.dwellS / DWELL_S));
    }
    debrief() {
        const T = this.runSeconds();
        const glow = [];
        const dim = [];
        for (let i = 0; i < this.n; i++) {
            const g = this.glow(i);
            glow.push(g);
            dim.push(g < PASS);
        }
        const coverage = this.coverage();
        return { T: T > 0 ? T : 0, glow, coverage, pass: coverage >= PASS, dim };
    }
}
