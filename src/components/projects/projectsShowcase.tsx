import { ArrowUpRight } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'

export interface Project {
	id: string
	name: string
	description: string
	image: { src: string; srcSet: string }
	tech: string[]
	link?: string
}

interface Props {
	projects: Project[]
	lang: Locale
}

export default function ProjectsShowcase({ projects, lang }: Props) {
	const t = getTranslations(lang)
	const [activeId, setActiveId] = useState(projects[0]?.id)
	const [imgLoaded, setImgLoaded] = useState(false)
	const imageRef = useRef<HTMLImageElement | null>(null)
	const buttonsRef = useRef<Array<HTMLButtonElement | null>>([])
	const shouldReduceMotion = useReducedMotion()

	const activeIndex = Math.max(
		0,
		projects.findIndex((p) => p.id === activeId),
	)
	const active = projects[activeIndex] ?? projects[0]

	// biome-ignore lint/correctness/useExhaustiveDependencies: Auto refresh
	useEffect(() => {
		const img = imageRef.current
		if (img?.complete && img.naturalWidth > 0) {
			setImgLoaded(true)
		}
	}, [active?.id])

	if (!active) return null

	const handleSelect = (id: string) => {
		if (id === activeId) return
		setImgLoaded(false)
		setActiveId(id)
	}

	const handleListKeyDown = (
		event: React.KeyboardEvent<HTMLButtonElement>,
		index: number,
	) => {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
		event.preventDefault()
		const nextIndex =
			event.key === 'ArrowDown'
				? (index + 1) % projects.length
				: (index - 1 + projects.length) % projects.length
		const next = projects[nextIndex]
		if (!next) return
		handleSelect(next.id)
		buttonsRef.current[nextIndex]?.focus()
	}

	return (
		<div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10 items-start">
			{/* Index list */}
			<div className="flex flex-col">
				<p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground mb-4 px-1">
					{t('projects.selectProject')}
				</p>
				<div
					className="flex flex-col"
					role="tablist"
					aria-label={t('projects.listLabel')}
					aria-orientation="vertical"
				>
					{projects.map((project, index) => {
						const isActive = project.id === active.id
						const tabId = `project-tab-${project.id}`
						return (
							<button
								key={project.id}
								ref={(el) => {
									buttonsRef.current[index] = el
								}}
								id={tabId}
								type="button"
								role="tab"
								aria-selected={isActive}
								aria-controls="project-preview"
								tabIndex={isActive ? 0 : -1}
								onClick={() => handleSelect(project.id)}
								onKeyDown={(event) => handleListKeyDown(event, index)}
								className={cn(
									'group relative w-full text-left py-4 sm:py-5 pl-4 pr-1 border-t border-border/70 transition-all duration-200 flex items-start gap-4 sm:gap-6 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm',
									isActive
										? 'text-foreground'
										: 'text-muted-foreground hover:text-foreground',
								)}
							>
								<span
									className={cn(
										'absolute left-0 top-3 bottom-3 w-px rounded-full bg-primary transition-all duration-300',
										isActive
											? 'opacity-100 scale-y-100'
											: 'opacity-0 scale-y-50',
									)}
									aria-hidden="true"
								/>
								<span
									className={cn(
										'font-mono text-[11px] tabular-nums pt-1 w-5 shrink-0 transition-colors duration-200',
										isActive
											? 'text-primary'
											: 'text-muted-foreground/60 group-hover:text-muted-foreground',
									)}
									aria-hidden="true"
								>
									{String(index + 1).padStart(2, '0')}
								</span>
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-3">
										<span
											className={cn(
												'font-heading text-base sm:text-lg font-semibold tracking-tight transition-transform duration-200',
												isActive
													? 'translate-x-0'
													: 'group-hover:translate-x-0.5',
											)}
										>
											{project.name}
										</span>
										<span
											className={cn(
												'ml-auto h-px flex-1 max-w-16 origin-left transition-all duration-300',
												isActive
													? 'bg-primary/70 scale-x-100 opacity-100'
													: 'bg-border scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-60',
											)}
											aria-hidden="true"
										/>
									</div>
									<p className="mt-1 text-xs sm:text-sm text-muted-foreground/80 truncate pr-2">
										{project.tech.join(' · ')}
									</p>
								</div>
							</button>
						)
					})}
					<div className="border-t border-border/70" aria-hidden="true" />
				</div>
				<p className="mt-4 px-1 text-[11px] text-muted-foreground/70 hidden sm:block">
					{t('projects.navHint')}
				</p>
			</div>

			{/* Preview panel */}
			<div className="lg:sticky lg:top-24">
				<AnimatePresence mode="wait" initial={false}>
					<motion.article
						key={active.id}
						id="project-preview"
						role="tabpanel"
						aria-labelledby={`project-tab-${active.id}`}
						aria-live="polite"
						initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
						animate={{ opacity: 1, y: 0 }}
						exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
						transition={{
							duration: shouldReduceMotion ? 0 : 0.28,
							ease: [0.22, 1, 0.36, 1],
						}}
						className="group"
					>
						<div className="relative overflow-hidden rounded-2xl border border-border/70 bg-muted/30 aspect-4/3">
							<div
								className={cn(
									'absolute inset-0 bg-muted transition-opacity duration-500',
									imgLoaded ? 'opacity-0' : 'opacity-100',
								)}
								aria-hidden="true"
							/>
							<img
								ref={imageRef}
								key={active.image.src}
								srcSet={active.image.srcSet}
								sizes="(min-width: 1280px) 660px, (min-width: 1024px) 53vw, calc(100vw - 2rem)"
								src={active.image.src}
								alt={t('projects.previewAlt').replace('{name}', active.name)}
								width={1200}
								height={900}
								loading="lazy"
								decoding="async"
								onLoad={() => setImgLoaded(true)}
								onError={() => setImgLoaded(true)}
								className={cn(
									'h-full w-full object-cover transition-all duration-500 ease-out',
									'grayscale-25 group-hover:grayscale-0 group-hover:scale-[1.02]',
									imgLoaded ? 'opacity-100' : 'opacity-0',
								)}
							/>
							<div
								className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/5 rounded-2xl"
								aria-hidden="true"
							/>
							<div
								className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:from-black/25"
								aria-hidden="true"
							/>
						</div>

						<div className="mt-5 px-1">
							<div className="flex items-start justify-between gap-4">
								<h3 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
									{active.name}
								</h3>
								<span className="font-mono text-[11px] text-muted-foreground/70 tabular-nums pt-2 shrink-0">
									{String(activeIndex + 1).padStart(2, '0')} /{' '}
									{String(projects.length).padStart(2, '0')}
								</span>
							</div>

							<p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground max-w-prose">
								{active.description}
							</p>

							<div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
								<ul
									className="flex flex-wrap gap-1.5"
									aria-label={t('projects.techLabel')}
								>
									{active.tech.map((tech) => (
										<li key={tech}>
											<Badge
												variant="outline"
												className="font-normal text-muted-foreground"
											>
												{tech}
											</Badge>
										</li>
									))}
								</ul>

								{active.link && (
									<a
										href={active.link}
										target="_blank"
										rel="noopener noreferrer"
										className="group/link ml-auto inline-flex items-center gap-1.5 text-sm text-foreground/80 hover:text-foreground transition-colors underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
									>
										<span>{t('projects.openProject')}</span>
										<ArrowUpRight
											size={14}
											aria-hidden="true"
											className="transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
										/>
									</a>
								)}
							</div>
						</div>
					</motion.article>
				</AnimatePresence>

				{/* Los demás proyectos también están en el HTML, para buscadores. */}
				{projects
					.filter((project) => project.id !== active.id)
					.map((project) => (
						<article key={project.id} hidden>
							<h3>{project.name}</h3>
							<p>{project.description}</p>
							{project.link && <a href={project.link}>{project.name}</a>}
						</article>
					))}
			</div>
		</div>
	)
}
