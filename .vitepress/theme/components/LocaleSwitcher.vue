<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRoute, useRouter, withBase } from 'vitepress'
import { useText } from '../i18n.js'
import { prefersReducedMotion } from '../continuity.js'

const LOCALES = [
  { code: 'en', short: 'EN', native: 'English', city: 'New York', prefix: '' },
  { code: 'zh', short: '中文', native: '简体中文', city: 'Shanghai', prefix: '/zh' },
  { code: 'ja', short: '日本語', native: '日本語', city: 'Tokyo', prefix: '/jp' },
  { code: 'fr', short: 'FR', native: 'Français', city: 'Paris', prefix: '/fr' },
]

const CUTOUT_META = {
  en_skyline: { w: 249, h: 196 },
  en_liberty: { w: 80, h: 263 },
  en_brownstones: { w: 246, h: 191 },
  en_taxi: { w: 160, h: 64 },
  zh_pearl: { w: 265, h: 211 },
  zh_pavilion: { w: 252, h: 191 },
  zh_bund: { w: 224, h: 250 },
  zh_fuxing: { w: 440, h: 40 },
  ja_fuji: { w: 265, h: 99 },
  ja_pagoda: { w: 139, h: 261 },
  ja_torii: { w: 234, h: 244 },
  ja_shinkansen: { w: 440, h: 34 },
  fr_eiffel: { w: 126, h: 244 },
  fr_arc: { w: 212, h: 207 },
  fr_haussmann: { w: 200, h: 238 },
  fr_tram: { w: 240, h: 46 },
}

const SCENE_SPECS = {
  en: {
    far: { key: 'en_skyline', cls: 'cutout-en-skyline' },
    mid: { key: 'en_liberty', cls: 'cutout-en-liberty' },
    fore: { key: 'en_brownstones', cls: 'cutout-en-brownstones' },
    vehicles: [
      { key: 'en_taxi', cls: 'cutout-en-taxi', w: 58, start: 0.10, end: 0.90, bob: 0.45 },
      { key: 'en_taxi', cls: 'cutout-en-taxi', w: 58, start: 0.28, end: 0.98, bob: 0.45 },
    ],
  },
  zh: {
    far: { key: 'zh_pearl', cls: 'cutout-zh-pearl' },
    mid: { key: 'zh_pavilion', cls: 'cutout-zh-pavilion' },
    fore: { key: 'zh_bund', cls: 'cutout-zh-bund' },
    vehicles: [
      { key: 'zh_fuxing', cls: 'cutout-zh-fuxing', w: 198, start: 0.12, end: 0.96, bob: 0 },
    ],
  },
  ja: {
    far: { key: 'ja_fuji', cls: 'cutout-ja-fuji' },
    mid: { key: 'ja_pagoda', cls: 'cutout-ja-pagoda' },
    fore: { key: 'ja_torii', cls: 'cutout-ja-torii' },
    vehicles: [
      { key: 'ja_shinkansen', cls: 'cutout-ja-shinkansen', w: 204, start: 0.12, end: 0.96, bob: 0 },
    ],
  },
  fr: {
    far: { key: 'fr_eiffel', cls: 'cutout-fr-eiffel' },
    mid: { key: 'fr_arc', cls: 'cutout-fr-arc' },
    fore: { key: 'fr_haussmann', cls: 'cutout-fr-haussmann' },
    vehicles: [
      { key: 'fr_tram', cls: 'cutout-fr-tram', w: 126, start: 0.12, end: 0.96, bob: 0.35 },
    ],
  },
}

function cutoutSrc(key) {
  return withBase(`/images/locale-diorama/${key}.webp`)
}

const { lang, isDark } = useData()
const route = useRoute()
const router = useRouter()
const { t } = useText()

const rootEl = ref(null)
const triggerEl = ref(null)
const panelEl = ref(null)
const scenicZoneEl = ref(null)
const sceneMountEl = ref(null)
const fxCanvasEl = ref(null)
const globeMeridianA = ref(null)
const globeMeridianB = ref(null)

const isOpen = ref(false)
const reducedMotion = ref(false)
let finePointer = false
let isPageHidden = false

const activeCode = computed(() => {
  const match = LOCALES.find((l) => l.code === lang.value)
  return match ? match.code : 'en'
})

const activeLocale = computed(() => LOCALES.find((l) => l.code === activeCode.value) || LOCALES[0])
const previewCode = ref(activeCode.value)
const previewLocale = computed(() => LOCALES.find((l) => l.code === previewCode.value) || LOCALES[0])

/* ── Overlapping Per-Character Left-to-Right Blur-Morph (City & Native) ── */
const outgoingCity = ref('')
const outgoingNative = ref('')
const morphGen = ref(0)
let morphTimer = 0

function charsOf(str) {
  return Array.from(str).map((ch) => (ch === ' ' ? '\u00A0' : ch))
}

const currentCityChars = computed(() => charsOf(previewLocale.value.city))
const outgoingCityChars = computed(() => (outgoingCity.value ? charsOf(outgoingCity.value) : []))
const currentNativeChars = computed(() => charsOf(previewLocale.value.native))
const outgoingNativeChars = computed(() => (outgoingNative.value ? charsOf(outgoingNative.value) : []))

function triggerCaptionMorph(prevLoc, nextLoc) {
  if (morphTimer) {
    clearTimeout(morphTimer)
    morphTimer = 0
  }
  if (!isOpen.value || reducedMotion.value || !prevLoc || prevLoc.code === nextLoc.code) {
    outgoingCity.value = ''
    outgoingNative.value = ''
    return
  }
  outgoingCity.value = prevLoc.city
  outgoingNative.value = prevLoc.native
  morphGen.value += 1
  const maxLen = Math.max(
    prevLoc.city.length,
    nextLoc.city.length,
    prevLoc.native.length,
    nextLoc.native.length,
  )
  const totalMs = maxLen * 18 + 310
  morphTimer = window.setTimeout(() => {
    outgoingCity.value = ''
    outgoingNative.value = ''
    morphTimer = 0
  }, totalMs)
}

/* ── Math & Easing Helpers (Exact Pattern 24 Curves) ───────────────────── */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3)
const easeOutQuad = (t) => 1 - (1 - clamp01(t)) * (1 - clamp01(t))
const easeOutBack = (t, s = 1.18) => {
  const x = clamp01(t) - 1
  return 1 + (s + 1) * x * x * x + s * x * x
}

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

