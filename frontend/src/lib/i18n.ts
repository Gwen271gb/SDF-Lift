import { useAppData } from '@/store/AppDataContext'
import type { AppLanguage } from '@/types/workout'

export function translate(lang: AppLanguage, fr: string, en: string): string {
  return lang === 'en' ? en : fr
}

export function getLocaleForLanguage(lang: AppLanguage): string {
  return lang === 'en' ? 'en-US' : 'fr-FR'
}

export function useI18n() {
  const { settings } = useAppData()
  const lang: AppLanguage = settings.language === 'en' ? 'en' : 'fr'
  return {
    lang,
    isEn: lang === 'en',
    locale: getLocaleForLanguage(lang),
    t: (fr: string, en: string) => (lang === 'en' ? en : fr),
  }
}
