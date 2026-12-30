/**
 * The menu's marker, floating in a thin tube of water. The first section is at the surface and the others are
 * further down, so scrolling the page dunks the ball. It pushes the water up by its own volume as it goes under.
 */
const WIDTH = 24
const TUBE = 9 // the radius of the tube
const BALL = 5.5
const MOUTH = 21 // how far the tube stands above the water
const FOOT = 23 // and how far it goes below the last section
const TILT = 0.26 // the tube is seen a little from above, so its circles are ellipses
const FLOATING = 0.56 // of the ball is under water when it is left alone, as in the block
const RISE = ((4 / 3) * BALL ** 3) / (TUBE - 1) ** 2 // how far the whole ball lifts the water
const PULL = 60
const STEP = 1 / 240
const still = matchMedia('(prefers-reduced-motion: reduce)')

interface Bubble { x: number; y: number; r: number; sway: number }

/** Share of a sphere that is under water, from the volume of its cap. */
function under(depth: number) {
  const h = Math.max(0, Math.min(2 * BALL, depth))
  return (h * h * (3 * BALL - h)) / (4 * BALL ** 3)
}

export function tube(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const middle = WIDTH / 2
  let height = 0
  let top = 0 // where the canvas begins, measured in the menu
  let surface = 0 // where the ball floats, and everything below is measured in the canvas
  let target = 0
  let y = 0
  let speed = 0
  let lift = 0 // the water bobbing up and down
  let lifting = 0
  let slosh = 0 // and from side to side
  let sloshing = 0
  let wet = FLOATING
  let bubbles: Bubble[] = []
  let trail = 0
  let frame = 0
  let last = 0
  let spare = 0

  const level = () => surface - BALL * 0.08 - RISE * (wet - FLOATING) + lift

  function draw() {
    const light = document.documentElement.dataset.theme === 'light'
    const css = getComputedStyle(canvas)
    const glass = css.color
    const ball = css.getPropertyValue('--ball')
    const water = level()
    const foot = height - 1 - TUBE
    const inner = TUBE - 1
    const left = water + slosh
    const right = water - slosh
    const lean = Math.atan2(right - left, inner * 2)
    ctx.clearRect(0, 0, WIDTH + 1, height + 1)

    /** The water in front of the ball, from the near edge of its surface down to the round end of the tube. */
    const body = () => {
      ctx.beginPath()
      ctx.ellipse(middle, water, inner, inner * TILT, lean, Math.PI, 0, true)
      ctx.lineTo(middle + inner, foot)
      ctx.arc(middle, foot, inner, 0, Math.PI)
      ctx.closePath()
    }
    const deep = ctx.createLinearGradient(0, water, 0, height)
    deep.addColorStop(0, light ? '#8fc6d4' : '#2f7488')
    deep.addColorStop(1, light ? '#5fa5b8' : '#17414f')
    body()
    ctx.globalAlpha = 0.45 // clear enough that the glass is seen before the water
    ctx.fillStyle = deep
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(middle, water, inner, inner * TILT, lean, 0, Math.PI * 2)
    ctx.globalAlpha = 0.7
    ctx.fillStyle = light ? '#a3d3df' : '#5f9aab'
    ctx.fill()
    ctx.globalAlpha = 1

    ctx.beginPath()
    ctx.arc(middle, y, BALL, 0, Math.PI * 2)
    ctx.fillStyle = ball
    ctx.fill()
    const shine = ctx.createRadialGradient(middle - 1.8, y - 2.4, 0, middle - 1.8, y - 2.4, BALL * 1.7)
    shine.addColorStop(0, 'rgb(255 255 255 / 0.5)')
    shine.addColorStop(0.35, 'rgb(255 255 255 / 0.06)')
    shine.addColorStop(1, 'rgb(40 0 10 / 0.38)')
    ctx.fillStyle = shine
    ctx.fill()

    // Whatever is under water is seen through it.
    body()
    ctx.save()
    ctx.clip()
    ctx.globalAlpha = light ? 0.05 : 0.08
    ctx.fillStyle = deep
    ctx.fillRect(0, 0, WIDTH, height)
    ctx.globalAlpha = 1
    ctx.strokeStyle = light ? 'rgb(70 140 160 / 0.7)' : 'rgb(214 240 247 / 0.6)'
    ctx.lineWidth = 0.8
    for (const b of bubbles) {
      ctx.beginPath()
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
      ctx.stroke()
    }
    // The tube is round, so its sides are darker than its middle.
    const round = ctx.createLinearGradient(middle - inner, 0, middle + inner, 0)
    const side = light ? '20 80 100' : '4 20 28'
    round.addColorStop(0, `rgb(${side} / 0.18)`)
    round.addColorStop(0.35, `rgb(${side} / 0)`)
    round.addColorStop(0.65, `rgb(${side} / 0)`)
    round.addColorStop(1, `rgb(${side} / 0.24)`)
    ctx.fillStyle = round
    ctx.fillRect(0, 0, WIDTH, height)
    ctx.restore()

    ctx.strokeStyle = glass
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.6
    const rim = TUBE * TILT + 1
    ctx.beginPath()
    ctx.moveTo(middle - TUBE, rim)
    ctx.lineTo(middle - TUBE, foot)
    ctx.arc(middle, foot, TUBE, Math.PI, 0, true)
    ctx.lineTo(middle + TUBE, rim)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(middle, rim, TUBE, TUBE * TILT, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = light ? 0.75 : 0.3
    ctx.strokeStyle = '#fff'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(middle - TUBE + 3, rim + 7)
    ctx.lineTo(middle - TUBE + 3, foot)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  function step() {
    // Near the surface nothing holds the ball down, so it bobs. Anywhere else the water slows it.
    const free = target === surface && Math.abs(y - surface) < 14
    const pull = y < surface - 1 ? PULL * 3.4 : PULL // out of the water it is heavy again
    speed += (pull * (target - y) - (free ? 3.4 : 10.8) * speed) * STEP
    y += speed * STEP
    const floor = height - 2 - BALL
    if (y > floor) { y = floor; speed *= -0.3 }

    const before = wet
    wet = under(y + BALL - (surface - BALL * 0.08 + lift))
    const change = wet - before
    lifting += (-320 * lift - 7 * lifting) * STEP - change * 26
    lift += lifting * STEP
    sloshing += (-420 * slosh - 5 * sloshing) * STEP + change * 34
    slosh += sloshing * STEP

    // Air goes down with the ball and comes back up without it.
    if (wet > 0.9 && speed > 45) trail += speed * STEP
    if (trail > 15 && bubbles.length < 14) {
      trail = 0
      bubbles.push({ x: middle + (Math.random() - 0.5) * 9, y: y - BALL, r: 0.7 + Math.random() * 0.9, sway: Math.random() * 6 })
    }
    const water = level()
    bubbles = bubbles.filter((b) => {
      b.y -= (26 + b.r * 22) * STEP
      b.sway += 7 * STEP
      b.x = Math.max(middle - 6, Math.min(middle + 6, b.x + Math.cos(b.sway) * 5 * STEP))
      if (b.y - b.r > water) return true
      lifting -= b.r * 5
      return false
    })
  }

  function tick(now: number) {
    spare = Math.min(0.05, spare + (now - last) / 1000)
    last = now
    for (; spare >= STEP; spare -= STEP) step()
    const moving = bubbles.length > 0 || Math.max(Math.abs(target - y), Math.abs(lift), Math.abs(slosh)) > 0.05 || Math.max(Math.abs(speed), Math.abs(lifting), Math.abs(sloshing)) > 0.6
    if (!moving) settle()
    draw()
    frame = moving ? requestAnimationFrame(tick) : 0
  }

  function settle() {
    y = target
    speed = lift = lifting = slosh = sloshing = trail = 0
    bubbles = []
    wet = target === surface ? FLOATING : 1
  }

  return {
    draw,
    /** Fits the tube to the menu. Both are the middles of links, measured in the menu. */
    fit(first: number, end: number) {
      const tall = Math.round(MOUTH + end - first + FOOT)
      const ratio = devicePixelRatio || 1
      top = Math.round(first - MOUTH)
      surface = first - top
      canvas.style.top = `${top}px`
      if (tall === height && canvas.width === Math.round(WIDTH * ratio)) return
      height = tall
      canvas.style.height = `${height}px`
      canvas.width = Math.round(WIDTH * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      y = 0 // so that the next move is a jump
    },
    /** Sends the ball to a link, given the middle of it. */
    to(place: number) {
      const next = place - top
      if (y && next === target) return
      target = next
      if (!y || still.matches) {
        settle()
        draw()
      } else if (!frame) {
        last = performance.now()
        spare = 0
        frame = requestAnimationFrame(tick)
      }
    },
  }
}