/* ── Architectural Divider Track SVGs (Day + Night Palette-Aware) ──────── */
function buildTrackSvgMarkup(locale, dark) {
  if (locale === 'ja' || locale === 'zh') {
    const deckTop = dark ? '#3B3935' : '#E3E1DA'
    const deckMid = dark ? '#2C2B27' : '#CFCBC2'
    const deckLow = dark ? '#201F1C' : '#B7B3A9'
    const pole = dark ? 'rgba(212, 210, 200, 0.30)' : 'rgba(99, 98, 92, 0.42)'
    const wire = dark ? 'rgba(212, 210, 200, 0.20)' : 'rgba(99, 98, 92, 0.26)'
    const rail = dark ? '#6F6D66' : '#96938A'
    const accent =
      locale === 'zh'
        ? (dark ? '#C07254' : '#9E5E34')
        : (dark ? '#7B93BA' : '#5F779B')
    return `
      <svg class="track-svg" viewBox="0 0 364 36" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="6.5" x2="364" y2="6.5" stroke="${wire}" stroke-width="0.7" />
        <line x1="0" y1="9.5" x2="364" y2="9.5" stroke="${wire}" stroke-width="0.55" />
        <g stroke="${pole}" stroke-width="1.1">
          <line x1="26" y1="4" x2="26" y2="27" /><line x1="23" y1="6.5" x2="31" y2="6.5" />
          <line x1="104" y1="4" x2="104" y2="27" /><line x1="101" y1="6.5" x2="109" y2="6.5" />
          <line x1="182" y1="4" x2="182" y2="27" /><line x1="179" y1="6.5" x2="187" y2="6.5" />
          <line x1="260" y1="4" x2="260" y2="27" /><line x1="257" y1="6.5" x2="265" y2="6.5" />
          <line x1="338" y1="4" x2="338" y2="27" /><line x1="335" y1="6.5" x2="343" y2="6.5" />
        </g>
        <rect x="0" y="25.5" width="364" height="2" fill="${deckTop}" />
        <rect x="0" y="27.5" width="364" height="5.5" fill="${deckMid}" />
        <rect x="0" y="33" width="364" height="3" fill="${deckLow}" />
        <line x1="0" y1="26.2" x2="364" y2="26.2" stroke="${rail}" stroke-width="0.85" />
        <line x1="0" y1="29.6" x2="364" y2="29.6" stroke="${accent}" stroke-opacity="0.52" stroke-width="1.15" />
      </svg>`
  }

  if (locale === 'en') {
    const curb = dark ? '#3E3D38' : '#D4D1C7'
    const road = dark ? '#262522' : '#43423E'
    const edge = dark ? '#1A1917' : '#2E2D29'
    const dash = dark ? '#D4A543' : '#E2B345'
    return `
      <svg class="track-svg" viewBox="0 0 364 36" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" y="25.5" width="364" height="2" fill="${curb}" />
        <rect x="0" y="27.5" width="364" height="6.5" fill="${road}" />
        <rect x="0" y="34" width="364" height="2" fill="${edge}" />
        <line x1="6" y1="30.8" x2="358" y2="30.8" stroke="${dash}" stroke-width="1.35" stroke-dasharray="12 10" />
      </svg>`
  }

  // fr: Parisian Haussmann stone boulevard tramway
  const stoneTop = dark ? '#3C3A36' : '#E6E2D8'
  const stoneMid = dark ? '#2B2A26' : '#D4CEC1'
  const stoneLow = dark ? '#1E1D1A' : '#BFB8A8'
  const rail = dark ? '#7D7B73' : '#8C8A82'
  const wire = dark ? 'rgba(212, 210, 200, 0.22)' : 'rgba(99, 98, 92, 0.28)'
  return `
    <svg class="track-svg" viewBox="0 0 364 36" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1="5" x2="364" y2="5" stroke="${wire}" stroke-width="0.65" />
      <rect x="0" y="26" width="364" height="2" fill="${stoneTop}" />
      <rect x="0" y="28" width="364" height="5.5" fill="${stoneMid}" />
      <rect x="0" y="33.5" width="364" height="2.5" fill="${stoneLow}" />
      <line x1="0" y1="27.8" x2="364" y2="27.8" stroke="${rail}" stroke-width="1" />
      <line x1="0" y1="30.6" x2="364" y2="30.6" stroke="${rail}" stroke-width="0.9" />
    </svg>`
}

/* ── Deterministic 6-Beat Pop-Up Travel-Book Engine ────────────────────── */
const engine = {
  locale: 'en',
  prevLocale: null,
  exitElapsed: 0,
  exitDuration: 0.21,
  tripActive: false,
  tripPhase: 1.0,
  tripElapsed: 3.2,
  tripDuration: 3.2,
  globeSpinT: 1.0,
  poseFrozen: false,
  rafId: null,
  lastMs: 0,
  cssW: 364,
  cssH: 196,
  dpr: 1,
}

let sceneNodes = {}
const assetImagePool = new Map()
let fxCtx = null

function updateGlobeMeridians(spinT) {
  const merA = globeMeridianA.value
  const merB = globeMeridianB.value
  if (!merA || !merB) return
  const tVal = easeOutCubic(clamp01(spinT))
  const angle = tVal * Math.PI * 2
  const rxA = Math.abs(Math.cos(angle)) * 4.4
  const rxB = Math.abs(Math.sin(angle)) * 4.4
  merA.setAttribute('rx', Math.max(0.25, rxA).toFixed(2))
  merA.style.opacity = rxA > 0.35 ? '1' : '0.18'
  merB.setAttribute('rx', Math.max(0.25, rxB).toFixed(2))
  merB.style.opacity = spinT > 0.01 && spinT < 0.99 && rxB > 0.35 ? '0.72' : '0'
}

function buildImgFilter(blurPx, dark) {
  const b = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : ''
  if (dark) {
    return b
      ? `brightness(0.90) contrast(1.06) saturate(1.04) ${b}`
      : 'brightness(0.90) contrast(1.06) saturate(1.04)'
  }
  return b || 'none'
}

