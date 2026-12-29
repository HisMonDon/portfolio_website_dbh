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
/** How many places across the screen the edge of the water is worked out at. */
export const EDGE = 64

/** One moment of the intro: where the camera is, how far up the sand the water has come and how much of a sea it is yet. */
export interface Shot {
  /** The part of the canvas the picture fills, in pixels. */
  box: { x: number; y: number; w: number; h: number }
  eye: number
  horizon: number
  /** How far below the horizon the furthest dots are. */
  first: number
  /** 0 is a beach, 1 is the sea at the top of the page. */
  sea: number
  /** 0 is full of foam and dots, 1 is as calm as the page. */
  calm: number
  /** Where the water ends and the furthest it has been, from 0 at the top of the box to 1 at the bottom. */
  edge: Float32Array
  mark: Float32Array
  shore: number
  beat: number
  surge: number
  show: number
  /** How much of the rail is there. The dots leave the part of the window it needs. */
  rail: number
  /** The right edge of the sea at rest, in pixels. */
  right: number
  sand: number
  trail: number
}

const VERTEX = `
layout(location = 0) in vec3 seed;
uniform float uTime, uAspect, uDots, uDay;
uniform sampler2D uWater;
uniform vec4 uBox;
uniform vec3 uView; // the eye, the horizon and the first row of dots
uniform vec4 uBeach; // the shore, the beat of the waves, the surge and the light
uniform vec3 uGrain; // whether these dots are sand, the dry sand and what the water leaves behind
uniform vec2 uRail; // where the rail begins and how much of it is there
uniform float uCalm; // how far the foam and the crowd have gone, which takes longer than the view does
uniform float uSea, uMask, uCrowd; // the crowd is how many dots the sea keeps once the intro is over
uniform float uEdge[${EDGE}], uMark[${EDGE}];
out float glow;
out float seen;
out float sand;
out float soft;
out float wide; // how wide the dot is, when it is drawn with a soft edge

// Dots this small jump from pixel to pixel as they move. A little room around each lets its edge fall between them.
void soften(float much) {
  wide = 0.;
  if (much <= 0.) return;
  wide = gl_PointSize * 1.12;
  gl_PointSize = mix(gl_PointSize, wide + 1.6, much);
}
vec2 lean(vec2 p) { float a = fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) * 6.2832; return vec2(cos(a), sin(a)); }
float noise(vec2 p) {
  p = mat2(.8, .6, -.6, .8) * p;
  vec2 i = floor(p), f = fract(p), g = f * f * f * (f * (f * 6. - 15.) + 10.);
  float n = mix(
    mix(dot(lean(i), f), dot(lean(i + vec2(1., 0.)), f - vec2(1., 0.)), g.x),
    mix(dot(lean(i + vec2(0., 1.)), f - vec2(0., 1.)), dot(lean(i + 1.), f - 1.), g.x), g.y);
  return clamp(n * .8 + .5, 0., 1.);
}
// The net of white that broken waves leave on the water.
float net(vec2 p) {
  p += vec2(noise(p * .7), noise(p * .7 + 9.)) * 1.3;
  float a = 1. - abs(noise(p) * 2. - 1.), b = 1. - abs(noise(p * 2.3 + 5.) * 2. - 1.);
  return pow(a, 7.) + pow(b, 9.) * .55;
}
// These take x from -1 to 1 across the screen.
float edge(float x) { float g = clamp(x * .5 + .5, 0., .9999) * ${EDGE - 1}.; int i = int(g); return mix(uEdge[i], uEdge[i + 1], fract(g)); }
float mark(float x) { float g = clamp(x * .5 + .5, 0., .9999) * ${EDGE - 1}.; int i = int(g); return mix(uMark[i], uMark[i + 1], fract(g)); }

void grain() {
  vec2 at = vec2(seed.x * 2. - 1., 1. - seed.y * 2.);
  float v = seed.y;
  float past = v - edge(at.x);
  float high = mark(at.x);
  float wet = smoothstep(high + .012, high - .02, v);
  // Low mounds with the small ridges the wind leaves.
  vec2 land = vec2(at.x * uAspect, v * 2.6);
  float mounds = noise(land * 1.7);
  float dunes = mounds * .55 + noise(land * 5.) * .25 + (.5 + .5 * sin(v * v * 70. + land.x * 5. + mounds * 16.)) * .24;
  float line = exp(-pow((v - high + .01 * noise(vec2(at.x * 30., 1.))) / .007, 2.));
  float dry = mix(smoothstep(.25, .85, dunes) * (.3 + .7 * seed.z) + .13 * seed.z, .14 + .16 * seed.z, wet);
  seen = smoothstep(0., .006, past) * uBeach.w * ((dry + line * .55) * uGrain.y + exp(-max(past, 0.) * 11.) * .5 * seed.z * uGrain.z);
  glow = line * .8 + seed.z * .3;
  sand = 1. - wet * .55;
  gl_Position = vec4(at * uBox.xy + uBox.zw, 0., 1.);
  gl_PointSize = uDots * mix(.95, 1.7, v) * mix(.7, 1.2, seed.z);
  soft = 1.;
  soften(1.);
}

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
  if (uGrain.x > .5) { grain(); return; }
  sand = 0.;
  float across = (seed.x * 2. - 1.) * 1.12;
  float row = seed.y;
  float reach = 1.8;
  if (uSea < 1.) {
    // On the beach some of the dots gather into foam where the water ends.
    float stray = fract(seed.z * 91.3);
    row = mix(mix(row, 1. - stray * stray * .09, step(.84, fract(seed.z * 13.7))), row, uSea);
    reach = uView.y - 1. + 2. * edge(across);
  }
  float down = mix(uView.z, reach, pow(row, 1.25));
  float z = ${LENS} * uView.x / down;
  vec2 p = vec2(across * uAspect * z / ${LENS}, z);
  vec3 w = swell(p, normalize(vec2(.55, -.83)), .19, 1.15, .9)
         + swell(p, normalize(vec2(-.35, -.93)), .11, 2.05, 1.25)
         + swell(p, normalize(vec2(.95, -.3)), .065, 3.3, 1.5)
         + swell(p, normalize(vec2(-.8, -.6)), .035, 5.9, 2.1);
  float foam = 0.;
  if (uSea < 1.) {
    // Breakers: straight lines of waves that grow, bunch up and break as they reach the shore.
    float out_ = z - ${LENS} * uView.x / (uView.y - 1. + 2. * uBeach.x);
    float a = -(out_ * 2.1 + uBeach.y + .55 * sin(p.x * .42 + 1.) + .3 * sin(p.x * 1.15 + 2.));
    float form = smoothstep(-.6, 1.6, out_ + (noise(vec2(p.x * .9, 4.)) - .5) * 2.4);
    float tall = .36 * form * exp(-max(out_, 0.) * .09);
    float behind = reach - down;
    float lace = net(vec2(p.x * 1.5, behind * 5.5 + uBeach.y * .12));
    float patches = noise(vec2(p.x * 1.1 + 3., behind * 2.));
    float top = .5 + .5 * sin(a);
    foam = pow(top, 5.) * smoothstep(6., .4, out_) * form * (.45 + .6 * noise(p * vec2(2.2, 5.)))
         + smoothstep(.13, 0., behind) * (.55 + .5 * patches)
         + lace * (1. - form * .8) * smoothstep(.15, .6, patches + uBeach.z * .5) * mix(.8, 1.1, uBeach.z);
    vec3 breaker = vec3(0., sin(a), -cos(a) * (.35 + .5 * fract(seed.z * 37.7))) * tall;
    breaker.y += uBeach.z * .34 * exp(-pow((behind - .3) / .24, 2.));
    w = mix(breaker, w, uSea);
  }
  float ring = height(p + w.xz) * uSea;
  vec3 at = vec3(p.x + w.x, w.y + ring, p.y + w.z);
  at.z = max(at.z, .7);
  gl_Position = vec4(at.x * ${LENS} / at.z / uAspect, uView.y - (uView.x - at.y) * ${LENS} / at.z, 0., 1.);
  float crest = clamp(w.y * 2.1 + .42 + ring * 3.5, 0., 1.);
  glow = crest * (.65 + .35 * seed.z);
  float far = smoothstep(.16, .34, down);
  seen = far * mix(mix(.34, .2, uDay), 1., crest) * (.5 + .5 * seed.z);
  gl_PointSize = uDots * clamp(3.4 / at.z, 1., 2.4) * mix(.75, 1.25, seed.z);
  if (seed.z > .985) { gl_PointSize *= 1.9; seen = max(seen, far * .75); } // a few drops nearer the light
  if (uSea < 1.) {
    foam = clamp(foam, 0., 1.);
    glow = mix(clamp(.2 + w.y * 1.1 + foam, 0., 1.), glow, uCalm);
    seen = mix(mix(.26, 1., clamp(foam + w.y * .8, 0., 1.)) * (.4 + .6 * seed.z), seen, uCalm);
    gl_PointSize *= mix(1. + foam * .5, 1., uCalm);
  }
  soft = uSea < 1. ? 1. - uCalm : 0.;
  soften(soft);
  if (float(gl_VertexID) >= uCrowd) {
    // Each one goes in its own time, so the water thins out instead of dimming. Many go early and few go late,
    // which looks even, because the eye judges how much of the light has gone and not how many dots.
    float turn = (1. - log(1. + 2.4 * fract(float(gl_VertexID) * .6180339)) / 1.2238) * .66;
    seen *= 1. - smoothstep(turn, turn + .34, uCalm);
  }
  // The page fades the bottom of the sea out and stops it at the rail. This does the same until the page can.
  float fade = clamp((gl_Position.y + 1.) / .8, 0., 1.);
  seen *= mix(1., fade, uMask) * uBeach.w;
  gl_Position.xy = gl_Position.xy * uBox.xy + uBox.zw;
  if (gl_Position.x > uRail.x) seen *= 1. - uRail.y;
}`

