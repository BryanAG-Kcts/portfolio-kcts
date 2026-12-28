import type { Locale } from '@/i18n/meta'

const dictionaries = {
	es: {
		'home.greeting': 'hola mundo',
	},
	en: {
		'home.greeting': 'hello world',
	},
} as const

export type TranslationKey = keyof (typeof dictionaries)['es']
export function getTranslations(lang: Locale) {
	return (key: TranslationKey): string => dictionaries[lang][key]
}
