<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRouter, withBase } from 'vitepress'
import { prefersReducedMotion } from '../continuity.js'

const props = defineProps({
  content: { type: Object, required: true },
  cards: { type: Array, required: true },
  cfaTicks: { type: Array, default: () => [] },
})

const { isDark, lang } = useData()
const router = useRouter()

const stageEl = ref(null)
const mounted = ref(false)
const activeIdx = ref(0)
const isDragging = ref(false)
const cardStyles = ref([])
const effectiveDark = computed(() => mounted.value && Boolean(isDark.value))

// Exact Musico initDesktopDeck spring & circular-fan state
let deckPos = 0
let targetPos = 0
let velocity = 0
let rafId = 0
let lastTime = 0

let dragging = false
let didDrag = false
let capturedPointerId = null
let dragStartX = 0
let dragStartPos = 0
let lastDragX = 0
let lastDragTime = 0
let dragVelocity = 0
let dragResetTimer = 0
let ro = null

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function mod(a, n) {
  return ((a % n) + n) % n
}

function wrapSigned(delta, n) {
  const m = mod(delta, n)
  return m > n / 2 ? m - n : m
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

const counterLabel = computed(() => `${pad2(activeIdx.value + 1)} / ${pad2(props.cards.length)}`)

function getFanSpacing() {
  const w = stageEl.value?.clientWidth || 560
  if (typeof window !== 'undefined' && window.innerWidth <= 640) {
    return Math.min(68, w * 0.20)
  }
  return Math.min(118, Math.max(74, w * 0.19))
}

function computeDeckStyles() {
  const N = props.cards.length
  if (!N) return
  const spacing = getFanSpacing()
  const nearest = mod(Math.round(deckPos), N)
  activeIdx.value = nearest
  const dark = effectiveDark.value
  const dimStep = dark ? 0.12 : 0.05

  const next = new Array(N)
  for (let i = 0; i < N; i++) {
    const d = wrapSigned(i - deckPos, N)
    const absD = Math.abs(d)
    const tx = d * spacing
    const ty = absD * absD * 9.5
    const tz = -absD * 72
    const rz = d * 4.6
    const ry = -d * 6.5
    const scale = Math.max(0.76, 1 - absD * 0.085)
    // 100% opaque across visible fanned neighbors (zero bleed-through)
    const opacity = absD > 1.75 ? clamp(1 - (absD - 1.75) * 2.5, 0, 1) : 1
    const brightness = clamp(1 - absD * dimStep, 0.74, 1)
    const zIndex = Math.round(50 - absD * 12)

    next[i] = {
      transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) rotateZ(${rz.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
      opacity: opacity.toFixed(3),
      filter: absD < 0.05 ? 'none' : `brightness(${brightness.toFixed(3)})`,
      zIndex: String(zIndex),
      active: absD < 0.35,
    }
  }
  cardStyles.value = next
}

// Compute crisp SSR initial layout immediately so first paint is never stacked flat
computeDeckStyles()

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function tick(now) {
  rafId = 0
  const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000))
  lastTime = now

  if (!dragging) {
    if (prefersReducedMotion()) {
      deckPos = targetPos
      velocity = 0
    } else {
      velocity += (targetPos - deckPos) * 195 * dt
      velocity *= Math.exp(-23 * dt)
      deckPos += velocity * dt
    }
  }

  computeDeckStyles()

  if (dragging || Math.abs(targetPos - deckPos) > 0.0008 || Math.abs(velocity) > 0.002) {
    rafId = requestAnimationFrame(tick)
  } else {
    deckPos = targetPos
    velocity = 0
    computeDeckStyles()
  }
}

function wake() {
  if (typeof window === 'undefined' || rafId) return
  lastTime = performance.now()
  rafId = requestAnimationFrame(tick)
}

function goToIndex(idx) {
  const N = props.cards.length
  if (!N) return
  const curIdx = Math.round(targetPos)
  const diff = wrapSigned(idx - mod(curIdx, N), N)
  targetPos = curIdx + diff
  wake()
}

function stepDeck(delta) {
  targetPos = Math.round(targetPos) + delta
  wake()
}

function onCardClick(idx) {
  if (didDrag) return
  const N = props.cards.length
  const current = mod(Math.round(targetPos), N)
  if (current === idx) {
    const card = props.cards[idx]
    if (card?.link) router.go(withBase(card.link))
  } else {
    goToIndex(idx)
  }
}

function onPointerDown(e) {
  if (e.button !== 0 && e.pointerType === 'mouse') return
  dragging = true
  didDrag = false
  capturedPointerId = null
  dragStartX = e.clientX
  lastDragX = e.clientX
  lastDragTime = performance.now()
  dragStartPos = deckPos
  dragVelocity = 0
  velocity = 0
  isDragging.value = true
  wake()
}

