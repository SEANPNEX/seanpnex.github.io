<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'

const props = defineProps({
  content: { type: Object, required: true },
  dispatches: { type: Array, required: true },
})

const { lang } = useData()

const stageEl = ref(null)
const canvasEl = ref(null)
const copyEl = ref(null)
const snippetsEl = ref(null)

const copyRevealed = ref(false)
const hoveredIdx = ref(-1)
const snippetOpacities = ref(props.dispatches.map(() => 0.52))

// Ivory -> Cerulean optical palette (0..1 linear-ready RGB tuples)
const PALETTE = {
  warmCore: [1.0, 0.992, 0.969],      // #FFFDF7
  warmShoulder: [0.918, 0.816, 0.659], // #EAD0A8
  hazeMid: [0.494, 0.447, 0.400],      // #7E7266
  hazeDeep: [0.227, 0.200, 0.176],     // #3A332D
  coolCore: [0.922, 0.957, 1.0],       // #EBF4FF
  coolShoulder: [0.337, 0.580, 0.949], // #5694F2
  coolHalo: [0.145, 0.345, 0.780],     // #2558C7
}

const REST_PINCH_X = 0.595
const REST_PINCH_Y = 0.62

const VERT_SRC = `#version 300 es
  precision highp float;
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  void main() {
    gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
  }
`

