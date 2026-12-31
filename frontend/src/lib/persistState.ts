/**
 * Saves the app state to the storage, turning into JSON only the parts that
 * changed since the last save (typing a weight must not re-encode years of
 * workouts). State parts are never mutated, so the same object = the same JSON.
 *
 * Shared by both interfaces: relative imports only.
 */
export function createStateWriter<T extends object>(
  storageKey: string,
  storage: Pick<Storage, 'setItem'> = localStorage,
): (state: T) => boolean {
  const cache = new Map<string, { value: unknown; json: string | undefined }>()
  /** False when the storage refused the write (full or blocked): nothing was saved. */
  return (state) => {
    const parts: string[] = []
    for (const [name, value] of Object.entries(state)) {
      let entry = cache.get(name)
      if (!entry || !Object.is(entry.value, value)) {
        entry = { value, json: JSON.stringify(value) }
        cache.set(name, entry)
      }
      if (entry.json !== undefined) parts.push(`${JSON.stringify(name)}:${entry.json}`)
    }
    try {
      storage.setItem(storageKey, `{${parts.join(',')}}`)
      return true
    } catch {
      return false
    }
  }
}
