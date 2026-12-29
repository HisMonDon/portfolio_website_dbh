/**
 * The ball from my buoyancy simulator, in a block of water. The share of the ball that is under water comes
 * from integrating the sphere, and that share alone decides how hard the water pushes back. The surface is a
 * height grid solved here. The shader only draws it.
 */
const GRID = 64
const CELL = 2 / GRID
export const RADIUS = 0.4
const DEPTH = 0.85
const METRE = RADIUS / 0.11 // the ball is 22 cm across
const GRAVITY = 9.81 * METRE * 0.7 // a touch slow, so it can be followed at this size
const DENSITY = 0.56 // of the ball, where water is 1
const VOLUME = (4 / 3) * Math.PI * 0.11 ** 3 // cubic metres
const STEP = 1 / 120
const WAVE = (2.1 / CELL) ** 2
const WALL = 1 - RADIUS - 0.04
const SPAN = 3.12 // world units across the canvas

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float uSize, uTime, uDay;
uniform vec3 uBall, uGround, uEye, uRight, uUp, uAhead;
uniform sampler2D uWater;
out vec4 color;

const float R = ${RADIUS.toFixed(3)};
const float D = ${DEPTH.toFixed(3)};
const vec3 SUN = normalize(vec3(-.35, 1., .3));

// height, slope in x, slope in z, curvature
vec4 surface(vec2 p) {
  vec2 g = clamp((p * .5 + .5) * ${GRID}. - .5, vec2(0.), vec2(${GRID}. - 1.001));
  ivec2 i = ivec2(g);
  vec2 f = g - vec2(i);
  return mix(
    mix(texelFetch(uWater, i, 0), texelFetch(uWater, i + ivec2(1, 0), 0), f.x),
    mix(texelFetch(uWater, i + ivec2(0, 1), 0), texelFetch(uWater, i + ivec2(1, 1), 0), f.x), f.y);
}

float caustic(vec2 p) {
  float t = uTime * .45 + 23.;
  vec2 q = mod(p * 2.3, 6.2832) - 250.;
  vec2 i = q;
  float c = 1.;
  for (int n = 0; n < 4; n++) {
    float s = t * (1. - 3.5 / float(n + 1));
    i = q + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
    c += 1. / length(vec2(q.x * .005 / sin(i.x + s), q.y * .005 / cos(i.y + s)));
  }
  return min(pow(abs(1.17 - pow(c * .25, 1.4)), 8.), 1.6);
}

// Where the light that reaches a point under water came through the surface.
float lit(vec3 p) {
  vec2 q = p.xz - SUN.xz / SUN.y * p.y * .75;
  float shade = smoothstep(R * .8, R * 1.25, length(q - uBall.xz - SUN.xz / SUN.y * uBall.y * .75));
  return (.32 + caustic(q) + clamp(-surface(clamp(q, -1., 1.)).w * .025, -.25, .7)) * mix(.3, 1., shade);
}

float sphere(vec3 o, vec3 d) {
  vec3 m = o - uBall;
  float b = dot(m, d), h = b * b - dot(m, m) + R * R;
  if (h < 0.) return -1.;
  return -b - sqrt(h);
}

// A dark studio with one long window behind the block and one overhead.
vec3 room(vec3 d) {
  float back = smoothstep(.08, .3, d.y) * smoothstep(.75, .45, d.y) * smoothstep(-.75, -.45, d.x) * smoothstep(.25, 0., d.x) * smoothstep(0., -.4, d.z);
  float above = smoothstep(.72, .9, d.y);
  return uGround + vec3(.86, .95, 1.) * (back * 1.1 + above * .9) * mix(1., .55, uDay);
}

vec3 ball(vec3 p, vec3 d, float wet) {
  vec3 n = (p - uBall) / R;
  float light = max(dot(n, SUN), 0.), wrap = dot(n, SUN) * .5 + .5;
  vec3 paint = vec3(.86, .022, .012);
  if (wet > .5) {
    float falling = mix(.55, 1., clamp(1. + p.y / D, 0., 1.));
    return paint * vec3(1.15, 1.2, 1.4) * (wrap * .5 + light * caustic(p.xz * 1.1) * .6 + .16 + max(-n.y, 0.) * .12) * falling;
  }
  float edge = pow(1. - max(dot(n, -d), 0.), 5.);
  float line = p.y - surface(p.xz).x;
  vec3 c = paint * (light * 1.05 + wrap * .22 + .05 + .1 * uDay);
  c += vec3(.02, .1, .14) * max(-n.y + .3, 0.) * .5;
  c *= mix(.55, 1., smoothstep(0., .05, line));
  c += pow(max(dot(reflect(d, n), SUN), 0.), 90.) * .9;
  return c + (room(reflect(d, n)) - uGround * .6) * (.05 + .75 * edge);
}

