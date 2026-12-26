<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { useText } from '../i18n.js'
import { prefersReducedMotion } from '../continuity.js'

const { isDark } = useData()
const { t } = useText()

const btnEl = ref(null)
const canvasEl = ref(null)

const CSS_W = 58
const CSS_H = 28
const DURATION_MS = 680
const EPS = 0.0005

// progress: 0 = Dark / Night, 1 = Light / Day
let progress = 1
let animFrom = 1
let animTo = 1
let animStart = 0
let rafId = 0
let isVisible = true
let io = null

function clamp01(v) {
  return Math.max(0, Math.min(1, v))
}

function lerp(a, b, tVal) {
  return a + (b - a) * tVal
}

function smoothstep(edge0, edge1, x) {
  const u = clamp01((x - edge0) / (edge1 - edge0))
  return u * u * (3 - 2 * u)
}

function mixRgb(a, b, tVal, alpha = 1) {
  const r = Math.round(lerp(a[0], b[0], tVal))
  const g = Math.round(lerp(a[1], b[1], tVal))
  const bl = Math.round(lerp(a[2], b[2], tVal))
  return alpha < 1 ? `rgba(${r},${g},${bl},${alpha.toFixed(3)})` : `rgb(${r},${g},${bl})`
}

// Exact cubic-bezier(0.40, 0, 0.20, 1) monotonic glide
function cubicBezierEase(x) {
  const u = clamp01(x)
  if (u <= 0) return 0
  if (u >= 1) return 1
  const x1 = 0.4
  const y1 = 0.0
  const x2 = 0.2
  const y2 = 1.0
  const sampleX = (tVal) =>
    3 * (1 - tVal) * (1 - tVal) * tVal * x1 + 3 * (1 - tVal) * tVal * tVal * x2 + tVal * tVal * tVal
  const sampleY = (tVal) =>
    3 * (1 - tVal) * (1 - tVal) * tVal * y1 + 3 * (1 - tVal) * tVal * tVal * y2 + tVal * tVal * tVal
  let lo = 0
  let hi = 1
  let mid = u
  for (let i = 0; i < 12; i++) {
    mid = (lo + hi) * 0.5
    if (sampleX(mid) < u) lo = mid
    else hi = mid
  }
  return sampleY(mid)
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
  } else {
    ctx.moveTo(x + radius, y)
    ctx.lineTo(x + w - radius, y)
    ctx.arcTo(x + w, y, x + w, y + radius, radius)
    ctx.lineTo(x + w, y + h - radius)
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
    ctx.lineTo(x + radius, y + h)
    ctx.arcTo(x, y + h, x, y + h - radius, radius)
    ctx.lineTo(x, y + radius)
    ctx.arcTo(x, y, x + radius, y, radius)
    ctx.closePath()
  }
}

