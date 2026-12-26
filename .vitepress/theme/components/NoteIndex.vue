<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { data } from '../notes.data.js'
import { useText } from '../i18n.js'
import { attachSlidingCapsule } from '../continuity.js'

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

const activeFilter = ref('all')
const filterBarEl = ref(null)
let capsuleCtrl = null

const filters = computed(() => [
  { key: 'all', label: t.value.filterAll },
  { key: 'written', label: t.value.filterWritten },
  { key: 'outline', label: t.value.filterOutline },
  { key: 'flashcards', label: t.value.filterFlashcards },
  { key: 'quiz', label: t.value.filterQuiz },
])

function topicNotesForFilter(topic) {
  if (activeFilter.value === 'written') return topic.notes.filter((n) => n.status === 'written')
  if (activeFilter.value === 'outline') return topic.notes.filter((n) => n.status === 'outline')
  if (activeFilter.value === 'all') return topic.notes.filter(isOpen)
  return []
}

const visibleTopics = computed(() =>
  topics
    .map((topic, row) => ({ topic, row }))
    .filter(({ topic }) => {
      if (activeFilter.value === 'all') return true
      if (activeFilter.value === 'written') return topic.notes.some((n) => n.status === 'written')
      if (activeFilter.value === 'outline') return topic.notes.some((n) => n.status === 'outline')
      if (activeFilter.value === 'flashcards') return topic.flashcards.length > 0
      if (activeFilter.value === 'quiz') return (topic.quiz?.length ?? 0) > 0
      return true
    }),
)

function selectFilter(key, event) {
  if (activeFilter.value === key) return
  activeFilter.value = key
  if (capsuleCtrl && event?.currentTarget) {
    capsuleCtrl.update(event.currentTarget)
  }
}

onMounted(() => {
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
  if (capsuleCtrl) {
    capsuleCtrl.destroy()
    capsuleCtrl = null
  }
})
</script>

<template>
  <section class="lf-card note-index">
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

    <ol v-if="visibleTopics.length" class="note-index__rows">
      <li v-for="{ topic, row } in visibleTopics" :key="topic.text" class="note-index__row">
        <span class="note-index__num">{{ String(row).padStart(2, '0') }}</span>
        <div class="note-index__body">
          <div class="note-index__head">
            <strong>{{ topicName(topic.text) }}</strong>
            <span class="note-index__ticks" aria-hidden="true">
              <i
                v-for="(note, i) in topic.notes"
                :key="note.link"
                class="tick"
                :class="note.status"
                :style="{ '--i': row * 4 + i }"
              />
            </span>
            <span class="note-index__count">{{ topic.notes.filter(isOpen).length }}/{{ topic.notes.length }}</span>
          </div>

          <p v-if="topicNotesForFilter(topic).length" class="note-index__links">
            <template v-for="note in topicNotesForFilter(topic)" :key="note.link">
              <a :href="withBase(localized(note).link)">{{ localized(note).text }}</a>
            </template>
          </p>
          <p v-else-if="activeFilter === 'all'" class="note-index__empty">{{ t.empty }}</p>

          <p
            v-if="topic.flashcards.length && (activeFilter === 'all' || activeFilter === 'flashcards')"
            class="note-index__cards"
          >
            <span class="note-index__cards-label">{{ t.flashcards }}</span>
            <a v-for="card in topic.flashcards" :key="card.link" :href="withBase(localized(card).link)">
              {{ localized(card).text }}
            </a>
          </p>

          <p
            v-if="topic.quiz?.length && (activeFilter === 'all' || activeFilter === 'quiz')"
            class="note-index__cards"
          >
            <span class="note-index__cards-label">{{ t.quiz }}</span>
            <a v-for="item in topic.quiz" :key="item.link" :href="withBase(localized(item).link)">
              {{ quizLabel(item) }}
            </a>
          </p>
        </div>
      </li>
    </ol>
    <p v-else class="note-index__empty note-index__empty--filter">{{ t.noFilterMatch }}</p>

    <p class="lf-src">{{ t.source }}</p>
  </section>
</template>