const FRAGMENT = `
uniform float uDay;
in float glow;
in float seen;
in float sand;
in float soft;
in float wide;
out vec4 color;
void main() {
  float r = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .3, r);
  if (soft > 0.) {
    float across = mix(wide / 1.12, wide + 1.6, soft);
    a = mix(a, clamp((wide * .5 - r * across) / 1.1 + .5, 0., 1.) * min(1., wide * .8), soft);
  }
  a *= seen;
  vec3 night = mix(vec3(.16, .5, .68), vec3(.8, .96, 1.), glow * glow);
  vec3 day = mix(vec3(.36, .62, .7), vec3(.0, .28, .4), glow);
  vec3 grain = mix(mix(vec3(.6, .52, .42), vec3(.98, .95, .9), glow), mix(vec3(.72, .58, .4), vec3(.5, .4, .3), glow), uDay);
  color = vec4(mix(mix(night, day, uDay), grain, sand) * a, a);
}`

export function sea(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  const program = gl && build(gl, VERTEX, FRAGMENT)
  if (!gl || !program) return null

  const count = innerWidth < 821 ? 12000 : 34000
  // The intro fills the whole window, so it brings a crowd that leaves again when the sea settles.
  const crowd = document.documentElement.dataset.intro ? Math.round(count * 3.4) : count
  const seeds = new Float32Array(crowd * 3)
  // Spread evenly by golden ratios, then shaken enough that no rows show.
  for (let i = 0; i < crowd; i++) seeds.set([(i * 0.7548776662466927 + Math.random() * 0.012) % 1, (i * 0.5698402909980532 + Math.random() * 0.012) % 1, Math.random()], i * 3)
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
  const u = { time: at('uTime'), aspect: at('uAspect'), dots: at('uDots'), day: at('uDay'), box: at('uBox'), view: at('uView'), beach: at('uBeach'), grain: at('uGrain'), sea: at('uSea'), calm: at('uCalm'), mask: at('uMask'), rail: at('uRail'), crowd: at('uCrowd'), edge: at('uEdge'), mark: at('uMark') }

  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const water = new Ripples(COLS, ROWS, 0.2, 0.985)
  let time = 12
  let owed = 0
  let previous = 0
  let frame = 0
  let visible = false
  let day = 0
  let aspect = 1
  let script: ((passed: number) => Shot | null) | null = null
  let shot: Shot | null = null

  function draw() {
    if (!canvas.width) return
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R32F, COLS, ROWS, 0, gl!.RED, gl!.FLOAT, water.height)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.uniform1f(u.time, time)
    gl!.uniform1f(u.aspect, aspect)
    gl!.uniform1f(u.dots, (canvas.width / canvas.clientWidth) * 1.35)
    gl!.uniform1f(u.day, day)
    if (shot) {
      const { box, eye, horizon, first } = shot
      const wide = canvas.clientWidth
      const tall = canvas.clientHeight
      gl!.uniform1f(u.aspect, box.w / box.h)
      gl!.uniform4f(u.box, box.w / wide, box.h / tall, (box.x * 2 + box.w) / wide - 1, 1 - (box.y * 2 + box.h) / tall)
      gl!.uniform3f(u.view, eye, horizon, first)
      gl!.uniform4f(u.beach, shot.shore, shot.beat, shot.surge, shot.show)
      gl!.uniform1f(u.sea, Math.min(0.9999, shot.sea))
      gl!.uniform1f(u.calm, shot.calm)
      gl!.uniform1f(u.mask, shot.sea)
      gl!.uniform2f(u.rail, (shot.right / wide) * 2 - 1, shot.rail)
      gl!.uniform1fv(u.edge, shot.edge)
      gl!.uniform1fv(u.mark, shot.mark)
      if (shot.sand + shot.trail > 0) {
        gl!.uniform3f(u.grain, 1, shot.sand, shot.trail)
        gl!.drawArrays(gl!.POINTS, 0, crowd)
      }
    } else {
      gl!.uniform4f(u.box, 1, 1, 0, 0)
      gl!.uniform3f(u.view, EYE, HORIZON, 0.16)
      gl!.uniform4f(u.beach, 0, 0, 0, 1)
      gl!.uniform1f(u.sea, 1)
      gl!.uniform1f(u.calm, 1)
      gl!.uniform1f(u.mask, 0)
      gl!.uniform2f(u.rail, 9, 0)
    }
    gl!.uniform3f(u.grain, 0, 0, 0)
    gl!.uniform1f(u.crowd, count)
    gl!.drawArrays(gl!.POINTS, 0, shot ? crowd : count)
  }

  function tick(now: number) {
    const late = (now - previous) / 1000
    const passed = Math.min(0.05, late)
    previous = now
    time += passed
    owed += passed
    while (owed >= 1 / 60) { water.step(); owed -= 1 / 60 }
    if (script) {
      shot = script(Math.min(0.1, late))
      if (!shot) { script = null; size() }
    }
    draw()
    frame = visible && !document.hidden && !still.matches ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !visible) return
    if (still.matches) { draw(); return }
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function size() {
    const ratio = Math.min(2, devicePixelRatio || 1)
    if (!canvas.clientWidth || !canvas.clientHeight) return
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    aspect = canvas.width / canvas.height
    draw()
  }
  new ResizeObserver(size).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }).observe(canvas)
  document.addEventListener('visibilitychange', wake)

  /** Touches the water at a place on the canvas, given from 0 to 1 across and down. */
  function touch(across: number, down: number, force: number) {
    const below = HORIZON - (1 - down * 2)
    if (below < 0.17 || still.matches || (shot && shot.sea < 0.999)) return
    const z = (LENS * EYE) / below
    const x = ((across * 2 - 1) * (shot ? shot.box.w / shot.box.h : aspect) * z) / LENS
    water.poke((x / WIDE + 0.5) * COLS, ((z - 1) / DEEP) * ROWS, 1.6 + z * 0.12, force)
  }

  let last = { x: 0, y: 0 }
  addEventListener('pointermove', (event) => {
    const moved = Math.hypot(event.clientX - last.x, event.clientY - last.y)
    last = { x: event.clientX, y: event.clientY }
    if (!visible) return
    const { x, y, width, height } = canvas.getBoundingClientRect()
    const box = shot?.box ?? { x, y, w: width, h: height }
    const across = (event.clientX - box.x) / box.w
    const down = (event.clientY - box.y) / box.h
    if (across > 0 && across < 1 && down > 0 && down < 1) touch(across, down, Math.min(0.1, moved * 0.004))
  }, { passive: true })

  /** Plays the intro. The script gives a shot for every frame, and null once the sea is where it belongs. */
  function play(next: (passed: number) => Shot | null) { script = next; shot = next(0); size(); wake() }

  return { touch, play, rest: { eye: EYE, horizon: HORIZON, first: 0.16 }, theme(light: boolean) { day = light ? 1 : 0; draw() } }
}
