import { getRelativeLocaleUrl } from 'astro:i18n'
import { type Locale, locales } from './meta'

/** La misma página en otro idioma: `/es/algo/` → `/en/algo/`. */
export function getLocalizedPath(pathname: string, lang: Locale): string {
	const [first, ...rest] = pathname.split('/').filter(Boolean)
	const hasLocale = locales.some((locale) => locale === first)
	const path = hasLocale ? rest : [first, ...rest]
	return getRelativeLocaleUrl(lang, path.filter(Boolean).join('/'))
}
