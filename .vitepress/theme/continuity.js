/**
 * Zero-dependency spatial continuity helpers for shared-capsule tab travel.
 * GPU-composited (`transform`, `opacity`) only; honors `prefers-reduced-motion: reduce`.
 */

const EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)'

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Attach a single shared sliding pill/capsule behind active segmented items.
 * Cancels prior WAAPI animations cleanly on rapid clicks and snaps on resize.
 */
export function attachSlidingCapsule(container, itemSelector, options = {}) {
  const {
    className = 'motion-capsule',
    duration = 250,
    easing = EASE_DRAWER,
    initialSelector = '[aria-pressed="true"], [aria-selected="true"], .active',
    borderRadius = 'inherit',
  } = options

  if (!container) return { update() {}, destroy() {} }

  const cs = getComputedStyle(container)
  if (cs.position === 'static') {
    container.style.position = 'relative'
  }

  let capsule = container.querySelector(`:scope > .${className}`)
  if (!capsule) {
    capsule = document.createElement('span')
    capsule.className = className
    capsule.setAttribute('aria-hidden', 'true')
    capsule.style.position = 'absolute'
    capsule.style.top = '0'
    capsule.style.left = '0'
    capsule.style.pointerEvents = 'none'
    capsule.style.transformOrigin = 'top left'
    capsule.style.zIndex = '0'
    if (borderRadius !== 'inherit') capsule.style.borderRadius = borderRadius
    container.prepend(capsule)
  }

  for (const child of container.querySelectorAll(itemSelector)) {
    if (getComputedStyle(child).position === 'static') {
      child.style.position = 'relative'
    }
    child.style.zIndex = '1'
  }

  let currentRect = null
  let activeAnim = null
  let lastTarget = null

  function measure(el) {
    const cRect = container.getBoundingClientRect()
    const eRect = el.getBoundingClientRect()
    return {
      left: eRect.left - cRect.left + container.scrollLeft,
      top: eRect.top - cRect.top + container.scrollTop,
      width: Math.max(1, eRect.width),
      height: Math.max(1, eRect.height),
    }
  }

  function applyStatic(rect, targetEl) {
    capsule.style.width = `${rect.width}px`
    capsule.style.height = `${rect.height}px`
    capsule.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`
    if (borderRadius === 'inherit' && targetEl) {
      capsule.style.borderRadius = getComputedStyle(targetEl).borderRadius
    }
    currentRect = rect
  }

  function update(targetEl, immediate = false) {
    const el = targetEl || lastTarget || container.querySelector(initialSelector)
    if (!el) return
    lastTarget = el
    const next = measure(el)

    if (activeAnim) {
      activeAnim.cancel()
      activeAnim = null
    }

    if (immediate || !currentRect || prefersReducedMotion()) {
      applyStatic(next, el)
      return
    }

    const from = currentRect
    const dx = from.left - next.left
    const dy = from.top - next.top
    const sx = from.width / next.width
    const sy = from.height / next.height

    applyStatic(next, el)

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01) {
      return
    }

    const midX = dx * 0.35
    const midSx = Math.max(1.04, Math.min(1.16, (from.width + Math.abs(dx) * 0.2) / next.width))

    activeAnim = capsule.animate(
      [
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
        },
        {
          transform: `translate3d(${midX}px, ${dy * 0.28}px, 0) scale(${midSx}, 0.92)`,
          offset: 0.42,
        },
        {
          transform: 'translate3d(0, 0, 0) scale(1, 1)',
        },
      ],
      {
        duration,
        easing,
      },
    )
    activeAnim.onfinish = () => {
      activeAnim = null
    }
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (lastTarget) update(lastTarget, true)
        })
      : null
  if (ro) ro.observe(container)

  const initial = container.querySelector(initialSelector)
  if (initial) update(initial, true)

  return {
    update,
    destroy() {
      if (activeAnim) activeAnim.cancel()
      if (ro) ro.disconnect()
      capsule.remove()
    },
  }
}