const FRAG_SRC = `#version 300 es
  precision highp float;

  uniform vec2  u_res;
  uniform float u_needleT;
  uniform float u_openT;
  uniform float u_clock;
  uniform float u_pinchX;
  uniform float u_pinchY;
  uniform float u_mobile;
  uniform float u_mobileWarmCenterY;
  uniform float u_mobileWarmHalfH;
  uniform float u_mobileSplitY;
  uniform float u_mobileFocusY;
  uniform float u_pulse;
  uniform float u_reduced;

  uniform vec3 u_warmCore;
  uniform vec3 u_warmShoulder;
  uniform vec3 u_hazeMid;
  uniform vec3 u_hazeDeep;
  uniform vec3 u_coolCore;
  uniform vec3 u_coolShoulder;
  uniform vec3 u_coolHalo;

  out vec4 fragColor;

  float ignNoise(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y);
    float aspect = u_res.x / max(1.0, u_res.y);

    // Inharmonic atmospheric breathing (0.23 / 0.37 / 0.61 rad/s)
    float breatheScale = (1.0 - u_reduced) * u_openT;
    float b1 = sin(u_clock * 0.23);
    float b2 = sin(u_clock * 0.37 + 1.4);
    float b3 = sin(u_clock * 0.61 + 2.9);
    float breathIntensity = 1.0 + breatheScale * (0.024 * b1 + 0.016 * b2 + 0.010 * b3);
    float breathHaze = 1.0 + breatheScale * (0.045 * b2 - 0.028 * b1);
    float microDrift = breatheScale * (0.0036 * b1 + 0.0020 * b3);

    vec3 baseCol = vec3(0.0196, 0.0196, 0.0275); // #050507
    vec3 col = baseCol;

    if (u_mobile < 0.5) {
      float px = u_pinchX;
      float py = u_pinchY + microDrift;
      float dx = uv.x - px;

      // Phase 1 opposing needle convergence (0.0s -> 1.0s)
      float frontL = mix(-0.02, px, u_needleT);
      float frontR = mix(1.02, px, u_needleT);
      float maskL = smoothstep(frontL + 0.035, frontL - 0.015, uv.x);
      float maskR = smoothstep(frontR - 0.035, frontR + 0.015, uv.x);

      // Wide protective left warm cone cradling display headline + CTAs across all 4 locales
      float leftRatio = clamp(uv.x / max(0.001, px), 0.0, 1.0);
      float axisY_L = mix(0.625, py, pow(leftRatio, 1.85));
      float dL = max(0.0, -dx);
      float slopeL = mix(0.03, 0.58, u_openT);
      float waistL = mix(0.005, 0.022, u_openT);
      float hLBase = waistL + pow(dL, 0.88) * slopeL;
      float dyL = uv.y - axisY_L;
      float lowerPad = max(0.0, 0.64 - py) * 0.34 * (1.0 - leftRatio * 0.60) * u_openT;
      float upperPad = max(0.0, py - 0.62) * 0.32 * (1.0 - leftRatio * 0.60) * u_openT;
      float hL = dyL >= 0.0 ? (hLBase + lowerPad) : (hLBase + upperPad);
      float uL = abs(dyL) / max(0.0035, hL);

      // Velvety taupe-sepia upper haze rising toward top bar, kept dark along top rim
      float leftPresence = smoothstep(px + 0.12, 0.04, uv.x);
      float upperDist = max(0.0, axisY_L - uv.y);
      float lowerDist = max(0.0, uv.y - axisY_L);
      float hazeSpanUp = mix(0.08, 0.54, u_openT);
      float hazeUp = exp(-pow(upperDist / max(0.04, hazeSpanUp), 1.48));
      float hazeDown = exp(-pow(lowerDist / max(0.04, mix(0.06, 0.38, u_openT)), 1.65));
      float hazeField = (uv.y < axisY_L ? hazeUp : hazeDown) * leftPresence * u_openT * breathHaze;

      float topClear = smoothstep(0.02, 0.22, uv.y);
      vec3 hazeTint = mix(u_hazeDeep, u_hazeMid, clamp(hazeField * 1.15, 0.0, 1.0));
      col += hazeTint * hazeField * (0.26 + 0.62 * topClear) * 0.72;

      // Luminous warm ivory core + champagne shoulder
      float leftZone = smoothstep(0.032, -0.016, dx) * maskL;
      float corePlateauL = smoothstep(1.14, 0.52, uL);
      float shoulderL = exp(-uL * uL * 1.10);
      float outerVeilL = exp(-uL * uL * 0.34);
      float needleLineL = exp(-pow(abs(dyL) / (0.0042 + dL * 0.007), 2.0)) * (1.0 - u_openT * 0.65);

      vec3 warmBeamCol = mix(u_warmShoulder, u_warmCore, clamp(corePlateauL * 0.94 + 0.06, 0.0, 1.0));
      float warmEnergy = leftZone * (
        outerVeilL * 0.24 * u_openT +
        shoulderL * 0.62 * u_openT +
        corePlateauL * 0.78 * u_openT +
        needleLineL * 1.02
      );

      float axialBoostL = mix(1.06, 0.98, clamp(dL / max(0.01, px), 0.0, 1.0));
      col = mix(col, warmBeamCol, clamp(corePlateauL * leftZone * u_openT * 0.97, 0.0, 0.985));
      col += warmBeamCol * warmEnergy * 0.22 * axialBoostL * breathIntensity;
      col += u_warmCore * needleLineL * leftZone * 0.76;

      // Right cool cerulean cone with strict luminance cap (<= 0.31) across dispatch links
      float dR = max(0.0, dx);
      float rightZone = smoothstep(-0.018, 0.022, dx) * maskR;
      float slopeR = mix(0.02, 0.26, u_openT);
      float waistR = mix(0.0042, 0.012, u_openT);
      float hR = waistR + dR * slopeR;
      float dyR = uv.y - py;
      float uR = abs(dyR) / max(0.0032, hR);

      float haloR = exp(-uR * uR * 0.38);
      float shoulderR = exp(-uR * uR * 1.22);
      float coreR = exp(-uR * uR * 3.6);
      float corePinchDecay = exp(-dR * 24.0);
      float needleLineR = exp(-pow(abs(dyR) / (0.0038 + dR * 0.006), 2.0)) * (1.0 - u_openT * 0.72);

      float chromaShift = smoothstep(0.32, 1.35, uR) * u_openT;
      vec3 coolShoulderCol = mix(u_coolShoulder, u_coolHalo, chromaShift * 0.56);

      float rightAxial = mix(1.0, 0.78, clamp(dR / max(0.01, 1.0 - px), 0.0, 1.0));
      vec3 coolGlow = (
        u_coolHalo * haloR * 0.28 * u_openT +
        coolShoulderCol * shoulderR * 0.30 * u_openT +
        u_coolCore * coreR * 0.62 * corePinchDecay * u_openT +
        u_coolCore * needleLineR * 0.88 +
        u_coolShoulder * needleLineR * 0.36
      ) * rightZone * rightAxial * breathIntensity;

      float snippetFieldMask = smoothstep(0.022, 0.065, dR) * u_openT;
      float coolLum = dot(coolGlow, vec3(0.2126, 0.7152, 0.0722));
      float maxSnippetLum = mix(1.25, 0.31, snippetFieldMask);
      if (coolLum > maxSnippetLum) {
        coolGlow *= maxSnippetLum / max(0.0001, coolLum);
      }
      col += coolGlow;

      // Tight focal pinch collision flare confined to x ~ px
      float meet = smoothstep(0.84, 1.0, u_needleT);
      vec2 dp = vec2(dx * aspect, uv.y - py);
      float distTight = length(vec2(dp.x * 2.15, dp.y * 2.35));
      float distWide = length(vec2(dp.x * 1.45, dp.y * 1.45));

      float pinchCore = exp(-distTight * distTight * 360.0);
      float pinchBloom = exp(-distWide * distWide * 48.0);
      float sideBlend = smoothstep(-0.035, 0.035, dx);
      float pinchRightFade = smoothstep(0.072, 0.015, dR);
      vec3 pinchHue = mix(u_warmShoulder, u_coolShoulder, sideBlend);
      vec3 pinchWhite = mix(u_warmCore, u_coolCore, sideBlend);

      float pulseBoost = 1.0 + u_pulse * 0.65;
      col += pinchHue * pinchBloom * meet * (0.44 + 0.18 * u_openT) * pulseBoost * pinchRightFade;
      col += pinchWhite * pinchCore * meet * (0.85 + 0.22 * u_openT) * pulseBoost * pinchRightFade;

      if (u_pulse > 0.001) {
        float ringR = (1.0 - u_pulse) * 0.22;
        float ringDist = length(vec2(dx * aspect * 0.9, uv.y - py));
        float ring = exp(-pow((ringDist - ringR) / 0.020, 2.0)) * u_pulse * 0.34 * mix(1.0, 0.35, snippetFieldMask);
        col += pinchWhite * ring;
      }
    } else {
      // Mobile vertical-split biconical beam dynamically aligned to DOM gap
      float waistY = u_mobileSplitY + microDrift * 0.35;
      float needleFrontL = mix(-0.02, 0.5, u_needleT);
      float needleFrontR = mix(1.02, 0.5, u_needleT);
      float needleHoriz = (
        smoothstep(needleFrontL + 0.05, needleFrontL - 0.01, uv.x) * step(uv.x, 0.52) +
        smoothstep(needleFrontR - 0.05, needleFrontR + 0.01, uv.x) * step(0.48, uv.x)
      );
      float waistLine = exp(-pow((uv.y - waistY) / 0.0048, 2.0)) * clamp(needleHoriz, 0.0, 1.0);

      float aboveSplit = smoothstep(waistY + 0.004, waistY - 0.042, uv.y);
      float uWarm = abs(uv.y - u_mobileWarmCenterY) / max(0.012, mix(0.012, u_mobileWarmHalfH, u_openT));
      float warmCoreMask = smoothstep(1.18, 0.62, uWarm) * u_openT * aboveSplit;
      float warmShoulder = exp(-uWarm * uWarm * 1.18) * u_openT * aboveSplit;

      float topHaze = exp(-pow(max(0.0, u_mobileWarmCenterY - uv.y) / 0.20, 1.5)) * u_openT * smoothstep(0.0, 0.11, uv.y) * aboveSplit;
      col += mix(u_hazeDeep, u_hazeMid, topHaze) * topHaze * 0.58 * breathHaze;

      vec3 warmCol = mix(u_warmShoulder, u_warmCore, clamp(warmCoreMask * 0.94 + 0.06, 0.0, 1.0));
      col = mix(col, warmCol, clamp(warmCoreMask * 0.97, 0.0, 0.985));
      col += u_warmShoulder * warmShoulder * 0.18 * breathIntensity;

      float belowSplit = smoothstep(waistY - 0.004, waistY + 0.036, uv.y) * u_openT;
      float dyFocus = (uv.y - u_mobileFocusY) / 0.125;
      float focusBand = exp(-dyFocus * dyFocus * 1.4);
      float xSpread = exp(-pow((uv.x - 0.5) / 0.78, 2.0));
      vec3 mobileCool = (
        u_coolHalo * belowSplit * xSpread * (0.14 + 0.30 * focusBand) +
        u_coolShoulder * belowSplit * xSpread * focusBand * 0.26
      ) * breathIntensity;

      float mobileCoolLum = dot(mobileCool, vec3(0.2126, 0.7152, 0.0722));
      if (mobileCoolLum > 0.26) {
        mobileCool *= 0.26 / max(0.0001, mobileCoolLum);
      }
      col += mobileCool;

      float sideMix = smoothstep(0.32, 0.68, uv.x);
      vec3 waistCol = mix(u_warmCore, u_coolCore, sideMix);
      float meet = smoothstep(0.84, 1.0, u_needleT);
      float seamBand = exp(-pow((uv.y - waistY) / 0.015, 2.0));
      float pinchGlow = exp(-pow((uv.x - 0.5) * 2.6, 2.0)) * seamBand;
      float pulseBoost = 1.0 + u_pulse * 0.65;
      col += waistCol * waistLine * (1.0 - u_openT * 0.58) * 0.88;
      col += mix(u_warmShoulder, u_coolShoulder, sideMix) * pinchGlow * meet * 0.52 * pulseBoost;
      col += waistCol * exp(-pow((uv.x - 0.5) * 5.2, 2.0) - pow((uv.y - waistY) * 62.0, 2.0)) * meet * 0.78 * pulseBoost;
    }

    // Filmic tone compression & interleaved gradient anti-banding noise
    col = col / (1.0 + max(vec3(0.0), col - vec3(0.92)) * 0.65);
    float grain = (ignNoise(gl_FragCoord.xy) - 0.5) * (3.2 / 255.0);
    col = clamp(col + vec3(grain), 0.0, 1.0);

    fragColor = vec4(col, 1.0);
  }
`

