<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRoute, useRouter } from 'vitepress'
import { useText } from '../i18n.js'
import { prefersReducedMotion } from '../continuity.js'

const LOCALES = [
  { code: 'en', short: 'EN', native: 'English', city: 'NYC', prefix: '' },
  { code: 'zh', short: '中文', native: '简体中文', city: 'Shanghai', prefix: '/zh' },
  { code: 'ja', short: '日本語', native: '日本語', city: 'Tokyo', prefix: '/jp' },
  { code: 'fr', short: 'FR', native: 'Français', city: 'Paris', prefix: '/fr' },
]

const { lang } = useData()
const route = useRoute()
const router = useRouter()
const { t } = useText()

const rootEl = ref(null)
const triggerEl = ref(null)
const panelEl = ref(null)
const isOpen = ref(false)
const reducedMotion = ref(false)
let finePointer = false

const activeCode = computed(() => {
  const match = LOCALES.find((l) => l.code === lang.value)
  return match ? match.code : 'en'
})

const activeLocale = computed(() => LOCALES.find((l) => l.code === activeCode.value) || LOCALES[0])

const previewCode = ref(activeCode.value)
const previewLocale = computed(() => LOCALES.find((l) => l.code === previewCode.value) || LOCALES[0])

// Overlapping per-character blur-morph state
const currentCaption = computed(() => `${previewLocale.value.city} · ${previewLocale.value.native}`)
const outgoingCaption = ref('')
const morphGen = ref(0)
let morphTimer = 0

function charsOf(str) {
  return Array.from(str).map((ch) => (ch === ' ' ? '\u00A0' : ch))
}

const currentChars = computed(() => charsOf(currentCaption.value))
const outgoingChars = computed(() => (outgoingCaption.value ? charsOf(outgoingCaption.value) : []))

watch(previewCode, (nextCode, prevCode) => {
  if (nextCode === prevCode) return
  if (morphTimer) {
    clearTimeout(morphTimer)
    morphTimer = 0
  }
  const prevLoc = LOCALES.find((l) => l.code === prevCode)
  if (!isOpen.value || reducedMotion.value || !prevLoc) {
    outgoingCaption.value = ''
    return
  }
  outgoingCaption.value = `${prevLoc.city} · ${prevLoc.native}`
  morphGen.value += 1
  const maxLen = Math.max(outgoingCaption.value.length, currentCaption.value.length)
  const totalMs = maxLen * 18 + 260
  morphTimer = window.setTimeout(() => {
    outgoingCaption.value = ''
    morphTimer = 0
  }, totalMs)
})

watch(activeCode, (code) => {
  if (!isOpen.value) {
    previewCode.value = code
  }
})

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
  previewCode.value = code
}

function onOptionFocus(code) {
  previewCode.value = code
}

function onOutsidePointerDown(e) {
  if (!isOpen.value || !rootEl.value) return
  if (!rootEl.value.contains(e.target)) {
    closePopover()
  }
}

function attachOutsideListener() {
  if (typeof document === 'undefined') return
  document.addEventListener('pointerdown', onOutsidePointerDown)
}

function detachOutsideListener() {
  if (typeof document === 'undefined') return
  document.removeEventListener('pointerdown', onOutsidePointerDown)
}

function openPopover() {
  previewCode.value = activeCode.value
  outgoingCaption.value = ''
  isOpen.value = true
  attachOutsideListener()
}

function closePopover() {
  if (!isOpen.value) return
  isOpen.value = false
  outgoingCaption.value = ''
  detachOutsideListener()
}

function closeAndFocus() {
  closePopover()
  nextTick(() => {
    triggerEl.value?.focus()
  })
}