vec3 inside(vec3 o, vec3 d) {
  vec3 left = vec3(1.), sum = vec3(0.);
  vec3 soak = mix(vec3(.62, .34, .26), vec3(.55, .2, .12), uDay);
  vec3 body = mix(vec3(.012, .17, .27), vec3(.1, .42, .55), uDay);
  for (int k = 0; k < 4; k++) {
    vec3 t3 = (sign(d) * vec3(1., D * .5, 1.) - (o + vec3(0., D * .5, 0.))) / d;
    float t = min(t3.x, min(t3.y, t3.z));
    float b = sphere(o, d);
    bool hit = b > 0. && b < t;
    if (hit) t = b;
    float glow = 0.;
    for (int s = 0; s < 4; s++) glow += lit(o + d * t * (float(s) + .5) / 4.);
    vec3 pass = exp(-soak * t);
    sum += left * body * (1. - exp(-1.1 * t)) * glow * .34;
    left *= pass;
    vec3 p = o + d * t;
    if (hit) return sum + left * ball(p, d, 1.);
    vec3 n;
    if (t == t3.y) {
      if (d.y < 0.) return sum + left * mix(vec3(.05, .25, .33), vec3(.5, .74, .8), uDay) * lit(p) * 1.15;
      vec4 w = surface(p.xz);
      n = -normalize(vec3(-w.y, 1., -w.z));
    } else n = t == t3.x ? vec3(-sign(d.x), 0., 0.) : vec3(0., 0., -sign(d.z));
    vec3 away = refract(d, n, 1.33);
    if (dot(away, away) < .5) { o = p + n * .001; d = reflect(d, n); continue; }
    float again = sphere(p, away);
    return sum + left * (again > 0. ? ball(p + away * again, away, 0.) : room(away));
  }
  return sum + left * uGround;
}

