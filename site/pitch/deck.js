// Pandang deck: 1920×1080 stage scaled to the window; keys, clicks, swipes; #n deep links; notes (P); overview (O / Esc).
import {Stage} from "/landing/stage.js"

const $ = (s, r = document) => r.querySelector(s)
const deck = $("#deck"), vp = $("#vp"), slides = [...deck.querySelectorAll(":scope > .slide")], N = slides.length
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
let cur = 0

function fit() {
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight
  document.documentElement.style.setProperty("--k", Math.min(w / 1920, h / 1080).toFixed(5))
}
addEventListener("resize", fit); fit()

function fromHash() {
  const n = parseInt(location.hash.slice(1), 10)
  return Number.isFinite(n) ? Math.max(1, Math.min(N, n)) - 1 : 0
}
function show(i, push = true) {
  i = Math.max(0, Math.min(N - 1, i))
  slides.forEach((s, k) => { s.classList.toggle("on", k === i); s.setAttribute("aria-hidden", String(k !== i)); s.inert = k !== i })
  cur = i
  $("#count").textContent = `${i + 1} / ${N}`
  $("#progress").style.width = `${((i + 1) / N) * 100}%`
  $("#notes-text").textContent = slides[i].querySelector(".speaker-notes")?.textContent.trim() || ""
  document.title = `Pandang · ${i + 1}/${N} · ${slides[i].dataset.title}`
  if (push && location.hash !== `#${i + 1}`) history.replaceState(null, "", `#${i + 1}`)
  slides[i].querySelectorAll("img[loading=lazy]").forEach((im) => im.removeAttribute("loading"))
  const nx = slides[i + 1]; if (nx) nx.querySelectorAll("img[loading=lazy]").forEach((im) => im.removeAttribute("loading"))
}
const go = (d) => show(cur + d)
addEventListener("hashchange", () => show(fromHash(), false))

// keyboard
addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target
  if (t.closest && t.closest(".stage-svg")) return
  const k = e.key
  if (over.open && (k === "Escape" || k === "o" || k === "O")) { toggleOverview(false); e.preventDefault(); return }
  if (over.open) return
  if (["ArrowRight", "PageDown", " ", "ArrowDown"].includes(k)) { if (k === " " && t.tagName === "BUTTON") return; go(1); e.preventDefault() }
  else if (["ArrowLeft", "PageUp", "ArrowUp", "Backspace"].includes(k)) { go(-1); e.preventDefault() }
  else if (k === "Home") { show(0); e.preventDefault() }
  else if (k === "End") { show(N - 1); e.preventDefault() }
  else if (k === "p" || k === "P") toggleNotes()
  else if (k === "o" || k === "O" || k === "Escape") toggleOverview(true)
  else if (k === "f" || k === "F") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) }
})

// click: right two thirds forward, left third back; never on links, buttons or the live stage
vp.addEventListener("click", (e) => {
  if (e.target.closest("a, button, .stage-svg, input")) return
  if (window.getSelection && String(getSelection()).length) return
  e.clientX < innerWidth / 3 ? go(-1) : go(1)
})

// swipe
let sx = null, sy = null
vp.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { sx = e.clientX; sy = e.clientY } })
vp.addEventListener("pointerup", (e) => {
  if (sx === null) return
  const dx = e.clientX - sx, dy = e.clientY - sy; sx = null
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { go(dx < 0 ? 1 : -1); e.preventDefault() }
})
vp.addEventListener("pointercancel", () => { sx = null })

$("#prev").addEventListener("click", () => go(-1))
$("#next").addEventListener("click", () => go(1))

// notes
function toggleNotes(force) {
  const p = $("#notes"), on = force ?? p.hidden
  p.hidden = !on
  $("#btn-notes").setAttribute("aria-pressed", String(on))
}
$("#btn-notes").addEventListener("click", () => toggleNotes())

// overview: built once, from clones of the slides (ids stripped so references still point at the originals)
const over = {open: false, el: null}
function buildOverview() {
  const el = document.createElement("div")
  el.className = "overview"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "All slides"); el.hidden = true
  slides.forEach((s, k) => {
    const b = document.createElement("button")
    b.type = "button"; b.setAttribute("aria-label", `Go to slide ${k + 1}: ${s.dataset.title}`)
    const th = document.createElement("div"); th.className = "thumb"
    const c = s.cloneNode(true); c.classList.add("on"); c.removeAttribute("aria-hidden"); c.inert = true
    c.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"))
    c.querySelectorAll("[tabindex]").forEach((n) => n.setAttribute("tabindex", "-1"))
    th.appendChild(c); b.appendChild(th)
    const n = document.createElement("span"); n.className = "n"; n.textContent = k + 1; b.appendChild(n)
    b.addEventListener("click", () => { toggleOverview(false); show(k) })
    el.appendChild(b)
  })
  document.body.appendChild(el)
  return el
}
function toggleOverview(force) {
  over.el ||= buildOverview()
  over.open = force ?? !over.open
  over.el.hidden = !over.open
  $("#btn-over").setAttribute("aria-pressed", String(over.open))
  if (over.open) {
    const bs = [...over.el.querySelectorAll(":scope > button")]
    bs.forEach((b, k) => b.classList.toggle("cur", k === cur))
    requestAnimationFrame(() => {
      bs.forEach((b) => { const th = b.querySelector(".thumb"); th.style.transform = `scale(${b.clientWidth / 1920})` })
      bs[cur].focus()
    })
  }
}
$("#btn-over").addEventListener("click", () => toggleOverview())
addEventListener("resize", () => { if (over.open) over.el.querySelectorAll(":scope > button").forEach((b) => { b.querySelector(".thumb").style.transform = `scale(${b.clientWidth / 1920})` }) })

// chrome fades after 2.5 s without pointer movement (keyboard focus brings it back)
let idleT = 0
const wakeChrome = () => { document.body.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add("idle"), 2500) }
addEventListener("pointermove", wakeChrome); addEventListener("pointerdown", wakeChrome); wakeChrome()

// the live stage on slide 4: the Lens's model, drawn
const s4 = $("#stage4"), b4 = $("#press4")
if (s4) {
  const st = new Stage(s4, {reduce, onPhase: (ph) => { b4.textContent = ph === "running" ? "End" : "Rehearse again" }})
  b4.textContent = "Start"
  b4.addEventListener("click", () => st.press())
}

show(fromHash(), false)
if (!location.hash) history.replaceState(null, "", "#1")