function toggleOpen() {
  if (isOpen.value) {
    closePopover()
  } else {
    openPopover()
  }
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

watch(
  () => route.path,
  () => {
    closePopover()
  },
)

onMounted(() => {
  reducedMotion.value = prefersReducedMotion()
  finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
})

onBeforeUnmount(() => {
  detachOutsideListener()
  if (morphTimer) {
    clearTimeout(morphTimer)
    morphTimer = 0
  }
})
</script>

<template>
  <div ref="rootEl" class="locale-switcher" :class="{ 'is-open': isOpen }">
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
        stroke-width="1.65"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3.4 9.5h17.2M3.4 14.5h17.2" />
        <ellipse class="locale-switcher__meridian" cx="12" cy="12" rx="4.4" ry="9" />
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
      <div class="locale-diorama" aria-hidden="true">
        <div class="locale-diorama__caption">
          <span class="morph-chars">
            <span v-if="outgoingChars.length" :key="'out-' + morphGen" class="morph-chars__track morph-chars__track--out">
              <span
                v-for="(ch, i) in outgoingChars"
                :key="i"
                class="morph-chars__ch"
                :style="{ '--i': i }"
              >{{ ch }}</span>
            </span>
            <span :key="'in-' + morphGen" class="morph-chars__track morph-chars__track--in" :class="{ 'is-animated': morphGen > 0 }">
              <span
                v-for="(ch, i) in currentChars"
                :key="i"
                class="morph-chars__ch"
                :style="{ '--i': i }"
              >{{ ch }}</span>
            </span>
          </span>
        </div>

        <div :key="previewCode" class="locale-diorama__stage">
          <!-- EN: NYC — Manhattan skyline (far), Statue of Liberty (mid), brownstones (fore) + cab -->
          <template v-if="previewCode === 'en'">
            <svg class="diorama-layer diorama-layer--far" viewBox="0 0 260 132" fill="none">
              <path
                d="M118 122V68h12V48h8V30h3v18h8v24h10V56h14V26l4-14 4 14v30h12V44h18v78h8V62h15v60h12V78h14v44H118Z"
                fill="currentColor"
                fill-opacity="0.14"
                stroke="currentColor"
                stroke-opacity="0.34"
                stroke-width="0.9"
              />
              <path d="M167 34v88M173 34v88M201 52v70M208 52v70" stroke="currentColor" stroke-opacity="0.18" stroke-width="0.7" />
            </svg>
            <svg class="diorama-layer diorama-layer--mid" viewBox="0 0 260 132" fill="none">
              <path
                d="M84 122V92h14v30H84Zm3-30 2-24-6-10 3-3 5 6 2-18 2-12 2 12 1 12 6-14 2 2-5 16 1 23H87Z"
                fill="currentColor"
                fill-opacity="0.34"
                stroke="currentColor"
                stroke-opacity="0.62"
                stroke-width="0.9"
              />
              <circle cx="99" cy="40" r="2.2" fill="currentColor" fill-opacity="0.72" />
            </svg>
            <svg class="diorama-layer diorama-layer--fore" viewBox="0 0 260 132" fill="none">
              <path
                d="M134 122V86h26v36h-26Zm28 0V82h28v40h-28Zm30 0V88h26v34h-26Zm28 0V84h26v38h-26Z"
                fill="var(--lf-paper)"
                stroke="currentColor"
                stroke-opacity="0.72"
                stroke-width="1.05"
              />
              <path
                d="M140 94h5v8h-5zm10 0h5v8h-5zm18-4h5v8h-5zm10 0h5v8h-5zm20 6h5v8h-5zm10 0h5v8h-5zm18-4h5v8h-5zm10 0h5v8h-5z"
                fill="currentColor"
                fill-opacity="0.48"
              />
            </svg>
            <svg class="diorama-vehicle" viewBox="0 0 54 18" fill="none">
              <path
                d="M4 13h44l-2-5-7-1-5-4H19l-5 4-7 1-3 5Z"
                fill="currentColor"
                fill-opacity="0.86"
              />
              <rect x="23" y="1" width="6" height="2" rx="0.8" fill="currentColor" fill-opacity="0.86" />
              <circle cx="14" cy="14" r="2.6" fill="var(--lf-paper)" stroke="currentColor" stroke-width="1.3" />
              <circle cx="39" cy="14" r="2.6" fill="var(--lf-paper)" stroke="currentColor" stroke-width="1.3" />
            </svg>
          </template>

          <!-- ZH: Shanghai — Oriental Pearl & Lujiazui (far), spire bridge (mid), Yu Garden eaves (fore) + Fuxing CR400AF -->
          <template v-else-if="previewCode === 'zh'">
            <svg class="diorama-layer diorama-layer--far" viewBox="0 0 260 132" fill="none">
              <path
                d="M124 122V66h14V46h12v76h-26Zm54 0V36l8-16 8 16v86h-16Zm24 0V48h16l6 74h-22Zm28 0V24l6-6 4 104h-10Z"
                fill="currentColor"
                fill-opacity="0.14"
                stroke="currentColor"
                stroke-opacity="0.34"
                stroke-width="0.9"
              />
              <!-- Oriental Pearl Tower -->
              <path d="M162 12V122M152 122l10-34 10 34" stroke="currentColor" stroke-opacity="0.58" stroke-width="1.2" />
              <circle cx="162" cy="80" r="8.5" fill="var(--lf-paper)" stroke="currentColor" stroke-opacity="0.62" stroke-width="1.1" />
              <circle cx="162" cy="48" r="5.5" fill="var(--lf-paper)" stroke="currentColor" stroke-opacity="0.62" stroke-width="1.1" />
              <circle cx="162" cy="28" r="2.6" fill="currentColor" fill-opacity="0.62" />
            </svg>
            <svg class="diorama-layer diorama-layer--mid" viewBox="0 0 260 132" fill="none">
              <path
                d="M36 122l44-48 44 48M80 48v74M80 54l-36 62M80 54l36 62M80 68l-24 48M80 68l24 48"
                stroke="currentColor"
                stroke-opacity="0.42"
                stroke-width="0.95"
              />
              <path d="M22 114h128" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.2" />
            </svg>
            <svg class="diorama-layer diorama-layer--fore" viewBox="0 0 260 132" fill="none">
              <!-- Yu Garden upturned pavilion eaves -->
              <path
                d="M148 92c14-1 26-8 34-16 8 8 20 15 34 16l-6 5h-56l-6-5Z"
                fill="currentColor"
                fill-opacity="0.72"
              />
              <path
                d="M138 106c16-1 30-7 44-14 14 7 28 13 44 14l-5 5h-78l-5-5Z"
                fill="currentColor"
                fill-opacity="0.82"
              />
              <path d="M156 111v11M174 111v11M190 111v11M208 111v11" stroke="currentColor" stroke-opacity="0.72" stroke-width="1.5" />
            </svg>
            <svg class="diorama-vehicle diorama-vehicle--train" viewBox="0 0 110 16" fill="none">
              <path
                d="M6 13h96c4 0 6-2 6-4.5 0-3-7-5.5-18-5.5H18C10 3 6 7 6 13Z"
                fill="currentColor"
                fill-opacity="0.88"
              />
              <path d="M18 7.5h68" stroke="var(--lf-paper)" stroke-width="1.4" stroke-dasharray="9 4" />
            </svg>
          </template>

          <!-- JA: Tokyo — Mount Fuji (far), 5-story pagoda (mid), Torii gate (fore) + Shinkansen N700 -->
          <template v-else-if="previewCode === 'ja'">
            <svg class="diorama-layer diorama-layer--far" viewBox="0 0 260 132" fill="none">
              <path
                d="M72 122c34-12 58-42 74-74h22c16 32 40 62 74 74H72Z"
                fill="currentColor"
                fill-opacity="0.14"
                stroke="currentColor"
                stroke-opacity="0.4"
                stroke-width="1"
              />
              <path
                d="M146 48h22l8 16-8-4-7 6-7-6-8 5-7-5 7-12Z"
                fill="var(--lf-paper)"
                stroke="currentColor"
                stroke-opacity="0.34"
                stroke-width="0.8"
              />
            </svg>
            <svg class="diorama-layer diorama-layer--mid" viewBox="0 0 260 132" fill="none">
              <!-- 5-story pagoda -->
              <path
                d="M214 34v88M204 54h20l3 4h-26l3-4Zm-2 14h24l3 4h-30l3-4Zm-2 14h28l3 4h-34l3-4Zm-2 14h32l3 4h-38l3-4Zm-2 14h36l3 4h-42l3-4Z"
                fill="currentColor"
                fill-opacity="0.46"
                stroke="currentColor"
                stroke-opacity="0.72"
                stroke-width="0.9"
              />
            </svg>
            <svg class="diorama-layer diorama-layer--fore" viewBox="0 0 260 132" fill="none">
              <!-- Torii gate -->
              <path
                d="M124 72c18 3 40 3 58 0l-2 5c-18 2-36 2-54 0l-2-5Z"
                fill="currentColor"
                fill-opacity="0.88"
              />
              <path d="M130 85h46v4h-46v-4ZM136 77h4v45h-4V77Zm30 0h4v45h-4V77Zm-15 0h4v10h-4V77Z" fill="currentColor" fill-opacity="0.82" />
            </svg>
            <svg class="diorama-vehicle diorama-vehicle--train" viewBox="0 0 112 16" fill="none">
              <path
                d="M4 13h98c5 0 8-1.5 8-3.8 0-2.6-9-6.2-22-6.2H16C8 3 4 7 4 13Z"
                fill="currentColor"
                fill-opacity="0.88"
              />
              <path d="M16 7.8h66" stroke="var(--lf-paper)" stroke-width="1.3" stroke-dasharray="7 4" />
            </svg>
          </template>

          <!-- FR: Paris — Eiffel Tower (far), Arc de Triomphe (mid), Haussmann facades (fore) + tram -->
          <template v-else>
            <svg class="diorama-layer diorama-layer--far" viewBox="0 0 260 132" fill="none">
              <!-- Eiffel Tower -->
              <path
                d="M188 16l2 26 8 34 16 46h-12l-6-16c-4-8-12-8-16 0l-6 16h-12l16-46 8-34 2-26Z"
                fill="currentColor"
                fill-opacity="0.22"
                stroke="currentColor"
                stroke-opacity="0.64"
                stroke-width="1"
              />
              <path d="M174 76h28M169 94h38M188 24v70" stroke="currentColor" stroke-opacity="0.46" stroke-width="0.9" />
            </svg>
            <svg class="diorama-layer diorama-layer--mid" viewBox="0 0 260 132" fill="none">
              <!-- Arc de Triomphe -->
              <path
                d="M92 122V76h46v46h-14v-20a9 9 0 0 0-18 0v20H92Z"
                fill="currentColor"
                fill-opacity="0.34"
                stroke="currentColor"
                stroke-opacity="0.68"
                stroke-width="1"
              />
              <path d="M89 76h52M92 84h46" stroke="currentColor" stroke-opacity="0.65" stroke-width="1.1" />
            </svg>
            <svg class="diorama-layer diorama-layer--fore" viewBox="0 0 260 132" fill="none">
              <!-- Haussmann facades with mansard roofs -->
              <path
                d="M142 122V92l6-9h42l6 9v30h-54Zm58 0V90l6-8h36l6 8v32h-48Z"
                fill="var(--lf-paper)"
                stroke="currentColor"
                stroke-opacity="0.72"
                stroke-width="1"
              />
              <path
                d="M142 96h54M200 94h48M150 100h6v10h-6zm12 0h6v10h-6zm12 0h6v10h-6zm12 0h6v10h-6zm22-2h6v10h-6zm12 0h6v10h-6zm12 0h6v10h-6z"
                stroke="currentColor"
                stroke-opacity="0.44"
                stroke-width="0.9"
              />
            </svg>
            <svg class="diorama-vehicle" viewBox="0 0 68 18" fill="none">
              <path d="M26 2l8 3-8 2" stroke="currentColor" stroke-opacity="0.65" stroke-width="1" />
              <rect x="6" y="6" width="54" height="8.5" rx="3" fill="currentColor" fill-opacity="0.86" />
              <path d="M12 9.5h42" stroke="var(--lf-paper)" stroke-width="1.8" stroke-dasharray="8 4" />
            </svg>
          </template>

          <span class="locale-diorama__horizon" />
        </div>
      </div>

      <div class="locale-switcher__list">
        <button
          v-for="(loc, idx) in LOCALES"
          :key="loc.code"
          type="button"
          role="option"
          class="locale-switcher__option"
          :class="{ 'is-active': loc.code === activeCode }"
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
            <span v-if="loc.code === activeCode" class="locale-switcher__check" aria-hidden="true">✓</span>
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
}