const state = {
  isMobile: false,
  stageWidth: 1200,
  stageHeight: 680,
  dpr: 1,
  ignitionElapsed: 0,
  clock: 0,
  needleT: 0,
  openT: 0,
  pinchY: REST_PINCH_Y,
  pinchVel: 0,
  targetPinchY: REST_PINCH_Y,
  pointerInside: false,
  pointerNormY: REST_PINCH_Y,
  mobileWarmCenterY: 0.26,
  mobileWarmHalfH: 0.15,
  mobileSplitY: 0.45,
  mobileFocusY: 0.72,
  mobileTargetY: 0.72,
  mobileVel: 0,
  pulse: 0,
  isVisible: true,
  rafId: 0,
  lastFrameTime: 0,
}

let rendererMode = '2d'
let gl = null
let glProg = null
let glVao = null
let uniforms = {}
let ctx2d = null
let reducedMotionMQ = null
let finePointerMQ = null
let io = null
let ro = null
let snippetMetrics = []

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function mix(a, b, t) {
  return a + (b - a) * t
}

function cubicBezierY(t, p1x, p1y, p2x, p2y) {
  const c = clamp(t, 0, 1)
  if (c === 0 || c === 1) return c
  let u = c
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u
    const x = 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u
    const dx = 3 * inv * inv * p1x + 6 * inv * u * (p2x - p1x) + 3 * u * u * (1 - p2x)
    if (Math.abs(dx) < 1e-5) break
    u = clamp(u - (x - c) / dx, 0, 1)
  }
  const inv = 1 - u
  return 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u
}

function easeOutOptical(t) {
  return cubicBezierY(t, 0.23, 1, 0.32, 1)
}

function easeOutCubic(t) {
  const c = clamp(t, 0, 1)
  return 1 - Math.pow(1 - c, 3)
}

function rgbCss(tuple, alpha) {
  return `rgba(${Math.round(tuple[0] * 255)}, ${Math.round(tuple[1] * 255)}, ${Math.round(tuple[2] * 255)}, ${alpha})`
}

function isReducedMotion() {
  return Boolean(reducedMotionMQ?.matches)
}

function compileShader(context, type, source) {
  const shader = context.createShader(type)
  if (!shader) return null
  context.shaderSource(shader, source)
  context.compileShader(shader)
  if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
    context.deleteShader(shader)
    return null
  }
  return shader
}

function initRenderer() {
  const canvas = canvasEl.value
  if (!canvas) return
  let context = null
  try {
    context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    })
  } catch {
    context = null
  }

  if (context) {
    const vs = compileShader(context, context.VERTEX_SHADER, VERT_SRC)
    const fs = compileShader(context, context.FRAGMENT_SHADER, FRAG_SRC)
    if (vs && fs) {
      const prog = context.createProgram()
      if (prog) {
        context.attachShader(prog, vs)
        context.attachShader(prog, fs)
        context.linkProgram(prog)
        const linked = context.getProgramParameter(prog, context.LINK_STATUS)
        context.deleteShader(vs)
        context.deleteShader(fs)
        if (linked) {
          gl = context
          glProg = prog
          glVao = gl.createVertexArray()
          gl.useProgram(glProg)
          const names = [
            'u_res',
            'u_needleT',
            'u_openT',
            'u_clock',
            'u_pinchX',
            'u_pinchY',
            'u_mobile',
            'u_mobileWarmCenterY',
            'u_mobileWarmHalfH',
            'u_mobileSplitY',
            'u_mobileFocusY',
            'u_pulse',
            'u_reduced',
            'u_warmCore',
            'u_warmShoulder',
            'u_hazeMid',
            'u_hazeDeep',
            'u_coolCore',
            'u_coolShoulder',
            'u_coolHalo',
          ]
          uniforms = {}
          for (const name of names) {
            uniforms[name] = gl.getUniformLocation(glProg, name)
          }
          rendererMode = 'webgl2'
          return
        }
        context.deleteProgram(prog)
      }
    } else {
      if (vs) context.deleteShader(vs)
      if (fs) context.deleteShader(fs)
    }
  }

  ctx2d = canvas.getContext('2d', { alpha: false })
  rendererMode = '2d'
}