function onPointerMove(e) {
  if (!dragging) return
  const dx = e.clientX - dragStartX
  if (!didDrag && Math.abs(dx) > 6) {
    didDrag = true
    if (stageEl.value && capturedPointerId === null) {
      try {
        stageEl.value.setPointerCapture(e.pointerId)
        capturedPointerId = e.pointerId
      } catch {
        // Ignore capture failure on synthetic events
      }
    }
  }
  const spacing = Math.max(84, getFanSpacing() * 1.45)
  deckPos = dragStartPos - dx / spacing
  targetPos = deckPos
  const now = performance.now()
  const dt = Math.max(1, now - lastDragTime) / 1000
  dragVelocity = -((e.clientX - lastDragX) / spacing) / dt
  lastDragX = e.clientX
  lastDragTime = now
}

function onPointerEnd(e) {
  if (!dragging) return
  dragging = false
  isDragging.value = false
  if (stageEl.value && capturedPointerId !== null) {
    try {
      stageEl.value.releasePointerCapture(capturedPointerId)
    } catch {
      // Ignore release errors
    }
    capturedPointerId = null
  }
  const projected = deckPos + clamp(dragVelocity * 0.16, -1.2, 1.2)
  targetPos = Math.round(projected)
  velocity = clamp(dragVelocity * 0.35, -4, 4)
  wake()
  if (dragResetTimer) clearTimeout(dragResetTimer)
  dragResetTimer = setTimeout(() => {
    didDrag = false
    dragResetTimer = 0
  }, 50)
}

function onStageKeyDown(e) {
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    stepDeck(-1)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    stepDeck(1)
  }
}

watch([effectiveDark, lang, () => props.cards.length], () => {
  computeDeckStyles()
})

onMounted(() => {
  mounted.value = true
  computeDeckStyles()
  window.addEventListener('resize', computeDeckStyles, { passive: true })
  if (typeof ResizeObserver !== 'undefined' && stageEl.value) {
    ro = new ResizeObserver(() => computeDeckStyles())
    ro.observe(stageEl.value)
  }
})

onBeforeUnmount(() => {
  stopLoop()
  if (dragResetTimer) clearTimeout(dragResetTimer)
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', computeDeckStyles)
  }
  if (ro) {
    ro.disconnect()
    ro = null
  }
})
</script>