function applyLandmarkPose(el, inT, outT, opts, dark) {
  if (!el) return
  const enter = opts.spring ? easeOutBack(inT, opts.spring) : easeOutCubic(inT)
  const exit = easeOutCubic(outT)
  const y = (1 - enter) * opts.yIn + exit * opts.yOut
  const sc = opts.scaleIn + enter * (1 - opts.scaleIn) - exit * 0.07
  const rx = (1 - enter) * opts.rotIn - exit * opts.rotOut
  const blur = (1 - easeOutCubic(inT)) * opts.blurIn + exit * 2.4
  const op = clamp01(inT * opts.opGain) * (1 - exit)

  el.style.opacity = op.toFixed(3)
  el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${sc.toFixed(4)}) rotateX(${rx.toFixed(2)}deg)`
  el.style.filter = buildImgFilter(blur, dark)
}

function renderAmbientParticles(locale, phase) {
  if (!fxCtx) return
  const w = engine.cssW
  const h = engine.cssH
  const dpr = engine.dpr
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  fxCtx.clearRect(0, 0, w, h)

  const dark = Boolean(isDark.value)
  const globalAlpha = clamp01(phase / 0.14)
  if (globalAlpha <= 0.01) return

  // Subtle twilight stars in Dark mode across upper-right sky
  if (dark) {
    fxCtx.save()
    for (let i = 0; i < 14; i += 1) {
      const sx = w * (0.38 + hash01(i * 11.3 + 1) * 0.58)
      const sy = 10 + hash01(i * 17.9 + 3) * (h * 0.52)
      const twinkle = 0.45 + 0.55 * Math.sin(phase * 12 + i * 1.9)
      const r = 0.65 + hash01(i * 5.7) * 0.8
      fxCtx.fillStyle = `rgba(234, 224, 200, ${(0.16 + twinkle * 0.24) * globalAlpha})`
      fxCtx.beginPath()
      fxCtx.arc(sx, sy, r, 0, Math.PI * 2)
      fxCtx.fill()
    }
    fxCtx.restore()
  }

  if (reducedMotion.value) return

  fxCtx.save()
  if (locale === 'ja') {
    // Drifting pale pink sakura petals
    for (let i = 0; i < 12; i += 1) {
      const seed = i * 29.7
      const x0 = w * (0.18 + hash01(seed + 1) * 0.82)
      const y0 = -10 + hash01(seed + 2) * (h * 0.6)
      const px = ((x0 - phase * (64 + hash01(seed + 3) * 48)) % (w + 34) + (w + 34)) % (w + 34) - 16
      const py = y0 + phase * (40 + hash01(seed + 4) * 44) + Math.sin(phase * 11 + i) * 4.5
      if (py > h - 16) continue
      const rot = phase * (4 + hash01(seed + 5) * 3.8) + i
      fxCtx.save()
      fxCtx.translate(px, py)
      fxCtx.rotate(rot)
      fxCtx.fillStyle = dark
        ? `rgba(244, 184, 198, ${(0.58 * globalAlpha).toFixed(3)})`
        : `rgba(226, 146, 166, ${(0.72 * globalAlpha).toFixed(3)})`
      fxCtx.beginPath()
      fxCtx.ellipse(0, 0, 3.4, 1.8, 0, 0, Math.PI * 2)
      fxCtx.fill()
      fxCtx.restore()
    }
  } else if (locale === 'zh') {
    // Rising warm terracotta-gold sky lanterns
    for (let i = 0; i < 6; i += 1) {
      const lx = w * (0.36 + hash01(i * 15.7) * 0.56) + Math.sin(phase * 8 + i * 1.7) * 4.5
      const ly = h * 0.72 - phase * (56 + hash01(i * 9.3) * 40) - (i % 3) * 18
      if (ly < 8 || ly > h - 22) continue
      const lw = 5.0 + (i % 2) * 1.2
      const lh = lw * 1.26
      const glowR = dark ? lw * 2.5 : lw * 1.6
      const rad = fxCtx.createRadialGradient(lx, ly, 0.5, lx, ly, glowR)
      rad.addColorStop(0, `rgba(246, 194, 108, ${(dark ? 0.52 : 0.30) * globalAlpha})`)
      rad.addColorStop(1, 'rgba(222, 118, 62, 0)')
      fxCtx.fillStyle = rad
      fxCtx.beginPath()
      fxCtx.arc(lx, ly, glowR, 0, Math.PI * 2)
      fxCtx.fill()

      fxCtx.fillStyle = `rgba(196, 82, 54, ${(0.86 * globalAlpha).toFixed(3)})`
      fxCtx.beginPath()
      fxCtx.roundRect(lx - lw / 2, ly - lh / 2, lw, lh, 2)
      fxCtx.fill()
      fxCtx.fillStyle = `rgba(255, 224, 148, ${(0.90 * globalAlpha).toFixed(3)})`
      fxCtx.beginPath()
      fxCtx.arc(lx, ly + lh * 0.16, lw * 0.24, 0, Math.PI * 2)
      fxCtx.fill()
    }
  } else if (locale === 'en') {
    // NYC pigeons gliding across upper Manhattan sky
    for (let i = 0; i < 5; i += 1) {
      const base = w * (0.30 + i * 0.14)
      const bx = ((base - phase * (74 + i * 13)) % (w + 36) + (w + 36)) % (w + 36) - 18
      const by = 22 + (i % 3) * 20 + Math.cos(phase * 14 + i * 2.0) * 4.5
      const flap = Math.sin(phase * 24 + i * 1.9) * 2.5
      fxCtx.strokeStyle = dark
        ? `rgba(214, 210, 198, ${(0.58 * globalAlpha).toFixed(3)})`
        : `rgba(76, 75, 70, ${(0.56 * globalAlpha).toFixed(3)})`
      fxCtx.lineWidth = 1.25
      fxCtx.lineCap = 'round'
      fxCtx.beginPath()
      fxCtx.moveTo(bx - 4.2, by - flap)
      fxCtx.quadraticCurveTo(bx - 1.6, by - 2.4, bx, by)
      fxCtx.quadraticCurveTo(bx + 1.6, by - 2.4, bx + 4.2, by - flap)
      fxCtx.stroke()
    }
  } else if (locale === 'fr') {
    // Parisian swallows & warm golden afternoon motes
    for (let i = 0; i < 4; i += 1) {
      const bx = ((w * (0.24 + i * 0.17) + phase * (72 + i * 14)) % (w + 36) + (w + 36)) % (w + 36) - 18
      const by = 20 + (i % 3) * 20 + Math.sin(phase * 13 + i * 1.8) * 4.5
      const flap = Math.sin(phase * 22 + i * 2.1) * 2.4
      fxCtx.strokeStyle = dark
        ? `rgba(228, 216, 192, ${(0.58 * globalAlpha).toFixed(3)})`
        : `rgba(88, 82, 74, ${(0.54 * globalAlpha).toFixed(3)})`
      fxCtx.lineWidth = 1.25
      fxCtx.lineCap = 'round'
      fxCtx.beginPath()
      fxCtx.moveTo(bx - 4.4, by - flap)
      fxCtx.quadraticCurveTo(bx - 1.7, by - 2.4, bx, by)
      fxCtx.quadraticCurveTo(bx + 1.7, by - 2.4, bx + 4.4, by - flap)
      fxCtx.stroke()
    }
    for (let i = 0; i < 8; i += 1) {
      const mx = w * (0.42 + hash01(i * 19.3) * 0.52) + Math.sin(phase * 7 + i) * 5.5
      const my = 18 + hash01(i * 23.1) * (h * 0.54) - phase * 12
      fxCtx.fillStyle = dark
        ? `rgba(234, 208, 168, ${(0.34 * globalAlpha).toFixed(3)})`
        : `rgba(186, 134, 68, ${(0.34 * globalAlpha).toFixed(3)})`
      fxCtx.beginPath()
      fxCtx.arc(mx, my, 1.5, 0, Math.PI * 2)
      fxCtx.fill()
    }
  }
  fxCtx.restore()
}

function renderTripAt(locale, rawPhase) {
  const phase = clamp01(Number(rawPhase))
  const dark = Boolean(isDark.value)
  const stageW = engine.cssW || scenicZoneEl.value?.clientWidth || 364

  for (const code of Object.keys(sceneNodes)) {
    const node = sceneNodes[code]
    const isActive = code === locale
    const isExiting =
      !isActive &&
      engine.prevLocale === code &&
      engine.tripActive &&
      !engine.poseFrozen &&
      !reducedMotion.value &&
      engine.exitElapsed < engine.exitDuration

    node.layer.classList.toggle('is-active', isActive)
    node.layer.classList.toggle('is-exiting', isExiting)

    if (isExiting) {
      const et = easeOutCubic(clamp01(engine.exitElapsed / engine.exitDuration))
      node.layer.style.opacity = (1 - et).toFixed(3)
      node.layer.style.transform = `translate3d(0, ${(et * 36).toFixed(2)}px, 0) rotateX(${(-et * 16).toFixed(2)}deg)`
      node.layer.style.filter = `blur(${(et * 2.4).toFixed(2)}px)`
    } else if (isActive) {
      node.layer.style.opacity = '1'
      node.layer.style.transform = 'none'
      node.layer.style.filter = 'none'
    } else {
      node.layer.style.opacity = '0'
      node.layer.style.transform = 'none'
      node.layer.style.filter = 'none'
    }
  }

  const node = sceneNodes[locale]
  if (!node) return

  // Beat 2 (0.02 -> 0.16): Divider track unfurls left-to-right
  const trkIn = reducedMotion.value ? 1 : easeOutCubic(clamp01((phase - 0.02) / 0.14))
  node.trackEl.style.opacity = trkIn > 0.01 ? '1' : '0'
  node.trackEl.style.clipPath = `inset(0 ${((1 - trkIn) * 100).toFixed(2)}% 0 0)`

  // Beat 3 (0.04 -> 0.28): Far landmark rises smoothly from behind the divider horizon
  const farIn = reducedMotion.value ? 1 : clamp01((phase - 0.04) / 0.24)
  applyLandmarkPose(
    node.farEl,
    farIn,
    0,
    { yIn: 76, yOut: 66, scaleIn: 0.92, rotIn: 14, rotOut: 16, blurIn: 3.5, opGain: 1.45, spring: 0 },
    dark,
  )

  // Beat 4 (0.12 -> 0.36): Midground hinges up like a pop-up travel book
  const midIn = reducedMotion.value ? 1 : clamp01((phase - 0.12) / 0.24)
  applyLandmarkPose(
    node.midEl,
    midIn,
    0,
    { yIn: 58, yOut: 56, scaleIn: 0.88, rotIn: 24, rotOut: 18, blurIn: 2.6, opGain: 1.85, spring: 1.15 },
    dark,
  )

  // Beat 5 (0.20 -> 0.44): Foreground snaps upright
  const foreIn = reducedMotion.value ? 1 : clamp01((phase - 0.20) / 0.24)
  applyLandmarkPose(
    node.foreEl,
    foreIn,
    0,
    { yIn: 44, yOut: 46, scaleIn: 0.90, rotIn: 18, rotOut: 16, blurIn: 2.0, opGain: 2.1, spring: 1.22 },
    dark,
  )

  // Beat 6 (0.08 -> 0.96): Real cutout vehicle(s) cruise left-to-right along divider track
  for (const v of node.vehicleEls) {
    const { el, cfg } = v
    if (reducedMotion.value && !engine.poseFrozen) {
      el.style.opacity = '0'
      continue
    }
    const span = Math.max(0.01, cfg.end - cfg.start)
    const vT = clamp01((phase - cfg.start) / span)
    const active = phase >= cfg.start && phase <= cfg.end
    const startX = -cfg.w - 12
    const endX = stageW + 18
    const cruiseT = vT < 0.5 ? 0.5 * easeOutQuad(vT * 2) * 0.3 + vT * 0.7 : vT
    const x = startX + cruiseT * (endX - startX)
    const bobY = cfg.bob ? Math.sin(phase * Math.PI * 10) * cfg.bob : 0
    const edgeFadeIn = clamp01(vT / 0.06)
    const edgeFadeOut = clamp01((1 - vT) / 0.06)
    const op = active ? edgeFadeIn * edgeFadeOut : 0

    el.style.opacity = op.toFixed(3)
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`
    el.style.filter = buildImgFilter(0, dark)
  }

  renderAmbientParticles(locale, phase)
}

