<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { data } from '../notes.data.js'
import { useText } from '../i18n.js'
import { attachSlidingCapsule, prefersReducedMotion } from '../continuity.js'

const props = defineProps({
  deckStats: {
    type: Object,
    default: null,
  },
})

const { t, topic: topicName } = useText()
const { localeIndex, lang } = useData()

const localized = (note) => data.translated[localeIndex.value]?.[note.link] ?? note
const quizLabel = (item) => {
  const entry = localized(item)
  if (entry === item && item.text === 'flashcards') return t.value.flashcards
  if (entry === item && item.text === 'misses') return t.value.misses
  return entry.text
}

const topics = data.cfa
const isOpen = (note) => note.status !== 'planned'
const total = topics.reduce((n, topic) => n + topic.notes.length, 0)
const opened = topics.reduce((n, topic) => n + topic.notes.filter(isOpen).length, 0)
const progressRatio = total ? opened / total : 0

const notStarted = topics.filter((topic) => !topic.notes.some(isOpen)).map((topic) => topic.text)
const title = computed(
  () =>
    t.value.progress(opened, total) +
    (notStarted.length ? t.value.pending(notStarted.map(topicName).join(t.value.list)) : ''),
)

const ARCHIVE_TAB = {
  en: 'CFA LEVEL II · ARCHIVE',
  zh: 'CFA 二级 · 档案索引',
  ja: 'CFA レベル II · アーカイブ',
  fr: 'CFA NIVEAU II · ARCHIVES',
}
const archiveTabLabel = computed(() => ARCHIVE_TAB[lang.value] || ARCHIVE_TAB.en)

// Local fallback reader when NoteIndex is rendered standalone without :deck-stats.
const localDeckStats = ref({})
const resolvedDeckStats = computed(() => props.deckStats ?? localDeckStats.value)

const decksByTopic = new Map()
for (const deck of data.decks || []) {
  const list = decksByTopic.get(deck.topic) || []
  list.push(deck)
  decksByTopic.set(deck.topic, list)
}

function topicMastery(topicText) {
  const decks = decksByTopic.get(topicText)
  if (!decks?.length) return null
  const stats = resolvedDeckStats.value
  let got = 0
  let again = 0
  for (const deck of decks) {
    const entry = stats?.[deck.key]
    if (!entry) continue
    got += entry.got || 0
    again += entry.again || 0
  }
  if (got === 0 && again === 0) return null
  return { got, again }
}

function formatMastery(mastery) {
  if (!mastery) return ''
  const parts = []
  if (mastery.got > 0) parts.push(`${mastery.got} ${t.value.gotShort}`)
  if (mastery.again > 0) parts.push(`${mastery.again} ${t.value.againShort}`)
  return parts.join(' · ')
}

function statusLabel(status) {
  if (status === 'written') return t.value.written
  if (status === 'outline') return t.value.outline
  return t.value.planned
}

const activeFilter = ref('all')
const query = ref('')
const normalizedQuery = computed(() => query.value.toLowerCase())

const filterBarEl = ref(null)
const rowsEl = ref(null)
let capsuleCtrl = null
const activeRowAnims = new Set()

const hoveredTopic = ref(null)
const hoveredModule = ref(null)

function setProbe(topicText, note) {
  hoveredTopic.value = topicText
  hoveredModule.value = note
}

function clearProbe(topicText) {
  if (hoveredTopic.value === topicText) {
    hoveredTopic.value = null
    hoveredModule.value = null
  }
}

const filters = computed(() => [
  { key: 'all', label: t.value.filterAll },
  { key: 'written', label: t.value.filterWritten },
  { key: 'outline', label: t.value.filterOutline },
  { key: 'flashcards', label: t.value.filterFlashcards },
  { key: 'quiz', label: t.value.filterQuiz },
])

function topicMatchesQuery(topic) {
  const q = normalizedQuery.value
  if (!q) return false
  return topic.text.toLowerCase().includes(q) || topicName(topic.text).toLowerCase().includes(q)
}

function itemMatchesQuery(item, topic, extraLabel = '') {
  const q = normalizedQuery.value
  if (!q) return true
  if (topicMatchesQuery(topic)) return true
  const loc = localized(item)
  if (item.text?.toLowerCase().includes(q)) return true
  if (loc.text?.toLowerCase().includes(q)) return true
  if (extraLabel && extraLabel.toLowerCase().includes(q)) return true
  return false
}

function topicNotesForFilter(topic) {
  let list = []
  if (activeFilter.value === 'written') list = topic.notes.filter((n) => n.status === 'written')
  else if (activeFilter.value === 'outline') list = topic.notes.filter((n) => n.status === 'outline')
  else if (activeFilter.value === 'all') list = topic.notes.filter(isOpen)
  return list.filter((note) => itemMatchesQuery(note, topic))
}

function topicFlashcardsForFilter(topic) {
  if (activeFilter.value !== 'all' && activeFilter.value !== 'flashcards') return []
  return topic.flashcards.filter((card) => itemMatchesQuery(card, topic))
}

