<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { prefersReducedMotion } from '../continuity.js'

const props = defineProps({
  project: { type: Object, required: true },
  ctaLabel: { type: String, required: true },
})

const { isDark } = useData()

const cardEl = ref(null)
const imgEl = ref(null)
const pocketEl = ref(null)
const pocketCanvas = ref(null)

const EPS = 0.0005
const MAX_TILT = 3.2
const HOVER_LIFT = -2

let finePointer = false
let isVisible = true
let tiltRaf = 0
let drawRaf = 0
let lastTime = 0
let ro = null
let io = null
let sampleCanvas = null
let grainTile = null

const springs = {
  rx: { x: 0, v: 0, t: 0, k: 220, d: 24 },
  ry: { x: 0, v: 0, t: 0, k: 220, d: 24 },
  ty: { x: 0, v: 0, t: 0, k: 240, d: 26 },
}

function getGrainTile() {
  if (grainTile || typeof document === 'undefined') return grainTile
  const tile = document.createElement('canvas')
  tile.width = 96
  tile.height = 96
  const ctx = tile.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(96, 96)
  const d = img.data
  let a = 9187
  for (let i = 0; i < d.length; i += 4) {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    const v = r > 0.5 ? 255 : 0
    d[i] = v
    d[i + 1] = v
    d[i + 2] = v
    d[i + 3] = Math.round(r * 16)
  }
  ctx.putImageData(img, 0, 0)
  grainTile = tile
  return grainTile
}

function isWideHorizontal() {
  return Boolean(props.project.wide) && typeof window !== 'undefined' && window.innerWidth > 860
}

function tracePocketPath(ctx, w, h, wideMode) {
  if (wideMode) {
    const r = Math.min(20, w * 0.06, h * 0.08)
    ctx.beginPath()
    ctx.moveTo(r, 0)
    ctx.lineTo(w, 0)
    ctx.lineTo(w, h)
    ctx.lineTo(r, h)
    ctx.quadraticCurveTo(0, h, 0, h - r)
    ctx.lineTo(0, r)
    ctx.quadraticCurveTo(0, 0, r, 0)
    ctx.closePath()
    return
  }
  const rTop = Math.min(18, w * 0.06, h * 0.14)
  const rBot = Math.min(22, w * 0.08, h * 0.16)
  const leftY = Math.min(16, h * 0.09)
  const rightY = 2
  const cStart = w * 0.36
  const cEnd = w * 0.52
  const dx = Math.min(24, (cEnd - cStart) * 0.45)

  ctx.beginPath()
  ctx.moveTo(0, leftY + rTop)
  ctx.quadraticCurveTo(0, leftY, rTop, leftY)
  ctx.lineTo(cStart, leftY)
  ctx.bezierCurveTo(cStart + dx, leftY, cEnd - dx, rightY, cEnd, rightY)
  ctx.lineTo(w - rTop, rightY)
  ctx.quadraticCurveTo(w, rightY, w, rightY + rTop)
  ctx.lineTo(w, h - rBot)
  ctx.quadraticCurveTo(w, h, w - rBot, h)
  ctx.lineTo(rBot, h)
  ctx.quadraticCurveTo(0, h, 0, h - rBot)
  ctx.closePath()
}

function traceTopRim(ctx, w, h, yOffset = 0.5, wideMode = false) {
  if (wideMode) {
    const r = Math.min(20, w * 0.06, h * 0.08)
    ctx.beginPath()
    ctx.moveTo(0.75, h - r)
    ctx.lineTo(0.75, r)
    ctx.quadraticCurveTo(0.75, 0.75, r, 0.75)
    return
  }
  const rTop = Math.min(18, w * 0.06, h * 0.14)
  const leftY = Math.min(16, h * 0.09) + yOffset
  const rightY = 2 + yOffset
  const cStart = w * 0.36
  const cEnd = w * 0.52
  const dx = Math.min(24, (cEnd - cStart) * 0.45)

  ctx.beginPath()
  ctx.moveTo(0.75, leftY + rTop)
  ctx.quadraticCurveTo(0.75, leftY, rTop, leftY)
  ctx.lineTo(cStart, leftY)
  ctx.bezierCurveTo(cStart + dx, leftY, cEnd - dx, rightY, cEnd, rightY)
  ctx.lineTo(w - rTop, rightY)
  ctx.quadraticCurveTo(w - 0.75, rightY, w - 0.75, rightY + rTop)
}

