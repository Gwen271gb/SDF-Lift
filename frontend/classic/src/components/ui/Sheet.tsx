import {
  createContext,
  useContext,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { X, type LucideIcon } from 'lucide-react'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { IconButton } from '@/components/ui/IconButton'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { useI18n } from '@/lib/i18n'
import { useKeyboardInset } from '@/lib/keyboardInset'
import { cn } from '@/lib/utils'

interface SheetContextValue {
  flush: boolean
  close: () => void
}

const SheetContext = createContext<SheetContextValue>({
  flush: false,
  close: () => {},
})

type ContentProps = Omit<
  ComponentPropsWithoutRef<typeof Drawer.Content>,
  'children' | 'className' | 'style'
>

export interface SheetProps extends ContentProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  /** CSS max-height of the sheet, e.g. `min(88dvh,calc(100%-3.25rem))`. Defaults to its content height. */
  maxHeight?: string
  /**
   * `false` (default): the sheet pads its content.
   * `true`: edge-to-edge; children handle their own padding (scroll areas, sticky footers).
   */
  flush?: boolean
  /** Stacks above other app overlays (e.g. a sheet opened from the home hero). */
  elevated?: boolean
  className?: string
}

/** Bottom sheet: overlay, rounded panel and drag handle, mounted in the app portal. */
export function Sheet({
  open,
  onOpenChange,
  children,
  maxHeight,
  flush = false,
  elevated = false,
  className,
  ...contentProps
}: SheetProps) {
  useBackHandler(open, () => onOpenChange(false), BackPriority.sheet)
  const keyboardInset = useKeyboardInset(open)
  const style: CSSProperties = {}
  if (maxHeight) style.maxHeight = maxHeight
  if (keyboardInset > 0) {
    style.bottom = keyboardInset
    if (maxHeight) style.maxHeight = `min(${maxHeight}, calc(100% - ${keyboardInset}px - 1rem))`
  }
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <AppDrawerPortal>
        <Drawer.Overlay
          className={cn(
            'fixed inset-0 bg-black/80 backdrop-blur-xs',
            elevated ? 'z-[70]' : 'z-50',
          )}
        />
        <Drawer.Content
          {...contentProps}
          style={style}
          className={cn(
            'fixed inset-x-0 bottom-0 mx-auto flex max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] outline-none',
            elevated ? 'z-[75]' : 'z-50',
            !flush && 'px-4 pt-3 pb-safe',
            className,
          )}
        >
          <SheetContext.Provider value={{ flush, close: () => onOpenChange(false) }}>
            {flush ? (
              <div className="shrink-0 pt-3 pb-2">
                <div className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />
              </div>
            ) : (
              <div className="mx-auto mb-3 h-1.5 w-11 shrink-0 rounded-full bg-white/20" />
            )}
            {children}
          </SheetContext.Provider>
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}

export interface SheetHeaderProps {
  title: ReactNode
  /** Always required by screen readers; shown under the title when `showDescription`. */
  description: ReactNode
  showDescription?: boolean
  icon?: LucideIcon
  /** Extra buttons, shown before the close button. */
  actions?: ReactNode
  /** Set to `false` to hide the close button. */
  closable?: boolean
  className?: string
}

/** Sheet title row: optional icon, title, description, actions and close button. */
export function SheetHeader({
  title,
  description,
  showDescription = false,
  icon: Icon,
  actions,
  closable = true,
  className,
}: SheetHeaderProps) {
  const { flush, close } = useContext(SheetContext)
  const { t } = useI18n()

  const titleNode = (
    <Drawer.Title className="truncate text-[17px] font-bold text-white">{title}</Drawer.Title>
  )

  return (
    <>
      <div
        className={cn(
          'flex shrink-0 items-center justify-between gap-3',
          flush ? 'border-b border-white/[0.06] px-4 pb-3' : 'mb-3',
          className,
        )}
      >
        <div className="min-w-0">
          {Icon ? (
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 shrink-0 text-zinc-200" />
              {titleNode}
            </div>
          ) : (
            titleNode
          )}
          {showDescription && (
            <Drawer.Description className="text-xs text-zinc-500">
              {description}
            </Drawer.Description>
          )}
        </div>
        {(actions || closable) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {actions}
            {closable && (
              <IconButton
                icon={X}
                label={t('Fermer', 'Close')}
                variant="subtle"
                size="sm"
                onClick={close}
              />
            )}
          </div>
        )}
      </div>
      {!showDescription && (
        <Drawer.Description className="sr-only">{description}</Drawer.Description>
      )}
    </>
  )
}
