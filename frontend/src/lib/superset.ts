/**
 * Supersets : des exercices consécutifs partageant le même `supersetId`.
 * Helpers purs, positionnels (l'ordre du tableau fait foi).
 */

export interface SupersetItem {
  supersetId?: string
}

export type GroupPosition = 'single' | 'first' | 'middle' | 'last'

let counter = 0
export function newSupersetId(): string {
  counter += 1
  return `ss-${Date.now().toString(36)}${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`
}

function withId<T extends SupersetItem>(item: T, id: string | undefined): T {
  const { supersetId: _old, ...rest } = item
  return (id ? { ...rest, supersetId: id } : rest) as T
}

/** Retire les groupes non contigus ou de taille < 2 (données héritées / après suppression). */
export function normalizeSupersets<T extends SupersetItem>(items: T[]): T[] {
  const out: T[] = []
  let i = 0
  while (i < items.length) {
    const id = items[i].supersetId
    let j = i
    while (id && j + 1 < items.length && items[j + 1].supersetId === id) j += 1
    const keep = Boolean(id) && j > i
    for (let k = i; k <= j; k += 1) out.push(keep ? items[k] : withId(items[k], undefined))
    i = j + 1
  }
  return out
}

/** Lie l'exercice `index` avec le suivant (fusionne les groupes existants). */
export function linkWithNext<T extends SupersetItem>(
  items: T[],
  index: number,
  makeId: () => string = newSupersetId,
): T[] {
  if (index < 0 || index + 1 >= items.length) return items
  const a = items[index].supersetId
  const b = items[index + 1].supersetId
  const id = a ?? b ?? makeId()
  return normalizeSupersets(
    items.map((it, i) => {
      if (i === index || i === index + 1) return withId(it, id)
      // fusion : tout l'ancien groupe adjacent adopte l'id retenu
      if ((a && it.supersetId === a) || (b && it.supersetId === b)) return withId(it, id)
      return it
    }),
  )
}

/** Retire l'exercice `index` de son groupe. */
export function unlinkAt<T extends SupersetItem>(items: T[], index: number): T[] {
  if (index < 0 || index >= items.length || !items[index].supersetId) return items
  return normalizeSupersets(items.map((it, i) => (i === index ? withId(it, undefined) : it)))
}

export function getGroupPosition(items: SupersetItem[], index: number): GroupPosition {
  const id = items[index]?.supersetId
  if (!id) return 'single'
  const prev = items[index - 1]?.supersetId === id
  const next = items[index + 1]?.supersetId === id
  if (prev && next) return 'middle'
  if (next) return 'first'
  if (prev) return 'last'
  return 'single'
}

/** Vrai si aucun exercice suivant du même superset (ou pas de superset). */
export function isLastInGroup(items: SupersetItem[], index: number): boolean {
  const pos = getGroupPosition(items, index)
  return pos === 'single' || pos === 'last'
}

/** Index du prochain exercice du même groupe, ou -1. */
export function nextInGroupIndex(items: SupersetItem[], index: number): number {
  const id = items[index]?.supersetId
  return id && items[index + 1]?.supersetId === id ? index + 1 : -1
}

/** Templates : conversion exerciseIds + map <-> items positionnels. */
export function templateSupersetItems(
  exerciseIds: string[],
  map: Record<string, string> | undefined,
): Array<{ exerciseId: string; supersetId?: string }> {
  return normalizeSupersets(
    exerciseIds.map((exerciseId) => ({ exerciseId, supersetId: map?.[exerciseId] })),
  )
}

export function supersetMapFromItems(
  items: Array<{ exerciseId: string; supersetId?: string }>,
): Record<string, string> | undefined {
  const map: Record<string, string> = {}
  for (const it of normalizeSupersets(items)) {
    if (it.supersetId) map[it.exerciseId] = it.supersetId
  }
  return Object.keys(map).length > 0 ? map : undefined
}

export interface SupersetBlock {
  supersetId?: string
  /** Start index in the source array. */
  start: number
  /** Ordre du superset (0, 1, ...) pour varier la couleur ; -1 si exercice seul. */
  ordinal: number
  count: number
}

/** Split into consecutive blocks: one per superset, one per standalone exercise. */
export function groupSupersetBlocks(items: SupersetItem[]): SupersetBlock[] {
  const blocks: SupersetBlock[] = []
  let ordinal = 0
  let i = 0
  while (i < items.length) {
    const id = items[i].supersetId
    let j = i
    while (id && j + 1 < items.length && items[j + 1].supersetId === id) j += 1
    const grouped = Boolean(id) && j > i
    blocks.push({
      supersetId: grouped ? id : undefined,
      start: i,
      ordinal: grouped ? ordinal++ : -1,
      count: j - i + 1,
    })
    i = j + 1
  }
  return blocks
}