function drawPocket() {
  drawRaf = 0
  const canvas = pocketCanvas.value
  const host = pocketEl.value
  if (!canvas || !host) return

  const rect = host.getBoundingClientRect()
  const w = Math.round(rect.width)
  const h = Math.round(rect.height)
  if (w < 4 || h < 4) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const bw = Math.round(w * dpr)
  const bh = Math.round(h * dpr)
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw
    canvas.height = bh
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dark = isDark.value
  const wideMode = isWideHorizontal()
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  tracePocketPath(ctx, w, h, wideMode)
  ctx.clip()

  // 1. Sample downsampled 64x48 blurred bleed from same-origin project artwork
  const img = imgEl.value
  if (img && img.complete && img.naturalWidth > 0) {
    try {
      if (!sampleCanvas) {
        sampleCanvas = document.createElement('canvas')
        sampleCanvas.width = 64
        sampleCanvas.height = 48
      }
      const sctx = sampleCanvas.getContext('2d')
      if (sctx) {
        sctx.save()
        sctx.clearRect(0, 0, 64, 48)
        if ('filter' in sctx) {
          sctx.filter = 'blur(6px) grayscale(0.85)'
        }
        // Sample lower portion of artwork so bleed flows across the pocket lip
        const sy = Math.round(img.naturalHeight * 0.45)
        const sh = Math.max(1, img.naturalHeight - sy)
        sctx.drawImage(img, 0, sy, img.naturalWidth, sh, -4, -4, 72, 56)
        sctx.restore()

        ctx.save()
        ctx.globalAlpha = dark ? 0.24 : 0.22
        ctx.drawImage(sampleCanvas, 0, 0, w, h)
        ctx.restore()
      }
    } catch {
      // Ignore cross-origin or SVG drawImage failures cleanly
    }
  }

  // 2. Warm alabaster or smoked obsidian satin acrylic glaze
  const glaze = ctx.createLinearGradient(0, 0, 0, h)
  if (dark) {
    glaze.addColorStop(0, 'rgba(42, 41, 38, 0.80)')
    glaze.addColorStop(0.45, 'rgba(35, 34, 31, 0.90)')
    glaze.addColorStop(1, 'rgba(29, 28, 25, 0.96)')
  } else {
    glaze.addColorStop(0, 'rgba(244, 243, 239, 0.78)')
    glaze.addColorStop(0.45, 'rgba(236, 235, 229, 0.89)')
    glaze.addColorStop(1, 'rgba(231, 230, 224, 0.96)')
  }
  ctx.fillStyle = glaze
  ctx.fillRect(0, 0, w, h)

  // Soft studio highlight sweep near upper-left bevel
  const sheen = ctx.createRadialGradient(w * 0.26, 0, 8, w * 0.26, 0, Math.max(w, h) * 0.75)
  if (dark) {
    sheen.addColorStop(0, 'rgba(255, 250, 240, 0.08)')
    sheen.addColorStop(1, 'rgba(255, 250, 240, 0)')
  } else {
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.56)')
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
  }
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, w, h)

  // Subtle cached frosted acrylic micro-grain
  const tile = getGrainTile()
  if (tile) {
    const pat = ctx.createPattern(tile, 'repeat')
    if (pat) {
      ctx.save()
      ctx.globalAlpha = dark ? 0.22 : 0.16
      ctx.fillStyle = pat
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
    }
  }

  // 3. Crisp 1px specular meniscus lip curve along the stepped S-rim (or left architectural seam on wide cards)
  const rimGrad = wideMode
    ? ctx.createLinearGradient(0, 0, 0, h)
    : ctx.createLinearGradient(0, 0, w, 0)
  if (dark) {
    rimGrad.addColorStop(0, 'rgba(255, 250, 242, 0.12)')
    rimGrad.addColorStop(0.44, 'rgba(255, 252, 246, 0.34)')
    rimGrad.addColorStop(1, 'rgba(255, 250, 242, 0.14)')
  } else {
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.58)')
    rimGrad.addColorStop(0.44, 'rgba(255, 255, 255, 0.96)')
    rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.62)')
  }
  traceTopRim(ctx, w, h, 0.75, wideMode)
  ctx.strokeStyle = rimGrad
  ctx.lineWidth = 1.25
  ctx.stroke()

  ctx.restore()

  // Whisper-thin outer pocket edge hairline
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  tracePocketPath(ctx, w, h, wideMode)
  ctx.strokeStyle = dark ? 'rgba(240, 239, 235, 0.08)' : 'rgba(28, 28, 26, 0.07)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

