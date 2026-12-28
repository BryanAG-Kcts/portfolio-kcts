import type { Locale } from '@/i18n/meta'
import { en } from './locales/en'
import { es } from './locales/es'

const dictionaries = {
	es,
	en,
} satisfies Record<Locale, Record<keyof typeof es, string>>

export type TranslationKey = keyof typeof es

export function getTranslations(lang: Locale) {
	return (key: TranslationKey): string => dictionaries[lang][key]
}
