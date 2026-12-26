import fs from 'node:fs'
import path from 'node:path'
import { GROUP_LABELS, noteIndex, publishedNotes } from '../auto-sidebar.mjs'

const ROOT = path.resolve()
const LOCALES = ['zh', 'jp', 'fr']
const IGNORED = new Set(['.obsidian', '.DS_Store', 'assets'])

const byName = (a, b) => a.localeCompare(b, 'en', { numeric: true })
const stripPrefix = (name) => name.replace(/\.md$/, '').replace(/^[A-Z]?\d+[\s_-]+/, '')

function walkMarkdown(dir) {
  if (!fs.existsSync(dir)) return []
  const files = []
  for (const name of fs.readdirSync(dir).sort(byName)) {
    if (IGNORED.has(name) || name.startsWith('.')) continue
    const full = path.join(dir, name)
    const stat = fs.lstatSync(full)
    if (stat.isDirectory()) {
      files.push(...walkMarkdown(full))
    } else if (name.endsWith('.md')) {
      files.push(full)
    }
  }
  return files
}

function topicForLink(link) {
  const parts = link.split('/').filter(Boolean)
  if (parts[1] === 'JLPT-N2') return 'JLPT N2'
  if (parts[1] === 'CFA') {
    const folder = parts[2] === 'Quiz' ? parts[3] : parts[2]
    if (folder) return GROUP_LABELS[folder] ?? stripPrefix(folder)
  }
  const fallback = parts[1]
  return fallback ? (GROUP_LABELS[fallback] ?? stripPrefix(fallback)) : 'General'
}

function scanDecks(titleByLink) {
  const decks = []
  const seenKeys = new Set()
  const flashcardsDir = path.join(ROOT, 'public', 'flashcards')

  for (const filePath of walkMarkdown(path.join(ROOT, 'blogs'))) {
    const link = '/' + path.relative(ROOT, filePath).split(path.sep).join('/').replace(/\.md$/, '')
    if (!titleByLink.has(link)) continue

    const source = fs.readFileSync(filePath, 'utf8')
    const matches = source.matchAll(/\/flashcards\/([a-zA-Z0-9._-]+\.html)/g)

    for (const match of matches) {
      const htmlPath = path.join(flashcardsDir, match[1])
      if (!fs.existsSync(htmlPath)) continue

      const html = fs.readFileSync(htmlPath, 'utf8')
      const key = html.match(/key\s*:\s*['"]([^'"]+)['"]/)?.[1]
      if (!key || seenKeys.has(key)) continue
      seenKeys.add(key)

      const cardCount = (html.match(/\{\s*["']?id["']?\s*:/g) || []).length
      const title = titleByLink.get(link) || stripPrefix(path.basename(filePath))
      decks.push({
        key,
        cardCount,
        link,
        title,
        topic: topicForLink(link),
      })
    }
  }

  return decks
}

// Build-time snapshot of the learning folders, shared by the home page
// and the Learning Base directory so neither drifts from the sidebar.
// `translated[locale]` maps an English note link to its translation, and
// `pages` lists every published learning page in any language.
export default {
  watch: ['../../blogs/**/*.md', '../../{zh,jp,fr}/blogs/**/*.md', '../../public/flashcards/*.html'],
  load() {
    const englishPublished = publishedNotes('/blogs')
    const titleByLink = new Map(englishPublished.map(({ text, link }) => [link, text]))

    const translated = Object.fromEntries(LOCALES.map((locale) => [
      locale,
      Object.fromEntries(publishedNotes(`/${locale}/blogs`)
        .map(({ text, link }) => [link.slice(locale.length + 1), { text, link }])),
    ]))

    const pages = [
      ...englishPublished.map((note) => note.link),
      ...Object.values(translated).flatMap((notes) => Object.values(notes).map((note) => note.link)),
    ]

    const jlpt = fs.existsSync(path.join(ROOT, 'blogs/JLPT-N2'))
      ? publishedNotes('/blogs/JLPT-N2')
      : []
    const coding = fs.existsSync(path.join(ROOT, 'blogs/coding_notes'))
      ? publishedNotes('/blogs/coding_notes')
      : []

    return {
      cfa: noteIndex('/blogs/CFA'),
      translated,
      pages,
      jlpt,
      coding,
      decks: scanDecks(titleByLink),
    }
  },
}