function topicQuizForFilter(topic) {
  if (activeFilter.value !== 'all' && activeFilter.value !== 'quiz') return []
  return (topic.quiz ?? []).filter((item) => itemMatchesQuery(item, topic, quizLabel(item)))
}

function topicOpenedCount(topic) {
  return topic.notes.filter(isOpen).length
}

const visibleTopics = computed(() =>
  topics
    .map((topic, row) => ({ topic, row }))
    .filter(({ topic }) => {
      if (!normalizedQuery.value) {
        if (activeFilter.value === 'all') return true
        if (activeFilter.value === 'written') return topic.notes.some((n) => n.status === 'written')
        if (activeFilter.value === 'outline') return topic.notes.some((n) => n.status === 'outline')
        if (activeFilter.value === 'flashcards') return topic.flashcards.length > 0
        if (activeFilter.value === 'quiz') return (topic.quiz?.length ?? 0) > 0
        return true
      }
      if (topicNotesForFilter(topic).length > 0) return true
      if (topicFlashcardsForFilter(topic).length > 0) return true
      if (topicQuizForFilter(topic).length > 0) return true
      return activeFilter.value === 'all' && topicMatchesQuery(topic)
    }),
)

function selectFilter(key, event) {
  if (activeFilter.value === key) return
  activeFilter.value = key
  if (capsuleCtrl && event?.currentTarget) {
    capsuleCtrl.update(event.currentTarget)
  }
}

