import { createContext, useContext, type ReactNode } from 'react'
import { Drawer } from 'vaul'

export const PhonePortalContext = createContext<HTMLElement | null>(null)

/**
 * Portail Vaul : monte les tiroirs dans l'écran téléphone simulé sur PC,
 * et directement dans document.body sur mobile ou en mode plein écran.
 */
export function AppDrawerPortal({ children }: { children: ReactNode }) {
  const container = useContext(PhonePortalContext)
  return (
    <Drawer.Portal container={container ?? undefined}>
      {children}
    </Drawer.Portal>
  )
}
