// Landing page behaviour. The stage and the lanes run the Lens's own model (./lens/, compiled from Assets/Scripts by tsc).
import {Stage, stageMarkup, showDebrief, RECORDED} from "./stage.js"
import {lanesMarkup, LANE_RUNS} from "./lanes.js"
import {formatCoverage} from "./lens/AttentionModel.js"
import {PASS, CHIME_GAP_S, CHIME_VOLUME, APPLAUSE_VOLUME, bearingsDeg} from "./lens/PandangConfig.js"

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
const coarse = matchMedia("(pointer: coarse)").matches

// ---- sound: the Lens's own chime and applause, panned by seat bearing --------------------------------------------
const audio = {ctx: null, buf: {}, on: false}
async function ensureAudio() {
  if (!audio.ctx) audio.ctx = new (window.AudioContext || window.webkitAudioContext)()
  if (audio.ctx.state === "suspended") await audio.ctx.resume()
  await Promise.all(["chime", "applause"].map(async (n) => {
    if (audio.buf[n]) return
    const r = await fetch(`/landing/audio/${n}.mp3`)
    audio.buf[n] = await audio.ctx.decodeAudioData(await r.arrayBuffer())
  }))
}
function playSound(name, bearing = 0) {
  if (!audio.ctx || !audio.buf[name]) return
  const src = audio.ctx.createBufferSource(), g = audio.ctx.createGain(), p = audio.ctx.createStereoPanner()
  src.buffer = audio.buf[name]
  g.gain.value = name === "chime" ? CHIME_VOLUME : APPLAUSE_VOLUME
  p.pan.value = Math.sin((bearing * Math.PI) / 180)
  src.connect(g).connect(p).connect(audio.ctx.destination)
  src.start()
}

// ---- hero stage ---------------------------------------------------------------------------------------------
const fig = $("#try")
let svg = $("#stage")
if (!svg) {
  $(".stage-frame").insertAdjacentHTML("beforeend", stageMarkup({id: "stage", rec: RECORDED.take1, label: "Six listeners on a 120 degree arc"}))
  svg = $("#stage")
}
showDebrief(svg, RECORDED.take1)
const hud = {label: $("#hud-label"), clock: $("#hud-clock"), cov: $("#hud-cov"), meter: $("#hud-meter"), hint: $("#hint"), press: $("#press"), live: $("#live")}
const setCov = (c, pass) => {
  hud.cov.textContent = formatCoverage(c)
  hud.meter.style.setProperty("--cov", (Math.max(0, Math.min(1, c)) * 100).toFixed(1) + "%")
  hud.meter.classList.toggle("pass", !!pass)
}
const how = coarse ? "tap a listener and keep your gaze there for 1.5 s; tap another to move it"
  : "hold your cursor on a listener for 1.5 s (or Tab to them and use the arrow keys)"