function stopLoop() {
  if (engine.rafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(engine.rafId)
    engine.rafId = null
  }
  engine.lastMs = 0
}

function tick(now) {
  engine.rafId = null
  if (!isOpen.value || isPageHidden || engine.poseFrozen || reducedMotion.value) return

  const rawDt = Math.max(0.001, (now - (engine.lastMs || now)) / 1000)
  engine.lastMs = now
  const dt = Math.min(rawDt, 0.05)

  if (engine.prevLocale !== null) {
    engine.exitElapsed += dt
    if (engine.exitElapsed >= engine.exitDuration) {
      engine.prevLocale = null
    }
  }

  if (engine.globeSpinT < 1.0) {
    engine.globeSpinT = Math.min(1.0, engine.globeSpinT + dt / 0.84)
    updateGlobeMeridians(engine.globeSpinT)
  }

  if (engine.tripActive) {
    engine.tripElapsed += dt
    engine.tripPhase = clamp01(engine.tripElapsed / engine.tripDuration)
    renderTripAt(engine.locale, engine.tripPhase)

    if (engine.tripPhase >= 1.0) {
      engine.tripActive = false
      engine.tripPhase = 1.0
      engine.prevLocale = null
      updateGlobeMeridians(1.0)
      renderTripAt(engine.locale, 1.0)
      return
    }
    engine.rafId = window.requestAnimationFrame(tick)
  }
}

function wakeLoop() {
  if (typeof window === 'undefined' || !isOpen.value || isPageHidden || engine.poseFrozen) return
  if (reducedMotion.value) {
    engine.tripActive = false
    engine.tripPhase = 1.0
    engine.globeSpinT = 1.0
    engine.prevLocale = null
    updateGlobeMeridians(1.0)
    renderTripAt(engine.locale, 1.0)
    return
  }
  if (engine.rafId === null) {
    engine.lastMs = performance.now()
    engine.rafId = window.requestAnimationFrame(tick)
  }
}