.locale-switcher__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--lf-grid);
  border-radius: 999px;
  background: var(--lf-panel);
  color: var(--lf-ink);
  font-size: 12px;
  font-weight: 600;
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
  transition: transform 360ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1));
}

.locale-switcher__meridian {
  transform-origin: center;
  transition: transform 360ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1));
}

.locale-switcher.is-open .locale-switcher__globe {
  transform: rotate(24deg);
}

.locale-switcher.is-open .locale-switcher__meridian {
  transform: scaleX(0.62);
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
    background: var(--lf-panel-hover);
  }

  .locale-switcher__trigger:hover .locale-switcher__globe {
    transform: rotate(18deg);
  }
}

.locale-switcher__popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 268px;
  border-radius: 20px;
  border: 1px solid var(--lf-grid);
  background: var(--lf-paper);
  color: var(--lf-ink);
  box-shadow:
    0 20px 44px -14px rgba(0, 0, 0, 0.18),
    0 4px 12px -4px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  z-index: 80;
  transform-origin: top right;
  animation: locale-popover-in 190ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1)) both;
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

/* Upper Scenic Pop-Up Diorama (132px) */
.locale-diorama {
  position: relative;
  height: 132px;
  width: 100%;
  overflow: hidden;
  border-bottom: 1px solid var(--lf-grid);
  background: var(--lf-panel);
}