function renderToggle(p) {
  const canvas = canvasEl.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const bw = Math.round(CSS_W * dpr)
  const bh = Math.round(CSS_H * dpr)
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw
    canvas.height = bh
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = CSS_W
  const H = CSS_H
  const cy = H * 0.5
  const lightMix = smoothstep(0.18, 0.86, p)
  const totality = smoothstep(0.18, 0.48, p) * (1 - smoothstep(0.52, 0.82, p))

  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)

  // 1. Pill track: brushed-bronze dark (#1C1A18 -> #362D25) <-> champagne-pearl light (#ECE8E1 -> #FAF8F4)
  const pad = 0.75
  const trackW = W - pad * 2
  const trackH = H - pad * 2
  const trackR = trackH * 0.5

  const trackGrad = ctx.createLinearGradient(0, 0, W, H)
  trackGrad.addColorStop(0, mixRgb([28, 26, 24], [236, 232, 225], lightMix))
  trackGrad.addColorStop(0.55, mixRgb([40, 35, 30], [244, 241, 236], lightMix))
  trackGrad.addColorStop(1, mixRgb([54, 45, 37], [250, 248, 244], lightMix))

  drawRoundedPill(ctx, pad, pad, trackW, trackH, trackR)
  ctx.fillStyle = trackGrad
  ctx.fill()

  // Subtle translucent specular inner rim
  ctx.save()
  ctx.clip()
  const topSheen = ctx.createLinearGradient(0, 0, 0, H * 0.55)
  topSheen.addColorStop(0, mixRgb([244, 212, 148], [255, 255, 255], lightMix, lerp(0.14, 0.55, lightMix)))
  topSheen.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = topSheen
  ctx.fillRect(0, 0, W, H * 0.55)
  ctx.restore()

  drawRoundedPill(ctx, pad, pad, trackW, trackH, trackR)
  ctx.lineWidth = 1
  ctx.strokeStyle = mixRgb([214, 194, 166], [28, 28, 26], lightMix, lerp(0.28, 0.14, lightMix))
  ctx.stroke()

  // 2. Opposing subtle outlined end markers (left: sun outline, right: crescent outline)
  const leftMarkX = 14
  const rightMarkX = W - 14
  const leftVis = 1 - smoothstep(0.55, 0.92, p)
  const rightVis = smoothstep(0.08, 0.45, p)

  if (leftVis > 0.02) {
    ctx.save()
    ctx.globalAlpha = leftVis * 0.46
    ctx.strokeStyle = mixRgb([238, 224, 198], [90, 88, 82], lightMix)
    ctx.lineWidth = 1.05
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(leftMarkX, cy, 2.5, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      ctx.beginPath()
      ctx.moveTo(leftMarkX + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2)
      ctx.lineTo(leftMarkX + Math.cos(a) * 5.4, cy + Math.sin(a) * 5.4)
      ctx.stroke()
    }
    ctx.restore()
  }

  if (rightVis > 0.02) {
    ctx.save()
    ctx.globalAlpha = rightVis * 0.44
    ctx.strokeStyle = mixRgb([238, 224, 198], [90, 88, 82], lightMix)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.arc(rightMarkX, cy, 4.1, 0.35 * Math.PI, 1.65 * Math.PI, false)
    ctx.quadraticCurveTo(rightMarkX - 0.6, cy, rightMarkX + Math.cos(0.35 * Math.PI) * 4.1, cy + Math.sin(0.35 * Math.PI) * 4.1)
    ctx.stroke()
    ctx.restore()
  }

  // 3. Convex glass thumb with mid-flight horizontal stretch (sin(p * PI) * 0.12)
  const thumbH = 22
  const stretch = 1 + Math.sin(p * Math.PI) * 0.12
  const thumbW = 24 * stretch
  const travelMinX = 3 + 12
  const travelMaxX = W - 3 - 12
  // p = 0 (Night) -> right, p = 1 (Day) -> left
  const thumbCx = lerp(travelMaxX, travelMinX, p)
  const tx = thumbCx - thumbW * 0.5
  const ty = cy - thumbH * 0.5

  // Soft eclipse corona ambient glow around thumb at mid-transit
  if (totality > 0.02) {
    const halo = ctx.createRadialGradient(thumbCx, cy, 4, thumbCx, cy, 17)
    halo.addColorStop(0, `rgba(244, 212, 148, ${(totality * 0.52).toFixed(3)})`)
    halo.addColorStop(1, 'rgba(244, 212, 148, 0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(thumbCx, cy, 17, 0, Math.PI * 2)
    ctx.fill()
  }

  // Thumb fill
  const thumbGrad = ctx.createLinearGradient(tx, ty, tx, ty + thumbH)
  thumbGrad.addColorStop(0, mixRgb([58, 52, 46], [255, 254, 251], lightMix))
  thumbGrad.addColorStop(1, mixRgb([30, 27, 24], [238, 234, 227], lightMix))

  ctx.save()
  ctx.shadowColor = lightMix > 0.5 ? 'rgba(28, 28, 26, 0.16)' : 'rgba(0, 0, 0, 0.42)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 1
  drawRoundedPill(ctx, tx, ty, thumbW, thumbH, thumbH * 0.5)
  ctx.fillStyle = thumbGrad
  ctx.fill()
  ctx.restore()

  // Specular convex rim on thumb
  drawRoundedPill(ctx, tx + 0.5, ty + 0.5, thumbW - 1, thumbH - 1, (thumbH - 1) * 0.5)
  ctx.lineWidth = 1
  ctx.strokeStyle =
    totality > 0.2
      ? `rgba(244, 212, 148, ${(0.35 + totality * 0.58).toFixed(3)})`
      : mixRgb([255, 246, 230], [255, 255, 255], lightMix, lerp(0.32, 0.92, lightMix))
  ctx.stroke()

  // 4. Celestial icon inside thumb: Ivory Crescent -> Total Solar Eclipse -> 8-Ray Charcoal Sun
  const rIcon = 4.6

  // Stage A: Ivory crescent moon (p = 0..0.38)
  const cresVis = 1 - smoothstep(0.18, 0.42, p)
  if (cresVis > 0.01) {
    ctx.save()
    ctx.globalAlpha = cresVis
    ctx.fillStyle = '#F7F4ED'
    ctx.beginPath()
    ctx.arc(thumbCx, cy, rIcon, 0, Math.PI * 2)
    ctx.fill()

    // Cutout shadow circle translating across to form eclipse entry
    const cutShift = lerp(2.6, 0.25, smoothstep(0.0, 0.36, p))
    ctx.fillStyle = mixRgb([42, 38, 34], [20, 18, 16], smoothstep(0.0, 0.36, p))
    ctx.beginPath()
    ctx.arc(thumbCx + cutShift, cy - cutShift * 0.65, rIcon * 0.86, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Stage B: Total Solar Eclipse corona (#F4D494) + diamond glint peaking at p = 0.50
  if (totality > 0.01) {
    ctx.save()
    ctx.globalAlpha = totality
    const rCore = rIcon * 0.94

    // Soft golden corona bloom
    const glow = ctx.createRadialGradient(thumbCx, cy, rCore * 0.7, thumbCx, cy, rCore * 2.15)
    glow.addColorStop(0, 'rgba(244, 212, 148, 0.82)')
    glow.addColorStop(0.55, 'rgba(244, 212, 148, 0.28)')
    glow.addColorStop(1, 'rgba(244, 212, 148, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(thumbCx, cy, rCore * 2.15, 0, Math.PI * 2)
    ctx.fill()

    // Obsidian lunar core
    ctx.fillStyle = '#141311'
    ctx.beginPath()
    ctx.arc(thumbCx, cy, rCore, 0, Math.PI * 2)
    ctx.fill()

    // Razor golden corona ring
    ctx.strokeStyle = '#F4D494'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(thumbCx, cy, rCore, 0, Math.PI * 2)
    ctx.stroke()

    // Upper-right diamond-ring glint peaking at p = 0.50
    const glintPeak = smoothstep(0.32, 0.49, p) * (1 - smoothstep(0.51, 0.68, p))
    if (glintPeak > 0.02) {
      const gx = thumbCx + Math.cos(-0.62) * rCore
      const gy = cy + Math.sin(-0.62) * rCore
      const dg = ctx.createRadialGradient(gx, gy, 0.2, gx, gy, 3.8)
      dg.addColorStop(0, `rgba(255, 253, 245, ${(glintPeak * 0.98).toFixed(3)})`)
      dg.addColorStop(0.5, `rgba(244, 212, 148, ${(glintPeak * 0.65).toFixed(3)})`)
      dg.addColorStop(1, 'rgba(244, 212, 148, 0)')
      ctx.fillStyle = dg
      ctx.beginPath()
      ctx.arc(gx, gy, 3.8, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  // Stage C: 8 budding sun rays -> crisp charcoal sun (#1C1C1A) in Day mode
  const rayBud = smoothstep(0.52, 0.72, p)
  const charcoalMix = smoothstep(0.66, 0.88, p)
  if (rayBud > 0.01) {
    ctx.save()
    const rSun = lerp(rIcon * 0.9, rIcon * 0.62, smoothstep(0.58, 0.88, p))
    const rayIn = rSun + lerp(0.8, 1.5, charcoalMix)
    const rayOut = rayIn + lerp(0.8, 1.9, rayBud)
    const sunCol = mixRgb([244, 212, 148], [28, 28, 26], charcoalMix)
    const coreCol = mixRgb([20, 19, 17], [28, 28, 26], charcoalMix)

    ctx.globalAlpha = smoothstep(0.56, 0.72, p)
    ctx.fillStyle = coreCol
    ctx.beginPath()
    ctx.arc(thumbCx, cy, rSun, 0, Math.PI * 2)
    ctx.fill()

    ctx.globalAlpha = rayBud
    ctx.strokeStyle = sunCol
    ctx.lineWidth = lerp(1.0, 1.35, charcoalMix)
    ctx.lineCap = 'round'
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      ctx.beginPath()
      ctx.moveTo(thumbCx + Math.cos(a) * rayIn, cy + Math.sin(a) * rayIn)
      ctx.lineTo(thumbCx + Math.cos(a) * rayOut, cy + Math.sin(a) * rayOut)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.restore()
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function tick(now) {
  rafId = 0
  if (!isVisible) return
  const elapsed = now - animStart
  const u = clamp01(elapsed / DURATION_MS)
  const eased = cubicBezierEase(u)
  progress = lerp(animFrom, animTo, eased)
  renderToggle(progress)

  if (u < 1 && Math.abs(progress - animTo) > EPS) {
    rafId = requestAnimationFrame(tick)
  } else {
    progress = animTo
    renderToggle(progress)
  }
}

function animateTo(target) {
  animTo = target
  if (prefersReducedMotion() || !isVisible) {
    stopLoop()
    progress = target
    renderToggle(progress)
    return
  }
  if (Math.abs(progress - target) < EPS) {
    progress = target
    renderToggle(progress)
    return
  }
  animFrom = progress
  animStart = performance.now()
  if (!rafId) {
    rafId = requestAnimationFrame(tick)
  }
}

async function onToggle(event) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    isDark.value = !isDark.value
    return
  }

  const hasPointerCoords =
    event &&
    typeof event.clientX === 'number' &&
    typeof event.clientY === 'number' &&
    (event.clientX !== 0 || event.clientY !== 0)

  let x = window.innerWidth * 0.5
  let y = window.innerHeight * 0.5
  if (hasPointerCoords) {
    x = event.clientX
    y = event.clientY
  } else if (btnEl.value) {
    const rect = btnEl.value.getBoundingClientRect()
    x = rect.left + rect.width * 0.5
    y = rect.top + rect.height * 0.5
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )

  const canTransition =
    typeof document.startViewTransition === 'function' && !prefersReducedMotion()

  if (!canTransition) {
    isDark.value = !isDark.value
    return
  }

  const root = document.documentElement
  root.style.setProperty('--vt-x', `${x}px`)
  root.style.setProperty('--vt-y', `${y}px`)
  root.style.setProperty('--vt-r', `${endRadius}px`)
  root.dataset.themeTransition = 'circle'

  try {
    const transition = document.startViewTransition(async () => {
      isDark.value = !isDark.value
      await nextTick()
    })
    await transition.finished
  } catch {
    // Graceful fallback if View Transition is interrupted
  } finally {
    delete root.dataset.themeTransition
    root.style.removeProperty('--vt-x')
    root.style.removeProperty('--vt-y')
    root.style.removeProperty('--vt-r')
  }
}

watch(isDark, (dark) => {
  animateTo(dark ? 0 : 1)
})

watch(canvasEl, (el) => {
  if (el) {
    progress = isDark.value ? 0 : 1
    renderToggle(progress)
  }
})

onMounted(async () => {
  progress = isDark.value ? 0 : 1
  await nextTick()
  renderToggle(progress)

  if (typeof IntersectionObserver !== 'undefined' && btnEl.value) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting)
        if (!isVisible) {
          stopLoop()
          progress = animTo
        } else {
          renderToggle(progress)
        }
      },
      { threshold: 0.01 },
    )
    io.observe(btnEl.value)
  }
})

onBeforeUnmount(() => {
  stopLoop()
  if (io) {
    io.disconnect()
    io = null
  }
})
</script>

<template>
  <button
    ref="btnEl"
    type="button"
    class="eclipse-toggle"
    role="switch"
    :aria-checked="String(isDark)"
    :aria-label="t.toggleThemeLabel"
    @click="onToggle"
  >
    <ClientOnly>
      <canvas
        ref="canvasEl"
        class="eclipse-toggle__canvas"
        width="116"
        height="56"
        aria-hidden="true"
      />
      <template #fallback>
        <span class="eclipse-toggle__fallback" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
          </svg>
        </span>
      </template>
    </ClientOnly>
  </button>
</template>

<style scoped>
.eclipse-toggle {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
  flex: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 130ms var(--ease-out, ease);
}

.eclipse-toggle:active {
  transform: scale(0.96);
}

.eclipse-toggle__canvas {
  display: block;
  width: 58px;
  height: 28px;
  border-radius: 999px;
  pointer-events: none;
}

.eclipse-toggle__fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 28px;
  border-radius: 999px;
  background: var(--lf-panel);
  color: var(--lf-ink);
  box-shadow: inset 0 0 0 1px var(--lf-grid);
}

@media (prefers-reduced-motion: reduce) {
  .eclipse-toggle {
    transition-duration: 0ms;
  }
}
</style>