function resizeFxCanvas() {
  const zone = scenicZoneEl.value
  const canvas = fxCanvasEl.value
  if (!zone || !canvas || typeof window === 'undefined') return
  const rect = zone.getBoundingClientRect()
  const w = Math.max(240, Math.round(rect.width || 364))
  const h = Math.max(150, Math.round(rect.height || 196))
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const bw = Math.round(w * dpr)
  const bh = Math.round(h * dpr)
  if (engine.cssW !== w || engine.cssH !== h || engine.dpr !== dpr || canvas.width !== bw || canvas.height !== bh) {
    engine.cssW = w
    engine.cssH = h
    engine.dpr = dpr
    canvas.width = bw
    canvas.height = bh
  }
  if (!fxCtx) fxCtx = canvas.getContext('2d')
  renderTripAt(engine.locale, engine.tripPhase)
}

function createCutoutImg(assetKey, extraClass) {
  const meta = CUTOUT_META[assetKey]
  const img = document.createElement('img')
  img.className = `cutout-img ${extraClass}`
  img.alt = ''
  img.decoding = 'async'
  img.loading = 'eager'
  img.draggable = false
  img.width = meta.w
  img.height = meta.h
  img.src = cutoutSrc(assetKey)
  if (!assetImagePool.has(assetKey)) {
    assetImagePool.set(assetKey, img)
  }
  img.addEventListener('load', () => {
    if (isOpen.value && !engine.tripActive) {
      renderTripAt(engine.locale, engine.tripPhase)
    }
  })
  return img
}

function mountScenes() {
  const mount = sceneMountEl.value
  if (!mount || typeof document === 'undefined') return
  mount.textContent = ''
  sceneNodes = {}

  for (const code of Object.keys(SCENE_SPECS)) {
    const spec = SCENE_SPECS[code]
    const layer = document.createElement('div')
    layer.className = 'scene-layer'
    layer.dataset.locale = code

    const farEl = spec.far ? createCutoutImg(spec.far.key, `layer-far ${spec.far.cls}`) : null
    if (farEl) layer.appendChild(farEl)

    const midEl = spec.mid ? createCutoutImg(spec.mid.key, `layer-mid ${spec.mid.cls}`) : null
    if (midEl) layer.appendChild(midEl)

    const foreEl = spec.fore ? createCutoutImg(spec.fore.key, `layer-fore ${spec.fore.cls}`) : null
    if (foreEl) layer.appendChild(foreEl)

    const trackEl = document.createElement('div')
    trackEl.className = `track-strip track-${code}`
    trackEl.innerHTML = buildTrackSvgMarkup(code, Boolean(isDark.value))
    layer.appendChild(trackEl)

    const railEl = document.createElement('div')
    railEl.className = 'vehicle-rail'
    const vehicleEls = spec.vehicles.map((vCfg) => {
      const vImg = createCutoutImg(vCfg.key, `layer-vehicle ${vCfg.cls}`)
      railEl.appendChild(vImg)
      return { el: vImg, cfg: vCfg }
    })
    layer.appendChild(railEl)

    mount.appendChild(layer)
    sceneNodes[code] = { layer, farEl, midEl, foreEl, trackEl, vehicleEls }
  }
}

function refreshAllTrackThemes() {
  const dark = Boolean(isDark.value)
  for (const code of Object.keys(sceneNodes)) {
    sceneNodes[code].trackEl.innerHTML = buildTrackSvgMarkup(code, dark)
  }
}

function startTrip(code, animateTrip = true) {
  if (!SCENE_SPECS[code]) return
  const outgoing = engine.locale
  engine.poseFrozen = false
  engine.locale = code

  if (!animateTrip || reducedMotion.value) {
    stopLoop()
    engine.prevLocale = null
    engine.tripActive = false
    engine.tripElapsed = engine.tripDuration
    engine.tripPhase = 1.0
    engine.globeSpinT = 1.0
    updateGlobeMeridians(1.0)
    renderTripAt(engine.locale, 1.0)
  } else {
    engine.prevLocale = outgoing !== code ? outgoing : null
    engine.exitElapsed = 0
    engine.tripActive = true
    engine.tripElapsed = 0
    engine.tripPhase = 0
    engine.globeSpinT = 0
    renderTripAt(engine.locale, 0)
    wakeLoop()
  }
}

function setPreviewLocale(nextCode) {
  if (nextCode === previewCode.value) return
  const prevLoc = LOCALES.find((l) => l.code === previewCode.value)
  const nextLoc = LOCALES.find((l) => l.code === nextCode)
  if (!nextLoc) return
  previewCode.value = nextCode
  triggerCaptionMorph(prevLoc, nextLoc)
  if (isOpen.value) {
    startTrip(nextCode, true)
  }
}

/* ── Route Navigation & Popover Lifecycle ──────────────────────────────── */
function buildLocaleHref(targetPrefix) {
  const rawPath = route.path || '/'
  const hash = typeof window !== 'undefined' ? window.location.hash || '' : ''
  let stripped = rawPath.replace(/^\/(?:zh|jp|fr)(?=\/|$)/, '')
  if (stripped === '' || stripped === '/' || stripped === '/index.html') {
    const root = targetPrefix ? `${targetPrefix}/` : '/'
    return `${root}${hash}`
  }
  if (!stripped.startsWith('/')) stripped = `/${stripped}`
  const nextPath = targetPrefix ? `${targetPrefix}${stripped}` : stripped
  return `${nextPath}${hash}`
}

function selectLocale(loc) {
  const href = buildLocaleHref(loc.prefix)
  closePopover()
  if (href) {
    router.go(href)
  }
}

function onOptionHover(code) {
  if (!finePointer) return
  setPreviewLocale(code)
}

function onOptionFocus(code) {
  setPreviewLocale(code)
}

function onOutsidePointerDown(e) {
  if (!isOpen.value || !rootEl.value) return
  if (!rootEl.value.contains(e.target)) {
    closePopover()
  }
}

function openPopover() {
  previewCode.value = activeCode.value
  outgoingCity.value = ''
  outgoingNative.value = ''
  isOpen.value = true
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', onOutsidePointerDown)
  }
  nextTick(() => {
    mountScenes()
    resizeFxCanvas()
    startTrip(previewCode.value, !reducedMotion.value)
  })
}

function closePopover() {
  if (!isOpen.value) return
  isOpen.value = false
  stopLoop()
  fxCtx = null
  sceneNodes = {}
  outgoingCity.value = ''
  outgoingNative.value = ''
  updateGlobeMeridians(1.0)
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', onOutsidePointerDown)
  }
}

