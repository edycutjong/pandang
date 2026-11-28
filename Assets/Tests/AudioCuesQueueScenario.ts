// LEAF scenario audio_cues_queue (P1b low: AudioCues FIFO + cancel() were untested; skipped was never asserted).
// Real path: ViewRig rotation -> Camera -> GazeSource -> AimResolver -> AttentionModel -> PandangController -> audio().
// One live run, one early look and one late look, everything else ignored:
//  - EARLY seat (a middle seat) gets one look right after Start, so it fades later than the rest;
//  - every other seat is never contacted, so they all fade in the SAME model step (FADE_END_S after Start): a burst of
//    chime events queued by seat index. The scenario records each model fade event per frame (step time, seat) and
//    derives the expected play order from it (fade order, ties by seat index);
//  - the moment the burst is queued, the view turns to the WIN seat (the last in the burst, so still queued) for
//    WIN_BACK_HOLD_S: the landing runs AudioCues.cancel(WIN). Consecutive per-frame queue snapshots around the landing
//    prove the queue shrank by exactly that seat (not by a play, and the model's fade event stays counted).
// Asserts: playLog seats == the expected order minus WIN; every play >= CHIME_GAP_S after the previous one and not
// before its fade step; chimeCount[i] === 1 for every seat (WIN included: it was counted when it faded); WIN absent from
// playLog; the queue drained; audio().skipped === 0. A preview stall that lets WIN's chime play before the win-back
// restarts the run (logged). Every look is logged.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {CHIME_GAP_S, SEATS} from "../Scripts/PandangConfig"
import {LONG_WAIT_MS, Live, StallRetry, WAIT_MS, f3} from "./PandangLive"

const TAG = "PANDANG_TEST audio_cues_queue"
const EARLY = Math.floor(SEATS / 2) - 1 // looked at once, right after Start
const WIN = SEATS - 1 // won back while its chime is still queued
const HOLD_AFTER_LAND_S = 0.3
const WIN_BACK_HOLD_S = 2.0
const MAX_ATTEMPTS = 3

interface Snap {
  t: number // model clock of the step that produced this state
  queue: number[]
  plays: number
  counts: number[]
  nodsWin: number
}

interface FadeEvent {
  seat: number
  stepT: number
}

