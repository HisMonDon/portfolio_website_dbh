import { Ripples, build } from './ripples'

/**
 * A sea made of dots. The swell gathers them into crests the way real water does, and anything that touches
 * the surface sends rings through them. In the world, x runs across and z runs away from you.
 */
const COLS = 160
const ROWS = 80
const WIDE = 32 // x from -16 to 16
const DEEP = 16 // z from 1 to 17
const LENS = 1.6
const EYE = 1.5
const HORIZON = 0.74

const VERTEX = `
layout(location = 0) in vec3 seed;
uniform float uTime, uAspect, uDots, uDay;
uniform sampler2D uWater;
out float glow;
out float seen;

float height(vec2 p) {
  vec2 g = clamp(vec2((p.x / ${WIDE}. + .5) * ${COLS}., (p.y - 1.) / ${DEEP}. * ${ROWS}.) - .5, vec2(0.), vec2(${COLS}. - 1.01, ${ROWS}. - 1.01));
  ivec2 i = ivec2(g);
  vec2 f = g - vec2(i);
  return mix(
    mix(texelFetch(uWater, i, 0).r, texelFetch(uWater, i + ivec2(1, 0), 0).r, f.x),
    mix(texelFetch(uWater, i + ivec2(0, 1), 0).r, texelFetch(uWater, i + ivec2(1, 1), 0).r, f.x), f.y);
}

// One train of waves. Water moves in circles, which is what bunches the dots at the crests.
vec3 swell(vec2 p, vec2 way, float tall, float number, float pace) {
  float a = dot(p, way) * number - uTime * pace;
  return vec3(way.x * cos(a), sin(a), way.y * cos(a)) * tall;
}

void main() {
  float down = mix(.16, 1.8, pow(seed.y, 1.25));
  float z = ${(LENS * EYE).toFixed(2)} / down;
  vec2 p = vec2((seed.x * 2. - 1.) * uAspect * 1.12 * z / ${LENS}, z);
  vec3 w = swell(p, normalize(vec2(.55, -.83)), .19, 1.15, .9)
         + swell(p, normalize(vec2(-.35, -.93)), .11, 2.05, 1.25)
         + swell(p, normalize(vec2(.95, -.3)), .065, 3.3, 1.5)
         + swell(p, normalize(vec2(-.8, -.6)), .035, 5.9, 2.1);
  float ring = height(p + w.xz);
  vec3 at = vec3(p.x + w.x, w.y + ring, p.y + w.z);
  at.z = max(at.z, .7);
  gl_Position = vec4(at.x * ${LENS} / at.z / uAspect, ${HORIZON} - (${EYE} - at.y) * ${LENS} / at.z, 0., 1.);
  float crest = clamp(w.y * 2.1 + .42 + ring * 3.5, 0., 1.);
  glow = crest * (.65 + .35 * seed.z);
  float far = smoothstep(.16, .34, down);
  seen = far * mix(mix(.34, .2, uDay), 1., crest) * (.5 + .5 * seed.z);
  gl_PointSize = uDots * clamp(3.4 / at.z, 1., 2.4) * mix(.75, 1.25, seed.z);
  if (seed.z > .985) { gl_PointSize *= 1.9; seen = max(seen, far * .75); } // a few drops nearer the light
}`

const FRAGMENT = `
uniform float uDay;
in float glow;
in float seen;
out vec4 color;
void main() {
  float r = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .3, r) * seen;
  vec3 night = mix(vec3(.16, .5, .68), vec3(.8, .96, 1.), glow * glow);
  vec3 day = mix(vec3(.36, .62, .7), vec3(.0, .28, .4), glow);
  color = vec4(mix(night, day, uDay) * a, a);
}`

export function sea(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  const program = gl && build(gl, VERTEX, FRAGMENT)
  if (!gl || !program) return null

  const count = innerWidth < 821 ? 12000 : 34000
  const seeds = new Float32Array(count * 3)
  // Spread evenly by golden ratios, then shaken enough that no rows show.
  for (let i = 0; i < count; i++) seeds.set([(i * 0.7548776662466927 + Math.random() * 0.012) % 1, (i * 0.5698402909980532 + Math.random() * 0.012) % 1, Math.random()], i * 3)
  gl.bindVertexArray(gl.createVertexArray())
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = { time: at('uTime'), aspect: at('uAspect'), dots: at('uDots'), day: at('uDay') }

  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const water = new Ripples(COLS, ROWS, 0.2, 0.985)
  let time = 12
  let owed = 0
  let previous = 0
  let frame = 0
  let visible = false
  let day = 0
  let aspect = 1

  function draw() {
    if (!canvas.width) return
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R32F, COLS, ROWS, 0, gl!.RED, gl!.FLOAT, water.height)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.uniform1f(u.time, time)
    gl!.uniform1f(u.aspect, aspect)
    gl!.uniform1f(u.dots, (canvas.width / canvas.clientWidth) * 1.35)
    gl!.uniform1f(u.day, day)
    gl!.drawArrays(gl!.POINTS, 0, count)
  }

  function tick(now: number) {
    const passed = Math.min(0.05, (now - previous) / 1000)
    previous = now
    time += passed
    owed += passed
    while (owed >= 1 / 60) { water.step(); owed -= 1 / 60 }
    draw()
    frame = visible && !document.hidden && !still.matches ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !visible) return
    if (still.matches) { draw(); return }
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }

  new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio || 1)
    if (!canvas.clientWidth || !canvas.clientHeight) return
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    aspect = canvas.width / canvas.height
    draw()
  }).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }).observe(canvas)
  document.addEventListener('visibilitychange', wake)

  /** Touches the water at a place on the canvas, given from 0 to 1 across and down. */
  function touch(across: number, down: number, force: number) {
    const below = HORIZON - (1 - down * 2)
    if (below < 0.17 || still.matches) return
    const z = (LENS * EYE) / below
    const x = ((across * 2 - 1) * aspect * z) / LENS
    water.poke((x / WIDE + 0.5) * COLS, ((z - 1) / DEEP) * ROWS, 1.6 + z * 0.12, force)
  }

  let last = { x: 0, y: 0 }
  addEventListener('pointermove', (event) => {
    const moved = Math.hypot(event.clientX - last.x, event.clientY - last.y)
    last = { x: event.clientX, y: event.clientY }
    if (!visible) return
    const box = canvas.getBoundingClientRect()
    const across = (event.clientX - box.left) / box.width
    const down = (event.clientY - box.top) / box.height
    if (across > 0 && across < 1 && down > 0 && down < 1) touch(across, down, Math.min(0.1, moved * 0.004))
  }, { passive: true })

  return { touch, theme(light: boolean) { day = light ? 1 : 0; draw() } }
}