function closeAndFocus() {
  closePopover()
  nextTick(() => {
    triggerEl.value?.focus()
  })
}

function toggleOpen() {
  if (isOpen.value) closePopover()
  else openPopover()
}

function focusOptionAt(index) {
  const buttons = panelEl.value?.querySelectorAll('[role="option"]')
  if (!buttons || !buttons.length) return
  const clamped = ((index % buttons.length) + buttons.length) % buttons.length
  buttons[clamped]?.focus()
}

function openAndFocusList() {
  if (!isOpen.value) openPopover()
  nextTick(() => {
    const idx = Math.max(
      0,
      LOCALES.findIndex((l) => l.code === activeCode.value),
    )
    focusOptionAt(idx)
  })
}

function onOptionKeydown(e, idx) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    focusOptionAt(idx + 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    focusOptionAt(idx - 1)
  } else if (e.key === 'Home') {
    e.preventDefault()
    focusOptionAt(0)
  } else if (e.key === 'End') {
    e.preventDefault()
    focusOptionAt(LOCALES.length - 1)
  } else if (e.key === 'Tab') {
    closePopover()
  }
}

watch(activeCode, (code) => {
  if (!isOpen.value) {
    previewCode.value = code
    engine.locale = code
  }
})

watch(isDark, () => {
  if (isOpen.value) {
    refreshAllTrackThemes()
    renderTripAt(engine.locale, engine.tripPhase)
  }
})

watch(
  () => route.path,
  () => {
    closePopover()
  },
)

function onVisibilityChange() {
  isPageHidden = Boolean(document.hidden)
  if (isPageHidden) {
    stopLoop()
  } else if (isOpen.value && engine.tripActive && !engine.poseFrozen) {
    wakeLoop()
  }
}

function onWindowResize() {
  if (isOpen.value) resizeFxCanvas()
}

onMounted(() => {
  reducedMotion.value = prefersReducedMotion()
  finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  engine.locale = activeCode.value
  updateGlobeMeridians(1.0)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('resize', onWindowResize, { passive: true })

  // Deterministic QA hook targeting the currently visible LocaleSwitcher instance
  const api = {
    isVisible: () => Boolean(rootEl.value && rootEl.value.offsetParent !== null),
    open() {
      if (!isOpen.value) openPopover()
      return this.getState()
    },
    close() {
      closePopover()
      return this.getState()
    },
    preview(code) {
      if (!isOpen.value) openPopover()
      nextTick(() => setPreviewLocale(code))
      return this.getState()
    },
    seek(code, phase = 0.56) {
      if (!isOpen.value) openPopover()
      nextTick(() => {
        if (SCENE_SPECS[code]) {
          previewCode.value = code
          engine.locale = code
        }
        stopLoop()
        engine.prevLocale = null
        engine.poseFrozen = true
        engine.tripActive = false
        engine.tripPhase = clamp01(Number(phase))
        engine.globeSpinT = engine.tripPhase < 0.25 ? engine.tripPhase * 4 : 1.0
        updateGlobeMeridians(engine.globeSpinT)
        resizeFxCanvas()
        renderTripAt(engine.locale, engine.tripPhase)
      })
      return this.getState()
    },
    getState() {
      const imgs = sceneMountEl.value ? Array.from(sceneMountEl.value.querySelectorAll('img')) : []
      let loaded = 0
      let broken = 0
      for (const img of imgs) {
        if (img.complete && img.naturalWidth > 0) loaded += 1
        else if (img.complete && img.naturalWidth === 0) broken += 1
      }
      return {
        open: isOpen.value,
        activeCode: activeCode.value,
        previewCode: previewCode.value,
        dark: Boolean(isDark.value),
        tripPhase: Number(engine.tripPhase.toFixed(3)),
        running: engine.rafId !== null,
        totalImages: imgs.length,
        loadedImages: loaded,
        brokenImages: broken,
      }
    },
  }
  const pool = (window.__localeSwitcherInstances = window.__localeSwitcherInstances || [])
  pool.push(api)
  const pickActive = () => pool.find((inst) => inst.isVisible()) || pool[0]
  window.__localeSwitcherDebug = {
    open: () => pickActive()?.open(),
    close: () => pickActive()?.close(),
    preview: (code) => pickActive()?.preview(code),
    seek: (code, phase) => pickActive()?.seek(code, phase),
    getState: () => pickActive()?.getState(),
  }
  rootEl.value.__qaApi = api
})

onBeforeUnmount(() => {
  stopLoop()
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', onOutsidePointerDown)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', onWindowResize)
    if (Array.isArray(window.__localeSwitcherInstances) && rootEl.value?.__qaApi) {
      const idx = window.__localeSwitcherInstances.indexOf(rootEl.value.__qaApi)
      if (idx >= 0) window.__localeSwitcherInstances.splice(idx, 1)
      if (window.__localeSwitcherInstances.length === 0) {
        delete window.__localeSwitcherDebug
      }
    }
  }
  if (morphTimer) {
    clearTimeout(morphTimer)
    morphTimer = 0
  }
})
</script>

