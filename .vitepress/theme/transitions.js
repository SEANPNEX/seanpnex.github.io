/**
 * Site-wide spatial continuity & fluent transitions for VitePress 1.6.
 * - Directional SPA View Transitions (with WAAPI fallback & rapid-click interruptibility)
 * - Smooth same-page anchor & return-to-top scrolling (respecting VitePress scroll offsets)
 * - Single GPU sliding active-note rail inside .VPSidebar
 * - Progressive below-the-fold scroll reveals (once-only, zero above-the-fold flash)
 *
 * Strictly GPU-composited (`transform`, `opacity`, `clip-path`), zero external deps,
 * and full `prefers-reduced-motion: reduce` support.
 */
import { nextTick } from 'vue'
import { prefersReducedMotion } from './continuity.js'

const EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)'
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

function normalizePath(pathname) {
  return decodeURI(pathname || '/')
    .replace(/\/index\.html$/, '/')
    .replace(/\.html$/, '')
    .replace(/\/+$/, '') || '/'
}

function getSection(normPath) {
  const clean = normPath.replace(/^\/(?:zh|jp|fr)(?=\/|$)/, '') || '/'
  if (clean === '/') return 'home'
  if (clean.startsWith('/blogs/0-start')) return 'learning-base'
  if (clean.startsWith('/blogs/')) return 'note'
  if (clean.startsWith('/projects/')) return 'project'
  return 'doc'
}

function getLocalePrefix(normPath) {
  return normPath.match(/^\/(zh|jp|fr)(?=\/|$)/)?.[1] || 'en'
}

function resolveSidebarOrder(prevNorm, nextNorm) {
  if (typeof document === 'undefined') return null
  const links = document.querySelectorAll('.VPSidebar a[href]')
  if (!links.length) return null
  let prevIdx = -1
  let nextIdx = -1
  for (let i = 0; i < links.length; i++) {
    try {
      const p = normalizePath(new URL(links[i].href, location.origin).pathname)
      if (prevIdx === -1 && p === prevNorm) prevIdx = i
      if (nextIdx === -1 && p === nextNorm) nextIdx = i
    } catch {
      // Ignore malformed hrefs
    }
  }
  if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
    return nextIdx > prevIdx ? 'forward' : 'back'
  }
  return null
}

/**
 * Install directional View Transitions across every VitePress route change
 * (homepage <-> learning base, project <-> project, note <-> note, locale switches).
 */
