<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { data } from '../notes.data.js'
import { getLearningContent } from '../learning.js'
import NoteIndex from './NoteIndex.vue'

const { lang, localeIndex } = useData()
const content = computed(() => getLearningContent(lang.value))

const cfaNotes = data.cfa.flatMap((topic) => topic.notes)
const cfaTotal = cfaNotes.length
const cfaOpened = cfaNotes.filter((note) => note.status !== 'planned').length

const decks = data.decks || []
const totalCards = decks.reduce((sum, deck) => sum + (deck.cardCount || 0), 0)
const defaultCfaDeck =
  decks.find((deck) => deck.link.startsWith('/blogs/CFA/') && deck.link.includes('/Flashcards/')) ??
  decks[0] ??
  null

const deckStats = ref({})
const totalGot = ref(0)
const totalAgain = ref(0)
const priorityDeck = ref(defaultCfaDeck)

function localizedLink(link) {
  if (!link) return ''
  return data.translated[localeIndex.value]?.[link]?.link ?? link
}

function scanFlashcardStorage() {
  if (typeof window === 'undefined') return
  try {
    const nextStats = {}
    let gotSum = 0
    let againSum = 0
    let topAgainDeck = null
    let topAgainCount = 0

    for (const deck of decks) {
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

      nextStats[deck.key] = { got, again, cardCount: deck.cardCount }
      gotSum += got
      againSum += again

      if (again > topAgainCount) {
        topAgainCount = again
        topAgainDeck = deck
      }
    }

    deckStats.value = nextStats
    totalGot.value = gotSum
    totalAgain.value = againSum
    priorityDeck.value = topAgainDeck ?? defaultCfaDeck
  } catch {
    // Ignore storage access errors in private or restricted environments.
  }
}

const gotPercent = computed(() =>
  totalCards > 0 ? Math.min(100, (totalGot.value / totalCards) * 100) : 0,
)
const againPercent = computed(() =>
  totalCards > 0 ? Math.min(100 - gotPercent.value, (totalAgain.value / totalCards) * 100) : 0,
)

const priorityHref = computed(() => {
  if (!priorityDeck.value) return ''
  return withBase(localizedLink(priorityDeck.value.link))
})

const srsCtaLabel = computed(() =>
  totalAgain.value > 0
    ? content.value.srs.reviewAgainCta(totalAgain.value)
    : content.value.srs.startDecksCta,
)

const tracks = computed(() =>
  content.value.tracks.map((track) => {
    if (track.key === 'cfa') {
      return {
        ...track,
        resolvedHref: track.href,
        resolvedAction: track.action,
        resolvedStat: track.stat(cfaOpened, cfaTotal),
        ticks: cfaNotes,
      }
    }
    if (track.key === 'jlpt') {
      return {
        ...track,
        resolvedHref: withBase(track.href),
        resolvedAction: track.action,
        resolvedStat: track.stat(data.jlpt.length),
      }
    }
    const firstCoding = data.coding[0]
    return {
      ...track,
      resolvedHref: withBase(firstCoding ? localizedLink(firstCoding.link) : track.fallbackHref),
      resolvedAction: firstCoding ? track.action : track.fallbackAction,
      resolvedStat: track.stat(data.coding.length),
    }
  }),
)

function onStorageChange(event) {
  if (!event.key || event.key.startsWith('flash:')) {
    scanFlashcardStorage()
  }
}

onMounted(() => {
  scanFlashcardStorage()
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorageChange)
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', onStorageChange)
  }
})
</script>