function renderWebGL2() {
  const canvas = canvasEl.value
  if (!gl || !glProg || !canvas) return
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.useProgram(glProg)
  gl.bindVertexArray(glVao)

  gl.uniform2f(uniforms.u_res, canvas.width, canvas.height)
  gl.uniform1f(uniforms.u_needleT, state.needleT)
  gl.uniform1f(uniforms.u_openT, state.openT)
  gl.uniform1f(uniforms.u_clock, state.clock)
  gl.uniform1f(uniforms.u_pinchX, REST_PINCH_X)
  gl.uniform1f(uniforms.u_pinchY, state.pinchY)
  gl.uniform1f(uniforms.u_mobile, state.isMobile ? 1.0 : 0.0)
  gl.uniform1f(uniforms.u_mobileWarmCenterY, state.mobileWarmCenterY)
  gl.uniform1f(uniforms.u_mobileWarmHalfH, state.mobileWarmHalfH)
  gl.uniform1f(uniforms.u_mobileSplitY, state.mobileSplitY)
  gl.uniform1f(uniforms.u_mobileFocusY, state.mobileFocusY)
  gl.uniform1f(uniforms.u_pulse, state.pulse)
  gl.uniform1f(uniforms.u_reduced, isReducedMotion() ? 1.0 : 0.0)

  gl.uniform3fv(uniforms.u_warmCore, PALETTE.warmCore)
  gl.uniform3fv(uniforms.u_warmShoulder, PALETTE.warmShoulder)
  gl.uniform3fv(uniforms.u_hazeMid, PALETTE.hazeMid)
  gl.uniform3fv(uniforms.u_hazeDeep, PALETTE.hazeDeep)
  gl.uniform3fv(uniforms.u_coolCore, PALETTE.coolCore)
  gl.uniform3fv(uniforms.u_coolShoulder, PALETTE.coolShoulder)
  gl.uniform3fv(uniforms.u_coolHalo, PALETTE.coolHalo)

  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

function renderCanvas2D() {
  if (!ctx2d) return
  const w = state.stageWidth
  const h = state.stageHeight
  const dpr = state.dpr

  ctx2d.save()
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx2d.fillStyle = '#050507'
  ctx2d.fillRect(0, 0, w, h)

  const openT = state.openT
  const needleT = state.needleT

  if (!state.isMobile) {
    const px = w * REST_PINCH_X
    const py = h * state.pinchY

    if (openT > 0.01) {
      const hazeGrad = ctx2d.createRadialGradient(
        px * 0.42,
        py * 0.72,
        h * 0.05,
        px * 0.42,
        py * 0.52,
        Math.max(w * 0.65, h * 0.75),
      )
      hazeGrad.addColorStop(0, rgbCss(PALETTE.hazeMid, 0.56 * openT))
      hazeGrad.addColorStop(0.55, rgbCss(PALETTE.hazeDeep, 0.42 * openT))
      hazeGrad.addColorStop(1, 'rgba(5, 5, 7, 0)')
      ctx2d.fillStyle = hazeGrad
      ctx2d.fillRect(0, 0, w, h)
    }

    const frontL = mix(-0.02 * w, px, needleT)
    const halfHLeft = h * (mix(0.006, 0.018, openT) + REST_PINCH_X * mix(0.03, 0.48, openT))
    const leftAxisY = h * 0.625

    ctx2d.save()
    ctx2d.beginPath()
    ctx2d.moveTo(0, leftAxisY - halfHLeft * 1.45)
    ctx2d.lineTo(frontL, py - h * mix(0.005, 0.022, openT))
    ctx2d.lineTo(frontL, py + h * mix(0.005, 0.022, openT))
    ctx2d.lineTo(0, leftAxisY + halfHLeft * 1.45)
    ctx2d.closePath()

    const warmGrad = ctx2d.createLinearGradient(0, leftAxisY - halfHLeft, 0, leftAxisY + halfHLeft)
    warmGrad.addColorStop(0, rgbCss(PALETTE.warmShoulder, 0))
    warmGrad.addColorStop(0.22, rgbCss(PALETTE.warmShoulder, 0.72 * openT))
    warmGrad.addColorStop(0.5, rgbCss(PALETTE.warmCore, Math.max(0.85, openT)))
    warmGrad.addColorStop(0.78, rgbCss(PALETTE.warmShoulder, 0.72 * openT))
    warmGrad.addColorStop(1, rgbCss(PALETTE.warmShoulder, 0))
    ctx2d.fillStyle = warmGrad
    ctx2d.fill()
    ctx2d.restore()

    const frontR = mix(1.02 * w, px, needleT)
    const rightSpan = w - px
    const halfHRight = h * (mix(0.005, 0.013, openT) + (1 - REST_PINCH_X) * mix(0.02, 0.26, openT))

    ctx2d.save()
    ctx2d.globalCompositeOperation = 'lighter'
    ctx2d.beginPath()
    ctx2d.moveTo(frontR, py - h * mix(0.004, 0.015, openT))
    ctx2d.lineTo(w, py - halfHRight * 1.6)
    ctx2d.lineTo(w, py + halfHRight * 1.6)
    ctx2d.lineTo(frontR, py + h * mix(0.004, 0.015, openT))
    ctx2d.closePath()

    const coolGrad = ctx2d.createLinearGradient(px, py - halfHRight * 1.4, px, py + halfHRight * 1.4)
    coolGrad.addColorStop(0, rgbCss(PALETTE.coolHalo, 0))
    coolGrad.addColorStop(0.26, rgbCss(PALETTE.coolHalo, 0.34 * openT))
    coolGrad.addColorStop(0.5, rgbCss(PALETTE.coolShoulder, 0.42 * openT))
    coolGrad.addColorStop(0.74, rgbCss(PALETTE.coolHalo, 0.34 * openT))
    coolGrad.addColorStop(1, rgbCss(PALETTE.coolHalo, 0))
    ctx2d.fillStyle = coolGrad
    ctx2d.fill()

    if (needleT > 0.82) {
      const meet = clamp((needleT - 0.82) / 0.18, 0, 1)
      const rBloom = Math.min(54, Math.max(30, rightSpan * 0.14)) * (1 + state.pulse * 0.45)
      const pinchGrad = ctx2d.createRadialGradient(px, py, 2, px, py, rBloom)
      pinchGrad.addColorStop(0, rgbCss(PALETTE.warmCore, 0.9 * meet))
      pinchGrad.addColorStop(0.38, rgbCss(PALETTE.coolShoulder, 0.38 * meet))
      pinchGrad.addColorStop(1, 'rgba(5, 5, 7, 0)')
      ctx2d.fillStyle = pinchGrad
      ctx2d.beginPath()
      ctx2d.arc(px, py, rBloom, 0, Math.PI * 2)
      ctx2d.fill()
    }
    ctx2d.restore()
  } else {
    const splitPx = h * state.mobileSplitY
    const upperY = h * state.mobileWarmCenterY
    const warmR = Math.max(60, h * state.mobileWarmHalfH * 1.55)
    const warmGrad = ctx2d.createRadialGradient(w * 0.5, upperY, h * 0.03, w * 0.5, upperY, warmR)
    warmGrad.addColorStop(0, rgbCss(PALETTE.warmCore, 0.98 * Math.max(0.25, openT)))
    warmGrad.addColorStop(0.68, rgbCss(PALETTE.warmShoulder, 0.65 * openT))
    warmGrad.addColorStop(1, 'rgba(5, 5, 7, 0)')
    ctx2d.fillStyle = warmGrad
    ctx2d.fillRect(0, 0, w, Math.max(0, splitPx - 6))

    const focusY = h * state.mobileFocusY
    const coolGrad = ctx2d.createRadialGradient(w * 0.5, focusY, h * 0.02, w * 0.5, focusY, h * 0.24)
    coolGrad.addColorStop(0, rgbCss(PALETTE.coolShoulder, 0.34 * openT))
    coolGrad.addColorStop(0.55, rgbCss(PALETTE.coolHalo, 0.22 * openT))
    coolGrad.addColorStop(1, 'rgba(5, 5, 7, 0)')
    ctx2d.fillStyle = coolGrad
    ctx2d.fillRect(0, splitPx + 6, w, Math.max(0, h - splitPx))
  }

  ctx2d.restore()
}

function renderFrame() {
  if (rendererMode === 'webgl2') renderWebGL2()
  else renderCanvas2D()
}

function measureSnippets() {
  const stage = stageEl.value
  const list = snippetsEl.value
  const copy = copyEl.value
  if (!stage || !list) return
  const stageRect = stage.getBoundingClientRect()
  if (stageRect.width < 1 || stageRect.height < 1) return

  const links = list.querySelectorAll('.beam-snippet')
  snippetMetrics = Array.from(links).map((el) => {
    const r = el.getBoundingClientRect()
    return {
      x: (r.left + r.width * 0.5 - stageRect.left) / stageRect.width,
      y: (r.top + r.height * 0.5 - stageRect.top) / stageRect.height,
    }
  })

  if (copy) {
    const copyRect = copy.getBoundingClientRect()
    const snipRect = list.getBoundingClientRect()
    if (copyRect.height > 1 && snipRect.height > 1) {
      const copyTop = (copyRect.top - stageRect.top) / stageRect.height
      const copyBot = (copyRect.bottom - stageRect.top) / stageRect.height
      const snipTop = (snipRect.top - stageRect.top) / stageRect.height
      const centerY = (copyTop + copyBot) * 0.5
      const splitY = clamp((copyBot + snipTop) * 0.5, copyBot + 0.012, Math.max(copyBot + 0.018, snipTop - 0.008))
      const halfH = Math.min(splitY - centerY - 0.018, (copyBot - copyTop) * 0.5 + 0.05)

      state.mobileWarmCenterY = clamp(centerY, 0.14, 0.44)
      state.mobileSplitY = clamp(splitY, 0.30, 0.64)
      state.mobileWarmHalfH = clamp(halfH, 0.09, 0.24)

      if (hoveredIdx.value === -1 && snippetMetrics.length >= 4) {
        state.mobileTargetY = clamp(snippetMetrics[3].y, state.mobileSplitY + 0.08, 0.92)
      }
    }
  }
}

function updateSnippetIllumination() {
  const openT = state.openT
  const slopeR = mix(0.02, 0.26, openT)
  const waistR = mix(0.0042, 0.013, openT)
  const next = new Array(props.dispatches.length)

  for (let i = 0; i < props.dispatches.length; i++) {
    const m = snippetMetrics[i]
    if (!m) {
      next[i] = 0.52
      continue
    }
    let illum = 0
    if (!state.isMobile) {
      const dR = Math.max(0.03, m.x - REST_PINCH_X)
      const hR = waistR + dR * slopeR
      const u = Math.abs(m.y - state.pinchY) / Math.max(0.058, hR * 1.48)
      illum = openT * Math.exp(-u * u * 1.15)
    } else {
      const u = Math.abs(m.y - state.mobileFocusY) / 0.135
      illum = openT * Math.exp(-u * u * 1.2)
    }
    if (hoveredIdx.value === i) {
      illum = Math.max(illum, 0.96 * openT)
    }
    next[i] = Number(clamp(0.50 + 0.48 * illum, 0.50, 0.98).toFixed(3))
  }
  snippetOpacities.value = next
}

function resolveTargetAxis() {
  const minMobileY = clamp(state.mobileSplitY + 0.05, 0.42, 0.70)
  if (hoveredIdx.value !== -1 && snippetMetrics[hoveredIdx.value]) {
    const sy = snippetMetrics[hoveredIdx.value].y
    state.targetPinchY = clamp(sy, 0.20, 0.86)
    state.mobileTargetY = clamp(sy, minMobileY, 0.95)
    return
  }
  if (state.pointerInside && !state.isMobile) {
    state.targetPinchY = clamp(state.pointerNormY, 0.24, 0.84)
    return
  }
  state.targetPinchY = REST_PINCH_Y
  state.mobileTargetY = snippetMetrics[3]
    ? clamp(snippetMetrics[3].y, minMobileY, 0.92)
    : 0.72
}

function syncCopyReveal() {
  const shouldShow = isReducedMotion() || state.ignitionElapsed >= 0.9
  if (shouldShow !== copyRevealed.value) {
    copyRevealed.value = shouldShow
  }
}

function stopLoop() {
  if (state.rafId) {
    cancelAnimationFrame(state.rafId)
    state.rafId = 0
  }
}

function snapToReducedMotionFrame() {
  stopLoop()
  state.ignitionElapsed = 3.0
  state.needleT = 1.0
  state.openT = 1.0
  state.pulse = 0
  resolveTargetAxis()
  state.pinchY = state.targetPinchY
  state.pinchVel = 0
  state.mobileFocusY = state.mobileTargetY
  state.mobileVel = 0
  syncCopyReveal()
  renderFrame()
  updateSnippetIllumination()
}

function step(now) {
  state.rafId = 0
  if (typeof document !== 'undefined' && (document.hidden || !state.isVisible)) return
  if (isReducedMotion()) {
    snapToReducedMotionFrame()
    return
  }

  const dt = state.lastFrameTime ? Math.min(0.05, (now - state.lastFrameTime) / 1000) : 0.016
  state.lastFrameTime = now

  state.ignitionElapsed += dt
  state.needleT = easeOutCubic(clamp(state.ignitionElapsed / 1.0, 0, 1))
  state.openT = easeOutOptical(clamp((state.ignitionElapsed - 1.0) / 1.8, 0, 1))
  if (state.ignitionElapsed > 2.8) {
    state.clock += dt
  }

  resolveTargetAxis()
  const stiffness = 68
  const damping = 13.5

  const forceY = (state.targetPinchY - state.pinchY) * stiffness
  state.pinchVel = (state.pinchVel + forceY * dt) * Math.exp(-damping * dt)
  state.pinchY += state.pinchVel * dt

  const forceM = (state.mobileTargetY - state.mobileFocusY) * stiffness
  state.mobileVel = (state.mobileVel + forceM * dt) * Math.exp(-damping * dt)
  state.mobileFocusY += state.mobileVel * dt

  if (state.pulse > 0.001) {
    state.pulse = Math.max(0, state.pulse - dt * 1.18)
  } else {
    state.pulse = 0
  }

  syncCopyReveal()
  renderFrame()
  updateSnippetIllumination()

  state.rafId = requestAnimationFrame(step)
}

function startLoop() {
  if (isReducedMotion()) {
    snapToReducedMotionFrame()
    return
  }
  if (typeof document !== 'undefined' && (document.hidden || !state.isVisible)) return
  if (state.rafId) return
  state.lastFrameTime = performance.now()
  state.rafId = requestAnimationFrame(step)
}

function syncStageGeometry() {
  const stage = stageEl.value
  const canvas = canvasEl.value
  if (!stage || !canvas || typeof window === 'undefined') return
  const rect = stage.getBoundingClientRect()
  const w = Math.max(1, Math.round(rect.width))
  const h = Math.max(1, Math.round(rect.height))
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const mobile = w <= 820

  state.stageWidth = w
  state.stageHeight = h
  state.dpr = dpr
  state.isMobile = mobile

  const targetW = Math.round(w * dpr)
  const targetH = Math.round(h * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }

  measureSnippets()
  renderFrame()
  updateSnippetIllumination()
}

function replayIgnition() {
  if (isReducedMotion()) {
    snapToReducedMotionFrame()
    return
  }
  state.ignitionElapsed = 0
  state.clock = 0
  state.needleT = 0
  state.openT = 0
  copyRevealed.value = false
  renderFrame()
  updateSnippetIllumination()
  startLoop()
}

function onPrimaryCtaClick() {
  state.pulse = 1.0
  if (isReducedMotion()) renderFrame()
  else startLoop()
}

function onStagePointerMove(e) {
  if (e.pointerType === 'touch' || !finePointerMQ?.matches || state.isMobile) return
  const stage = stageEl.value
  if (!stage) return
  const rect = stage.getBoundingClientRect()
  if (rect.height < 1) return
  state.pointerInside = true
  state.pointerNormY = clamp((e.clientY - rect.top) / rect.height, 0.16, 0.88)
}

function onStagePointerLeave(e) {
  if (e.pointerType === 'touch') return
  state.pointerInside = false
  hoveredIdx.value = -1
}

function onSnippetEnter(index, e) {
  if (e?.pointerType === 'touch' || (e && !finePointerMQ?.matches)) return
  hoveredIdx.value = index
  if (isReducedMotion()) snapToReducedMotionFrame()
}

function onSnippetLeave(index, e) {
  if (e?.pointerType === 'touch') return
  if (hoveredIdx.value === index) {
    hoveredIdx.value = -1
    if (isReducedMotion()) snapToReducedMotionFrame()
  }
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    hoveredIdx.value = -1
    state.pointerInside = false
    if (isReducedMotion()) snapToReducedMotionFrame()
    else startLoop()
  }
}