export function installRouteTransitions(router) {
  if (typeof window === 'undefined' || !router) return

  let lastPath = normalizePath(location.pathname)
  let clickHint = null
  let clickHintTime = 0
  let isPopstate = false
  let activeVT = null
  let pendingResolve = null
  let safetyTimer = 0
  let needFallbackAnim = false
  let fallbackAnim = null
  let disarmTopGuard = null

  const SCROLL_KEYS = new Set([
    'ArrowDown',
    'ArrowUp',
    'PageDown',
    'PageUp',
    'Home',
    'End',
    ' ',
  ])

  window.addEventListener(
    'popstate',
    () => {
      isPopstate = true
    },
    { capture: true },
  )

  function clearTopGuard() {
    if (disarmTopGuard) {
      disarmTopGuard()
      disarmTopGuard = null
    }
  }

  function armTopScrollGuard() {
    clearTopGuard()
    let userInteracted = false
    let timer = 0

    function disarm() {
      userInteracted = true
      if (timer) {
        clearTimeout(timer)
        timer = 0
      }
      window.removeEventListener('wheel', disarm)
      window.removeEventListener('touchstart', disarm)
      window.removeEventListener('pointerdown', disarm)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onGuardScroll)
      disarmTopGuard = null
    }

    function onKeyDown(e) {
      if (SCROLL_KEYS.has(e.key)) disarm()
    }

    function onGuardScroll() {
      if (userInteracted || window.scrollY === 0) return
      const active = document.activeElement
      if (active && active.tagName === 'IFRAME' && typeof active.blur === 'function') {
        active.blur()
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }

    window.addEventListener('wheel', disarm, { passive: true })
    window.addEventListener('touchstart', disarm, { passive: true })
    window.addEventListener('pointerdown', disarm, { passive: true })
    window.addEventListener('keydown', onKeyDown, { passive: true })
    window.addEventListener('scroll', onGuardScroll, { passive: true })
    timer = window.setTimeout(disarm, 1500)
    disarmTopGuard = disarm
  }

  // Capture explicit pager direction hints (prev / next) passively
  window.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target : null
      if (!target) return
      const pager = target.closest('.VPDocFooter .pager-link')
      if (pager) {
        clickHint = pager.classList.contains('prev') ? 'back' : 'forward'
        clickHintTime = performance.now()
        return
      }
      const hintEl = target.closest('[data-route-hint]')
      if (hintEl) {
        clickHint = hintEl.getAttribute('data-route-hint')
        clickHintTime = performance.now()
      }
    },
    { capture: true, passive: true },
  )

  function flushPendingTransition() {
    if (safetyTimer) {
      clearTimeout(safetyTimer)
      safetyTimer = 0
    }
    if (pendingResolve) {
      const fn = pendingResolve
      pendingResolve = null
      fn()
    }
    if (activeVT) {
      try {
        activeVT.skipTransition()
      } catch {
        // Ignore if already finished
      }
      activeVT = null
    }
    delete document.documentElement.dataset.routeTransition
  }

  function resolveDirection(prevNorm, nextNorm) {
    if (clickHint && performance.now() - clickHintTime < 1000) {
      const hint = clickHint
      clickHint = null
      return hint
    }
    clickHint = null

    if (getLocalePrefix(prevNorm) !== getLocalePrefix(nextNorm)) {
      return 'fade'
    }

    const prevSec = getSection(prevNorm)
    const nextSec = getSection(nextNorm)

    if (
      (prevSec === 'note' || prevSec === 'learning-base') &&
      (nextSec === 'note' || nextSec === 'learning-base')
    ) {
      const orderDir = resolveSidebarOrder(prevNorm, nextNorm)
      if (orderDir) return orderDir
      return prevSec === 'learning-base' ? 'forward' : nextSec === 'learning-base' ? 'back' : 'forward'
    }

    if (prevSec === 'project' && nextSec === 'project') {
      const orderDir = resolveSidebarOrder(prevNorm, nextNorm)
      return orderDir || 'forward'
    }

    if (prevSec === 'home' || nextSec === 'home') {
      return 'depth'
    }

    return 'depth'
  }

  const prevAfterLoad = router.onAfterPageLoad
  router.onAfterPageLoad = async (href) => {
    if (prevAfterLoad) await prevAfterLoad(href)

    clearTopGuard()
    // Ensure cross-page scroll reset is always instant, never fighting smooth-anchor mode
    document.documentElement.classList.remove('is-smooth-scroll')

    const nextPath = normalizePath(new URL(href, location.origin).pathname)
    if (nextPath === lastPath) return

    if (prefersReducedMotion()) {
      needFallbackAnim = false
      return
    }

    // Never collide with the Solar Eclipse circular theme wipe
    if (document.documentElement.dataset.themeTransition) {
      needFallbackAnim = false
      return
    }

    const dir = resolveDirection(lastPath, nextPath)

    if (typeof document.startViewTransition === 'function') {
      flushPendingTransition()
      document.documentElement.dataset.routeTransition = dir

      let snapshotReady
      const snapshotPromise = new Promise((r) => {
        snapshotReady = r
      })
      const domUpdated = new Promise((r) => {
        pendingResolve = r
      })

      // Safety timeout so navigation can never stall if anything interrupts Vue render
      safetyTimer = window.setTimeout(() => {
        safetyTimer = 0
        if (pendingResolve) {
          const fn = pendingResolve
          pendingResolve = null
          fn()
        }
      }, 380)

      try {
        const vt = document.startViewTransition(() => {
          snapshotReady()
          return domUpdated
        })
        activeVT = vt
        vt.finished
          .catch(() => {})
          .finally(() => {
            if (activeVT === vt) {
              activeVT = null
              delete document.documentElement.dataset.routeTransition
            }
          })
        await snapshotPromise
      } catch {
        flushPendingTransition()
        needFallbackAnim = true
      }
    } else {
      needFallbackAnim = true
    }
  }

  const prevAfterChange = router.onAfterRouteChange ?? router.onAfterRouteChanged
  router.onAfterRouteChange = async (href) => {
    await nextTick()

    const targetUrl = new URL(href, location.origin)
    const nextPath = normalizePath(targetUrl.pathname)
    const wasPopstate = isPopstate
    isPopstate = false

    // Guarantee fresh non-hash forward navigations land cleanly at top of page
    // and resist late PDF/iframe fragment focus-steal scrolls.
    if (!targetUrl.hash && !wasPopstate) {
      document.documentElement.classList.remove('is-smooth-scroll')
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      armTopScrollGuard()
    }

    if (safetyTimer) {
      clearTimeout(safetyTimer)
      safetyTimer = 0
    }
    if (pendingResolve) {
      const fn = pendingResolve
      pendingResolve = null
      fn()
    }

    lastPath = nextPath

    if (needFallbackAnim && !prefersReducedMotion()) {
      needFallbackAnim = false
      const target = document.querySelector('.VPDoc .content-container, .VPPage')
      if (target && typeof target.animate === 'function') {
        if (fallbackAnim) fallbackAnim.cancel()
        fallbackAnim = target.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 220, easing: EASE_OUT },
        )
        fallbackAnim.onfinish = () => {
          fallbackAnim = null
        }
      }
    } else {
      needFallbackAnim = false
    }

    if (prevAfterChange) await prevAfterChange(href)
  }
}