<template>
  <div ref="rootEl" class="locale-switcher" :class="{ 'is-open': isOpen, 'is-dark': isDark }">
    <button
      ref="triggerEl"
      type="button"
      class="locale-switcher__trigger"
      aria-haspopup="listbox"
      :aria-expanded="String(isOpen)"
      :aria-label="t.switchLocaleLabel"
      @click="toggleOpen"
      @keydown.down.prevent="openAndFocusList"
    >
      <svg
        class="locale-switcher__globe"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.8" />
        <path d="M3.4 12H20.6" />
        <ellipse ref="globeMeridianA" cx="12" cy="12" rx="4.4" ry="8.8" />
        <ellipse ref="globeMeridianB" cx="12" cy="12" rx="0.25" ry="8.8" style="opacity: 0" />
      </svg>
      <span class="locale-switcher__code">{{ activeLocale.short }}</span>
      <svg
        class="locale-switcher__chevron"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>

    <div
      v-if="isOpen"
      ref="panelEl"
      class="locale-switcher__popover"
      role="listbox"
      :aria-label="t.switchLocaleLabel"
      @keydown.esc.stop.prevent="closeAndFocus"
    >
      <!-- Upper Scenic Whitespace Zone (Pattern 24 GPU Cutout Diorama Stage) -->
      <div ref="scenicZoneEl" class="scenic-zone" aria-hidden="true">
        <div class="diorama-stage">
          <div class="diorama-twilight" :data-locale="previewCode" />
          <div ref="sceneMountEl" class="scene-mount" />
          <canvas ref="fxCanvasEl" class="fx-canvas" />
        </div>
        <div class="scenic-scrim" />

        <div class="scenic-caption">
          <div class="scenic-caption__city">
            <span class="morph-chars">
              <span
                v-if="outgoingCityChars.length"
                :key="'city-out-' + morphGen"
                class="morph-chars__track morph-chars__track--out"
              >
                <span
                  v-for="(ch, i) in outgoingCityChars"
                  :key="i"
                  class="morph-chars__ch"
                  :style="{ '--i': i }"
                >{{ ch }}</span>
              </span>
              <span
                :key="'city-in-' + morphGen"
                class="morph-chars__track morph-chars__track--in"
                :class="{ 'is-animated': morphGen > 0 }"
              >
                <span
                  v-for="(ch, i) in currentCityChars"
                  :key="i"
                  class="morph-chars__ch"
                  :style="{ '--i': i }"
                >{{ ch }}</span>
              </span>
            </span>
          </div>

          <div class="scenic-caption__native">
            <span class="morph-chars">
              <span
                v-if="outgoingNativeChars.length"
                :key="'nat-out-' + morphGen"
                class="morph-chars__track morph-chars__track--out"
              >
                <span
                  v-for="(ch, i) in outgoingNativeChars"
                  :key="i"
                  class="morph-chars__ch"
                  :style="{ '--i': i }"
                >{{ ch }}</span>
              </span>
              <span
                :key="'nat-in-' + morphGen"
                class="morph-chars__track morph-chars__track--in"
                :class="{ 'is-animated': morphGen > 0 }"
              >
                <span
                  v-for="(ch, i) in currentNativeChars"
                  :key="i"
                  class="morph-chars__ch"
                  :style="{ '--i': i }"
                >{{ ch }}</span>
              </span>
            </span>
          </div>
        </div>
      </div>

      <!-- Lower Locale Selector Rows -->
      <div class="locale-switcher__list">
        <button
          v-for="(loc, idx) in LOCALES"
          :key="loc.code"
          type="button"
          role="option"
          class="locale-switcher__option"
          :class="{ 'is-active': loc.code === activeCode, 'is-preview': loc.code === previewCode }"
          :aria-selected="String(loc.code === activeCode)"
          @mouseenter="onOptionHover(loc.code)"
          @focus="onOptionFocus(loc.code)"
          @click="selectLocale(loc)"
          @keydown="onOptionKeydown($event, idx)"
        >
          <span class="locale-switcher__option-main">
            <span class="locale-switcher__option-short">{{ loc.short }}</span>
            <span class="locale-switcher__option-native">{{ loc.native }}</span>
          </span>
          <span class="locale-switcher__option-meta">
            <span class="locale-switcher__option-city">{{ loc.city }}</span>
            <svg
              v-if="loc.code === activeCode"
              class="locale-switcher__check"
              width="14"
              height="14"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3.8 9.4L7.4 13L14.4 5.6" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.locale-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
  --popover-rgb: 240, 239, 235;
}

.locale-switcher.is-dark {
  --popover-rgb: 28, 28, 26;
}

.locale-switcher__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--lf-hairline-strong);
  border-radius: 999px;
  background: var(--lf-paper);
  color: var(--lf-ink);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 160ms var(--ease-out, ease),
    border-color 160ms var(--ease-out, ease),
    transform 120ms var(--ease-out, ease);
}

.locale-switcher__trigger:active {
  transform: scale(0.97);
}

.locale-switcher__globe {
  flex: none;
  color: var(--lf-l2);
}

.locale-switcher__chevron {
  flex: none;
  opacity: 0.65;
  transition: transform 200ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1));
}

.locale-switcher.is-open .locale-switcher__chevron {
  transform: rotate(180deg);
}

@media (hover: hover) and (pointer: fine) {
  .locale-switcher__trigger:hover {
    background: var(--lf-panel);
  }
}

.locale-switcher__popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: min(364px, calc(100vw - 28px));
  border-radius: 22px;
  border: 1px solid var(--lf-hairline-strong);
  background: var(--lf-paper);
  color: var(--lf-ink);
  box-shadow:
    0 24px 52px -18px rgba(16, 16, 14, 0.18),
    0 6px 18px -6px rgba(16, 16, 14, 0.08);
  overflow: hidden;
  z-index: 80;
  transform-origin: top right;
  animation: locale-popover-in 190ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1)) both;
}

.locale-switcher.is-dark .locale-switcher__popover {
  box-shadow:
    0 26px 56px -16px rgba(0, 0, 0, 0.62),
    0 8px 20px -6px rgba(0, 0, 0, 0.42);
}

@keyframes locale-popover-in {
  from {
    opacity: 0;
    transform: translate3d(0, -6px, 0) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

/* ── Upper Scenic Whitespace Zone (196px GPU Cutout Diorama Stage) ──────── */
.scenic-zone {
  position: relative;
  height: 196px;
  width: 100%;
  overflow: hidden;
  border-bottom: 1px solid var(--lf-hairline);
  background: var(--lf-paper);
}

.diorama-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
  perspective: 680px;
  perspective-origin: 64% 96%;
}

.scene-mount {
  position: absolute;
  inset: 0;
}

/* Subtle Dark-Mode twilight horizon halo behind real miniature cutouts */
.diorama-twilight {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0;
  pointer-events: none;
  background: radial-gradient(
    ellipse 86% 70% at 72% 102%,
    rgba(128, 152, 206, 0.22) 0%,
    rgba(72, 92, 138, 0.11) 46%,
    rgba(28, 28, 26, 0) 78%
  );
  transition: opacity 260ms var(--ease-out, ease);
}

.locale-switcher.is-dark .diorama-twilight {
  opacity: 1;
}

.locale-switcher.is-dark .diorama-twilight[data-locale='zh'] {
  background: radial-gradient(
    ellipse 84% 72% at 74% 100%,
    rgba(218, 132, 92, 0.22) 0%,
    rgba(122, 106, 158, 0.13) 44%,
    rgba(28, 28, 26, 0) 78%
  );
}

.locale-switcher.is-dark .diorama-twilight[data-locale='fr'] {
  background: radial-gradient(
    ellipse 86% 72% at 70% 102%,
    rgba(234, 208, 168, 0.20) 0%,
    rgba(104, 120, 168, 0.12) 46%,
    rgba(28, 28, 26, 0) 78%
  );
}

.fx-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 5;
  pointer-events: none;
}

/* Gentle left-only readability scrim behind upper-left caption */
.scenic-scrim {
  position: absolute;
  top: 0;
  left: 0;
  width: 48%;
  bottom: 28px;
  z-index: 6;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    rgba(var(--popover-rgb), 0.92) 0%,
    rgba(var(--popover-rgb), 0.66) 54%,
    rgba(var(--popover-rgb), 0) 100%
  );
}