.locale-diorama__caption {
  position: absolute;
  top: 12px;
  left: 14px;
  z-index: 6;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--lf-l2);
  pointer-events: none;
}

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
  animation: morph-char-out 240ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
  animation-delay: calc(var(--i, 0) * 18ms);
}

.morph-chars__track--in.is-animated .morph-chars__ch {
  animation: morph-char-in 240ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
  animation-delay: calc(20ms + var(--i, 0) * 18ms);
}

@keyframes morph-char-out {
  from {
    opacity: 1;
    filter: blur(0px);
    transform: translate3d(0, 0, 0);
  }
  to {
    opacity: 0;
    filter: blur(4px);
    transform: translate3d(0, -2px, 0);
  }
}

@keyframes morph-char-in {
  from {
    opacity: 0;
    filter: blur(4px);
    transform: translate3d(0, 2px, 0);
  }
  to {
    opacity: 1;
    filter: blur(0px);
    transform: translate3d(0, 0, 0);
  }
}

.locale-diorama__stage {
  position: absolute;
  inset: 0;
  perspective: 680px;
  perspective-origin: 60% 94%;
  overflow: hidden;
  color: var(--lf-ink);
}

.locale-diorama__horizon {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 10px;
  height: 1px;
  background: currentColor;
  opacity: 0.2;
}

