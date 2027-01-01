export const locales = ['es', 'en'] as const
export type Locale = (typeof locales)[number]
/** Si cambia, actualiza también la redirección de `/` en vercel.json. */
export const defaultLocale: Locale = 'en'

export interface SiteMeta {
	title: string
	description: string
	ogLocale: string
}

export const defaultMeta: Record<Locale, SiteMeta> = {
	es: {
		title: 'Bryan Álvarez | Desarrollador Fullstack en Ocaña',
		description:
			'Soy Bryan Álvarez (BryanAG), desarrollador fullstack de Ocaña, Colombia. Conoce mis proyectos y mi experiencia con React, TypeScript, Symfony y Oracle SQL.',
		ogLocale: 'es_ES',
	},
	en: {
		title: 'Bryan Álvarez | Fullstack Developer in Colombia',
		description:
			"I'm Bryan Álvarez (BryanAG), a fullstack developer from Ocaña, Colombia. See my projects and experience with React, TypeScript, Symfony and Oracle SQL.",
		ogLocale: 'en_US',
	},
}