function onVisibilityChange() {
  if (document.hidden) stopLoop()
  else startLoop()
}

function onReducedMotionChange() {
  if (isReducedMotion()) snapToReducedMotionFrame()
  else startLoop()
}

watch(
  [lang, () => props.dispatches],
  async () => {
    await nextTick()
    syncStageGeometry()
  },
  { flush: 'post' },
)

onMounted(async () => {
  reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
  finePointerMQ = window.matchMedia('(hover: hover) and (pointer: fine)')

  initRenderer()
  await nextTick()
  syncStageGeometry()

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', syncStageGeometry, { passive: true })

  if (typeof reducedMotionMQ.addEventListener === 'function') {
    reducedMotionMQ.addEventListener('change', onReducedMotionChange)
  }

  if (typeof IntersectionObserver !== 'undefined' && stageEl.value) {
    io = new IntersectionObserver(
      (entries) => {
        state.isVisible = Boolean(entries[0]?.isIntersecting)
        if (!state.isVisible) stopLoop()
        else startLoop()
      },
      { threshold: 0.02 },
    )
    io.observe(stageEl.value)
  }

  if (typeof ResizeObserver !== 'undefined' && stageEl.value) {
    ro = new ResizeObserver(() => syncStageGeometry())
    ro.observe(stageEl.value)
  }

  if (isReducedMotion()) {
    snapToReducedMotionFrame()
  } else {
    startLoop()
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      syncStageGeometry()
    })
  }
})

