<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { prefersReducedMotion } from '../continuity.js'

const props = defineProps({
  caption: { type: String, default: '' },
  hint: { type: String, default: '' },
  colophon: { type: String, default: '' },
})

const { isDark } = useData()

const frameEl = ref(null)
const canvasEl = ref(null)
const split = ref(0.5)
const isDragging = ref(false)

const MIN_SPLIT = 0.24
const MAX_SPLIT = 0.76
const EPS = 0.0005

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uResolution;
uniform float uSplit;
uniform vec2 uFocus;
uniform float uIsDark;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

vec2 coverUv(vec2 localUv, float paneAspect, float texAspect) {
  vec2 uv = localUv;
  if (paneAspect > texAspect) {
    float scale = texAspect / paneAspect;
    uv.y = (uv.y - 0.5) * scale + 0.5;
  } else {
    float scale = paneAspect / texAspect;
    uv.x = (uv.x - 0.5) * scale + 0.5;
  }
  return clamp(uv, vec2(0.001), vec2(0.999));
}

vec3 sampleScene(vec2 uv) {
  return texture(uTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

vec3 renderFlutedGlass(vec2 paneUv, vec2 screenUv) {
  // Elliptical pointer-steered clarity focus window
  float d = length((paneUv - uFocus) * vec2(1.12, 0.90));
  float periph = smoothstep(0.14, 0.56, d);

  // Continuous 64-rib cylindrical micro-flutes with center anti-stair-step guard
  const float flutes = 64.0;
  float ribPos = screenUv.x * flutes;
  float ribIdx = floor(ribPos);
  float uRaw = fract(ribPos) * 2.0 - 1.0;
  float ribHash = hash11(ribIdx);
  float uMod = clamp(uRaw * (0.96 + 0.08 * ribHash), -1.0, 1.0);
  float nx = sin(uMod * 1.5707963);

  float ribWidth = 1.0 / flutes;
  float dxLens = -nx * ribWidth * (0.18 + 2.35 * pow(periph, 1.2) * 0.85);
  float dxWave = sin(paneUv.y * 4.6 + ribHash * 6.2831853) * 0.0032 * periph;
  float baseX = paneUv.x + dxLens + dxWave;

  // Anisotropic vertical satin light stretch (crisp in focus, silky ribbons on flanks)
  float vySpan = (0.001 + 0.165 * pow(periph, 1.35)) * (0.86 + 0.28 * ribHash);
  float disp = 0.0022 * periph;
  float horizSpread = ribWidth * 0.68 * pow(periph, 1.4);

  vec3 accum = vec3(0.0);
  float wSum = 0.0;
  for (int k = -5; k <= 5; k++) {
    float fk = float(k) / 5.0;
    float w = exp(-0.5 * (fk / 0.46) * (fk / 0.46));
    float sy = clamp(paneUv.y + fk * vySpan, 0.001, 0.999);
    float jitterX = horizSpread * (fract(float(k) * 0.37 + ribHash) - 0.5);
    float sx = baseX + jitterX;
    float r = texture(uTex, vec2(clamp(sx + disp, 0.001, 0.999), sy)).r;
    float g = texture(uTex, vec2(clamp(sx,        0.001, 0.999), sy)).g;
    float b = texture(uTex, vec2(clamp(sx - disp, 0.001, 0.999), sy)).b;
    accum += vec3(r, g, b) * w;
    wSum += w;
  }
  vec3 col = accum / wSum;

  // Subtle physical micro-grooves & delicate vertical caustic specular ridges
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  float grooveDepth = mix(0.075, 0.145, uIsDark) * (0.65 + 0.35 * periph);
  float groove = 1.0 - grooveDepth * smoothstep(0.74, 1.0, abs(uRaw));
  col *= groove;

  float ridge = pow(max(0.0, cos((uRaw + 0.20) * 1.95)), 5.0) * (0.045 + 0.075 * periph);
  float edgeRim = pow(smoothstep(0.60, 0.96, abs(uRaw)), 2.2) * (0.018 + 0.042 * periph);

  float edgeDist = abs(screenUv.x - 0.5) * 2.0;
  float edgeWeight = smoothstep(0.46, 0.98, edgeDist);
  float pillar = 0.55 * pow(0.5 + 0.5 * sin(screenUv.x * 16.0 + 0.65), 2.4)
               + 0.45 * pow(0.5 + 0.5 * cos(screenUv.x * 27.0 + 1.90), 3.0);
  float ribSpec = 0.45 + 0.55 * pow(max(0.0, 1.0 - abs(uRaw + 0.12)), 2.0);
  float caustic = edgeWeight * pillar * ribSpec * (0.58 + 0.42 * sin(paneUv.y * 3.2 + ribHash * 4.2));

  vec3 sheenLight = vec3(1.0, 0.992, 0.975);
  vec3 sheenDark = vec3(0.95, 0.93, 0.89);
  vec3 sheenTint = mix(sheenLight, sheenDark, uIsDark);
  float ridgeGain = mix(0.52 + 0.38 * luma, 0.62 + 0.45 * luma, uIsDark);
  float causticGain = mix(0.11, 0.18, uIsDark);

  col += sheenTint * (ridge * ridgeGain + edgeRim * 0.6 + caustic * causticGain);
  return clamp(col, 0.0, 1.0);
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float canvasAspect = uResolution.x / max(uResolution.y, 1.0);
  const float TEX_ASP = 1.5;

  vec3 col;
  if (uv.y <= uSplit) {
    float topAspect = canvasAspect / max(uSplit, 0.01);
    vec2 localUv = vec2(uv.x, uv.y / max(uSplit, 0.001));
    vec2 sceneUv = coverUv(localUv, topAspect, TEX_ASP);
    col = sampleScene(sceneUv);
  } else {
    float botAspect = canvasAspect / max(1.0 - uSplit, 0.01);
    vec2 localUv = vec2(uv.x, (uv.y - uSplit) / max(1.0 - uSplit, 0.001));
    vec2 sceneUv = coverUv(localUv, botAspect, TEX_ASP);
    col = renderFlutedGlass(sceneUv, uv);
  }

  // Whisper-thin glass seam highlight
  float pxY = 1.0 / max(uResolution.y, 1.0);
  float seamLine = smoothstep(pxY * 1.6, 0.0, abs(uv.y - uSplit));
  vec3 seamCol = mix(vec3(0.18, 0.18, 0.16), vec3(0.94, 0.93, 0.90), uIsDark);
  col = mix(col, seamCol, seamLine * 0.28);

  // Interleaved gradient anti-banding dither (+/- 1.5/255)
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  col = clamp(col + ign * (3.0 / 255.0), 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`

// Runtime state (strictly client-side)
let gl = null
let program = null
let vertShader = null
let fragShader = null
let vao = null
let texture = null
let uniforms = null
let ctx2d = null
let useWebGL = false
let contextLost = false
let sourceCanvas = null
let initialized = false
let isVisible = true
let finePointer = false
let rafId = 0
let lastTime = 0
let ro = null
let io = null

const springs = {
  split: { x: 0.5, v: 0, t: 0.5, k: 240, d: 26 },
  fx: { x: 0.5, v: 0, t: 0.5, k: 170, d: 22 },
  fy: { x: 0.46, v: 0, t: 0.46, k: 170, d: 22 },
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildEditorialPlate(dark) {
  const W = 1200
  const H = 800
  if (!sourceCanvas) {
    sourceCanvas = document.createElement('canvas')
    sourceCanvas.width = W
    sourceCanvas.height = H
  }
  const ctx = sourceCanvas.getContext('2d')
  if (!ctx) return sourceCanvas

  const bgTop = dark ? '#161614' : '#EFECE6'
  const bgMid = dark ? '#1A1917' : '#EAE6DE'
  const bgBot = dark ? '#121210' : '#E2DDD4'
  const ink = dark ? '#F0EFEB' : '#1C1C1A'
  const inkSoft = dark ? 'rgba(240, 239, 235, 0.24)' : 'rgba(28, 28, 26, 0.22)'
  const inkFaint = dark ? 'rgba(240, 239, 235, 0.10)' : 'rgba(28, 28, 26, 0.10)'
  const archFillA = dark ? '#1F1E1B' : '#E4E0D7'
  const archFillB = dark ? '#262521' : '#DBD6CB'
  const archFillC = dark ? '#191916' : '#ECE8E0'

  // 1. Paper / obsidian architectural ground with soft studio falloff
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
  bgGrad.addColorStop(0, bgTop)
  bgGrad.addColorStop(0.58, bgMid)
  bgGrad.addColorStop(1, bgBot)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Soft overhead diagonal studio light wash
  const lightWash = ctx.createRadialGradient(W * 0.5, H * 0.34, 40, W * 0.5, H * 0.38, W * 0.62)
  if (dark) {
    lightWash.addColorStop(0, 'rgba(240, 236, 224, 0.14)')
    lightWash.addColorStop(0.45, 'rgba(218, 212, 198, 0.05)')
    lightWash.addColorStop(1, 'rgba(0, 0, 0, 0)')
  } else {
    lightWash.addColorStop(0, 'rgba(255, 253, 248, 0.82)')
    lightWash.addColorStop(0.5, 'rgba(247, 244, 238, 0.24)')
    lightWash.addColorStop(1, 'rgba(28, 28, 26, 0.04)')
  }
  ctx.fillStyle = lightWash
  ctx.fillRect(0, 0, W, H)

  // 2. Subtle architectural colonnade & recessed archways
  const horizonY = H * 0.68
  const arches = [
    { cx: W * 0.22, r: 138, top: H * 0.28, fill: archFillA },
    { cx: W * 0.78, r: 138, top: H * 0.28, fill: archFillA },
    { cx: W * 0.5, r: 214, top: H * 0.22, fill: archFillB },
  ]

  for (const a of arches) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(a.cx - a.r, horizonY)
    ctx.lineTo(a.cx - a.r, a.top + a.r)
    ctx.arc(a.cx, a.top + a.r, a.r, Math.PI, 0, false)
    ctx.lineTo(a.cx + a.r, horizonY)
    ctx.closePath()
    ctx.fillStyle = a.fill
    ctx.fill()
    ctx.strokeStyle = inkFaint
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Inner recessed archivolt shadow rim
    const ir = a.r - 24
    ctx.beginPath()
    ctx.moveTo(a.cx - ir, horizonY)
    ctx.lineTo(a.cx - ir, a.top + a.r)
    ctx.arc(a.cx, a.top + a.r, ir, Math.PI, 0, false)
    ctx.lineTo(a.cx + ir, horizonY)
    ctx.closePath()
    ctx.fillStyle = archFillC
    ctx.fill()
    ctx.strokeStyle = inkSoft
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  // Architectural drafting grid lines & vertical pilaster hairlines
  ctx.save()
  ctx.strokeStyle = inkFaint
  ctx.lineWidth = 1
  for (const xFrac of [0.105, 0.335, 0.665, 0.895]) {
    ctx.beginPath()
    ctx.moveTo(W * xFrac, H * 0.08)
    ctx.lineTo(W * xFrac, horizonY)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(0, horizonY)
  ctx.lineTo(W, horizonY)
  ctx.stroke()
  ctx.restore()

  // 3. Luminous sun / moon disc with concentric fine-art ink rings
  const orbX = W * 0.5
  const orbY = H * 0.39
  const orbR = 98

  const aura = ctx.createRadialGradient(orbX, orbY, orbR * 0.35, orbX, orbY, orbR * 2.9)
  if (dark) {
    aura.addColorStop(0, 'rgba(244, 240, 232, 0.30)')
    aura.addColorStop(0.45, 'rgba(220, 214, 200, 0.09)')
    aura.addColorStop(1, 'rgba(22, 22, 20, 0)')
  } else {
    aura.addColorStop(0, 'rgba(255, 254, 250, 0.95)')
    aura.addColorStop(0.45, 'rgba(240, 235, 226, 0.35)')
    aura.addColorStop(1, 'rgba(239, 236, 230, 0)')
  }
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(orbX, orbY, orbR * 2.9, 0, Math.PI * 2)
  ctx.fill()

  // Main disc with subtle spherical tonal shading
  const orbGrad = ctx.createRadialGradient(
    orbX - orbR * 0.28,
    orbY - orbR * 0.28,
    orbR * 0.1,
    orbX,
    orbY,
    orbR,
  )
  if (dark) {
    orbGrad.addColorStop(0, '#F5F3EE')
    orbGrad.addColorStop(0.68, '#CFCBC1')
    orbGrad.addColorStop(1, '#8C887E')
  } else {
    orbGrad.addColorStop(0, '#2B2A27')
    orbGrad.addColorStop(0.55, '#1C1C1A')
    orbGrad.addColorStop(1, '#3D3C37')
  }
  ctx.fillStyle = orbGrad
  ctx.beginPath()
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2)
  ctx.fill()

  // Concentric fine-art ink rings & orbital arcs
  ctx.save()
  const ringRadii = [orbR + 18, orbR + 42, orbR + 78, orbR + 126]
  ringRadii.forEach((r, idx) => {
    ctx.beginPath()
    ctx.strokeStyle = idx < 2 ? inkSoft : inkFaint
    ctx.lineWidth = idx === 0 ? 1.5 : 1.0
    if (idx === 2) ctx.setLineDash([5, 7])
    else ctx.setLineDash([])
    ctx.arc(orbX, orbY, r, 0, Math.PI * 2)
    ctx.stroke()
  })
  ctx.setLineDash([])

  // Fine meridian crosshair ticks
  ctx.strokeStyle = inkSoft
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(orbX - orbR - 148, orbY)
  ctx.lineTo(orbX - orbR - 16, orbY)
  ctx.moveTo(orbX + orbR + 16, orbY)
  ctx.lineTo(orbX + orbR + 148, orbY)
  ctx.moveTo(orbX, orbY - orbR - 102)
  ctx.lineTo(orbX, orbY - orbR - 16)
  ctx.moveTo(orbX, orbY + orbR + 16)
  ctx.lineTo(orbX, horizonY)
  ctx.stroke()
  ctx.restore()

  // 4. Delicate mathematical horizon wave curves (damped harmonic field)
  ctx.save()
  const waveCount = 7
  for (let w = 0; w < waveCount; w++) {
    const frac = w / (waveCount - 1)
    const baseY = horizonY + 14 + frac * (H - horizonY - 38)
    const amp = 14 + (1 - frac) * 18
    const freq = 0.0068 + w * 0.00055
    const phase = w * 0.62

    ctx.beginPath()
    for (let x = 0; x <= W; x += 8) {
      const nx = (x - W * 0.5) / (W * 0.5)
      const env = Math.exp(-nx * nx * 1.15)
      const y =
        baseY +
        Math.sin(x * freq + phase) * amp * env +
        Math.cos(x * freq * 1.9 - phase * 0.7) * (amp * 0.28) * env
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle =
      w === 0
        ? ink
        : dark
          ? `rgba(240, 239, 235, ${(0.34 - frac * 0.20).toFixed(3)})`
          : `rgba(28, 28, 26, ${(0.36 - frac * 0.22).toFixed(3)})`
    ctx.lineWidth = w === 0 ? 1.8 : 1.15
    ctx.stroke()
  }
  ctx.restore()

  // 5. Subtle seeded monochrome paper grain
  const rand = mulberry32(dark ? 4099 : 2027)
  const grainCanvas = document.createElement('canvas')
  grainCanvas.width = 128
  grainCanvas.height = 128
  const gctx = grainCanvas.getContext('2d')
  if (gctx) {
    const img = gctx.createImageData(128, 128)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) {
      const v = rand() > 0.5 ? 255 : 0
      d[i] = v
      d[i + 1] = v
      d[i + 2] = v
      d[i + 3] = Math.round(rand() * 14)
    }
    gctx.putImageData(img, 0, 0)
    const pat = ctx.createPattern(grainCanvas, 'repeat')
    if (pat) {
      ctx.save()
      ctx.fillStyle = pat
      ctx.fillRect(0, 0, W, H)
      ctx.restore()
    }
  }

  return sourceCanvas
}

function compileShader(context, type, src) {
  const sh = context.createShader(type)
  if (!sh) return null
  context.shaderSource(sh, src)
  context.compileShader(sh)
  if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
    context.deleteShader(sh)
    return null
  }
  return sh
}

function destroyGLResources(loseCtx = false) {
  if (!gl) return
  try {
    if (texture) gl.deleteTexture(texture)
    if (vao) gl.deleteVertexArray(vao)
    if (program) gl.deleteProgram(program)
    if (vertShader) gl.deleteShader(vertShader)
    if (fragShader) gl.deleteShader(fragShader)
    if (loseCtx) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    // Ignore errors if context is already lost
  }
  texture = null
  vao = null
  program = null
  vertShader = null
  fragShader = null
  uniforms = null
  if (loseCtx) gl = null
}

function initWebGL(canvas) {
  try {
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    })
    if (!context) return false

    const vs = compileShader(context, context.VERTEX_SHADER, VERT_SRC)
    const fs = compileShader(context, context.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) {
      if (vs) context.deleteShader(vs)
      if (fs) context.deleteShader(fs)
      return false
    }

    const prog = context.createProgram()
    context.attachShader(prog, vs)
    context.attachShader(prog, fs)
    context.linkProgram(prog)
    if (!context.getProgramParameter(prog, context.LINK_STATUS)) {
      context.deleteProgram(prog)
      context.deleteShader(vs)
      context.deleteShader(fs)
      return false
    }

    gl = context
    vertShader = vs
    fragShader = fs
    program = prog
    vao = gl.createVertexArray()
    texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    uniforms = {
      uTex: gl.getUniformLocation(prog, 'uTex'),
      uResolution: gl.getUniformLocation(prog, 'uResolution'),
      uSplit: gl.getUniformLocation(prog, 'uSplit'),
      uFocus: gl.getUniformLocation(prog, 'uFocus'),
      uIsDark: gl.getUniformLocation(prog, 'uIsDark'),
    }
    return true
  } catch {
    return false
  }
}

function uploadPlateTexture() {
  buildEditorialPlate(isDark.value)
  if (!useWebGL || !gl || !texture || contextLost || !sourceCanvas) return
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas)
}

function drawCover2D(ctx, src, dx, dy, dw, dh) {
  const srcAsp = src.width / src.height
  const dstAsp = dw / Math.max(1, dh)
  let sx = 0
  let sy = 0
  let sw = src.width
  let sh = src.height
  if (dstAsp > srcAsp) {
    sh = src.width / dstAsp
    sy = (src.height - sh) * 0.5
  } else {
    sw = src.height * dstAsp
    sx = (src.width - sw) * 0.5
  }
  ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh)
}

function renderFallback2D() {
  if (!ctx2d || !canvasEl.value || !sourceCanvas) return
  const w = canvasEl.value.width
  const h = canvasEl.value.height
  if (w < 2 || h < 2) return

  const splitY = Math.round(h * springs.split.x)
  const botH = Math.max(1, h - splitY)
  ctx2d.clearRect(0, 0, w, h)

  // Upper crisp pane
  drawCover2D(ctx2d, sourceCanvas, 0, 0, w, Math.max(1, splitY))

  // Lower fluted glass pane (64 vertical reeded strips)
  const srcAsp = sourceCanvas.width / sourceCanvas.height
  const botAsp = w / botH
  let sx0 = 0
  let sy0 = 0
  let sw0 = sourceCanvas.width
  let sh0 = sourceCanvas.height
  if (botAsp > srcAsp) {
    sh0 = sourceCanvas.width / botAsp
    sy0 = (sourceCanvas.height - sh0) * 0.5
  } else {
    sw0 = sourceCanvas.height * botAsp
    sx0 = (sourceCanvas.width - sw0) * 0.5
  }

  const flutes = 64
  const colW = w / flutes
  const dark = isDark.value

  ctx2d.save()
  ctx2d.beginPath()
  ctx2d.rect(0, splitY, w, botH)
  ctx2d.clip()

  for (let i = 0; i < flutes; i++) {
    const u = (i + 0.5) / flutes
    const dist = Math.hypot((u - springs.fx.x) * 1.12, (0.5 - springs.fy.x) * 0.9)
    const periph = clamp((dist - 0.14) / 0.42, 0, 1)
    const refrShift = Math.sin(i * 1.73) * (sw0 / flutes) * (0.2 + 1.8 * periph)
    const srcColX = clamp(sx0 + u * sw0 + refrShift - (sw0 / flutes) * 0.5, 0, sourceCanvas.width - 2)
    const srcColW = Math.max(1, sw0 / flutes)
    const dstX = i * colW

    ctx2d.drawImage(sourceCanvas, srcColX, sy0, srcColW, sh0, dstX, splitY, colW + 0.75, botH)

    // Subtle groove shadow & ridge specular highlight
    const grad = ctx2d.createLinearGradient(dstX, 0, dstX + colW, 0)
    const grooveAlpha = dark ? 0.16 : 0.08
    const ridgeAlpha = dark ? 0.12 : 0.14
    grad.addColorStop(0, `rgba(0, 0, 0, ${grooveAlpha})`)
    grad.addColorStop(0.32, `rgba(255, 252, 245, ${ridgeAlpha * (0.5 + 0.5 * periph)})`)
    grad.addColorStop(0.75, 'rgba(0, 0, 0, 0)')
    grad.addColorStop(1, `rgba(0, 0, 0, ${grooveAlpha})`)
    ctx2d.fillStyle = grad
    ctx2d.fillRect(dstX, splitY, colW, botH)
  }

  // Hairline seam divider
  ctx2d.fillStyle = dark ? 'rgba(240, 239, 235, 0.25)' : 'rgba(28, 28, 26, 0.22)'
  ctx2d.fillRect(0, splitY, w, Math.max(1, Math.round(h / 450)))
  ctx2d.restore()
}

function renderFrame() {
  const canvas = canvasEl.value
  if (!canvas || !sourceCanvas) return
  const w = canvas.width
  const h = canvas.height
  if (w < 2 || h < 2) return

  if (useWebGL && gl && program && !contextLost) {
    gl.viewport(0, 0, w, h)
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(uniforms.uTex, 0)
    gl.uniform2f(uniforms.uResolution, w, h)
    gl.uniform1f(uniforms.uSplit, springs.split.x)
    gl.uniform2f(uniforms.uFocus, springs.fx.x, springs.fy.x)
    gl.uniform1f(uniforms.uIsDark, isDark.value ? 1.0 : 0.0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  } else if (ctx2d) {
    renderFallback2D()
  }
}

function stepSpring(s, dt) {
  const force = (s.t - s.x) * s.k - s.v * s.d
  s.v += force * dt
  s.x += s.v * dt
  if (Math.abs(s.t - s.x) < EPS && Math.abs(s.v) < EPS) {
    s.x = s.t
    s.v = 0
    return false
  }
  return true
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  lastTime = 0
}

function tick(now) {
  rafId = 0
  if (!isVisible || contextLost) return
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
  lastTime = now

  const a = stepSpring(springs.split, dt)
  const b = stepSpring(springs.fx, dt)
  const c = stepSpring(springs.fy, dt)
  split.value = springs.split.x
  renderFrame()

  if (a || b || c) {
    rafId = requestAnimationFrame(tick)
  } else {
    lastTime = 0
  }
}

function wakeLoop() {
  if (!initialized || contextLost) return
  if (prefersReducedMotion()) {
    springs.split.x = springs.split.t
    springs.split.v = 0
    springs.fx.x = springs.fx.t
    springs.fx.v = 0
    springs.fy.x = springs.fy.t
    springs.fy.v = 0
    split.value = springs.split.x
    stopLoop()
    renderFrame()
    return
  }
  if (!isVisible) return
  if (!rafId) {
    lastTime = performance.now()
    rafId = requestAnimationFrame(tick)
  }
}

function resizeCanvas() {
  const frame = frameEl.value
  const canvas = canvasEl.value
  if (!frame || !canvas) return
  const rect = frame.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.round(rect.width * dpr)
  const h = Math.round(rect.height * dpr)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  renderFrame()
}

function onContextLost(e) {
  e.preventDefault()
  contextLost = true
  stopLoop()
}

function onContextRestored() {
  contextLost = false
  if (!canvasEl.value) return
  destroyGLResources(false)
  useWebGL = initWebGL(canvasEl.value)
  uploadPlateTexture()
  resizeCanvas()
  renderFrame()
}

function initCanvas() {
  const canvas = canvasEl.value
  if (!canvas || initialized) return
  initialized = true
  finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches

  useWebGL = initWebGL(canvas)
  if (!useWebGL) {
    ctx2d = canvas.getContext('2d')
  } else {
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
  }

  uploadPlateTexture()
  resizeCanvas()
  renderFrame()
}

// Pointer focus steering (gated to fine pointers & !prefersReducedMotion)
function onFrameMove(e) {
  if (isDragging.value || !finePointer || prefersReducedMotion()) return
  const frame = frameEl.value
  if (!frame) return
  const rect = frame.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const nx = clamp((e.clientX - rect.left) / rect.width, 0.08, 0.92)
  const ny = clamp((e.clientY - rect.top) / rect.height, 0.10, 0.90)
  springs.fx.t = nx
  springs.fy.t = ny
  wakeLoop()
}

function onFrameLeave() {
  if (isDragging.value || !finePointer) return
  springs.fx.t = 0.5
  springs.fy.t = 0.46
  wakeLoop()
}

// Seam dragging
function updateSplitFromClientY(clientY) {
  const frame = frameEl.value
  if (!frame) return
  const rect = frame.getBoundingClientRect()
  if (rect.height <= 0) return
  const next = clamp((clientY - rect.top) / rect.height, MIN_SPLIT, MAX_SPLIT)
  springs.split.t = next
  if (prefersReducedMotion()) {
    springs.split.x = next
    springs.split.v = 0
    split.value = next
    renderFrame()
  } else {
    wakeLoop()
  }
}

function onDragMove(e) {
  if (!isDragging.value) return
  updateSplitFromClientY(e.clientY)
}

function endDrag() {
  if (!isDragging.value) return
  isDragging.value = false
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
}

function startDrag(e) {
  e.preventDefault()
  isDragging.value = true
  try {
    e.currentTarget?.setPointerCapture?.(e.pointerId)
  } catch {
    // Ignore pointer capture errors on synthetic events
  }
  updateSplitFromClientY(e.clientY)
  window.addEventListener('pointermove', onDragMove, { passive: true })
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

function resetSplit() {
  springs.split.t = 0.5
  wakeLoop()
}

function onSeamKey(e) {
  const step = e.shiftKey ? 0.08 : 0.04
  let next = springs.split.t
  if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    next = clamp(next - step, MIN_SPLIT, MAX_SPLIT)
  } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    next = clamp(next + step, MIN_SPLIT, MAX_SPLIT)
  } else if (e.key === 'Home') {
    next = MIN_SPLIT
  } else if (e.key === 'End') {
    next = MAX_SPLIT
  } else if (e.key === 'Enter' || e.key === ' ') {
    next = 0.5
  } else {
    return
  }
  e.preventDefault()
  springs.split.t = next
  wakeLoop()
}

watch(canvasEl, (el) => {
  if (el && !initialized) {
    initCanvas()
  }
})

watch(isDark, () => {
  if (!initialized) return
  uploadPlateTexture()
  renderFrame()
})

onMounted(async () => {
  await nextTick()
  if (canvasEl.value && !initialized) {
    initCanvas()
  }
  if (typeof ResizeObserver !== 'undefined' && frameEl.value) {
    ro = new ResizeObserver(() => resizeCanvas())
    ro.observe(frameEl.value)
  }
  if (typeof IntersectionObserver !== 'undefined' && frameEl.value) {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        isVisible = Boolean(entry?.isIntersecting)
        if (!isVisible) {
          stopLoop()
        } else {
          renderFrame()
        }
      },
      { threshold: 0.01 },
    )
    io.observe(frameEl.value)
  }
})

onBeforeUnmount(() => {
  stopLoop()
  endDrag()
  if (ro) {
    ro.disconnect()
    ro = null
  }
  if (io) {
    io.disconnect()
    io = null
  }
  if (canvasEl.value) {
    canvasEl.value.removeEventListener('webglcontextlost', onContextLost)
    canvasEl.value.removeEventListener('webglcontextrestored', onContextRestored)
  }
  destroyGLResources(true)
  ctx2d = null
  sourceCanvas = null
  initialized = false
})
</script>

<template>
  <figure class="fluted-stage">
    <div
      ref="frameEl"
      class="fluted-stage__frame"
      :class="{ 'is-dragging': isDragging }"
      @pointermove="onFrameMove"
      @pointerleave="onFrameLeave"
    >
      <ClientOnly>
        <canvas ref="canvasEl" class="fluted-stage__canvas" aria-hidden="true" />
        <template #fallback>
          <div class="fluted-stage__fallback" aria-hidden="true">
            <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" fill="none">
              <rect width="300" height="400" fill="var(--lf-panel)" />
              <path
                d="M78 200V122a72 72 0 0 1 144 0v78"
                stroke="currentColor"
                stroke-opacity="0.16"
                stroke-width="1.2"
              />
              <circle cx="150" cy="118" r="34" fill="currentColor" fill-opacity="0.82" />
              <circle cx="150" cy="118" r="52" stroke="currentColor" stroke-opacity="0.2" />
              <line x1="0" y1="200" x2="300" y2="200" stroke="currentColor" stroke-opacity="0.24" />
              <g opacity="0.28">
                <line
                  v-for="i in 24"
                  :key="i"
                  :x1="i * 12.5"
                  y1="200"
                  :x2="i * 12.5"
                  y2="400"
                  stroke="currentColor"
                  stroke-width="0.8"
                />
              </g>
            </svg>
          </div>
        </template>
      </ClientOnly>

      <button
        type="button"
        class="fluted-stage__seam"
        :style="{ top: split * 100 + '%' }"
        role="slider"
        aria-orientation="vertical"
        :aria-valuemin="24"
        :aria-valuemax="76"
        :aria-valuenow="Math.round(split * 100)"
        :aria-label="hint || 'Adjust fluted glass curtain'"
        @pointerdown="startDrag"
        @dblclick="resetSplit"
        @keydown="onSeamKey"
      >
        <span class="fluted-stage__seam-pill"></span>
      </button>
    </div>

    <figcaption v-if="caption || hint || colophon" class="fluted-stage__caption">
      <span>{{ caption }}</span>
      <span>{{ hint || colophon }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.fluted-stage {
  margin: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fluted-stage__frame {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: var(--lf-radius, 24px);
  overflow: hidden;
  background: var(--lf-panel);
  user-select: none;
  touch-action: pan-x;
}

.fluted-stage__canvas,
.fluted-stage__fallback {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.fluted-stage__fallback svg {
  display: block;
  width: 100%;
  height: 100%;
  color: var(--lf-ink);
}

.fluted-stage__seam {
  position: absolute;
  left: 0;
  right: 0;
  height: 22px;
  transform: translateY(-50%);
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: ns-resize;
  touch-action: none;
}

.fluted-stage__seam::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: var(--lf-ink);
  opacity: 0.16;
  transition: opacity 160ms var(--ease-out, ease);
}

.fluted-stage__seam-pill {
  position: relative;
  width: 34px;
  height: 6px;
  border-radius: 999px;
  background: var(--lf-paper);
  box-shadow: inset 0 0 0 1px var(--lf-l4);
  opacity: 0.65;
  transition:
    opacity 160ms var(--ease-out, ease),
    transform 160ms var(--ease-out, ease);
}

.fluted-stage__frame.is-dragging .fluted-stage__seam::before,
.fluted-stage__seam:focus-visible::before {
  opacity: 0.42;
}

.fluted-stage__frame.is-dragging .fluted-stage__seam-pill,
.fluted-stage__seam:focus-visible .fluted-stage__seam-pill {
  opacity: 1;
  transform: scaleX(1.18);
}

@media (hover: hover) and (pointer: fine) {
  .fluted-stage__frame:hover .fluted-stage__seam::before {
    opacity: 0.36;
  }

  .fluted-stage__frame:hover .fluted-stage__seam-pill {
    opacity: 0.96;
  }
}

.fluted-stage__caption {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  padding: 0 2px;
  color: var(--lf-l3);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

@media (prefers-reduced-motion: reduce) {
  .fluted-stage__seam::before,
  .fluted-stage__seam-pill {
    transition-duration: 0ms;
  }
}
</style>
