import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { getCatalogLanguage } from '@/data/exerciseCatalog'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Building a formatter costs far more than using it, and every figure on screen goes through here.
const NUMBER_FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const NUMBER_EN = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

/** Formats a number for the active UI language (name kept for existing callers). */
export function formatFrenchNumber(value: number): string {
  const en = getCatalogLanguage() === 'en'
  return en ? NUMBER_EN.format(value) : NUMBER_FR.format(value).replace(/\u202f/g, '.')
}