@component
export class AudioCuesQueueScenario extends Scenario {
  async run(): Promise<void> {
    expect(SEATS >= 3 && EARLY >= 0 && EARLY !== WIN, "enough seats for an early seat and a won-back seat").toBe(true)
    const live = new Live(TAG, this)
    try {
      await live.init()
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          await this.attempt(live, attempt)
          return
        } catch (e) {
          if (e instanceof StallRetry && attempt < MAX_ATTEMPTS) {
            live.log("RETRY attempt=" + attempt + " reason=" + e.message + " | " + live.dtStats())
            continue
          }
          throw e
        }
      }
    } finally {
      live.dispose()
    }
  }

  private async attempt(live: Live, attempt: number): Promise<void> {
    await live.freshRun()
    const m = live.model()
    const audio = live.ctrl.audio()
    const queueOf = (): number[] => ((audio as any).queue as number[]).slice()
    const others: number[] = []
    for (let i = 0; i < SEATS; i++) if (i !== EARLY) others.push(i)
    const burst = others // seats that fade together (never contacted)

    // per-frame recorder: model fade events (step time, seat) and queue snapshots
    const fades: FadeEvent[] = []
    const snaps: Snap[] = []
    let prevCounts = audio.chimeCount.slice()
    live.watch(() => {
      const counts = audio.chimeCount.slice()
      for (let i = 0; i < SEATS; i++) {
        const before = prevCounts[i] || 0
        for (let k = before; k < (counts[i] || 0); k++) fades.push({seat: i, stepT: m.runSeconds()})
      }
      prevCounts = counts
      snaps.push({t: m.runSeconds(), queue: queueOf(), plays: audio.playLog.length, counts: counts, nodsWin: m.nods(WIN)})
    })

    // ---- the one early look (EARLY seat), then nobody ----
    await live.waitRun(0.2)
    const tOn = live.turnToSeat(EARLY)
    const land = await live.waitLanding(EARLY, 0)
    await waitUntil(() => live.t() >= land.at + HOLD_AFTER_LAND_S, WAIT_MS)
    const tOff = live.turnEmpty()
    live.log("attempt=" + attempt + " look 1 seat=" + EARLY + " on=" + f3(tOn) + " landed=" + f3(land.at) + " off=" + f3(tOff) + " dwell_offset=" + f3(land.at - tOn))

    // ---- the burst: every other seat fades in the same model step ----
    // wait on the recorder's own events (it sees a fade one frame after or in the step that raised chimeCount)
    await waitUntil(() => burst.every((i) => fades.some((f) => f.seat === i)), LONG_WAIT_MS, () => "burst never fully queued: chimeCount=" + audio.chimeCount.join(","))
    const burstEvents = fades.filter((f) => burst.indexOf(f.seat) >= 0)
    const burstStep = burstEvents.length > 0 ? burstEvents[0].stepT : NaN
    const sameStep = burstEvents.length === burst.length && burstEvents.every((f) => Math.abs(f.stepT - burstStep) < 1e-9)
    live.log("BURST queued at model t=" + f3(burstStep) + " seats=" + burstEvents.map((f) => f.seat).join(",") + " same_step=" + sameStep + " queue_now=" + queueOf().join(",") +
      " plays_so_far=" + audio.playLog.length)
    expect(sameStep, "the never-contacted seats faded in one model step").toBe(true)
    const nowQ = queueOf()
    if (nowQ.indexOf(WIN) < 0) throw new StallRetry("seat " + WIN + " already left the queue before the win-back (plays=" + audio.playLog.map((p) => p.seat).join(",") + ")")

    // ---- win WIN back while its chime is still queued (look 2.0 s) ----
    const tWin = live.turnToSeat(WIN)
    const winLand = await live.waitLanding(WIN, 0)
    await waitUntil(() => live.t() >= tWin + WIN_BACK_HOLD_S, WAIT_MS)
    const tWinOff = live.turnEmpty()
    live.log("attempt=" + attempt + " look 2 seat=" + WIN + " on=" + f3(tWin) + " landed=" + f3(winLand.at) + " off=" + f3(tWinOff) + " dwell_offset=" + f3(winLand.at - tWin) + " (cancel path)")
    const playedBeforeWin = audio.playLog.some((p) => p.seat === WIN)
    if (playedBeforeWin) throw new StallRetry("seat " + WIN + " chime played before it was won back")

    // the queue snapshots around the landing step
    let j = -1
    for (let k = 0; k < snaps.length; k++) {
      if (snaps[k].nodsWin >= 1) {
        j = k
        break
      }
    }
    expect(j >= 1, "a snapshot before and at the win-back landing exists").toBe(true)
    const P = snaps[j - 1]
    const N = snaps[j]
    const newlyQueued: number[] = []
    for (let i = 0; i < SEATS; i++) if ((N.counts[i] || 0) > (P.counts[i] || 0)) newlyQueued.push(i)
    const plays = N.plays - P.plays
    const wantQ = P.queue.filter((q) => q !== WIN).concat(newlyQueued).slice(plays)
    live.log("CANCEL queue before=[" + P.queue.join(",") + "] (t=" + f3(P.t) + ") after=[" + N.queue.join(",") + "] (t=" + f3(N.t) + ") plays_in_step=" + plays +
      " newly_queued=[" + newlyQueued.join(",") + "] expected_after=[" + wantQ.join(",") + "]")
    expect(P.queue.indexOf(WIN) >= 0, "seat " + WIN + " was queued just before the landing step").toBe(true)
    expect(N.queue.indexOf(WIN) < 0, "seat " + WIN + " left the queue on the landing step").toBe(true)
    expect(N.queue.join(","), "queue after the landing = before minus the won-back seat minus the plays plus new fades").toBe(wantQ.join(","))
    expect(N.queue.length, "queue length shrank by the cancel").toBe(P.queue.length - 1 + newlyQueued.length - plays)
    expect(m.nods(WIN), "won-back seat landed once").toBe(1)
    expect(audio.chimeCount[WIN], "fade event of the won-back seat stays counted").toBe(1)

    // ---- let the queue drain, then check order, gaps, counts ----
    const wantPlays = SEATS - 1
    await waitUntil(() => audio.playLog.length >= wantPlays && audio.pending() === 0, LONG_WAIT_MS, () => "queue did not drain: plays=" + audio.playLog.map((p) => p.seat + "@" + f3(p.t)).join(",") + " pending=" + audio.pending())
    const settleT = audio.playLog[audio.playLog.length - 1].t + 2 * CHIME_GAP_S
    await waitUntil(() => live.t() >= settleT, WAIT_MS, () => "run clock " + f3(live.t()) + " < " + f3(settleT))

    const events = fades.filter((f) => f.seat !== WIN).slice()
    events.sort((a, b) => (Math.abs(a.stepT - b.stepT) > 1e-9 ? a.stepT - b.stepT : a.seat - b.seat))
    const wantOrder = events.map((f) => f.seat)
    const gotOrder = audio.playLog.map((p) => p.seat)
    live.log("FADE EVENTS " + fades.map((f) => f.seat + "@" + f3(f.stepT)).join(",") + " | expected play order (no seat " + WIN + ")=" + wantOrder.join(",") + " got=" + gotOrder.join(","))
    live.log("playLog=" + audio.playLog.map((p) => p.seat + "@" + f3(p.t)).join(",") + " chimeCount=" + audio.chimeCount.join(",") + " pending=" + audio.pending() + " skipped=" + audio.skipped)
    expect(gotOrder.join(","), "chimes play in fade order, ties by seat index (won-back seat dropped)").toBe(wantOrder.join(","))
    expect(gotOrder.indexOf(WIN) < 0, "won-back seat " + WIN + " is not in playLog").toBe(true)
    let minGap = Infinity
    for (let k = 1; k < audio.playLog.length; k++) minGap = Math.min(minGap, audio.playLog[k].t - audio.playLog[k - 1].t)
    live.log("min gap between plays=" + f3(minGap) + " (CHIME_GAP_S=" + CHIME_GAP_S + ")")
    for (let k = 1; k < audio.playLog.length; k++) {
      expect(audio.playLog[k].t - audio.playLog[k - 1].t, "gap before play " + k + " (seat " + audio.playLog[k].seat + ")").toBeGreaterThan(CHIME_GAP_S - 1e-6)
    }
    for (const p of audio.playLog) {
      const ev = fades.find((f) => f.seat === p.seat)
      expect(ev !== undefined && p.t >= ev.stepT - 1e-6, "seat " + p.seat + " chime not played before its fade step").toBe(true)
    }
    for (let i = 0; i < SEATS; i++) {
      expect(audio.chimeCount[i], "chimeCount[" + i + "]").toBe(1)
      expect(m.chimes(i), "model chimes(" + i + ")").toBe(1)
    }
    expect(audio.pending(), "queue drained").toBe(0)
    expect(audio.skipped, "audio().skipped (every play had a source and a clip)").toBe(0)
    expect(audio.applauseCount, "no applause on a run that never ended").toBe(0)
    live.restoreView()
    live.log("OK attempt=" + attempt + " plays=" + gotOrder.join(",") + " cancelled=" + WIN + " min_gap=" + f3(minGap) + " skipped=" + audio.skipped + " | " + live.dtStats())
  }
}
