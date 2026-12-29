import { EDGE, type sea, type Shot } from './sea'

/**
 * The intro. You look down on a beach at night, or by day in the light theme. One wave runs up the sand and slides
 * back, the next covers everything, and when it goes out it leaves the page behind and becomes the sea at the top.
 */
const FIRST = 0.1 // when the first wave reaches the sand, in seconds
const SECOND = 2.35
const COVERED = 3.25
const OUT = 4.55
const END = 6.1

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (from: number, to: number, t: number) => { const p = clamp((t - from) / (to - from)); return p * p * (3 - 2 * p) }
const mix = (a: number, b: number, p: number) => a + (b - a) * p

/** How far down the screen the water comes. It runs up fast and slows, then takes its time going back. */
function tide(t: number) {
  if (t < FIRST) return 0.46
  if (t < 1.05) return mix(0.46, 0.7, 1 - (1 - (t - FIRST) / (1.05 - FIRST)) ** 2.2)
  if (t < SECOND) return mix(0.7, 0.44, smooth(1.05, SECOND, t))
  if (t < COVERED) return mix(0.44, 1.34, Math.sin(((t - SECOND) / (COVERED - SECOND)) * Math.PI / 2) ** 1.25)
  if (t < OUT) return mix(1.34, 0.3, smooth(COVERED, OUT, t))
  return mix(0.3, 1.03, smooth(OUT, END, t))
}

/** The same for one place across the screen. The water arrives a little later in some places and reaches further in others. */
function edgeAt(x: number, t: number) {
  const calm = 1 - smooth(OUT, END, t)
  const late = (0.07 * Math.sin(x * 5.2 + 0.4) + 0.16 * x) * calm
  const lobes = 0.024 * Math.sin(x * 7 + 0.6) + 0.015 * Math.sin(x * 15.3 + 2) + 0.007 * Math.sin(x * 34 + t * 0.7)
  return tide(t - late) + lobes * calm
}

export function beach(canvas: HTMLCanvasElement, water: NonNullable<ReturnType<typeof sea>>, parts: HTMLElement[]) {
  const root = document.documentElement
  const edge = new Float32Array(EDGE)
  const mark = new Float32Array(EDGE)
  for (let i = 0; i < EDGE; i++) mark[i] = 0.6 + 0.02 * Math.sin(i * 0.37 + 1) + 0.012 * Math.sin(i * 0.9)

  // Where the sea has to end up, measured before it takes over the whole window.
  const rest = canvas.getBoundingClientRect()
  const from = { x: rest.x + scrollX, y: rest.y + scrollY, w: rest.width, h: rest.height }
  const start = { eye: 5, horizon: 1.5, first: 0.46 }
  let t = 0
  let rate = 1
  let frames = 0
  let real = 0
  let uncovered = false

  canvas.classList.add('whole')
  root.dataset.intro = 'playing'
  const hurry = () => { rate = 6 }
  const calls = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
  for (const name of calls) addEventListener(name, hurry, { passive: true })
  const moved = () => { rate = Infinity }
  addEventListener('resize', moved)

  function finish() {
    for (const name of calls) removeEventListener(name, hurry)
    removeEventListener('resize', moved)
    for (const part of parts) part.style.removeProperty('mask')
    canvas.classList.remove('whole')
    delete root.dataset.intro
    return null
  }

  /** Shows each part of the page once the water has gone back past it. */
  function uncover(box: Shot['box']) {
    const all = smooth(OUT - 0.5, OUT + 0.3, t)
    const tops = parts.map((part) => part.getBoundingClientRect())
    parts.forEach((part, i) => {
      const r = tops[i]
      if (!r.width || all === 1) { part.style.removeProperty('mask'); return }
      const x = clamp((r.x + r.width / 2 - box.x) / box.w)
      const line = mix(box.y + edgeAt(x, t) * box.h, -140, all) - r.y
      part.style.setProperty('mask', `linear-gradient(transparent ${line.toFixed(1)}px, #000 ${(line + 90).toFixed(1)}px) no-clip`)
    })
    if (!uncovered) { uncovered = true; root.dataset.intro = 'leaving' }
  }

  water.play((passed) => {
    t += passed * rate
    real += passed
    // A computer that cannot keep up goes straight to the page.
    if (++frames === 12 && real > 0.8) t = END
    if (t >= END) return finish()

    const rise = smooth(COVERED, END - 0.5, t)
    const wide = canvas.clientWidth
    const tall = canvas.clientHeight
    const box = { x: mix(0, from.x - scrollX, rise), y: mix(0, from.y - scrollY, rise), w: mix(wide, from.w, rise), h: mix(tall, from.h, rise) }
    for (let i = 0; i < EDGE; i++) {
      edge[i] = edgeAt(i / (EDGE - 1), t)
      mark[i] = Math.max(edge[i], mark[i] - passed * 0.004)
    }
    if (t > COVERED) uncover(box)
    return {
      box,
      eye: mix(start.eye, water.rest.eye, rise),
      horizon: mix(start.horizon, water.rest.horizon, rise),
      first: mix(start.first, water.rest.first, rise),
      sea: rise,
      edge,
      mark,
      rail: smooth(COVERED + 0.1, OUT - 0.3, t),
      right: from.x - scrollX + from.w,
      shore: 0.46,
      beat: -Math.PI / 2 + ((t - FIRST) / (SECOND - FIRST)) * Math.PI * 2,
      surge: smooth(SECOND - 0.1, SECOND + 0.35, t) * (1 - smooth(COVERED - 0.1, COVERED + 0.6, t)),
      show: smooth(0, 0.7, t),
      sand: t < COVERED ? 1 : 0,
      trail: 1 - smooth(OUT - 0.5, OUT + 0.3, t),
    }
  })
}
