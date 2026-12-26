<script setup>
import { computed } from 'vue'
import { useData } from 'vitepress'
import { data as notes } from '../notes.data.js'
import { getHomeContent } from '../home.js'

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
])
</script>

<template>
  <div class="home-shell">
    <section class="profile-hero">
      <div class="hero-copy">
        <p class="kicker"><span></span> {{ content.kicker }}</p>
        <h1>{{ content.headline }}<em>{{ content.headlineEm }}</em></h1>
        <p class="hero-intro">{{ content.intro }}</p>
        <div class="hero-actions">
          <a class="primary-action" href="#selected-work">{{ content.ctaPrimary }} <span aria-hidden="true">↓</span></a>
          <a class="text-action" :href="`${content.prefix}/blogs/0-start`">{{ content.ctaSecondary }} <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <figure class="portrait-wrap">
        <img
          src="https://github.com/SEANPNEX.png"
          :alt="content.portraitAlt"
          width="300"
          height="366"
          decoding="async"
        />
        <figcaption>{{ content.portraitCaption }}</figcaption>
      </figure>
    </section>

    <section class="learning-strip">
      <div class="section-heading compact">
        <div>
          <p class="section-number">{{ content.nowLabel }}</p>
          <h2>{{ content.nowHeading }}</h2>
        </div>
        <a :href="`${content.prefix}/blogs/0-start`">{{ content.nowLink }} <span aria-hidden="true">→</span></a>
      </div>
      <div class="learning-grid">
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
        <a
          v-for="project in content.projects"
          :key="project.mark"
          :href="project.link"
          class="project-card"
          :class="{ 'project-card--wide': project.wide }"
        >
          <div class="project-image" :class="project.fit">
            <img :src="project.image" alt="" loading="lazy" decoding="async" />
          </div>
          <div class="project-top"><span>{{ project.eyebrow }}</span><b>{{ project.mark }}</b></div>
          <div class="project-body"><h3>{{ project.title }}</h3><p>{{ project.copy }}</p></div>
          <div class="project-link"><span>{{ project.meta }}</span><span>{{ content.caseStudy }} ↗</span></div>
        </a>
      </div>
    </section>

    <section class="home-footer-cta">
      <p>{{ content.footerText }}</p>
      <a :href="`${content.prefix}/blogs/0-start`">{{ content.footerLink }} <span aria-hidden="true">→</span></a>
    </section>
  </div>
</template>