.diorama-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform-origin: center 92%;
  backface-visibility: hidden;
  will-change: transform, opacity;
  animation: diorama-hinge-up 420ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1)) both;
}

.diorama-layer--far {
  z-index: 1;
  animation-delay: 0ms;
}

.diorama-layer--mid {
  z-index: 2;
  animation-delay: 65ms;
}

.diorama-layer--fore {
  z-index: 3;
  animation-delay: 130ms;
}

@keyframes diorama-hinge-up {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0) rotateX(-64deg) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) rotateX(0deg) scale(1);
  }
}

.diorama-vehicle {
  position: absolute;
  bottom: 9px;
  left: 0;
  width: 46px;
  height: auto;
  z-index: 4;
  animation: diorama-cruise 620ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)) 140ms both;
}

.diorama-vehicle--train {
  width: 96px;
}

@keyframes diorama-cruise {
  from {
    opacity: 0;
    transform: translate3d(-44px, 0, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(18px, 0, 0);
  }
}

/* Lower Locale Rows */
.locale-switcher__list {
  display: flex;
  flex-direction: column;
  padding: 6px;
  gap: 2px;
}

.locale-switcher__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--lf-ink);
  font-size: 13px;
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
  gap: 8px;
  min-width: 0;
}

.locale-switcher__option-short {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--lf-l3);
  min-width: 32px;
}

.locale-switcher__option-native {
  color: var(--lf-ink);
  font-weight: 600;
}

.locale-switcher__option-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--lf-l3);
  font-size: 12px;
  font-weight: 500;
}

.locale-switcher__check {
  color: var(--lf-ink);
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .locale-switcher__trigger,
  .locale-switcher__globe,
  .locale-switcher__meridian,
  .locale-switcher__chevron,
  .locale-switcher__option {
    transition-duration: 0ms;
  }

  .locale-switcher__popover {
    animation: none;
  }

  .diorama-layer,
  .diorama-vehicle,
  .morph-chars__track--out .morph-chars__ch,
  .morph-chars__track--in.is-animated .morph-chars__ch {
    animation: none;
  }

  .diorama-vehicle {
    transform: translate3d(18px, 0, 0);
  }
}
</style>