onBeforeUnmount(() => {
  stopLoop()
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('resize', syncStageGeometry)
  }
  if (reducedMotionMQ && typeof reducedMotionMQ.removeEventListener === 'function') {
    reducedMotionMQ.removeEventListener('change', onReducedMotionChange)
  }
  if (io) {
    io.disconnect()
    io = null
  }
  if (ro) {
    ro.disconnect()
    ro = null
  }
  if (gl) {
    if (glVao) gl.deleteVertexArray(glVao)
    if (glProg) gl.deleteProgram(glProg)
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      // Ignore context release errors
    }
    gl = null
    glProg = null
    glVao = null
  }
  ctx2d = null
})
</script>

<template>
  <section
    ref="stageEl"
    class="beam-hero"
    @pointermove="onStagePointerMove"
    @pointerleave="onStagePointerLeave"
  >
    <canvas ref="canvasEl" class="beam-hero__canvas" aria-hidden="true" />

    <div class="beam-hero__top">
      <div class="beam-hero__byline">
        <img
          class="beam-hero__avatar"
          src="https://github.com/SEANPNEX.png"
          :alt="content.portraitAlt"
          width="32"
          height="32"
          decoding="async"
        />
        <span class="beam-hero__identity">
          <strong>{{ content.kicker }}</strong>
          <span class="beam-hero__sep" aria-hidden="true">·</span>
          <span>{{ content.portraitCaption }}</span>
        </span>
      </div>

      <div class="beam-hero__meta">
        <span class="beam-hero__stamp">{{ content.stageStamp }}</span>
        <button
          type="button"
          class="beam-hero__replay"
          :aria-label="content.replayLabel"
          :title="content.replayLabel"
          @click="replayIgnition"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2.75 7.75a5.25 5.25 0 1 1 1.4 3.6" />
            <path d="M2.75 4.25v3.5h3.5" />
          </svg>
        </button>
      </div>
    </div>

    <div class="beam-hero__main">
      <div class="beam-hero__copy-col">
        <div ref="copyEl" class="beam-hero__copy" :class="{ 'is-revealed': copyRevealed }">
          <div class="beam-hero__text">
            <h1>
              {{ content.headline }}
              <em>{{ content.headlineEm }}</em>
            </h1>
            <p class="beam-hero__intro">{{ content.intro }}</p>
          </div>

          <div class="beam-hero__actions">
            <a class="beam-hero__cta" href="#selected-work" @click="onPrimaryCtaClick">
              <span>{{ content.ctaPrimary }}</span>
              <span aria-hidden="true">↓</span>
            </a>
            <a class="beam-hero__secondary" :href="withBase(`${content.prefix}/blogs/0-start`)">
              <span>{{ content.ctaSecondary }}</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>

      <nav
        ref="snippetsEl"
        class="beam-hero__snippets"
        :aria-label="content.dispatchesLabel"
      >
        <a
          v-for="(item, idx) in dispatches"
          :key="item.link"
          class="beam-snippet"
          :class="{ 'is-focused': hoveredIdx === idx }"
          :href="withBase(item.link)"
          :style="{ opacity: snippetOpacities[idx] ?? 0.52 }"
          @pointerenter="onSnippetEnter(idx, $event)"
          @pointerleave="onSnippetLeave(idx, $event)"
          @focus="onSnippetEnter(idx)"
          @blur="onSnippetLeave(idx)"
        >
          <span class="beam-snippet__dot" aria-hidden="true" />
          <span class="beam-snippet__body">
            <strong>{{ item.title }}</strong> · {{ item.body }}
          </span>
          <span class="beam-snippet__arrow" aria-hidden="true">↗</span>
        </a>
      </nav>
    </div>
  </section>
