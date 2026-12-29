import { Ripples, build } from './ripples'

/**
 * Touch a picture and it ripples as if it lay under shallow water. There is one canvas for the whole page.
 * It covers whichever picture is being touched and leaves once the water is calm again.
 */
const COLS = 120
const still = matchMedia('(prefers-reduced-motion: reduce)')

const VERTEX = `
out vec2 at;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; at = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`

const FRAGMENT = `
uniform sampler2D uPicture, uWater;
uniform vec2 uGrid, uCrop;
in vec2 at;
out vec4 color;
float height(vec2 p) {
  vec2 g = clamp(p * uGrid - .5, vec2(0.), uGrid - 1.01);
  ivec2 i = ivec2(g);
  vec2 f = g - vec2(i);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(texelFetch(uWater, i, 0).r, texelFetch(uWater, i + ivec2(1, 0), 0).r, f.x),
    mix(texelFetch(uWater, i + ivec2(0, 1), 0).r, texelFetch(uWater, i + ivec2(1, 1), 0).r, f.x), f.y);
}
void main() {
  vec2 e = 1.2 / uGrid;
  vec2 slope = vec2(height(at + vec2(e.x, 0.)) - height(at - vec2(e.x, 0.)), height(at + vec2(0., e.y)) - height(at - vec2(0., e.y)));
  vec2 shift = -slope * vec2(1., uGrid.x / uGrid.y) * .055;
  vec2 crop = vec2((1. - uCrop.x) * .5, 0.);
  vec3 c;
  // Water bends blue a little more than red.
  for (int k = 0; k < 3; k++) c[k] = texture(uPicture, crop + clamp(at + shift * (.97 + .03 * float(k)), 0., 1.) * uCrop)[k];
  float light = dot(slope, vec2(-.7, -.7));
  color = vec4(c + max(light, 0.) * .55 - max(-light, 0.) * .22, 1.);
}`

interface Pool { water: Ripples; canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; grid: WebGLUniformLocation; crop: WebGLUniformLocation }
let pool: Pool | null | undefined
type Still = HTMLImageElement | HTMLVideoElement
let current: Still | null = null
let frame = 0

function make(): Pool | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'wet'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
  const program = gl && build(gl, VERTEX, FRAGMENT)
  if (!gl || !program) return null
  gl.bindVertexArray(gl.createVertexArray())
  for (const [unit, name, filter] of [[0, 'uPicture', gl.LINEAR], [1, 'uWater', gl.NEAREST]] as const) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(gl.getUniformLocation(program, name), unit)
  }
  return { water: new Ripples(COLS, 68, 0.24, 0.972), canvas, gl, grid: gl.getUniformLocation(program, 'uGrid')!, crop: gl.getUniformLocation(program, 'uCrop')! }
}

function dry() {
  cancelAnimationFrame(frame)
  frame = 0
  pool?.canvas.remove()
  pool?.water.clear()
  current = null
}

const size = (image: Still) => image instanceof HTMLVideoElement
  ? [image.readyState > 1 ? image.videoWidth : 0, image.videoHeight]
  : [image.complete ? image.naturalWidth : 0, image.naturalHeight]

function cover(image: Still) {
  if (pool === undefined) pool = make()
  const [wide, high] = size(image)
  if (!pool || !wide) return false
  if (current === image) return true
  dry()
  const { canvas, gl, water } = pool
  const ratio = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.round(image.clientWidth * ratio)
  canvas.height = Math.round(image.clientHeight * ratio)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.activeTexture(gl.TEXTURE0)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  // The same cut the stylesheet makes: fill the frame, keep the top.
  const box = image.clientWidth / image.clientHeight
  const own = wide / high
  gl.uniform2f(pool.crop, Math.min(1, box / own), Math.min(1, own / box))
  gl.uniform2f(pool.grid, water.cols, water.rows)
  current = image
  return true
}

function tick() {
  if (!pool || !current) return
  const { water, gl, canvas } = pool
  if (current instanceof HTMLVideoElement) {
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, current)
  }
  water.step()
  const most = water.step()
  gl.activeTexture(gl.TEXTURE1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, water.cols, water.rows, 0, gl.RED, gl.FLOAT, water.height)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  if (!canvas.isConnected) current.after(canvas)
  if (most < 0.004 || !current.isConnected) dry()
  else frame = requestAnimationFrame(tick)
}

function poke(image: Still, event: PointerEvent, radius: number, force: number) {
  if (still.matches || !cover(image) || !pool) return
  const box = image.getBoundingClientRect()
  pool.water.poke(((event.clientX - box.left) / box.width) * pool.water.cols, ((event.clientY - box.top) / box.height) * pool.water.rows, radius, force)
  if (!frame) frame = requestAnimationFrame(tick)
}

/** `frame` is the picture's parent. It must be positioned, because the water is laid over it. */
export function wet(holder: HTMLElement, image: Still) {
  let last = { x: 0, y: 0 }
  holder.addEventListener('pointerenter', (event) => { last = { x: event.clientX, y: event.clientY } })
  holder.addEventListener('pointermove', (event) => {
    const moved = Math.hypot(event.clientX - last.x, event.clientY - last.y)
    last = { x: event.clientX, y: event.clientY }
    if (event.pointerType === 'mouse') poke(image, event, 3.2, Math.min(0.12, moved * 0.008))
  })
  holder.addEventListener('pointerdown', (event) => { poke(image, event, 4.5, 0.45) })
}
addEventListener('resize', dry)
