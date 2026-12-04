import { useEffect, useRef } from 'react'
import { getApiBaseUrl } from '@/lib/api'
import { apiGetMe, apiPatchMe } from '@/lib/api.account'

/**
 * Keeps the server display name aligned with the local one. Silent on failure.
 * - After login: if the server has no name, push the local one; if local is empty, adopt the server's.
 * - Afterwards: debounced PATCH on local edits.
 */
export function useDisplayNameSync(
  username: string | null,
  enabled: boolean,
  localName: string,
  adopt: (name: string) => void,
) {
  const readyFor = useRef<string | null>(null)
  const lastSent = useRef<string | null>(null)
  const nameRef = useRef(localName)
  nameRef.current = localName
  const adoptRef = useRef(adopt)
  adoptRef.current = adopt
  const active = enabled && username !== null && getApiBaseUrl() !== null

  useEffect(() => {
    if (!active || !username) {
      readyFor.current = null
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    let cancelled = false
    void apiGetMe()
      .then(async (me) => {
        if (cancelled) return
        const local = nameRef.current.trim()
        const server = me.display_name?.trim() ?? ''
        if (!server && local) await apiPatchMe({ display_name: local })
        else if (server && !local) adoptRef.current(server)
        lastSent.current = server && !local ? server : local
        readyFor.current = username
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [active, username])

  useEffect(() => {
    if (!active || readyFor.current !== username) return
    const name = localName.trim()
    if (name === lastSent.current) return
    const timer = window.setTimeout(() => {
      apiPatchMe({ display_name: name })
        .then(() => {
          lastSent.current = name
        })
        .catch(() => {})
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [localName, active, username])
}
