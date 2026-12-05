import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Hold time before the tooltip shows, so scrolling past a chart never shows it. */
const HOLD_MS = 160
/** Movement (px) that turns a press into a scroll, unless it is mostly horizontal. */
const SLOP_PX = 8
/** Mouse events the browser emulates after a touch arrive within this delay. */
const EMULATED_MOUSE_MS = 800

/** Charts on screen, for the page-wide filter of emulated mouse events. */
const charts = new Set<HTMLElement>()
let lastTouchAt = -Infinity
let filterInstalled = false

/** Touch-only screen (phone): no real mouse can exist. */
function touchOnly(): boolean {
  return window.matchMedia?.('(hover: none)').matches ?? false
}

function touchesChart(node: EventTarget | null): boolean {
  if (!(node instanceof Node)) return false
  for (const el of charts) if (el.contains(node)) return true
  return false
}

/**
 * After a tap, the browser fires emulated mouse events (mouseout from the
 * previously "hovered" element, mouseover, mousemove...). React turns a
 * mouseout whose relatedTarget is the chart into onMouseEnter on the chart,
 * which opened the tooltip and left it open. They are stopped page-wide, at
 * capture, before React sees them; only our own (untrusted) events go through.
 */
function installMouseFilter() {
  if (filterInstalled) return
  filterInstalled = true
  window.addEventListener('touchstart', () => (lastTouchAt = performance.now()), { capture: true, passive: true })
  window.addEventListener('touchend', () => (lastTouchAt = performance.now()), { capture: true, passive: true })
  const filter = (e: MouseEvent) => {
    if (!e.isTrusted) return
    if (!touchOnly() && performance.now() - lastTouchAt > EMULATED_MOUSE_MS) return
    if (touchesChart(e.target) || touchesChart(e.relatedTarget)) e.stopPropagation()
  }
  for (const type of ['mouseover', 'mouseout', 'mousemove', 'mouseenter', 'mouseleave'] as const) {
    window.addEventListener(type, filter, { capture: true })
  }
}

/**
 * Chart container with touch "press and hold" for the tooltip: it shows while
 * the finger is held on the chart (or slides sideways on it), follows the
 * finger, and hides as soon as the finger is lifted. The page doesn't scroll
 * while the tooltip is shown. With a mouse, hovering works as usual.
 *
 * Recharts' own touch handling (tooltip on drag, left open after a tap) is
 * swallowed; the chart is driven with mouse events on its wrapper instead.
 */
export function ChartFrame({
  height,
  className,
  children,
}: {
  height: number
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let timer = 0
    let revealed = false
    let tracking = false
    let startX = 0
    let startY = 0
    let lastX = 0
    let lastY = 0
    charts.add(el)
    installMouseFilter()

    const target = () => el.querySelector<HTMLElement>('.recharts-wrapper')
    const send = (type: 'mousemove' | 'mouseout', x: number, y: number) => {
      // Keep the finger's position inside the plot area: past the first or
      // last point (axis labels, margins) the tooltip sticks to that point.
      const plot = el.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect()
      if (plot && plot.width > 0) {
        x = Math.min(Math.max(x, plot.left + 1), plot.right - 1)
        y = Math.min(Math.max(y, plot.top + 1), plot.bottom - 1)
      }
      target()?.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: y,
          relatedTarget: type === 'mouseout' ? document.body : null,
        }),
      )
    }
    const reveal = () => {
      revealed = true
      send('mousemove', lastX, lastY)
    }
    const end = () => {
      window.clearTimeout(timer)
      tracking = false
      if (revealed) send('mouseout', lastX, lastY)
      revealed = false
    }

    const onTouchStart = (e: TouchEvent) => {
      e.stopPropagation()
      if (e.touches.length !== 1) return end()
      const t = e.touches[0]
      startX = lastX = t.clientX
      startY = lastY = t.clientY
      tracking = true
      timer = window.setTimeout(reveal, HOLD_MS)
    }
    const onTouchMove = (e: TouchEvent) => {
      e.stopPropagation()
      if (!tracking) return
      const t = e.touches[0]
      lastX = t.clientX
      lastY = t.clientY
      if (revealed) {
        e.preventDefault() // keep the page still while scrubbing
        send('mousemove', lastX, lastY)
        return
      }
      const dx = Math.abs(lastX - startX)
      const dy = Math.abs(lastY - startY)
      if (dx < SLOP_PX && dy < SLOP_PX) return
      window.clearTimeout(timer)
      if (dx > dy * 1.5) {
        if (e.cancelable) e.preventDefault()
        reveal()
      } else {
        tracking = false // a scroll
      }
    }
    const onTouchEnd = (e: TouchEvent) => {
      e.stopPropagation()
      end()
    }
    // No context menu / text selection on long press.
    const onContextMenu = (e: Event) => e.preventDefault()

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    el.addEventListener('contextmenu', onContextMenu)
    return () => {
      window.clearTimeout(timer)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      charts.delete(el)
      el.removeEventListener('contextmenu', onContextMenu)
    }
  }, [])

  return (
    <div
      ref={ref}
      style={{ height, WebkitTouchCallout: 'none' }}
      className={cn('w-full select-none', className)}
    >
      {children}
    </div>
  )
}