function schedulePocketDraw() {
  if (typeof window === 'undefined') return
  if (!drawRaf) {
    drawRaf = requestAnimationFrame(drawPocket)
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

function stopTiltLoop() {
  if (tiltRaf) {
    cancelAnimationFrame(tiltRaf)
    tiltRaf = 0
  }
  lastTime = 0
}

function applyTiltTransform() {
  const el = cardEl.value
  if (!el) return
  const atRest =
    Math.abs(springs.rx.x) < EPS &&
    Math.abs(springs.ry.x) < EPS &&
    Math.abs(springs.ty.x) < EPS
  if (atRest) {
    el.style.transform = ''
  } else {
    el.style.transform = `perspective(960px) translate3d(0, ${springs.ty.x.toFixed(2)}px, 0) rotateX(${springs.rx.x.toFixed(2)}deg) rotateY(${springs.ry.x.toFixed(2)}deg)`
  }
}

function tickTilt(now) {
  tiltRaf = 0
  if (!isVisible) return
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
  lastTime = now

  const a = stepSpring(springs.rx, dt)
  const b = stepSpring(springs.ry, dt)
  const c = stepSpring(springs.ty, dt)
  applyTiltTransform()

  if (a || b || c) {
    tiltRaf = requestAnimationFrame(tickTilt)
  } else {
    lastTime = 0
  }
}

function wakeTiltLoop() {
  if (!finePointer || prefersReducedMotion() || !isVisible) return
  if (!tiltRaf) {
    lastTime = performance.now()
    tiltRaf = requestAnimationFrame(tickTilt)
  }
}

function onPointerMove(e) {
  if (!finePointer || prefersReducedMotion()) return
  const el = cardEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
  const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
  springs.rx.t = -ny * MAX_TILT
  springs.ry.t = nx * MAX_TILT
  springs.ty.t = HOVER_LIFT
  wakeTiltLoop()
}

function onPointerLeave() {
  if (!finePointer) return
  springs.rx.t = 0
  springs.ry.t = 0
  springs.ty.t = 0
  if (prefersReducedMotion()) {
    springs.rx.x = 0
    springs.ry.x = 0
    springs.ty.x = 0
    applyTiltTransform()
    return
  }
  wakeTiltLoop()
}

watch(isDark, () => {
  schedulePocketDraw()
})

watch(pocketCanvas, (el) => {
  if (el) schedulePocketDraw()
})

onMounted(async () => {
  finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  await nextTick()
  schedulePocketDraw()

  if (typeof ResizeObserver !== 'undefined' && pocketEl.value) {
    ro = new ResizeObserver(() => schedulePocketDraw())
    ro.observe(pocketEl.value)
  }
  if (typeof IntersectionObserver !== 'undefined' && cardEl.value) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting)
        if (!isVisible) {
          stopTiltLoop()
        }
      },
      { threshold: 0.01 },
    )
    io.observe(cardEl.value)
  }
})

onBeforeUnmount(() => {
  stopTiltLoop()
  if (drawRaf) {
    cancelAnimationFrame(drawRaf)
    drawRaf = 0
  }
  if (ro) {
    ro.disconnect()
    ro = null
  }
  if (io) {
    io.disconnect()
    io = null
  }
  sampleCanvas = null
})
</script>

<template>
  <a
    ref="cardEl"
    :href="project.link"
    class="folio-card"
    :class="{
      'folio-card--wide': project.wide,
      'folio-card--lead': !project.wide && project.span === 'lead',
      'folio-card--compact': !project.wide && project.span === 'compact',
    }"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <div class="folio-card__media" :class="project.fit">
      <img
        ref="imgEl"
        :src="project.image"
        alt=""
        loading="lazy"
        decoding="async"
        @load="schedulePocketDraw"
      />
    </div>

    <div ref="pocketEl" class="folio-card__pocket">
      <ClientOnly>
        <canvas ref="pocketCanvas" class="folio-card__frost" aria-hidden="true" />
      </ClientOnly>

      <div class="folio-card__content">
        <div class="folio-card__top">
          <span class="folio-card__eyebrow">{{ project.eyebrow }}</span>
          <b class="folio-card__mark">{{ project.mark }}</b>
        </div>
        <div class="folio-card__body">
          <h3>{{ project.title }}</h3>
          <p>{{ project.copy }}</p>
        </div>
        <div class="folio-card__foot">
          <span>{{ project.meta }}</span>
          <span class="folio-card__cta">{{ ctaLabel }} <span aria-hidden="true">↗</span></span>
        </div>
      </div>
    </div>
  </a>
</template>

<style scoped>
.folio-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: var(--lf-radius, 22px);
  background: var(--lf-panel);
  color: var(--lf-ink);
  text-decoration: none;
  overflow: hidden;
  will-change: transform;
}

.folio-card--wide {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
}

.folio-card__media {
  position: relative;
  overflow: hidden;
  background: var(--lf-paper);
}

.folio-card__media.contain {
  background: var(--lf-mat-bg, #faf9f6);
}

.folio-card__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 22%;
}

.folio-card__media.contain img {
  object-fit: contain;
  object-position: center center;
  mix-blend-mode: multiply;
}

.folio-card__pocket {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.folio-card--wide .folio-card__media {
  height: auto;
  min-height: 300px;
}

.folio-card--wide .folio-card__pocket {
  margin-top: 0;
  margin-left: -14px;
  border-radius: 20px 0 0 20px;
}

@media (max-width: 860px) {
  .folio-card--wide {
    display: flex;
    flex-direction: column;
  }
  .folio-card--wide .folio-card__media {
    height: 220px;
    min-height: 0;
  }
  .folio-card--wide .folio-card__pocket {
    margin-left: 0;
    margin-top: -18px;
    border-radius: 20px 20px 0 0;
  }
}

.folio-card__frost {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  z-index: 0;
}

.folio-card__content {
  position: relative;
  z-index: 1;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
}

.folio-card__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.folio-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
}

.folio-card__cta {
  flex: none;
  white-space: nowrap;
}
</style>