<template>
  <section class="horizon-hero">
    <div class="horizon-hero__line" aria-hidden="true" />

    <div class="horizon-hero__inner">
      <div class="horizon-hero__copy">
        <h1>
          {{ content.headline }}
          <span>{{ content.headlineEm }}</span>
        </h1>
        <p class="horizon-hero__intro">{{ content.intro }}</p>

        <div class="horizon-hero__actions">
          <a class="horizon-hero__cta" href="#selected-work">
            <span>{{ content.ctaPrimary }}</span>
            <span aria-hidden="true">↓</span>
          </a>
          <a class="horizon-hero__secondary" :href="withBase(`${content.prefix}/blogs/0-start`)">
            <span>{{ content.ctaSecondary }}</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <div class="horizon-hero__byline">
          <img
            class="horizon-hero__avatar"
            src="https://github.com/SEANPNEX.png"
            :alt="content.portraitAlt"
            width="28"
            height="28"
            decoding="async"
          />
          <strong>{{ content.kicker }}</strong>
          <span class="horizon-hero__dot" aria-hidden="true" />
          <span class="horizon-hero__phase">{{ effectiveDark ? content.twilightStatus : content.daylightStatus }}</span>
        </div>
      </div>

      <div class="horizon-hero__deck">
        <div class="archive-deck__head">
          <span class="archive-deck__hint">{{ content.dragHint }}</span>
          <div class="archive-deck__nav">
            <span class="archive-deck__counter" aria-live="polite">{{ counterLabel }}</span>
            <button
              type="button"
              class="archive-deck__arrow"
              :aria-label="content.prevCardAria"
              @click="stepDeck(-1)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              class="archive-deck__arrow"
              :aria-label="content.nextCardAria"
              @click="stepDeck(1)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>

        <div
          ref="stageEl"
          class="archive-deck__stage"
          :class="{ 'is-dragging': isDragging }"
          tabindex="0"
          role="region"
          :aria-label="content.deckAria"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerEnd"
          @pointercancel="onPointerEnd"
          @keydown="onStageKeyDown"
        >
          <button
            v-for="(card, idx) in cards"
            :key="card.key"
            type="button"
            class="archive-deck__card"
            :class="{ 'is-active': cardStyles[idx]?.active }"
            :aria-current="cardStyles[idx]?.active ? 'true' : 'false'"
            :style="{
              transform: cardStyles[idx]?.transform,
              opacity: cardStyles[idx]?.opacity,
              filter: cardStyles[idx]?.filter,
              zIndex: cardStyles[idx]?.zIndex,
            }"
            @click="onCardClick(idx)"
          >
            <div class="archive-deck__art" :class="{ 'is-ledger': card.isLedger }">
              <div v-if="card.isLedger" class="deck-ledger">
                <div class="deck-ledger__top">
                  <span>{{ content.ledgerHeader }}</span>
                  <span>{{ content.ledgerTopics }}</span>
                </div>
                <div class="deck-ledger__num">{{ card.ledgerStat }}</div>
                <div class="deck-ledger__ticks" aria-hidden="true">
                  <i
                    v-for="note in cfaTicks"
                    :key="note.link"
                    class="tick"
                    :class="note.status"
                  />
                </div>
                <div class="deck-ledger__sub">{{ card.ledgerSub }}</div>
              </div>
              <img
                v-else
                :src="withBase(card.image)"
                alt=""
                draggable="false"
                decoding="async"
              />
            </div>

            <div class="archive-deck__foot">
              <div class="archive-deck__meta">
                <span>{{ card.ability }}</span>
                <span>{{ card.year }}</span>
              </div>
              <div class="archive-deck__title-row">
                <span class="archive-deck__title">{{ card.title }}</span>
                <span class="archive-deck__open" aria-hidden="true">{{ content.openCardCue }} ↗</span>
              </div>
              <span class="archive-deck__desc">{{ card.desc }}</span>
            </div>
          </button>
        </div>

        <div class="archive-deck__pills" role="tablist" :aria-label="content.deckTabsAria">
          <button
            v-for="(card, idx) in cards"
            :key="card.key"
            type="button"
            class="archive-deck__pill"
            role="tab"
            :aria-selected="String(activeIdx === idx)"
            @click="goToIndex(idx)"
          >
            {{ card.pill }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.horizon-hero {
  position: relative;
  width: 100%;
  min-height: clamp(610px, calc(100svh - 64px), 780px);
  display: flex;
  align-items: center;
  overflow: hidden;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--lf-horizon-bg);
}

.horizon-hero__line {
  position: absolute;
  left: 0;
  right: 0;
  top: 56%;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, var(--lf-hairline-strong) 24%, var(--lf-hairline-strong) 76%, transparent 100%);
  pointer-events: none;
}

.horizon-hero__inner {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 44px 40px 52px;
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  align-items: center;
  gap: 44px;
}

.horizon-hero__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
}

.horizon-hero__copy h1 {
  margin: 0;
  border: 0;
  font-family: var(--lf-font-display);
  font-size: clamp(44px, 5.3vw, 74px);
  font-weight: 400;
  line-height: 0.98;
  letter-spacing: -0.02em;
  color: var(--lf-ink);
}

.horizon-hero__copy h1 span {
  display: block;
  color: var(--lf-l2);
}

.horizon-hero__intro {
  margin: 0;
  max-width: 470px;
  font-size: 16px;
  line-height: 1.66;
  color: var(--lf-l1);
}

.horizon-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}

.horizon-hero__cta,
.horizon-hero__secondary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 22px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none !important;
  transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out), transform 120ms var(--ease-out);
}

.horizon-hero__cta {
  background: var(--lf-ink);
  color: var(--lf-paper) !important;
  border: 1px solid var(--lf-ink);
}

.horizon-hero__secondary {
  background: transparent;
  color: var(--lf-ink) !important;
  border: 1px solid var(--lf-hairline-strong);
}

.horizon-hero__cta:active,
.horizon-hero__secondary:active {
  transform: scale(0.97);
}

.horizon-hero__byline {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--lf-hairline);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--lf-l2);
}

.horizon-hero__avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  filter: grayscale(0.65) contrast(1.02);
  border: 1px solid var(--lf-hairline-strong);
  flex: none;
}

.horizon-hero__byline strong {
  font-family: var(--vp-font-family-base);
  font-size: 13px;
  font-weight: 600;
  color: var(--lf-ink);
}

.horizon-hero__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--lf-accent);
  flex: none;
}

.horizon-hero__phase {
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--lf-l3);
}

/* Right Column: Musico-Style Drag-and-Move 3D Fanned Deck */
.horizon-hero__deck {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.archive-deck__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 8px;
}

.archive-deck__hint {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--lf-l3);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.archive-deck__nav {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.archive-deck__counter {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--lf-ink);
  font-variant-numeric: tabular-nums;
  margin-right: 4px;
}

