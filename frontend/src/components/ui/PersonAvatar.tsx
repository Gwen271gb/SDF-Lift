import { MaterialShape, shapeMask, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'

const SHAPES: MaterialShapeName[] = ['sunny', 'cookie9', 'clover4', 'flower', 'puffy', 'cookie6', 'softBurst', 'clover8']

/** Theme container colors, so avatars follow the user's theme. */
const TONES = [
  'fill-primary-container text-on-primary-container',
  'fill-secondary-container text-on-secondary-container',
  'fill-tertiary-container text-on-tertiary-container',
] as const

function hash(key: string) {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return h
}

const SIZE = {
  sm: 'h-10 w-10 text-title-medium-emphasized',
  md: 'h-12 w-12 text-title-large-emphasized',
  lg: 'h-20 w-20 text-display-small-emphasized',
} as const

interface PersonAvatarProps {
  /** Stable key (username) that picks the shape and color. */
  id: string
  name: string
  size?: keyof typeof SIZE
  className?: string
  /** Profile picture (data URL): cropped to the same shape instead of the initial. */
  image?: string | null
}

/** Expressive avatar of a person: their initial on a Material shape, shape and tone derived from their id. */
export function PersonAvatar({ id, name, size = 'md', className, image }: PersonAvatarProps) {
  const h = hash(id)
  const [fill, text] = TONES[(h >>> 4) % TONES.length].split(' ')
  if (image) {
    return (
      <img
        src={image}
        alt=""
        draggable={false}
        style={shapeMask(SHAPES[h % SHAPES.length])}
        className={cn('shrink-0 object-cover', SIZE[size], className)}
      />
    )
  }
  return (
    <MaterialShape
      shape={SHAPES[h % SHAPES.length]}
      rotate={(h % 5) * 9}
      fill={fill}
      className={cn(SIZE[size], text, className)}
    >
      {(name.trim().charAt(0) || '?').toUpperCase()}
    </MaterialShape>
  )
}
