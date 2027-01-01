// @ts-check

import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { defaultLocale } from './src/i18n/meta'

// https://astro.build/config
export default defineConfig({
	site: 'https://portfolio-kcts.vercel.app',
	i18n: {
		locales: ['es', 'en'],
		defaultLocale,
		routing: {
			prefixDefaultLocale: true,
			redirectToDefaultLocale: true,
		},
	},
	vite: {
		plugins: [tailwindcss()],
	},
	integrations: [
		react(),
		sitemap({
			// La raíz solo redirige al idioma por defecto.
			filter: (page) => new URL(page).pathname !== '/',
			i18n: { defaultLocale, locales: { es: 'es', en: 'en' } },
		}),
	],
})
