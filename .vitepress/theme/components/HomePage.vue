<script setup>
import { computed } from 'vue'
import { useData } from 'vitepress'
import { data as notes } from '../notes.data.js'
import { getHomeContent } from '../home.js'
import FlutedGlassHero from './FlutedGlassHero.vue'
import FrostedProjectCard from './FrostedProjectCard.vue'

const { lang } = useData()
const content = computed(() => getHomeContent(lang.value))

const cfaNotes = notes.cfa.flatMap((topic) => topic.notes)
const cfaOpened = cfaNotes.filter((note) => note.status !== 'planned').length

const learning = computed(() => [
  {
    title: content.value.cfaTitle,
    detail: content.value.cfaDetail,
    link: `${content.value.prefix}/blogs/0-start#cfa-level-ii-directory`,
    stat: content.value.cfaStat(cfaOpened, cfaNotes.length),
    ticks: cfaNotes,
  },
  {
    title: content.value.jlptTitle,
    detail: content.value.jlptDetail,
    link: `${content.value.prefix}/blogs/JLPT-N2/grammars`,
    stat: content.value.jlptStat,
  },
  {
    title: content.value.techTitle,
    detail: content.value.techDetail,
    link: notes.coding?.[0]?.link ?? `${content.value.prefix}/projects/musico`,
    stat: content.value.techStat,
  },
])
</script>

<template>
  <div class="home-shell">
    <section class="profile-hero">
      <div class="hero-copy">
        <h1>{{ content.headline }}<em>{{ content.headlineEm }}</em></h1>
        <p class="hero-intro">{{ content.intro }}</p>
        <div class="hero-actions">
          <a class="primary-action" href="#selected-work">{{ content.ctaPrimary }} <span aria-hidden="true">↓</span></a>
          <a class="text-action" :href="`${content.prefix}/blogs/0-start`">{{ content.ctaSecondary }} <span aria-hidden="true">→</span></a>
        </div>
        <div class="hero-byline">
          <img
            class="hero-byline__avatar"
            src="https://github.com/SEANPNEX.png"
            :alt="content.portraitAlt"
            width="44"
            height="44"
            decoding="async"
          />
          <div class="hero-byline__meta">
            <strong>{{ content.kicker }}</strong>
            <span>{{ content.portraitCaption }}</span>
          </div>
        </div>
      </div>

      <FlutedGlassHero
        :caption="content.plateCaption"
        :hint="content.plateHint"
        :colophon="content.portraitCaption"
      />
    </section>

    <section class="learning-strip">
      <div class="section-heading compact">
        <div>
          <p class="section-number">{{ content.nowLabel }}</p>
          <h2>{{ content.nowHeading }}</h2>
        </div>
        <a :href="`${content.prefix}/blogs/0-start`">{{ content.nowLink }} <span aria-hidden="true">→</span></a>
      </div>
      <div class="learning-grid learning-grid--three">
        <a v-for="item in learning" :key="item.link" :href="item.link" class="learning-card">
          <div class="learning-card__top"><strong>{{ item.title }}</strong><span class="card-arrow" aria-hidden="true">↗</span></div>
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
      <p>{{ content.footerText }}</p>
      <a :href="`${content.prefix}/blogs/0-start`">{{ content.footerLink }} <span aria-hidden="true">→</span></a>
    </section>
  </div>
</template>