/**
 * Smooth same-page hash scrolling (#selected-work, #cfa-level-ii-directory,
 * outline TOC links, header anchors, and Return to Top) plus subtle arrival emphasis.
 */
export function installSmoothAnchors() {
  if (typeof window === 'undefined') return () => {}

  let clearTimer = 0
  let targetTimer = 0
  let activeTarget = null

  function clearSmoothClass() {
    if (clearTimer) {
      clearTimeout(clearTimer)
      clearTimer = 0
    }
    document.documentElement.classList.remove('is-smooth-scroll')
  }

  function armSmoothScroll() {
    if (prefersReducedMotion()) return
    document.documentElement.classList.add('is-smooth-scroll')
    if (clearTimer) clearTimeout(clearTimer)
    clearTimer = window.setTimeout(clearSmoothClass, 850)
  }

  function highlightHashTarget(hash) {
    if (!hash || hash.length < 2) return
    let el = null
    try {
      el = document.getElementById(decodeURIComponent(hash.slice(1)))
    } catch {
      return
    }
    if (!el) return
    if (activeTarget) activeTarget.classList.remove('is-anchor-target')
    if (targetTimer) clearTimeout(targetTimer)
    activeTarget = el
    // Restart arrival cue cleanly
    void el.offsetWidth
    el.classList.add('is-anchor-target')
    targetTimer = window.setTimeout(() => {
      if (activeTarget) activeTarget.classList.remove('is-anchor-target')
      activeTarget = null
      targetTimer = 0
    }, 760)
  }

  function onClick(e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const target = e.target instanceof Element ? e.target : null
    if (!target) return

    // VitePress Return to Top button
    if (target.closest('.VPLocalNav .top-link')) {
      armSmoothScroll()
      return
    }

    const link = target.closest('a[href]')
    if (!link || link.closest('.vp-raw') || link.hasAttribute('target') || link.hasAttribute('download')) {
      return
    }

    const rawHref = link.getAttribute('href')
    if (!rawHref || !rawHref.includes('#')) return

    let url
    try {
      url = new URL(rawHref, location.href)
    } catch {
      return
    }

    if (
      url.origin === location.origin &&
      normalizePath(url.pathname) === normalizePath(location.pathname) &&
      url.hash
    ) {
      armSmoothScroll()
      highlightHashTarget(url.hash)
    }
  }

  // Cancel smooth-scroll override immediately if user manually scrolls
  window.addEventListener('click', onClick, { capture: true })
  window.addEventListener('wheel', clearSmoothClass, { passive: true })
  window.addEventListener('touchstart', clearSmoothClass, { passive: true })

  return () => {
    clearSmoothClass()
    if (targetTimer) clearTimeout(targetTimer)
    if (activeTarget) activeTarget.classList.remove('is-anchor-target')
    window.removeEventListener('click', onClick, { capture: true })
    window.removeEventListener('wheel', clearSmoothClass)
    window.removeEventListener('touchstart', clearSmoothClass)
  }
}

/**
 * Single GPU sliding active-note rail inside .VPSidebar (Pattern g continuity).
 * Cancels in-flight WAAPI animations cleanly and snaps on resize or reduced motion.
 */
