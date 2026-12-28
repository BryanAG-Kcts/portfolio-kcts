export const locales = ['es', 'en'] as const
export type Locale = (typeof locales)[number]

export interface SiteMeta {
	title: string
	description: string
	ogLocale: string
}

export const defaultMeta: Record<Locale, SiteMeta> = {
	es: {
		title: 'BryanAG-kcts | Portafolio',
		description:
			'Portafolio personal: proyectos, experiencia y aprendizaje como desarrollador.',
		ogLocale: 'es_ES',
	},
	en: {
		title: 'BryanAG-kcts | Portfolio',
		description:
			'Personal portfolio: projects, experience and learning journey as a developer.',
		ogLocale: 'en_US',
	},
}