void main() {
  vec2 q = (gl_FragCoord.xy / uSize - .5) * ${SPAN.toFixed(3)};
  vec3 o = uEye;
  vec3 d = normalize(uAhead * 11. + uRight * q.x + uUp * (q.y - .0));
  float b = sphere(o, d);

  vec3 inv = 1. / d;
  vec3 lo = (vec3(-1., -D, -1.) - o) * inv, hi = (vec3(1., .3, 1.) - o) * inv;
  vec3 a = min(lo, hi), z = max(lo, hi);
  float from = max(a.x, max(a.y, a.z)), to = min(z.x, min(z.y, z.z));

  float t = -1.;
  vec3 n = vec3(0., 1., 0.);
  if (to > from) {
    vec3 p = o + d * from;
    if (p.y < surface(p.xz).x) {
      t = from;
      n = a.x > a.z ? vec3(-sign(d.x), 0., 0.) : vec3(0., 0., -sign(d.z));
      // The cut edges are a little soft, so they catch the window.
      vec3 rim = smoothstep(.955, 1., abs(p)) * sign(p) * (1. - abs(n));
      rim.y = smoothstep(-.045, 0., p.y - surface(p.xz).x);
      n = normalize(n + rim * .7);
    } else {
      float step = (to - from) / 36., s = from;
      for (int i = 0; i < 36; i++) {
        s += step;
        p = o + d * s;
        if (p.y < surface(p.xz).x) {
          float u = s - step, v = s;
          for (int j = 0; j < 7; j++) {
            float m = (u + v) * .5;
            p = o + d * m;
            if (p.y < surface(p.xz).x) v = m; else u = m;
          }
          t = v;
          vec4 w = surface((o + d * t).xz);
          n = normalize(vec3(-w.y, 1., -w.z));
          break;
        }
      }
      if (t > to) t = -1.;
    }
  }

  vec3 c;
  if (b > 0. && (t < 0. || b < t)) c = ball(o + d * b, d, 0.);
  else if (t > 0.) {
    vec3 p = o + d * t;
    float f = .02 + .98 * pow(1. - max(dot(n, -d), 0.), 5.);
    vec3 r = reflect(d, n);
    float seen = sphere(p + n * .002, r);
    vec3 mirror = seen > 0. ? ball(p + r * seen, r, 0.) : room(r);
    c = mix(inside(p, refract(d, n, 1. / 1.33)), mirror, f);
  } else { color = vec4(0.); return; }

  c = c * (1. + c * .12) / (1. + c * .32);
  color = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.);
}`

export interface Reading { share: number; newtons: number; held: boolean; resting: boolean }

/** Share of a sphere that lies below the surface, from the volume of its cap. */
function under(depth: number) {
  const h = Math.max(0, Math.min(2 * RADIUS, depth))
  return (h * h * (3 * RADIUS - h)) / (4 * RADIUS ** 3)
}

export function tank(canvas: HTMLCanvasElement, onRead: (r: Reading) => void) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!gl) return null

  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(program)); return null }
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = { size: at('uSize'), time: at('uTime'), day: at('uDay'), ball: at('uBall'), ground: at('uGround'), eye: at('uEye'), right: at('uRight'), up: at('uUp'), ahead: at('uAhead') }

  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const height = new Float32Array(GRID * GRID)
  const speed = new Float32Array(GRID * GRID)
  const sunk = new Float32Array(GRID * GRID)
  const texels = new Float32Array(GRID * GRID * 4)
  const pos = { x: 0.08, y: still.matches ? -0.03 : 0.75, z: 0.1 }
  const vel = { x: 0, y: 0, z: 0 }
  let held: { x: number; y: number; z: number } | null = null
  let time = 0
  let owed = 0
  let previous = 0
  let frame = 0
  let visible = true
  let yaw = 0.62
  let yawTo = 0.62
  let share = 0
  let net = 0
  let ground: number[] = [0, 0, 0]
  let day = 0

  const basis = () => {
    const pitch = 0.31
    const ahead = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)]
    return { ahead, right, up, eye: ahead.map((a, i) => (i === 1 ? -0.12 : 0) - a * 11) }
  }

  function step() {
    const wet = under(RADIUS - pos.y)
    share = wet
    net = VOLUME * 1000 * 9.81 * (wet - DENSITY)
    if (held) {
      for (const k of ['x', 'y', 'z'] as const) vel[k] = Math.max(-9, Math.min(9, (held[k] - pos[k]) * 16))
    } else {
      const mass = DENSITY + 0.5 * wet // the ball has to move some water along with it
      const drag = 0.1 + wet * 3.2
      vel.y += ((GRAVITY * (wet - DENSITY)) / mass - vel.y * drag) * STEP
      vel.x -= (vel.x * drag + (pos.x - 0.08) * 1.4 * wet) * STEP
      vel.z -= (vel.z * drag + (pos.z - 0.1) * 1.4 * wet) * STEP
    }
    for (const k of ['x', 'y', 'z'] as const) pos[k] += vel[k] * STEP
    for (const k of ['x', 'z'] as const) if (Math.abs(pos[k]) > WALL) { pos[k] = Math.sign(pos[k]) * WALL; vel[k] *= -0.4 }
    if (pos.y < RADIUS - DEPTH) { pos.y = RADIUS - DEPTH; vel.y = Math.abs(vel.y) * 0.2 }
    if (pos.y > 0.78) { pos.y = 0.78; vel.y = Math.min(0, vel.y) }

    let mean = 0
    for (let j = 0; j < GRID; j++) {
      const z = (j + 0.5) * CELL - 1 - pos.z
      for (let i = 0; i < GRID; i++) {
        const c = j * GRID + i
        const x = (i + 0.5) * CELL - 1 - pos.x
        const rest = RADIUS * RADIUS - x * x - z * z
        const half = rest > 0 ? Math.sqrt(rest) : 0
        const now = half ? Math.max(0, Math.min(0, pos.y + half) - (pos.y - half)) : 0
        height[c] += (sunk[c] - now) * 0.075
        sunk[c] = now
        const h = height[c]
        const l = i ? height[c - 1] : h
        const r = i < GRID - 1 ? height[c + 1] : h
        const t = j ? height[c - GRID] : h
        const b = j < GRID - 1 ? height[c + GRID] : h
        speed[c] += (l + r + t + b - 4 * h) * WAVE * STEP
        mean += h
      }
    }
    mean /= GRID * GRID
    const fade = Math.exp(-1.7 * STEP)
    for (let c = 0; c < height.length; c++) {
      // Thick enough to swallow ripples that are too fine for the grid.
      const around = (speed[c - 1] ?? 0) + (speed[c + 1] ?? 0) + (speed[c - GRID] ?? 0) + (speed[c + GRID] ?? 0)
      if (c % GRID && (c + 1) % GRID && c > GRID && c < height.length - GRID) speed[c] += (around / 4 - speed[c]) * 0.12
      speed[c] *= fade
      height[c] = Math.max(-0.2, Math.min(0.2, height[c] - mean + speed[c] * STEP))
    }
  }

  function upload() {
    const swell = (i: number, j: number) => {
      const x = Math.max(0, Math.min(GRID - 1, i)) * CELL
      const z = Math.max(0, Math.min(GRID - 1, j)) * CELL
      return 0.011 * Math.sin(x * 3.1 + time * 1.25) + 0.008 * Math.sin(z * 4.3 - x * 1.7 + time * 1.7)
    }
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const c = j * GRID + i
      const h = height[c] + swell(i, j)
      const l = (i ? height[c - 1] : height[c]) + swell(i - 1, j)
      const r = (i < GRID - 1 ? height[c + 1] : height[c]) + swell(i + 1, j)
      const t = (j ? height[c - GRID] : height[c]) + swell(i, j - 1)
      const b = (j < GRID - 1 ? height[c + GRID] : height[c]) + swell(i, j + 1)
      texels.set([h, (r - l) / (2 * CELL), (b - t) / (2 * CELL), (l + r + t + b - 4 * h) / (CELL * CELL)], c * 4)
    }
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA32F, GRID, GRID, 0, gl!.RGBA, gl!.FLOAT, texels)
  }

  function draw() {
    if (!canvas.width) return
    upload()
    const view = basis()
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.uniform1f(u.size, canvas.width)
    gl!.uniform1f(u.time, time)
    gl!.uniform1f(u.day, day)
    gl!.uniform3f(u.ball, pos.x, pos.y, pos.z)
    gl!.uniform3fv(u.ground, ground)
    gl!.uniform3fv(u.eye, view.eye)
    gl!.uniform3fv(u.right, view.right)
    gl!.uniform3fv(u.up, view.up)
    gl!.uniform3fv(u.ahead, view.ahead)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    onRead({ share, newtons: net, held: !!held, resting: Math.hypot(vel.x, vel.y, vel.z) < 0.12 })
  }

  function tick(now: number) {
    const passed = Math.min(0.05, (now - previous) / 1000)
    previous = now
    time += passed
    owed += passed
    while (owed >= STEP) { step(); owed -= STEP }
    yaw += (yawTo - yaw) * (1 - Math.exp(-4 * passed))
    draw()
    const done = still.matches && !held && Math.hypot(vel.x, vel.y, vel.z) < 0.02
    frame = visible && !document.hidden && !done ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !visible) return
    previous = performance.now()
    frame = requestAnimationFrame(tick)
  }

  new ResizeObserver(() => {
    const size = Math.round(Math.min(640, canvas.clientWidth * Math.max(2, devicePixelRatio || 1)))
    if (size && size !== canvas.width) { canvas.width = canvas.height = size; draw(); wake() }
  }).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }).observe(canvas)
  document.addEventListener('visibilitychange', wake)

  // Hands

  const point = (event: { clientX: number; clientY: number }) => {
    const box = canvas.getBoundingClientRect()
    return { x: ((event.clientX - box.left) / box.width - 0.5) * SPAN, y: (0.5 - (event.clientY - box.top) / box.height) * SPAN }
  }
  const onScreen = () => {
    const { right, up } = basis()
    return { x: pos.x * right[0] + pos.z * right[2], y: pos.x * up[0] + (pos.y + 0.12) * up[1] + pos.z * up[2] }
  }
  const near = (p: { x: number; y: number }) => { const b = onScreen(); return Math.hypot(p.x - b.x, p.y - b.y) < RADIUS * 1.5 }
  let grip = { x: 0, y: 0, ball: { x: 0, y: 0, z: 0 } }

  canvas.addEventListener('pointerdown', (event) => {
    const p = point(event)
    if (!near(p)) return
    grip = { ...p, ball: { ...pos } }
    held = { ...pos }
    canvas.setPointerCapture(event.pointerId)
    canvas.style.cursor = 'grabbing'
    wake()
  })
  // On a phone the page still scrolls from anywhere on the water except the ball.
  canvas.addEventListener('touchstart', (event) => { if (near(point(event.touches[0]))) event.preventDefault() }, { passive: false })
  canvas.addEventListener('pointermove', (event) => {
    const p = point(event)
    if (!held) { canvas.style.cursor = near(p) ? 'grab' : ''; return }
    const { right } = basis()
    const across = p.x - grip.x
    held = {
      x: Math.max(-WALL, Math.min(WALL, grip.ball.x + right[0] * across)),
      y: Math.max(RADIUS - DEPTH, Math.min(0.78, grip.ball.y + (p.y - grip.y) / 0.95)),
      z: Math.max(-WALL, Math.min(WALL, grip.ball.z + right[2] * across)),
    }
  })
  canvas.addEventListener('lostpointercapture', () => { held = null; canvas.style.cursor = ''; wake() })
  addEventListener('pointermove', (event) => { yawTo = 0.62 - (event.clientX / innerWidth - 0.5) * 0.3 }, { passive: true })

  let scrolled = scrollY
  addEventListener('scroll', () => {
    const moved = scrollY - scrolled
    scrolled = scrollY
    if (still.matches || held) return
    vel.y = Math.max(-3.2, Math.min(3.2, vel.y - moved * 0.006))
    wake()
  }, { passive: true })

  return {
    push() { vel.y = -7; wake() },
    /** Ground colour as 0 to 255, and whether it is the light one. */
    theme(rgb: number[], light: boolean) {
      ground = rgb.map((c) => (c / 255) ** 2.2)
      day = light ? 1 : 0
      draw()
      wake()
    },
  }
}
