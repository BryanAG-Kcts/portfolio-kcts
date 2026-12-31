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

const projects = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
	schema: ({ image }) =>
		z.object({
			lang: z.enum(['es', 'en']),
			order: z.number(),
			name: z.string(),
			description: z.string(),
			image: image(),
			tech: z.array(z.string()).default([]),
			link: z.string().url().optional(),
		}),
})

export const collections = { experience, projects }