// WAAPI FLIP row reflow on filter or search query change.
watch(
  [activeFilter, query],
  async () => {
    hoveredTopic.value = null
    hoveredModule.value = null

    if (typeof window === 'undefined' || !rowsEl.value || prefersReducedMotion()) return

    const before = new Map()
    for (const el of rowsEl.value.querySelectorAll('.note-index__row')) {
      const key = el.dataset.topic
      if (key) before.set(key, el.getBoundingClientRect().top)
    }

    for (const anim of activeRowAnims) anim.cancel()
    activeRowAnims.clear()

    await nextTick()
    if (!rowsEl.value) return

    for (const el of rowsEl.value.querySelectorAll('.note-index__row')) {
      const key = el.dataset.topic
      const prevTop = key ? before.get(key) : undefined
      if (prevTop !== undefined) {
        const dy = prevTop - el.getBoundingClientRect().top
        if (Math.abs(dy) >= 1) {
          const anim = el.animate(
            [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
            { duration: 240, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
          )
          activeRowAnims.add(anim)
          const cleanup = () => activeRowAnims.delete(anim)
          anim.onfinish = cleanup
          anim.oncancel = cleanup
        }
      } else {
        const anim = el.animate(
          [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        )
        activeRowAnims.add(anim)
        const cleanup = () => activeRowAnims.delete(anim)
        anim.onfinish = cleanup
        anim.oncancel = cleanup
      }
    }
  },
  { flush: 'pre' },
)

onMounted(() => {
  if (!props.deckStats && typeof window !== 'undefined') {
    try {
      const stats = {}
      for (const deck of data.decks || []) {
        const raw = window.localStorage.getItem(`flash:${deck.key}`)
        if (!raw) continue
        const marks = JSON.parse(raw)
        if (!marks || typeof marks !== 'object') continue
        let got = 0
        let again = 0
        for (const val of Object.values(marks)) {
          if (val === 'got') got++
          else if (val === 'again') again++
        }
        stats[deck.key] = { got, again, cardCount: deck.cardCount }
      }
      localDeckStats.value = stats
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }

  if (filterBarEl.value) {
    capsuleCtrl = attachSlidingCapsule(filterBarEl.value, '.note-filter__btn', {
      className: 'note-filter__capsule',
      duration: 240,
      borderRadius: '999px',
    })
  }
})

watch(lang, async () => {
  await nextTick()
  if (capsuleCtrl && filterBarEl.value) {
    const activeBtn = filterBarEl.value.querySelector('.note-filter__btn[aria-pressed="true"]')
    if (activeBtn) capsuleCtrl.update(activeBtn, true)
  }
})

onBeforeUnmount(() => {
  for (const anim of activeRowAnims) anim.cancel()
  activeRowAnims.clear()
  if (capsuleCtrl) {
    capsuleCtrl.destroy()
    capsuleCtrl = null
  }
})
</script>

<template>
  <section class="ledger-folder note-index">
    <div class="ledger-folder__tab">
      <span class="ledger-folder__tab-label">{{ archiveTabLabel }}</span>
      <span class="ledger-folder__tab-meta">{{ opened }}/{{ total }} · {{ t.completionPct(opened, total) }}</span>
    </div>

    <div class="ledger-folder__body">
    <div class="note-index__header">
      <h2>{{ title }}</h2>
      <span class="note-index__pct">{{ t.completionPct(opened, total) }}</span>
    </div>

    <div class="note-progress" role="progressbar" :aria-valuenow="opened" aria-valuemin="0" :aria-valuemax="total">
      <span class="note-progress__fill" :style="{ transform: `scaleX(${progressRatio})` }" />
    </div>

    <div class="note-index__toolbar">
      <p class="lf-sub">
        {{ t.legend }} ·
        <span class="mark-key"><i class="tick written" /> {{ t.written }}</span> ·
        <span class="mark-key"><i class="tick outline" /> {{ t.outline }}</span> ·
        <span class="mark-key"><i class="tick planned" /> {{ t.planned }}</span>
      </p>

      <div class="note-index__controls">
        <input
          v-model.trim="query"
          type="search"
          class="note-search"
          :placeholder="t.searchModulesPlaceholder || 'Filter modules...'"
          :aria-label="t.searchModulesPlaceholder || 'Filter modules...'"
        />

        <div ref="filterBarEl" class="note-filter" role="group" :aria-label="t.filterLabel">
          <button
            v-for="item in filters"
            :key="item.key"
            type="button"
            class="note-filter__btn"
            :aria-pressed="String(activeFilter === item.key)"
            @click="selectFilter(item.key, $event)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
    </div>

    <ol v-if="visibleTopics.length" ref="rowsEl" class="note-index__rows">
      <li
        v-for="{ topic, row } in visibleTopics"
        :key="topic.text"
        :data-topic="topic.text"
        class="note-index__row"
      >
        <span
          class="note-index__node"
          :class="{
            'is-started': topicOpenedCount(topic) > 0,
            'is-complete': topic.notes.length > 0 && topicOpenedCount(topic) === topic.notes.length,
          }"
        >
          {{ String(row).padStart(2, '0') }}
        </span>

        <div class="note-index__body">
          <div class="note-index__head">
            <strong>{{ topicName(topic.text) }}</strong>

            <span v-if="topicMastery(topic.text)" class="note-index__mastery">
              {{ formatMastery(topicMastery(topic.text)) }}
            </span>

            <span
              class="note-index__ticks"
              :class="{ 'is-probing': hoveredTopic === topic.text }"
              :aria-label="t.tickHoverHint"
            >
              <template v-for="(note, i) in topic.notes" :key="note.link">
                <a
                  v-if="note.status !== 'planned'"
                  :href="withBase(localized(note).link)"
                  class="tick tick--interactive"
                  :class="[note.status, { 'is-active': hoveredModule?.link === note.link }]"
                  :style="{ '--i': row * 4 + i }"
                  :aria-label="`${localized(note).text} (${statusLabel(note.status)})`"
                  :title="`${localized(note).text} · ${statusLabel(note.status)}`"
                  @mouseenter="setProbe(topic.text, note)"
                  @mouseleave="clearProbe(topic.text)"
                  @focus="setProbe(topic.text, note)"
                  @blur="clearProbe(topic.text)"
                />
                <span
                  v-else
                  tabindex="0"
                  class="tick tick--interactive planned"
                  :class="{ 'is-active': hoveredModule?.link === note.link }"
                  :style="{ '--i': row * 4 + i }"
                  :aria-label="`${localized(note).text} (${statusLabel(note.status)})`"
                  :title="`${localized(note).text} · ${statusLabel(note.status)}`"
                  @mouseenter="setProbe(topic.text, note)"
                  @mouseleave="clearProbe(topic.text)"
                  @focus="setProbe(topic.text, note)"
                  @blur="clearProbe(topic.text)"
                />
              </template>
            </span>

            <span class="note-index__count">{{ topicOpenedCount(topic) }}/{{ topic.notes.length }}</span>
          </div>

          <div
            v-if="hoveredTopic === topic.text && hoveredModule"
            class="note-index__probe"
            role="status"
          >
            <span class="note-index__probe-title">{{ localized(hoveredModule).text }}</span>
            <span class="note-index__probe-status" :class="hoveredModule.status">
              {{ statusLabel(hoveredModule.status) }}
            </span>
          </div>

          <p v-if="topicNotesForFilter(topic).length" class="note-index__links">
            <template v-for="note in topicNotesForFilter(topic)" :key="note.link">
              <a :href="withBase(localized(note).link)">{{ localized(note).text }}</a>
            </template>
          </p>
          <p v-else-if="activeFilter === 'all' && !normalizedQuery" class="note-index__empty">
            {{ t.empty }}
          </p>

          <p v-if="topicFlashcardsForFilter(topic).length" class="note-index__cards">
            <span class="note-index__cards-label">{{ t.flashcards }}</span>
            <a
              v-for="card in topicFlashcardsForFilter(topic)"
              :key="card.link"
              :href="withBase(localized(card).link)"
            >
              {{ localized(card).text }}
            </a>
          </p>

          <p v-if="topicQuizForFilter(topic).length" class="note-index__cards">
            <span class="note-index__cards-label">{{ t.quiz }}</span>
            <a
              v-for="item in topicQuizForFilter(topic)"
              :key="item.link"
              :href="withBase(localized(item).link)"
            >
              {{ quizLabel(item) }}
            </a>
          </p>
        </div>
      </li>
    </ol>
    <p v-else class="note-index__empty note-index__empty--filter">{{ t.noFilterMatch }}</p>

    <p class="lf-src">{{ t.source }}</p>
    </div>
  </section>
</template>