</template>

<style scoped>
.beam-hero {
  position: relative;
  width: 100%;
  min-height: clamp(620px, calc(100svh - 64px), 780px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  isolation: isolate;
  background-color: #050507;
  background-image:
    radial-gradient(64% 56% at 24% 64%, rgba(255, 253, 247, 0.96) 0%, rgba(234, 208, 168, 0.68) 48%, rgba(58, 51, 45, 0.25) 78%, rgba(5, 5, 7, 0) 100%),
    radial-gradient(38% 36% at 84% 62%, rgba(235, 244, 255, 0.44) 0%, rgba(86, 148, 242, 0.30) 44%, rgba(5, 5, 7, 0) 88%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.beam-hero__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}

.beam-hero__top {
  position: relative;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px 40px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.beam-hero__byline {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.beam-hero__avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  filter: grayscale(0.75) contrast(1.02);
  border: 1px solid rgba(240, 239, 235, 0.28);
  flex: none;
}

.beam-hero__identity {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  line-height: 1.35;
  color: #b7becb;
}

.beam-hero__identity strong {
  color: #f3f4f6;
  font-weight: 600;
}

.beam-hero__sep {
  opacity: 0.45;
}

.beam-hero__meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex: none;
}

.beam-hero__stamp {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #a9b4c7;
}

.beam-hero__replay {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(11, 12, 15, 0.42);
  color: #dce4f0;
  cursor: pointer;
  transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out), transform 120ms var(--ease-out);
}

.beam-hero__replay:active {
  transform: scale(0.95);
}

/* No z-index / transform / opacity on main, copy-col, or copy so multiply blends cleanly into canvas */
.beam-hero__main {
  position: relative;
  flex: 1 1 auto;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 12px 40px 36px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 34%);
  align-items: stretch;
  gap: 56px;
  min-height: 0;
}

.beam-hero__copy-col {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding-bottom: 8%;
  min-width: 0;
}

.beam-hero__copy {
  max-width: 500px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 22px;
}

.beam-hero__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px;
  margin: -16px -18px;
  background-color: #ffffff;
  mix-blend-mode: multiply;
  opacity: 0;
  transform: translate3d(0, 8px, 0);
  will-change: opacity, transform;
  transition: opacity 720ms var(--ease-out), transform 720ms var(--ease-out);
}

