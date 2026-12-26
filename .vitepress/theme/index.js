import DefaultTheme from 'vitepress/theme'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import 'katex/dist/katex.min.css'
import './style.css'
import Layout from './Layout.vue'
import HomePage from './components/HomePage.vue'
import LearningBase from './components/LearningBase.vue'
import ProjectHero from './components/ProjectHero.vue'
import NoteIndex from './components/NoteIndex.vue'
import ArchiveDeckHero from './components/ArchiveDeckHero.vue'
import FrostedProjectCard from './components/FrostedProjectCard.vue'
import EclipseThemeToggle from './components/EclipseThemeToggle.vue'
import LocaleSwitcher from './components/LocaleSwitcher.vue'
import { data as notes } from './notes.data.js'
import { installRouteTransitions } from './transitions.js'

// Learning notes are written in English first. When the language menu points
// at a translation that does not exist yet, open the English page instead of a 404.
const published = new Set(notes.pages)
const englishFallback = (href) => {
  const { pathname, hash } = new URL(href, 'https://example.com')
  const page = decodeURI(pathname).replace(/\.html$/, '')
  const english = page.match(/^\/(?:zh|jp|fr)(\/blogs\/.+)$/)?.[1]
  return english && !published.has(page) && published.has(english) ? english + hash : null
}

// Charts embedded as iframes can report their rendered height, so the frame
// fits every width and language without a hand-tuned CSS height.
if (typeof window !== 'undefined') {
  window.addEventListener('message', (event) => {
    const height = event.data?.chartHeight
    if (event.origin !== window.location.origin || typeof height !== 'number') return
    for (const frame of document.querySelectorAll('iframe')) {
      if (frame.contentWindow === event.source) frame.style.height = `${Math.ceil(height)}px`
    }
  })
}

/** @type {import('vitepress').Theme} */
export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app, router }) {
    app.component('HomePage', HomePage)
    app.component('LearningBase', LearningBase)
    app.component('ProjectHero', ProjectHero)
    app.component('NoteIndex', NoteIndex)
    app.component('ArchiveDeckHero', ArchiveDeckHero)
    app.component('FrostedProjectCard', FrostedProjectCard)
    app.component('EclipseThemeToggle', EclipseThemeToggle)
    app.component('LocaleSwitcher', LocaleSwitcher)

    router.onBeforeRouteChange = (href) => {
      const target = englishFallback(href)
      if (target) {
        router.go(target)
        return false
      }
    }

    installRouteTransitions(router)
  },
}
