import { BarChart3, Home, Layers, User, type LucideIcon } from 'lucide-react'

export type AppTabId = 'home' | 'stats' | 'programs' | 'profile'

export interface NavTabConfig {
  id: AppTabId
  label: string
  labelEn: string
  icon: LucideIcon
}

/**
 * Navigation centrale pilotée par config :
 * ajoute, renomme ou réordonne un onglet ici uniquement.
 */
export const NAV_TABS: NavTabConfig[] = [
  { id: 'home', label: 'Accueil', labelEn: 'Home', icon: Home },
  { id: 'stats', label: 'Statistiques', labelEn: 'Stats', icon: BarChart3 },
  { id: 'programs', label: 'Programmes', labelEn: 'Programs', icon: Layers },
  { id: 'profile', label: 'Profil', labelEn: 'Profile', icon: User },
]
