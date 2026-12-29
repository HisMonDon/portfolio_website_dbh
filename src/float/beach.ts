import { EDGE, type sea } from './sea'

/**
 * The intro. You look down on a beach at night, or by day in the light theme. One wave runs up the sand and slides
 * back, the next covers everything, and when it goes out it leaves the page behind and becomes the sea at the top.
 */
const FIRST = -1.1 // when the first wave reaches the sand, in seconds. It is already on its way up when you arrive
const SECOND = 2.5
const COVERED = 4.5
const SETTLED = 9.2 // when the view is the page's own
const END = 12 // when the last of the foam has gone. The page can be read and used long before this

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (from: number, to: number, t: number) => { const p = clamp((t - from) / (to - from)); return p * p * (3 - 2 * p) }
/** Starts and ends with no push at all, for the long pull back. */
const glide = (from: number, to: number, t: number) => { const p = clamp((t - from) / (to - from)); return p * p * p * (p * (p * 6 - 15) + 10) }
const mix = (a: number, b: number, p: number) => a + (b - a) * p

/** The moments the water turns around, and how far down the screen it is then. */
const TURNS = [[FIRST, 0.47], [0.75, 0.67], [SECOND, 0.5], [COVERED, 1.3], [SETTLED, 1.03]]

/** How far down the screen the water comes. It swings between the turns like a pendulum, so it never starts or stops short. */
function tide(t: number) {
  const next = Math.max(1, TURNS.findIndex(([at]) => at > t))
  if (t >= SETTLED) return 1.03
  const [from, low] = TURNS[next - 1]
  const [to, high] = TURNS[next]
  return mix(low, high, 0.5 - 0.5 * Math.cos(clamp((t - from) / (to - from)) * Math.PI))
}

/** The same for one place across the screen. The water arrives a little later in some places and reaches further in others. */
function edgeAt(x: number, t: number) {
  const calm = 1 - glide(COVERED, SETTLED, t)
  const late = (0.07 * Math.sin(x * 5.2 + 0.4) + 0.16 * x) * calm
  const lobes = 0.024 * Math.sin(x * 6.4 + 0.6 + t * 0.12) + 0.013 * Math.sin(x * 13.5 + 2 - t * 0.17) + 0.004 * Math.sin(x * 25 + t * 0.3)
  return tide(t - late) + lobes * calm
}

export function beach(canvas: HTMLCanvasElement, water: NonNullable<ReturnType<typeof sea>>, parts: HTMLElement[]) {
  const root = document.documentElement
  const edge = new Float32Array(EDGE)
  const mark = new Float32Array(EDGE)
  for (let i = 0; i < EDGE; i++) { const x = i / (EDGE - 1); mark[i] = 0.6 + 0.02 * Math.sin(x * 17 + 1) + 0.008 * Math.sin(x * 34) }

  // Where the sea has to end up, measured before it takes over the whole window.
  const rest = canvas.getBoundingClientRect()
  const from = { x: rest.x + scrollX, y: rest.y + scrollY, w: rest.width, h: rest.height }
  const start = { eye: 5, horizon: 1.5, first: 0.46 }
  let t = 0
  let rate = 1
  let pace = 1 // what the rate is on its way to, so that hurrying does not jolt either
  let frames = 0
  let real = 0
  let rising: Animation[] | null = null

  canvas.classList.add('whole')
  root.dataset.intro = 'playing'
  const hurry = () => { pace = 10; rising?.forEach((a) => a.updatePlaybackRate(6)) }
  const calls = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
  for (const name of calls) addEventListener(name, hurry, { passive: true })
  const moved = () => { t = END }
  addEventListener('resize', moved)

  function finish() {
    for (const name of calls) removeEventListener(name, hurry)
    removeEventListener('resize', moved)
    if (!rising) uncover()
    canvas.classList.remove('whole')
    delete root.dataset.intro
    return null
  }

  /** Lets the page come up through the water, from the bottom of the window to the top as the water draws back. */
  function uncover() {
    rising = parts.map((part) => {
      const r = part.getBoundingClientRect()
      const high = clamp(1 - (r.y + Math.min(r.height, innerHeight - r.y) / 2) / innerHeight)
      return part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1700, delay: high * 1000, fill: 'backwards', easing: 'cubic-bezier(0.4, 0, 0.3, 1)' })
    })
    if (pace > 1) rising.forEach((a) => a.updatePlaybackRate(6))
    root.dataset.intro = 'leaving'
  }

  water.play((passed) => {
    rate += (pace - rate) * Math.min(1, passed * 7)
    t += passed * rate
    real += passed
    // A computer that cannot keep up goes straight to the page.
    if (++frames === 12 && real > 0.8) t = END
    if (t >= END) return finish()

    const rise = glide(COVERED - 0.6, SETTLED, t)
    const wide = canvas.clientWidth
    const tall = canvas.clientHeight
    const box = { x: mix(0, from.x - scrollX, rise), y: mix(0, from.y - scrollY, rise), w: mix(wide, from.w, rise), h: mix(tall, from.h, rise) }
    for (let i = 0; i < EDGE; i++) {
      edge[i] = edgeAt(i / (EDGE - 1), t)
      mark[i] = Math.max(edge[i], mark[i] - passed * rate * 0.004)
    }
    if (!rising && t > COVERED + 0.75) uncover()
    return {
      box,
      eye: mix(start.eye, water.rest.eye, rise),
      horizon: mix(start.horizon, water.rest.horizon, rise),
      first: mix(start.first, water.rest.first, rise),
      sea: rise,
      calm: mix(clamp((t - COVERED) / (END - COVERED)), smooth(COVERED, END, t), 0.35),
      edge,
      mark,
      rail: smooth(COVERED + 0.2, COVERED + 1.9, t),
      right: from.x - scrollX + from.w,
      shore: 0.46,
      beat: -Math.PI / 2 + ((t - FIRST) / (SECOND - FIRST)) * Math.PI * 2,
      surge: smooth(SECOND, SECOND + 1.3, t) * (1 - smooth(COVERED - 0.3, COVERED + 1.7, t)),
      show: smooth(0, 1, t),
      sand: t < COVERED ? 1 : 0,
      trail: t < COVERED ? 1 : 0,
    }
  })
}