<template>
  <div class="learning-base">
    <header class="learning-masthead">
      <h1>{{ content.title }}</h1>
      <p class="learning-masthead__lead">{{ content.lead }}</p>
      <aside class="learning-masthead__note">
        <strong>{{ content.noteTitle }}</strong>
        <span>{{ content.noteBody }}</span>
      </aside>
    </header>

    <section class="srs-ribbon" :aria-label="content.srs.label">
      <div class="srs-ribbon__head">
        <span class="srs-ribbon__label">{{ content.srs.label }}</span>
        <span class="srs-ribbon__privacy">{{ content.srs.privacyNote }}</span>
      </div>

      <dl class="srs-ribbon__kpis">
        <div class="srs-ribbon__kpi">
          <dt>{{ content.srs.modulesOpened }}</dt>
          <dd>{{ cfaOpened }}/{{ cfaTotal }}</dd>
        </div>
        <div class="srs-ribbon__kpi">
          <dt>{{ content.srs.cardsMastered }}</dt>
          <dd>{{ totalGot }}</dd>
        </div>
        <div class="srs-ribbon__kpi">
          <dt>{{ content.srs.markedAgain }}</dt>
          <dd>{{ totalAgain }}</dd>
        </div>
        <div class="srs-ribbon__kpi">
          <dt>{{ content.srs.decksReady }}</dt>
          <dd>{{ decks.length }}</dd>
        </div>
      </dl>

      <div class="srs-ribbon__bar" aria-hidden="true">
        <span
          class="srs-ribbon__seg srs-ribbon__seg--got"
          :style="{ width: `${gotPercent}%` }"
        />
        <span
          class="srs-ribbon__seg srs-ribbon__seg--again"
          :style="{ width: `${againPercent}%` }"
        />
      </div>

      <div v-if="priorityHref" class="srs-ribbon__foot">
        <a class="srs-ribbon__cta" :href="priorityHref">
          <span>{{ srsCtaLabel }}</span>
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>

    <section class="learning-tracks">
      <div class="learning-section-head">
        <h2>{{ content.tracksHeading }}</h2>
        <p>{{ content.tracksSub }}</p>
      </div>

      <div class="track-grid">
        <a
          v-for="track in tracks"
          :key="track.key"
          class="track-card"
          :class="{ 'track-card--primary': track.primary }"
          :href="track.resolvedHref"
        >
          <span class="track-card__number">{{ track.number }}</span>
          <strong class="track-card__title">{{ track.title }}</strong>
          <p class="track-card__description">{{ track.description }}</p>

          <span v-if="track.ticks" class="track-card__ticks" aria-hidden="true">
            <i
              v-for="(note, i) in track.ticks"
              :key="note.link"
              class="tick"
              :class="note.status"
              :style="{ '--i': i }"
            />
          </span>

          <div class="track-card__foot">
            <span class="track-card__stat">{{ track.resolvedStat }}</span>
            <span class="track-card__action">
              {{ track.resolvedAction }} <b aria-hidden="true">{{ track.arrow }}</b>
            </span>
          </div>
        </a>
      </div>
    </section>

    <section class="learning-directory-section">
      <h2 id="cfa-level-ii-directory">{{ content.directoryHeading }}</h2>
      <p class="learning-directory-section__lead">{{ content.directoryLead }}</p>
      <NoteIndex :deck-stats="deckStats" />
    </section>

    <section class="learning-colophon">
      <div class="learning-colophon__col">
        <div class="learning-colophon__block">
          <h3>{{ content.appliedHeading }}</h3>
          <p>
            <a :href="withBase(content.appliedLinkHref)">{{ content.appliedLinkText }}</a>{{ content.appliedDesc }}
          </p>
        </div>

        <div class="learning-colophon__block">
          <h3>{{ content.methodHeading }}</h3>
          <ol class="learning-method">
            <li v-for="(step, idx) in content.methods" :key="idx">
              <strong>{{ step.label }}</strong> {{ step.text }}
            </li>
          </ol>
          <p class="learning-colophon__closing">{{ content.methodClosing }}</p>
        </div>
      </div>

      <div class="learning-colophon__col">
        <div class="learning-colophon__block">
          <h3>{{ content.conventionsHeading }}</h3>
          <ul class="learning-conventions">
            <li v-for="(item, idx) in content.conventions" :key="idx">
              <template v-if="item.prefix">{{ item.prefix }}</template><strong v-if="item.lead">{{ item.lead }}</strong>{{ item.text }}
            </li>
          </ul>
          <p class="learning-colophon__footer">{{ content.footerNote }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