.scenic-caption {
  position: relative;
  z-index: 7;
  padding: 16px 18px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  pointer-events: none;
}

.scenic-caption__city {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--lf-l3);
}

.scenic-caption__native {
  font-family: var(--lf-font-display);
  font-size: 26px;
  line-height: 1.1;
  color: var(--lf-ink);
}

/* Per-Character Overlapping Blur-Morph */
.morph-chars {
  position: relative;
  display: inline-grid;
  align-items: center;
}

.morph-chars__track {
  grid-area: 1 / 1;
  display: inline-flex;
  white-space: nowrap;
}

.morph-chars__ch {
  display: inline-block;
  will-change: transform, opacity, filter;
}

.morph-chars__track--out .morph-chars__ch {
  animation: morph-char-out 240ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
  animation-delay: calc(var(--i, 0) * 16ms);
}

.morph-chars__track--in.is-animated .morph-chars__ch {
  animation: morph-char-in 280ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
  animation-delay: calc(28ms + var(--i, 0) * 18ms);
}

@keyframes morph-char-out {
  from {
    opacity: 1;
    filter: blur(0px);
    transform: translate3d(0, 0, 0);
  }
  to {
    opacity: 0;
    filter: blur(4.5px);
    transform: translate3d(0, -2px, 0);
  }
}

@keyframes morph-char-in {
  from {
    opacity: 0;
    filter: blur(5px);
    transform: translate3d(0, 2px, 0);
  }
  to {
    opacity: 1;
    filter: blur(0px);
    transform: translate3d(0, 0, 0);
  }
}

/* ── Dynamically Mounted Real Transparent WebP Scene Layers ─────────────── */
.scene-mount :deep(.scene-layer) {
  position: absolute;
  inset: 0;
  z-index: 1;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform-style: preserve-3d;
  transform-origin: 65% 98%;
}

.scene-mount :deep(.scene-layer.is-active) {
  z-index: 2;
  opacity: 1;
  visibility: visible;
}

.scene-mount :deep(.scene-layer.is-exiting) {
  z-index: 1;
  visibility: visible;
}

.scene-mount :deep(.cutout-img) {
  position: absolute;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
  transform-origin: center bottom;
  will-change: transform, opacity, filter;
  backface-visibility: hidden;
}

.scene-mount :deep(.layer-far) { z-index: 1; }
.scene-mount :deep(.layer-mid) { z-index: 2; }
.scene-mount :deep(.layer-fore) { z-index: 3; }

.scene-mount :deep(.track-strip) {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 36px;
  z-index: 4;
  pointer-events: none;
  will-change: clip-path, opacity;
}

.scene-mount :deep(.track-svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.scene-mount :deep(.vehicle-rail) {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 52px;
  z-index: 5;
  overflow: hidden;
  pointer-events: none;
}

.scene-mount :deep(.layer-vehicle) {
  left: 0;
  z-index: 5;
  transform-origin: left bottom;
}

/* Per-Locale Architectural Proportions & Placement (calibrated for 364x196 stage) */
.scene-mount :deep(.cutout-en-skyline) {
  height: 136px;
  width: auto;
  right: 6px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-en-liberty) {
  height: 128px;
  width: auto;
  right: 158px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-en-brownstones) {
  width: 118px;
  height: auto;
  right: 10px;
  bottom: 7px;
}

.scene-mount :deep(.cutout-en-taxi) {
  width: 58px;
  height: auto;
  bottom: 7px;
}

.scene-mount :deep(.cutout-zh-pearl) {
  height: 154px;
  width: auto;
  right: 6px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-zh-pavilion) {
  width: 116px;
  height: auto;
  right: 108px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-zh-bund) {
  height: 98px;
  width: auto;
  right: 14px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-zh-fuxing) {
  width: 198px;
  height: auto;
  bottom: 9px;
}

.scene-mount :deep(.cutout-ja-fuji) {
  width: 288px;
  height: auto;
  right: -22px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-ja-pagoda) {
  height: 126px;
  width: auto;
  right: 16px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-ja-torii) {
  height: 102px;
  width: auto;
  right: 82px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-ja-shinkansen) {
  width: 204px;
  height: auto;
  bottom: 9px;
}

.scene-mount :deep(.cutout-fr-eiffel) {
  height: 158px;
  width: auto;
  right: 78px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-fr-arc) {
  height: 92px;
  width: auto;
  right: 144px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-fr-haussmann) {
  height: 104px;
  width: auto;
  right: 10px;
  bottom: 8px;
}

.scene-mount :deep(.cutout-fr-tram) {
  width: 126px;
  height: auto;
  bottom: 8px;
}

/* ── Lower Locale Rows ──────────────────────────────────────────────────── */
.locale-switcher__list {
  display: flex;
  flex-direction: column;
  padding: 8px;
  gap: 2px;
}

.locale-switcher__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--lf-ink);
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 140ms var(--ease-out, ease),
    transform 120ms var(--ease-out, ease);
}

.locale-switcher__option:active {
  transform: scale(0.98);
}

.locale-switcher__option.is-active {
  background: var(--lf-panel);
  font-weight: 600;
}

@media (hover: hover) and (pointer: fine) {
  .locale-switcher__option:hover {
    background: var(--lf-panel);
  }
}

.locale-switcher__option-main {
  display: inline-flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.locale-switcher__option-short {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--lf-l3);
  min-width: 38px;
}

.locale-switcher__option-native {
  color: var(--lf-ink);
  font-weight: 500;
}

.locale-switcher__option.is-active .locale-switcher__option-native {
  font-weight: 600;
}

.locale-switcher__option-meta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--lf-l3);
  font-size: 12px;
  font-weight: 500;
}

.locale-switcher__check {
  color: var(--lf-ink);
  flex: none;
}

@media (max-width: 767px) {
  .locale-switcher__popover {
    left: -16px;
    right: auto;
    width: min(336px, calc(100vw - 44px));
    transform-origin: top left;
  }

  .scenic-zone {
    height: 184px;
  }

  .scene-mount :deep(.cutout-en-liberty) {
    right: 138px;
  }

  .scene-mount :deep(.cutout-ja-fuji) {
    width: 262px;
  }

  .scene-mount :deep(.cutout-fr-arc) {
    right: 124px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .locale-switcher__trigger,
  .locale-switcher__chevron,
  .locale-switcher__option,
  .diorama-twilight {
    transition: none !important;
  }

  .locale-switcher__popover,
  .morph-chars__track--out .morph-chars__ch,
  .morph-chars__track--in.is-animated .morph-chars__ch {
    animation: none !important;
  }
}
</style>
