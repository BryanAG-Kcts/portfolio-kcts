import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const experience = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/experience' }),
	schema: z.object({
		lang: z.enum(['es', 'en']),
		order: z.number(),
		title: z.string(),
		company: z.string(),
		date: z.string(),
		tags: z.array(z.string()).default([]),
	}),
})

export const collections = { experience }
