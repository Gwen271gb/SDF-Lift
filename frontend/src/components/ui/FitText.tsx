import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Never smaller than this share of the normal size (stays readable). */
const MIN_SCALE = 0.6

/** Width available inside `box` (without its padding and border). */
function innerWidth(box: HTMLElement): number {
  const style = getComputedStyle(box)
  return (
    box.getBoundingClientRect().width -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight) -
    parseFloat(style.borderLeftWidth) -
    parseFloat(style.borderRightWidth)
  )
}

/** Sets the largest font size (normal size at most) at which `el` fits on one line in `box`. */
function fit(el: HTMLElement, box: HTMLElement) {
  el.style.fontSize = ''
  const room = innerWidth(box)
  const range = document.createRange()
  const width = () => {
    range.selectNodeContents(el)
    return range.getBoundingClientRect().width
  }
  const need = width()
  if (room <= 0 || need <= room) return
  const base = parseFloat(getComputedStyle(el).fontSize)
  const min = base * MIN_SCALE
  // Proportional guess, then half-pixel steps for what does not scale (margins...).
  let size = Math.max(min, Math.floor(((base * room) / need) * 2) / 2)
  el.style.fontSize = `${size}px`
  while (size > min && width() > room) {
    size = Math.max(min, size - 0.5)
    el.style.fontSize = `${size}px`
  }
}

/**
 * One line of text that shrinks to fit the width of its parent instead of overflowing
 * it or being cut with an ellipsis (a cut number is a wrong number). The parent must
 * get its width from the layout, not from this text (block, grid cell, w-full...).
 */
export function FitText({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  /** What the current size was fitted for: refit only when the text or the width changes. */
  const fitted = useRef({ text: null as string | null, width: -1 })

  const refit = () => {
    const el = ref.current
    const box = el?.parentElement
    if (!el || !box) return
    fitted.current = { text: el.textContent, width: box.clientWidth }
    fit(el, box)
  }

  // After each render: the text may have changed.
  useLayoutEffect(() => {
    if (ref.current?.textContent !== fitted.current.text) refit()
  })

  useLayoutEffect(() => {
    const box = ref.current?.parentElement
    if (!box) return
    // Width only: a smaller font changes the height, which must not fit again (loop).
    const observer = new ResizeObserver(() => {
      if (box.clientWidth !== fitted.current.width) refit()
    })
    observer.observe(box)
    let alive = true
    // Web fonts arriving change the text width.
    void document.fonts?.ready.then(() => alive && refit())
    return () => {
      alive = false
      observer.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once; refit reads refs
  }, [])

  return (
    <span ref={ref} className={cn('block whitespace-nowrap', className)}>
      {children}
    </span>
  )
}
