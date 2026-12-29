/** A flat sheet of water: one height per cell, solved with the wave equation. Everything that ripples here uses it. */
export class Ripples {
  readonly cols: number
  readonly rows: number
  readonly height: Float32Array
  private speed: Float32Array
  private stiff: number
  private fade: number

  /** `stiff` is how fast waves travel, up to 0.45. `fade` is the share of the motion that survives a step. */
  constructor(cols: number, rows: number, stiff: number, fade: number) {
    this.cols = cols
    this.rows = rows
    this.stiff = stiff
    this.fade = fade
    this.height = new Float32Array(cols * rows)
    this.speed = new Float32Array(cols * rows)
  }

  /** Pushes the water down around a cell. */
  poke(x: number, y: number, radius: number, force: number) {
    const reach = Math.ceil(radius * 2.5)
    for (let j = Math.max(0, Math.floor(y - reach)); j <= Math.min(this.rows - 1, y + reach); j++) {
      for (let i = Math.max(0, Math.floor(x - reach)); i <= Math.min(this.cols - 1, x + reach); i++) {
        const d = ((i - x) ** 2 + (j - y) ** 2) / (radius * radius)
        this.speed[j * this.cols + i] -= force * (1 - d) * Math.exp(-d)
      }
    }
  }

  /** Moves one step on and returns how much is still going on. */
  step() {
    const { cols, rows, height: h, speed: v, stiff, fade } = this
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = j * cols + i
      const l = h[i ? c - 1 : c]
      const r = h[i < cols - 1 ? c + 1 : c]
      const t = h[j ? c - cols : c]
      const b = h[j < rows - 1 ? c + cols : c]
      v[c] = (v[c] + (l + r + t + b - 4 * h[c]) * stiff) * fade
    }
    let most = 0
    for (let c = 0; c < h.length; c++) {
      h[c] = (h[c] + v[c]) * 0.9985
      most = Math.max(most, Math.abs(h[c]), Math.abs(v[c]))
    }
    return most
  }

  clear() { this.height.fill(0); this.speed.fill(0) }
}

export function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${source}`)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(program)); return null }
  gl.useProgram(program)
  return program
}
