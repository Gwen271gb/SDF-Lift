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
  type Modifier,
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
  children: (dragHandle: ReactNode, isDragging: boolean) => ReactNode
}

function SortableItemWrapper({ id, children }: SortableItemProps) {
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
      className="flex h-8 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-300 active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  )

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
}

/** Lists are vertical: a dragged item only moves up and down, never sideways. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 })
const DRAG_MODIFIERS = [verticalOnly]

export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  className,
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
      modifiers={DRAG_MODIFIERS}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={items.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={className}>
          {items.map((item, index) => (
            <SortableItemWrapper key={item.id} id={item.id}>
              {(handle, isDragging) => renderItem(item, index, handle, isDragging)}
            </SortableItemWrapper>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