const say = (html) => { hud.hint.innerHTML = html }
const name = (i) => `listener ${i + 1}`
const fmtClock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`
if (coarse) say("Tap a listener: a live run starts. Keep your gaze there 1.5 s to land the look.")

const stage = new Stage(svg, {
  reduce,
  onPhase(phase, d) {
    fig.dataset.run = phase
    if (phase === "running") {
      hud.press.textContent = "End"
      hud.label.textContent = "Live run"
      setCov(0, false)
      say(`Rehearsing: ${how}.`)
      hud.live.textContent = "Run started. Six listeners waiting."
      svg.setAttribute("aria-label", "Live run: six listeners on a 120 degree arc")
    } else if (phase === "debrief") {
      hud.press.textContent = "Rehearse again"
      hud.label.textContent = "Your run, ended"
      setCov(d.coverage, d.pass)
      const n = formatCoverage(d.coverage)
      say(d.pass ? `<b>${n}</b>: 70% or more. The room applauds.` : `<b>${n}</b>: below 70%. The listeners under 70% pulse: ${d.dim.map((x, i) => (x ? i + 1 : 0)).filter(Boolean).join(", ")}.`)
      hud.live.textContent = `End. Coverage ${n}, ${d.pass ? "pass" : "below 70 percent"}.`
    }
  },
  onTick(t, c) {
    hud.clock.textContent = fmtClock(t)
    setCov(c, c >= PASS)
  },
  onEvent(kind, i) {
    if (kind === "landed") { say(`Landed on ${name(i)}: warm for 8 s, cooling until 15 s.`); hud.live.textContent = `${name(i)} warmed and nodded` }
    if (kind === "faded") { say(`${name(i)[0].toUpperCase() + name(i).slice(1)} faded: 15 s without a look. Look back to win them over.`); hud.live.textContent = `${name(i)} faded` }
  }
})
stage.audio = (n, b) => { if (audio.on) playSound(n, b) }
hud.press.addEventListener("click", () => stage.press())

const sound = $("#sound")
sound.addEventListener("click", async () => {
  audio.on = !audio.on
  sound.setAttribute("aria-pressed", String(audio.on))
  sound.querySelector("span").textContent = audio.on ? "Sound on" : "Sound off"
  if (audio.on) { try { await ensureAudio() } catch { audio.on = false } }
})

// ---- count-up receipts (the final value is already in the HTML; this only animates on first sight) ---------------
const fmtN = (v, sep) => (sep ? Math.round(v).toLocaleString("en-US") : String(Math.round(v)))
if (!reduce && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return
    io.unobserve(e.target)
    const el = e.target, to = +el.dataset.count, sep = !!el.dataset.sep, t0 = performance.now(), dur = to > 1000 ? 1600 : 1100
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur), v = to * (1 - Math.pow(1 - k, 4))
      el.textContent = k < 1 ? fmtN(v, sep) : fmtN(to, sep)
      if (k < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }), {threshold: 0.6})
  $$("[data-count]").forEach((el) => io.observe(el))
}

// ---- warmth lanes: three reference talks, replayed in the page by the compiled model ----------------------------
const lanesPanel = $("#lanes-panel")
function showLanes(runName, btn) {
  const L = lanesMarkup(runName, {narrow: lanesPanel.clientWidth < 520}), r = L.r, meta = LANE_RUNS.find((x) => x.name === runName)
  lanesPanel.innerHTML = L.svg
  const num = $("#lanes-num")
  num.textContent = r.shown
  num.classList.toggle("pass", r.debrief.pass)
  $("#lanes-note").textContent = meta.note
  const same = r.ts === r.run.loggedTs
  $("#lanes-check").textContent = `this page: ${r.ts} · LEAF log: ts=${r.run.loggedTs}${same ? "" : " (differs)"}`
  $$(".tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)))
  lanesPanel.setAttribute("aria-labelledby", btn.id)
}
$$(".tabs [role=tab]").forEach((b, k, all) => {
  b.addEventListener("click", () => showLanes(b.dataset.run, b))
  b.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    const n = all[(k + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length]
    n.focus(); n.click()
  })
})
const sel = $(".tabs [aria-selected=true]")
if (sel) showLanes(sel.dataset.run, sel) // recompute live: the prerendered numbers are checked against the model on load
let lanesNarrow = lanesPanel.clientWidth < 520
addEventListener("resize", () => {
  const n = lanesPanel.clientWidth < 520
  if (n !== lanesNarrow) { lanesNarrow = n; const b = $(".tabs [aria-selected=true]"); showLanes(b.dataset.run, b) }
})

// ---- the Lens's chime, far left then far right ------------------------------------------------------------------
const panDot = $("#pan-dot")
$("#chime-demo").addEventListener("click", async () => {
  try { await ensureAudio() } catch { return }
  const b = bearingsDeg(), ends = [b[0], b[b.length - 1]]
  ends.forEach((deg, k) => setTimeout(() => {
    panDot.style.left = `${50 + (deg / 60) * 46}%`
    playSound("chime", deg)
  }, k * CHIME_GAP_S * 1000))
  setTimeout(() => { panDot.style.left = "50%" }, 2 * CHIME_GAP_S * 1000 + 600)
})

// ---- cue-sheet replay of the take-1 log ---------------------------------------------------------------------------
const cues = $("#cues"), rows = $$("#cues li"), replayBtn = $("#replay")
let cueTimer = 0
function replayCues() {
  clearInterval(cueTimer)
  if (reduce) return
  const t0 = performance.now(), speed = 3, last = +rows[rows.length - 1].dataset.t
  cues.classList.add("playing")
  rows.forEach((r) => { r.classList.add("wait"); r.classList.remove("now") })
  replayBtn.textContent = "Replaying…"
  cueTimer = setInterval(() => {
    const t = ((performance.now() - t0) / 1000) * speed
    let cur = null
    rows.forEach((r) => { if (+r.dataset.t <= t) { r.classList.remove("wait"); cur = r } })
    rows.forEach((r) => r.classList.toggle("now", r === cur))
    if (t > last + 1.5) {
      clearInterval(cueTimer); cues.classList.remove("playing"); rows.forEach((r) => r.classList.remove("now"))
      replayBtn.textContent = "Replay at 3×"
    }
  }, 80)
}
replayBtn.addEventListener("click", replayCues)
if (reduce) replayBtn.hidden = true

// ---- lazy media: nothing is requested until it is near the viewport --------------------------------------------
function arm(video, autoplay) {
  if (video.dataset.armed) return
  video.dataset.armed = "1"
  $$("source[data-src]", video).forEach((s) => { s.src = s.dataset.src; s.removeAttribute("data-src") })
  video.load()
  if (autoplay) video.play().catch(() => {})
}
const broll = $("#broll"), film = $("#film-video")
if (reduce) broll.setAttribute("controls", "")
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.target === film && e.isIntersecting) { arm(film, false); io.unobserve(film) }
    if (e.target === broll) {
      if (e.isIntersecting) { arm(broll, !reduce); if (!reduce) broll.play().catch(() => {}) } else if (broll.dataset.armed) broll.pause()
    }
    if (e.target === cues && e.isIntersecting && !cues.dataset.seen) { cues.dataset.seen = "1"; replayCues() }
  }), {rootMargin: "200px 0px", threshold: 0.25})
  ;[film, broll, cues].forEach((el) => io.observe(el))
} else { arm(film, false); arm(broll, false) }
film.addEventListener("play", () => arm(film, false), {once: true})

// ---- before / after prompt 08 → 10 ------------------------------------------------------------------------------
const cmp = $("#compare"), rng = $("#compare-range")
rng.addEventListener("input", () => cmp.style.setProperty("--cut", rng.value + "%"))

document.documentElement.classList.add("settled")
