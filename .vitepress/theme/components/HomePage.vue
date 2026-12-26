<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { data as notes } from '../notes.data.js'
import { getHomeContent } from '../home.js'
import ArchiveDeckHero from './ArchiveDeckHero.vue'
import FrostedProjectCard from './FrostedProjectCard.vue'

const { lang } = useData()
const content = computed(() => getHomeContent(lang.value))

const cfaNotes = notes.cfa.flatMap((topic) => topic.notes)
const cfaOpened = cfaNotes.filter((note) => note.status !== 'planned').length
const decks = notes.decks || []
const totalCards = decks.reduce((sum, deck) => sum + (deck.cardCount || 0), 0)

const masteredCount = ref(0)

function readSrsSummary() {
  if (typeof window === 'undefined') return
  try {
    let got = 0
    for (const deck of decks) {
      const raw = window.localStorage.getItem(`flash:${deck.key}`)
      if (!raw) continue
      const marks = JSON.parse(raw)
      if (!marks || typeof marks !== 'object') continue
      for (const val of Object.values(marks)) {
        if (val === 'got') got++
      }
    }
    masteredCount.value = got
  } catch {
    // Ignore storage access errors
  }
}

function onStorage(e) {
  if (!e.key || e.key.startsWith('flash:')) readSrsSummary()
}

onMounted(() => {
  readSrsSummary()
  window.addEventListener('storage', onStorage)
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', onStorage)
  }
})

const abilityCards = computed(() =>
  content.value.buildAbilityCards(content.value.prefix, {
    cfaOpened,
    cfaTotal: cfaNotes.length,
    decksCount: decks.length,
    totalCards,
    masteredCount: masteredCount.value,
  }),
)

const cfaMetaStat = computed(() => {
  const base = content.value.cfaStat(cfaOpened, cfaNotes.length)
  const srs =
    masteredCount.value > 0
      ? content.value.srsLiveStat(masteredCount.value, decks.length)
      : content.value.srsReadyStat(decks.length, totalCards)
  return `${base} · ${srs}`
})

const learning = computed(() => [
  {
    index: '01',
    title: content.value.cfaTitle,
    detail: content.value.cfaDetail,
    link: `${content.value.prefix}/blogs/0-start#cfa-level-ii-directory`,
    stat: cfaMetaStat.value,
    ticks: cfaNotes,
  },
  {
    index: '02',
    title: content.value.jlptTitle,
    detail: content.value.jlptDetail,
    link: `${content.value.prefix}/blogs/JLPT-N2/grammars`,
    stat: content.value.jlptStat,
  },
  {
    index: '03',
    title: content.value.techTitle,
    detail: content.value.techDetail,
    link: notes.coding?.[0]?.link ?? `${content.value.prefix}/projects/musico`,
    stat: content.value.techStat,
  },
])
</script>

<template>
  <div class="home-shell">
    <ArchiveDeckHero :content="content" :cards="abilityCards" :cfa-ticks="cfaNotes" />

    <section class="learning-strip">
      <div class="section-heading compact">
        <div>
          <p class="section-number">{{ content.nowLabel }}</p>
          <h2>{{ content.nowHeading }}</h2>
        </div>
        <a :href="withBase(`${content.prefix}/blogs/0-start`)">
          {{ content.nowLink }} <span aria-hidden="true">→</span>
        </a>
      </div>
      <div class="learning-grid learning-grid--three">
        <a v-for="item in learning" :key="item.link" :href="withBase(item.link)" class="learning-card">
          <div class="learning-card__top">
            <span class="learning-card__title-group">
              <span class="learning-card__index">{{ item.index }}</span>
              <strong>{{ item.title }}</strong>
            </span>
            <span class="card-arrow" aria-hidden="true">↗</span>
          </div>
          <small>{{ item.detail }}</small>
          <span v-if="item.ticks" class="learning-card__ticks" aria-hidden="true">
            <i v-for="(note, i) in item.ticks" :key="note.link" class="tick" :class="note.status" :style="{ '--i': i }" />
          </span>
          <span class="learning-card__stat">{{ item.stat }}</span>
        </a>
      </div>
    </section>

    <section id="selected-work" class="selected-work">
      <div class="section-heading">
        <div>
          <p class="section-number">{{ content.workLabel }}</p>
          <h2>{{ content.workHeading }}</h2>
        </div>
        <p>{{ content.workIntro }}</p>
      </div>
      <div class="project-grid">
        <FrostedProjectCard
          v-for="project in content.projects"
          :key="project.mark"
          :project="project"
          :cta-label="content.caseStudy"
        />
      </div>
    </section>

    <section class="home-footer-cta">
      <div class="home-footer-cta__copy">
        <span class="home-footer-cta__eyebrow">{{ content.footerEyebrow }}</span>
        <p>{{ content.footerText }}</p>
      </div>
      <a class="home-footer-cta__btn" :href="withBase(`${content.prefix}/blogs/0-start`)">
        <span>{{ content.footerLink }}</span>
        <span aria-hidden="true">→</span>
      </a>
    </section>
  </div>
</template>
