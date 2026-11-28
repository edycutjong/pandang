// AudioCues: the two sounds of a rehearsal. A plain class owned by PandangController (no scene object of its own).
// Owns: one spatial AudioComponent per seat (the fade chime plays from where that listener sits) and one applause
// AudioComponent on the arc; the chime FIFO (queued in fade order, ties by seat index, played >= CHIME_GAP_S apart,
// so a whole side fading in the same frame is heard as a soft run of chimes, not one clipped blast); counters for LEAF.
// Counters: chimeCount[i] counts model fade events on enqueue (= model.chimes(i)); playLog records each actual play.
// Must not: decide when a listener fades (AttentionModel does) or touch visuals.

import {APPLAUSE_VOLUME, CHIME_GAP_S, CHIME_VOLUME, LOG_TAG} from "./PandangConfig"

export interface ChimePlay {
  seat: number
  t: number // run-clock seconds when it played
}

export class AudioCues {
  chimeCount: number[] = []
  applauseCount = 0
  playLog: ChimePlay[] = []

  private chimeTrack: AudioTrackAsset | null = null
  private applauseTrack: AudioTrackAsset | null = null
  private chimes: (AudioComponent | null)[] = []
  private applauseAudio: AudioComponent | null = null
  private queue: number[] = []
  private lastPlayT = -1e9

  constructor() {
    try {
      this.chimeTrack = requireAsset("../GeneratedSFX/pandang_chime.wav") as AudioTrackAsset
    } catch (e) {
      print(LOG_TAG + " audio: chime clip missing (" + e + ")")
    }
    try {
      this.applauseTrack = requireAsset("../GeneratedSFX/pandang_applause.wav") as AudioTrackAsset
    } catch (e) {
      print(LOG_TAG + " audio: applause clip missing (" + e + ")")
    }
  }

  /** Attach the sources after the arc is spawned: one spatial chime per seat, applause at the arc centre. */
  attach(seats: (SceneObject | null)[], arcRoot: SceneObject): void {
    if (this.chimes.length === 0) {
      for (let i = 0; i < seats.length; i++) this.chimes.push(this.makeSource(seats[i], "PandangChime_" + i, this.chimeTrack, CHIME_VOLUME, true))
    }
    if (!this.applauseAudio) this.applauseAudio = this.makeSource(arcRoot, "PandangApplause", this.applauseTrack, APPLAUSE_VOLUME, false)
    this.reset(seats.length)
  }

  /** New run: counters and queue cleared; anything still ringing is stopped. */
  reset(n: number): void {
    this.chimeCount = []
    for (let i = 0; i < n; i++) this.chimeCount.push(0)
    this.applauseCount = 0
    this.playLog = []
    this.queue = []
    this.lastPlayT = -1e9
    for (const a of this.chimes) if (a && a.isPlaying()) a.stop(false)
    if (this.applauseAudio && this.applauseAudio.isPlaying()) this.applauseAudio.stop(false)
  }

  /** Listener i entered faded (one model fade event). Counted now; heard when the queue reaches it. */
  chime(i: number): void {
    if (i < 0) return
    while (this.chimeCount.length <= i) this.chimeCount.push(0)
    this.chimeCount[i]++
    this.queue.push(i)
  }

  /** Call once per frame with the run clock; plays the queue head when the gap allows. */
  update(runT: number): void {
    if (this.queue.length === 0 || runT - this.lastPlayT < CHIME_GAP_S) return
    const i = this.queue.shift()
    this.lastPlayT = runT
    this.playLog.push({seat: i, t: runT})
    const a = this.chimes[i]
    if (a && a.audioTrack) {
      if (a.isPlaying()) a.stop(false)
      a.play(1)
    }
    print(LOG_TAG + " chime played seat=" + i + " t=" + (Math.round(runT * 100) / 100).toFixed(2) + " queued=" + this.queue.length)
  }

  /** Pass: the queue is dropped (the talk is over) and the audience applauds once. */
  applause(): void {
    this.queue = []
    this.applauseCount++
    const a = this.applauseAudio
    if (a && a.audioTrack) {
      if (a.isPlaying()) a.stop(false)
      a.play(1)
    }
  }

  /** End of a run without a pass: pending chimes are dropped (the debrief speaks instead). */
  endRun(): void {
    this.queue = []
  }

  pending(): number {
    return this.queue.length
  }

  private makeSource(parent: SceneObject | null, name: string, track: AudioTrackAsset | null, vol: number, spatial: boolean): AudioComponent | null {
    if (!parent) return null
    const o = global.scene.createSceneObject(name)
    o.setParent(parent)
    o.getTransform().setLocalPosition(new vec3(0, 60, 0)) // about head height of the seated listener
    const a = o.createComponent("Component.AudioComponent") as AudioComponent
    if (track) a.audioTrack = track
    a.volume = vol
    a.playbackMode = Audio.PlaybackMode.LowLatency // tied to the moment a listener fades / the End press
    if (spatial) {
      a.spatialAudio.enabled = true
      a.spatialAudio.positionEffect.enabled = true
      a.spatialAudio.distanceEffect.enabled = true
      a.spatialAudio.distanceEffect.minDistance = 100 // full level inside 1 m; the seats sit at 2.5 m
      a.spatialAudio.distanceEffect.maxDistance = 1500
    }
    return a
  }
}
