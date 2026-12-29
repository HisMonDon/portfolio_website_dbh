/** The line beside each heading is a water surface seen from the side. Cross it and it ripples. */
const GAP = 5
const still = matchMedia('(prefers-reduced-motion: reduce)')

export function waterline(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let height = new Float32Array(0)
  let speed = new Float32Array(0)
  let frame = 0
  let w = 0
  let h = 0

  function draw() {
    ctx.clearRect(0, 0, w + 1, h + 1) // past the edge, which can fall partway through a pixel
    ctx.strokeStyle = getComputedStyle(canvas).color
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 0; i < height.length; i++) {
      const y = Math.floor(h / 2) + 0.5 + height[i]
      if (i) ctx.lineTo(i * GAP, y)
      else ctx.moveTo(0, y)
    }
    ctx.stroke()
  }

  function tick() {
    let most = 0
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < height.length; i++) {
        const l = height[Math.max(0, i - 1)]
        const r = height[Math.min(height.length - 1, i + 1)]
        speed[i] = (speed[i] + (l + r - 2 * height[i]) * 0.32 - height[i] * 0.004) * 0.988
      }
      for (let i = 0; i < height.length; i++) {
        height[i] += speed[i]
        most = Math.max(most, Math.abs(height[i]), Math.abs(speed[i]))
      }
    }
    if (most < 0.03) { height.fill(0); speed.fill(0) }
    draw()
    frame = most < 0.03 ? 0 : requestAnimationFrame(tick)
  }

  function poke(x: number, force: number) {
    if (still.matches) return
    const middle = x / GAP
    // Water pushed down in the middle comes up on both sides, so the line returns to where it was.
    for (let i = Math.max(0, Math.floor(middle - 9)); i < Math.min(height.length, middle + 10); i++) {
      const d = ((i - middle) ** 2) / 8
      speed[i] += force * (1 - 2 * d) * Math.exp(-d)
    }
    if (!frame) frame = requestAnimationFrame(tick)
  }

  new ResizeObserver(() => {
    const ratio = devicePixelRatio || 1
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.scale(ratio, ratio)
    height = new Float32Array(Math.ceil(w / GAP) + 1)
    speed = new Float32Array(height.length)
    draw()
  }).observe(canvas)

  let last = 0
  canvas.addEventListener('pointerenter', (event) => { last = event.offsetY })
  canvas.addEventListener('pointermove', (event) => {
    const y = event.offsetY
    if ((last - h / 2) * (y - h / 2) <= 0 && last !== y) poke(event.offsetX, Math.max(-3.5, Math.min(3.5, (y - last) * 0.5)))
    last = y
  })
  // The first time a heading comes into view, something lands on its line.
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    seen.disconnect()
    setTimeout(() => poke(60, 3), 250)
  }, { rootMargin: '0px 0px -12% 0px' })
  seen.observe(canvas)
  return draw
}