export function createSidebarRail() {
  if (typeof window === 'undefined') {
    return { sync() {}, destroy() {} }
  }

  let rail = null
  let hostNav = null
  let lastRect = null
  let activeAnim = null
  let ro = null

  function ensureRail() {
    const nav = document.querySelector('.VPSidebar .nav')
    if (!nav) {
      if (rail && rail.parentNode) rail.remove()
      rail = null
      hostNav = null
      lastRect = null
      return null
    }
    if (hostNav !== nav) {
      if (rail && rail.parentNode) rail.remove()
      if (ro) ro.disconnect()
      hostNav = nav
      if (getComputedStyle(nav).position === 'static') {
        nav.style.position = 'relative'
      }
      rail = document.createElement('span')
      rail.className = 'sidebar-active-rail'
      rail.setAttribute('aria-hidden', 'true')
      nav.appendChild(rail)
      lastRect = null
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => sync(true))
        ro.observe(nav)
      }
    }
    return rail
  }

  function sync(immediate = false) {
    const el = ensureRail()
    if (!el || !hostNav) return
    const activeLink = hostNav.querySelector('.VPSidebarItem.is-active > .item .link')
    if (!activeLink) {
      el.style.opacity = '0'
      return
    }

    const navRect = hostNav.getBoundingClientRect()
    const linkRect = activeLink.getBoundingClientRect()
    if (linkRect.height < 1) {
      el.style.opacity = '0'
      return
    }

    const nextTop = linkRect.top - navRect.top + 4
    const nextH = Math.max(14, linkRect.height - 8)

    if (activeAnim) {
      activeAnim.cancel()
      activeAnim = null
    }

    el.style.opacity = '1'
    el.style.height = `${nextH}px`
    el.style.transform = `translate3d(0, ${nextTop}px, 0)`

    if (!immediate && lastRect && !prefersReducedMotion() && typeof el.animate === 'function') {
      const dy = lastRect.top - nextTop
      const sy = lastRect.height / nextH
      if (Math.abs(dy) >= 1) {
        activeAnim = el.animate(
          [
            { transform: `translate3d(0, ${nextTop + dy}px, 0) scaleY(${sy.toFixed(3)})` },
            { transform: `translate3d(0, ${nextTop}px, 0) scaleY(1)` },
          ],
          { duration: 240, easing: EASE_DRAWER },
        )
        activeAnim.onfinish = () => {
          activeAnim = null
        }
      }
    }

    lastRect = { top: nextTop, height: nextH }
  }

  return {
    sync,
    destroy() {
      if (activeAnim) activeAnim.cancel()
      if (ro) ro.disconnect()
      if (rail && rail.parentNode) rail.remove()
      rail = null
      hostNav = null
      lastRect = null
    },
  }
}

/**
 * Progressive below-the-fold scroll reveals (once-only IntersectionObserver).
 * Never hides elements already visible in the initial viewport; zero idle cost.
 */
export function createScrollReveals() {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return { refresh() {}, destroy() {} }
  }

  const SELECTOR = [
    '.learning-card',
    '.folio-card',
    '.home-footer-cta',
    '.srs-ribbon',
    '.track-card',
    '.ledger-folder',
    '.learning-colophon',
  ].join(', ')

  let io = null

  function revealEl(el) {
    el.classList.remove('sr-pending')
    el.classList.add('sr-visible')
    if (io) io.unobserve(el)
  }

  function setupObserver() {
    if (io) io.disconnect()
    io = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const el = entry.target
          el.style.setProperty('--sr-delay', `${Math.min(batchIdx * 40, 160)}ms`)
          batchIdx++
          revealEl(el)
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
    )
  }

  function refresh() {
    if (prefersReducedMotion()) return
    setupObserver()
    const cutoff = window.innerHeight * 0.94
    const nodes = document.querySelectorAll(SELECTOR)
    for (const el of nodes) {
      if (el.classList.contains('sr-visible')) continue
      const rect = el.getBoundingClientRect()
      if (rect.top > cutoff) {
        el.classList.add('sr-pending')
        io.observe(el)
      }
    }
  }

  return {
    refresh,
    destroy() {
      if (io) {
        io.disconnect()
        io = null
      }
    },
  }
}
