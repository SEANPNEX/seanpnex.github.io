<script setup>
import { nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { useData, useRoute } from 'vitepress'
import { useText } from './i18n.js'
import { prefersReducedMotion } from './continuity.js'

const { Layout } = DefaultTheme
const { isDark, frontmatter } = useData()
const route = useRoute()
const { t } = useText()

// View Transitions API cross-fade on light/dark toggle.
provide('toggle-appearance', async () => {
  const canTransition =
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !prefersReducedMotion()

  if (!canTransition) {
    isDark.value = !isDark.value
    return
  }

  const transition = document.startViewTransition(async () => {
    isDark.value = !isDark.value
    await nextTick()
  })
  await transition.ready.catch(() => {})
})

// GPU reading progress hairline on doc / project pages.
const readingProgress = ref(0)
let rafId = 0

function updateProgress() {
  rafId = 0
  if (typeof window === 'undefined') return
  const doc = document.documentElement
  const scrollable = doc.scrollHeight - window.innerHeight
  if (scrollable <= 0) {
    readingProgress.value = 0
    return
  }
  readingProgress.value = Math.max(0, Math.min(1, window.scrollY / scrollable))
}

function scheduleProgress() {
  if (!rafId) rafId = requestAnimationFrame(updateProgress)
}

// Study mode toggle when a page contains `.reveal` answer blocks.
const revealCount = ref(0)
const allRevealed = ref(false)

function syncStudyBlocks() {
  if (typeof document === 'undefined') return
  const docEl = document.querySelector('.vp-doc')
  if (!docEl) {
    revealCount.value = 0
    allRevealed.value = false
    return
  }
  docEl.classList.remove('study-revealed')
  allRevealed.value = false
  revealCount.value = docEl.querySelectorAll('.reveal').length
}

function toggleRevealAll() {
  if (typeof document === 'undefined') return
  const docEl = document.querySelector('.vp-doc')
  if (!docEl) return
  allRevealed.value = !allRevealed.value
  docEl.classList.toggle('study-revealed', allRevealed.value)
}

onMounted(() => {
  syncStudyBlocks()
  updateProgress()
  window.addEventListener('scroll', scheduleProgress, { passive: true })
  window.addEventListener('resize', scheduleProgress, { passive: true })
})

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  window.removeEventListener('scroll', scheduleProgress)
  window.removeEventListener('resize', scheduleProgress)
})

watch(
  () => route.path,
  async () => {
    await nextTick()
    syncStudyBlocks()
    updateProgress()
  },
)
</script>

<template>
  <Layout>
    <template #layout-top>
      <div
        v-if="frontmatter.layout !== 'page'"
        class="reading-progress"
        aria-hidden="true"
      >
        <span
          class="reading-progress__fill"
          :style="{ transform: `scaleX(${readingProgress})` }"
        />
      </div>
    </template>

    <template #doc-before>
      <div v-if="revealCount > 0" class="study-bar" role="region" :aria-label="t.studyMode">
        <span class="study-bar__meta">
          <strong>{{ t.studyMode }}</strong> · {{ t.answersCount(revealCount) }}
        </span>
        <button
          type="button"
          class="study-bar__btn"
          :aria-pressed="String(allRevealed)"
          @click="toggleRevealAll"
        >
          {{ allRevealed ? t.hideAll : t.revealAll }}
        </button>
      </div>
    </template>
  </Layout>
</template>
