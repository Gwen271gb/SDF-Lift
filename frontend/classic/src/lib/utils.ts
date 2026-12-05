import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { getCatalogLanguage } from '@/data/exerciseCatalog'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Formats a number for the active UI language (name kept for existing callers). */
export function formatFrenchNumber(value: number): string {
  const en = getCatalogLanguage() === 'en'
  const out = new Intl.NumberFormat(en ? 'en-US' : 'fr-FR', {
    maximumFractionDigits: 1,
  }).format(value)
  return en ? out : out.replace(/\u202f/g, '.')
}