.beam-hero__copy.is-revealed .beam-hero__text {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.beam-hero__text h1 {
  margin: 0;
  border: 0;
  font-family: var(--lf-font-display);
  font-size: clamp(42px, 5.2vw, 68px);
  font-weight: 400;
  line-height: 0.98;
  letter-spacing: -0.02em;
  color: #0b0b0d;
  text-wrap: balance;
}

.beam-hero__text h1 em {
  display: block;
  font-style: italic;
  color: #332d25;
}

.beam-hero__intro {
  margin: 0;
  max-width: 440px;
  font-size: 15.5px;
  font-weight: 400;
  line-height: 1.58;
  color: #22201d;
}

.beam-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  opacity: 0;
  transform: translate3d(0, 8px, 0);
  will-change: opacity, transform;
  transition: opacity 720ms var(--ease-out) 60ms, transform 720ms var(--ease-out) 60ms;
}

.beam-hero__copy.is-revealed .beam-hero__actions {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.beam-hero__cta,
.beam-hero__secondary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 11px 20px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none !important;
  transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out), transform 120ms var(--ease-out);
}

.beam-hero__cta {
  background-color: #0b0b0d;
  color: #ffffff !important;
  border: 1px solid #0b0b0d;
}

.beam-hero__secondary {
  background-color: rgba(255, 253, 247, 0.62);
  color: #0b0b0d !important;
  border: 1px solid rgba(11, 11, 13, 0.24);
}

.beam-hero__cta:active,
.beam-hero__secondary:active {
  transform: scale(0.97);
}

.beam-hero__cta:focus-visible,
.beam-hero__secondary:focus-visible {
  outline: 2px solid #0b0b0d;
  outline-offset: 3px;
}

.beam-hero__snippets {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 0 8px;
  gap: 8px;
  min-width: 0;
}

.beam-snippet {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 9px;
  width: 100%;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  background-color: transparent;
  color: #dce8ff !important;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.44;
  text-decoration: none !important;
  will-change: opacity, transform;
  transition:
    transform 240ms var(--ease-out),
    color 180ms var(--ease-out),
    background-color 180ms var(--ease-out),
    border-color 180ms var(--ease-out);
}

.beam-snippet:nth-child(1) { padding-left: 14px; }
.beam-snippet:nth-child(2) { padding-left: 30px; }
.beam-snippet:nth-child(3) { padding-left: 8px; }
.beam-snippet:nth-child(4) { padding-left: 24px; }
.beam-snippet:nth-child(5) { padding-left: 12px; }
.beam-snippet:nth-child(6) { padding-left: 28px; }
.beam-snippet:nth-child(7) { padding-left: 14px; }

.beam-snippet__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
  flex: none;
  transform: translate3d(0, -1px, 0);
  transition: opacity 180ms var(--ease-out);
}

.beam-snippet__body {
  flex: 1 1 auto;
  min-width: 0;
}

.beam-snippet__body strong {
  font-weight: 600;
  color: #ffffff;
}

.beam-snippet__arrow {
  flex: none;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  opacity: 0;
  transform: translate3d(-4px, 0, 0);
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);
}

.beam-snippet.is-focused,
.beam-snippet:focus-visible {
  color: #ffffff !important;
  background-color: rgba(5, 8, 16, 0.48);
  border-color: rgba(255, 255, 255, 0.24);
  transform: translate3d(3px, 0, 0);
}

.beam-snippet.is-focused .beam-snippet__dot,
.beam-snippet:focus-visible .beam-snippet__dot {
  opacity: 1;
}

.beam-snippet.is-focused .beam-snippet__arrow,
.beam-snippet:focus-visible .beam-snippet__arrow {
  opacity: 0.92;
  transform: translate3d(0, 0, 0);
}

@media (hover: hover) and (pointer: fine) {
  .beam-hero__replay:hover {
    background: rgba(255, 255, 255, 0.14);
    border-color: rgba(255, 255, 255, 0.32);
  }
  .beam-hero__cta:hover {
    background-color: #1f2127;
  }
  .beam-hero__secondary:hover {
    background-color: rgba(255, 253, 247, 0.86);
    border-color: rgba(11, 11, 13, 0.42);
  }
  .beam-snippet:hover {
    color: #ffffff !important;
  }
}

@media (max-width: 820px) {
  .beam-hero {
    min-height: 760px;
    background-image:
      radial-gradient(125% 44% at 50% 34%, rgba(255, 253, 247, 0.96) 0%, rgba(234, 208, 168, 0.72) 55%, rgba(58, 51, 45, 0.22) 86%, rgba(5, 5, 7, 0) 100%),
      radial-gradient(110% 42% at 50% 78%, rgba(235, 244, 255, 0.42) 0%, rgba(86, 148, 242, 0.30) 48%, rgba(5, 5, 7, 0) 90%);
  }
  .beam-hero__top {
    padding: 18px 20px 6px;
  }
  .beam-hero__main {
    grid-template-columns: minmax(0, 1fr);
    padding: 16px 20px 28px;
    gap: 46px;
  }
  .beam-hero__copy-col {
    justify-content: center;
    padding-top: 8px;
    padding-bottom: 4px;
  }
  .beam-hero__copy {
    max-width: 100%;
  }
  .beam-hero__snippets {
    padding: 4px 0;
    gap: 6px;
  }
  .beam-snippet:nth-child(n) {
    padding-left: 10px;
  }
}

@media (max-width: 520px) {
  .beam-hero__top {
    flex-wrap: wrap;
    gap: 10px;
  }
  .beam-hero__text h1 {
    font-size: 38px;
  }
  .beam-hero__actions {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .beam-hero__text,
  .beam-hero__actions {
    opacity: 1;
    transform: none;
    transition: none;
  }
  .beam-snippet,
  .beam-hero__cta,
  .beam-hero__secondary,
  .beam-hero__replay {
    transition: none;
  }
}

:lang(zh) .beam-hero__text h1,
:lang(ja) .beam-hero__text h1 {
  font-size: clamp(34px, 4.6vw, 56px);
  line-height: 1.14;
  letter-spacing: -0.01em;
}
:lang(zh) .beam-hero__text h1 em,
:lang(ja) .beam-hero__text h1 em {
  font-style: normal;
}
</style>
