/**
 * The mouse pointer is a drop of water. It stretches as it moves and wobbles when it stops, opens into a bubble
 * over anything you can press, and thins to a line over text. The middle of it is always exactly where the mouse is.
 */
const HALF = 72
const still = matchMedia('(prefers-reduced-motion: reduce)')

type Kind = 'drop' | 'bubble' | 'grab' | 'held' | 'text' | 'off'
/** Half the width, half the height, how hollow it is and how solid the ink is. */
const SHAPES: Record<Kind, [number, number, number, number]> = {
  drop: [6, 6, 0, 1],
  bubble: [17, 17, 1, 1],
  grab: [26, 26, 1, 1],
  held: [15, 15, 1, 1],
  text: [1.25, 11, 0, 1],
  off: [4, 4, 0, 0.45],
}

/** The height of the line of text at this point, or 0 when there is none. */
function lineAt(target: Element, x: number, y: number) {
  for (const node of target.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const r of range.getClientRects()) if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top && y <= r.bottom) return parseFloat(getComputedStyle(target).fontSize)
  }
  return 0
}

export function drop() {
  const root = document.documentElement
  const canvas = document.createElement('canvas')
  canvas.className = 'drop'
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  document.body.append(canvas)

  let ink = '#fff'
  let ground = '#000'
  let x = 0
  let y = 0
  let moved = 0
  let shown = false
  let pressed = false
  let selecting = false
  let kind: Kind = 'drop'
  let goal = [...SHAPES.drop]
  let shape = [...SHAPES.drop]
  let pace = [0, 0, 0, 0]
  // The stretch, kept as twice the angle, so that left to right and right to left are the same shape.
  let pull = [0, 0]
  let bend = [0, 0]
  let bendPace = [0, 0]
  let ring = 1
  let frame = 0
  let previous = 0
  let owed = 0

  function look(target: Element | null) {
    let next: Kind = 'drop'
    let tall = 0
    if (selecting) next = 'text'
    else if (target instanceof HTMLCanvasElement) next = target.style.cursor === 'grabbing' ? 'held' : target.style.cursor === 'grab' ? 'grab' : 'drop'
    else if (target) {
      const control = target.closest('a, button')
      if (control instanceof HTMLButtonElement && control.disabled) next = 'off'
      else if (control) next = 'bubble'
      else if ((tall = lineAt(target, x, y))) next = 'text'
    }
    if (selecting) tall = goal[1] / 0.62
    kind = next
    goal = [...SHAPES[next]]
    if (next === 'text') goal[1] = Math.min(44, Math.max(10, tall * 0.62))
    if (pressed && (next === 'drop' || next === 'bubble')) { goal[0] *= 0.7; goal[1] *= 0.7 }
  }

  function paint() {
    const ratio = Math.min(3, devicePixelRatio || 1)
    const size = Math.round(HALF * 2 * ratio)
    if (canvas.width !== size) canvas.width = canvas.height = size
    const c = ctx!
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, HALF * 2, HALF * 2)
    if (!shown) return
    c.translate(HALF, HALF)
    if (ring < 1) {
      c.globalAlpha = (1 - ring) ** 2
      c.strokeStyle = ink
      c.lineWidth = 1.5
      c.beginPath()
      c.arc(0, 0, 8 + 40 * (1 - (1 - ring) ** 2), 0, Math.PI * 2)
      c.stroke()
    }
    const [w, h, hollow, solid] = shape
    const amount = Math.min(0.6, Math.hypot(bend[0], bend[1]))
    const angle = Math.atan2(bend[1], bend[0]) / 2
    c.rotate(angle)
    c.scale(1 + amount, 1 / (1 + amount))
    c.rotate(-angle)
    const a = Math.max(0.5, w)
    const b = Math.max(0.5, h)
    c.beginPath()
    c.roundRect(-a, -b, a * 2, b * 2, Math.min(a, b))
    // A rim in the page's own colour keeps it visible over pictures.
    const open = Math.min(1, Math.max(0, hollow))
    c.globalAlpha = (0.75 - open * 0.25) * solid
    c.strokeStyle = ground
    c.lineWidth = 4 - open
    c.stroke()
    c.globalAlpha = (1 - open) * solid
    c.fillStyle = ink
    c.fill()
    c.globalAlpha = open * solid
    c.strokeStyle = ink
    c.lineWidth = 1.5
    c.stroke()
    if (open > 0.01) {
      // The light on the bubble.
      c.beginPath()
      c.arc(0, 0, a * 0.7, Math.PI * 1.08, Math.PI * 1.42)
      c.lineCap = 'round'
      c.stroke()
    }
  }

  function step(dt: number) {
    for (let i = 0; i < 4; i++) {
      pace[i] += ((goal[i] - shape[i]) * 900 - pace[i] * 36) * dt
      shape[i] += pace[i] * dt
    }
    for (let i = 0; i < 2; i++) {
      bendPace[i] += ((pull[i] - bend[i]) * 700 - bendPace[i] * 15) * dt
      bend[i] += bendPace[i] * dt
      pull[i] *= Math.exp(-dt * 22)
    }
    ring = Math.min(1, ring + dt * 2.2)
  }

  function tick(now: number) {
    owed += Math.min(0.05, (now - previous) / 1000)
    previous = now
    while (owed > 1 / 240) { step(1 / 240); owed -= 1 / 240 }
    paint()
    const calm = ring >= 1 && goal.every((g, i) => Math.abs(g - shape[i]) < 0.02 && Math.abs(pace[i]) < 0.2)
      && [...pull, ...bend, ...bendPace.map((p) => p / 20)].every((v) => Math.abs(v) < 0.004)
    frame = calm || !shown ? 0 : requestAnimationFrame(tick)
  }
  function wake() {
    if (still.matches) { shape = [...goal]; bend = [0, 0]; ring = 1; paint(); return }
    if (frame) return
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function hide() {
    shown = pressed = selecting = false
    paint()
  }

  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return
    const dx = event.clientX - x
    const dy = event.clientY - y
    const seconds = Math.max(0.004, (event.timeStamp - moved) / 1000)
    x = event.clientX
    y = event.clientY
    moved = event.timeStamp
    canvas.style.transform = `translate(${x - HALF}px, ${y - HALF}px)`
    root.classList.add('wet-pointer')
    const before = shown
    // Over the scrollbar the browser shows its own arrow.
    // Over a video's own controls it shows one too.
    shown = x < root.clientWidth && y < root.clientHeight && !(event.target instanceof HTMLVideoElement && event.target.controls)
    look(event.target instanceof Element ? event.target : null)
    if (!before) { shape = [...goal]; pace = [0, 0, 0, 0] }
    else {
      const most = kind === 'text' ? 0 : kind === 'drop' ? 0.5 : 0.16
      const amount = Math.min(most, Math.hypot(dx, dy) / seconds / 3600)
      const twice = Math.atan2(dy, dx) * 2
      pull = [Math.cos(twice) * amount, Math.sin(twice) * amount]
    }
    wake()
  }, { passive: true })
  addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') { root.classList.remove('wet-pointer'); hide(); return }
    pressed = true
    selecting = kind === 'text' && event.button === 0
    if (kind !== 'text' && kind !== 'off') ring = 0
    look(event.target instanceof Element ? event.target : null)
    wake()
  }, { passive: true })
  const again = () => { if (shown) { look(document.elementFromPoint(x, y)); wake() } }
  addEventListener('pointerup', () => { pressed = selecting = false; again() })
  addEventListener('lostpointercapture', again)
  // A click can change what is under the drop: a button turns off, a picture opens.
  addEventListener('click', again)
  addEventListener('scroll', again, { passive: true, capture: true })
  addEventListener('pointercancel', hide)
  addEventListener('dragstart', hide)
  root.addEventListener('mouseleave', () => { if (!pressed) hide() })

  return {
    into(parent: HTMLElement) { parent.append(canvas); again() },
    theme() {
      const style = getComputedStyle(root)
      ink = style.getPropertyValue('--ink')
      ground = style.getPropertyValue('--ground')
      paint()
    },
  }
}
