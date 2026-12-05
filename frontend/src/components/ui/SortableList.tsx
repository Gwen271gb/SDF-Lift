import { useI18n } from '@/lib/i18n'
import type { ReactNode } from 'react'
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SortableItemProps {
  id: string
  /** Segmented list: position decides the outer corners. */
  segment?: 'first' | 'middle' | 'last' | 'only'
  children: (dragHandle: ReactNode, isDragging: boolean) => ReactNode
}

function SortableItemWrapper({ id, segment, children }: SortableItemProps) {
  const { t } = useI18n()
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  }

  const handle = (
    <button
      type="button"
      aria-label={t('Réordonner', 'Reorder')}
      // Inside a sheet, dragging the handle must not drag the sheet too.
      data-vaul-no-drag=""
      {...attributes}
      {...listeners}
      className={cn(
        'flex shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing',
        segment
          ? 'state-layer h-12 w-12 rounded-full text-on-surface-variant'
          : 'h-8 w-7 rounded-lg text-outline hover:text-on-surface-variant',
      )}
    >
      {segment ? <GripVertical className="h-6 w-6" /> : <GripVertical className="h-4 w-4" />}
    </button>
  )

  if (segment) {
    // M3 Expressive segmented list: small inner corners, large outer ones; the
    // dragged item lifts (fully rounded, raised, a tone higher).
    return (
      <div ref={setNodeRef} style={style} className="relative">
        <div
          className={cn(
            'overflow-hidden transition-[border-radius,background-color,box-shadow,scale] duration-m3-medium-2 ease-m3-emphasized-decelerate',
            isDragging
              ? 'scale-[1.03] rounded-m3-large-increased bg-surface-container-highest shadow-[0_8px_20px_rgb(0_0_0/0.35)]'
              : cn(
                  'rounded-m3-extra-small bg-surface-container-high',
                  (segment === 'first' || segment === 'only') && 'rounded-t-m3-extra-large',
                  (segment === 'last' || segment === 'only') && 'rounded-b-m3-extra-large',
                ),
          )}
        >
          {children(handle, isDragging)}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(isDragging && 'opacity-85')}
    >
      {children(handle, isDragging)}
    </div>
  )
}

interface SortableListProps<T extends { id: string }> {
  items: T[]
  onReorder: (orderedIds: string[]) => void
  renderItem: (
    item: T,
    index: number,
    dragHandle: ReactNode,
    isDragging: boolean,
  ) => ReactNode
  className?: string
  /**
   * Material 3 Expressive segmented list (items 2px apart, large outer
   * corners), to use with `SortableRow`.
   */
  segmented?: boolean
}

export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  className,
  segmented = false,
}: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 140, tolerance: 6 },
    }),
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = items.findIndex((i) => i.id === active.id)
    const newIdx = items.findIndex((i) => i.id === over.id)
    if (oldIdx < 0 || newIdx < 0) return
    const reordered = arrayMove(items, oldIdx, newIdx)
    onReorder(reordered.map((i) => i.id))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={items.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={cn(segmented && 'flex flex-col gap-0.5', className)}>
          {items.map((item, index) => (
            <SortableItemWrapper
              key={item.id}
              id={item.id}
              segment={
                !segmented
                  ? undefined
                  : items.length === 1
                    ? 'only'
                    : index === 0
                      ? 'first'
                      : index === items.length - 1
                        ? 'last'
                        : 'middle'
              }
            >
              {(handle, isDragging) => renderItem(item, index, handle, isDragging)}
            </SortableItemWrapper>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