.archive-deck__arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--lf-hairline-strong);
  background: var(--lf-panel-elev);
  color: var(--lf-ink);
  cursor: pointer;
  transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.archive-deck__arrow:active {
  transform: scale(0.95);
}

.archive-deck__stage {
  position: relative;
  width: 100%;
  height: 416px;
  perspective: 1100px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;
  overflow: hidden;
  border-radius: 22px;
}

.archive-deck__stage.is-dragging {
  cursor: grabbing;
}

.archive-deck__card {
  position: absolute;
  width: min(334px, 76vw);
  height: 368px;
  padding: 0;
  border-radius: 20px;
  border: 1px solid var(--lf-hairline-strong);
  background: var(--lf-panel-elev);
  box-shadow: var(--lf-deck-shadow);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  text-align: left;
  transform-style: preserve-3d;
  will-change: transform, opacity;
  cursor: pointer;
  color: var(--lf-ink);
}

.archive-deck__card.is-active {
  border-color: var(--lf-ink);
}

.archive-deck__art {
  flex: 1 1 auto;
  height: 204px;
  min-height: 0;
  background: var(--lf-mat-bg);
  border-bottom: 1px solid var(--lf-hairline);
  padding: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.archive-deck__art.is-ledger {
  padding: 0;
  background: var(--lf-paper);
}

.archive-deck__art img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  mix-blend-mode: multiply;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}

.deck-ledger {
  width: 100%;
  height: 100%;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  color: var(--lf-ink);
}

.deck-ledger__top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--lf-l3);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.deck-ledger__num {
  font-family: var(--lf-font-display);
  font-size: 38px;
  line-height: 1;
  color: var(--lf-ink);
}

.deck-ledger__ticks {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.deck-ledger__ticks .tick {
  width: 4px;
  height: 11px;
  animation: none;
}

.deck-ledger__sub {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--lf-l2);
}

.archive-deck__foot {
  padding: 14px 18px 16px;
  background: var(--lf-panel-elev);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.archive-deck__meta {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--lf-l3);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.archive-deck__title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.archive-deck__title {
  font-family: var(--lf-font-display);
  font-size: 25px;
  line-height: 1.08;
  color: var(--lf-ink);
}

.archive-deck__open {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--lf-ink);
  opacity: 0;
  transform: translate3d(-4px, 0, 0);
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);
  white-space: nowrap;
}

.archive-deck__card.is-active .archive-deck__open {
  opacity: 0.9;
  transform: translate3d(0, 0, 0);
}

.archive-deck__desc {
  font-size: 13px;
  line-height: 1.48;
  color: var(--lf-l1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.archive-deck__pills {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}

.archive-deck__pill {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--lf-hairline-strong);
  background: transparent;
  color: var(--lf-l2);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 160ms var(--ease-out), color 160ms var(--ease-out), border-color 160ms var(--ease-out), transform 120ms var(--ease-out);
}

.archive-deck__pill:active {
  transform: scale(0.96);
}

.archive-deck__pill[aria-selected='true'] {
  background: var(--lf-ink);
  border-color: var(--lf-ink);
  color: var(--lf-paper);
}

@media (hover: hover) and (pointer: fine) {
  .horizon-hero__cta:hover {
    background: var(--lf-l1);
    border-color: var(--lf-l1);
  }
  .horizon-hero__secondary:hover {
    background: var(--lf-panel);
  }
  .archive-deck__arrow:hover {
    background: var(--lf-panel-hover);
    border-color: var(--lf-l3);
  }
  .archive-deck__pill[aria-selected='false']:hover {
    color: var(--lf-ink);
    border-color: var(--lf-l3);
  }
}

@media (max-width: 960px) {
  .horizon-hero__inner {
    grid-template-columns: 1fr;
    padding: 36px 24px 44px;
    gap: 32px;
  }
  .horizon-hero__copy {
    max-width: 620px;
  }
}

@media (max-width: 640px) {
  .horizon-hero__inner {
    padding: 28px 16px 36px;
    gap: 24px;
  }
  .archive-deck__stage {
    height: 386px;
  }
  .archive-deck__card {
    width: min(304px, 80vw);
    height: 348px;
  }
  .archive-deck__art {
    height: 184px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .horizon-hero__cta,
  .horizon-hero__secondary,
  .archive-deck__arrow,
  .archive-deck__pill,
  .archive-deck__open {
    transition-duration: 0ms;
  }
}

:lang(zh) .horizon-hero__copy h1,
:lang(ja) .horizon-hero__copy h1 {
  font-size: clamp(36px, 4.8vw, 60px);
  line-height: 1.14;
  letter-spacing: -0.01em;
}
</style>
