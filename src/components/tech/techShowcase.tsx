import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'

export interface TechItem {
	id: string
	name: string
	icon: string
	color: string
	level: string
}

export interface TechCategory {
	id: 'frontend' | 'backend' | 'tools'
	label: string
	items: TechItem[]
}

interface Props {
	categories: TechCategory[]
	lang: Locale
}

function iconSrc(icon: string) {
	if (icon.startsWith('http://') || icon.startsWith('https://')) return icon
	return `https://cdn.simpleicons.org/${icon}`
}

export default function TechShowcase({ categories, lang }: Props) {
	const t = getTranslations(lang)
	const allItems = categories.flatMap((c) => c.items)
	const [activeId, setActiveId] = useState(allItems[0]?.id ?? '')
	const buttonsRef = useRef<Array<HTMLButtonElement | null>>([])
	const shouldReduceMotion = useReducedMotion()

	const flatIndex = Math.max(
		0,
		allItems.findIndex((i) => i.id === activeId),
	)
	const activeItem = allItems[flatIndex] ?? allItems[0]
	const activeCategory =
		categories.find((c) => c.items.some((i) => i.id === activeItem?.id)) ??
		categories[0]

	if (!activeItem || !activeCategory) return null

	const handleSelect = (id: string) => {
		setActiveId(id)
	}

	const handleKeyDown = (
		event: React.KeyboardEvent<HTMLButtonElement>,
		index: number,
	) => {
		const key = event.key
		if (
			![
				'ArrowRight',
				'ArrowLeft',
				'ArrowDown',
				'ArrowUp',
				'Home',
				'End',
			].includes(key)
		)
			return
		event.preventDefault()
		let nextIndex = index
		if (key === 'ArrowRight' || key === 'ArrowDown')
			nextIndex = (index + 1) % allItems.length
		if (key === 'ArrowLeft' || key === 'ArrowUp')
			nextIndex = (index - 1 + allItems.length) % allItems.length
		if (key === 'Home') nextIndex = 0
		if (key === 'End') nextIndex = allItems.length - 1
		const next = allItems[nextIndex]
		if (!next) return
		setActiveId(next.id)
		buttonsRef.current[nextIndex]?.focus()
	}

	let runningIndex = -1

	return (
		<div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10 items-start">
			{/* Detail panel */}
			<div className="order-first lg:order-last lg:sticky lg:top-24">
				<p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground mb-4 px-1">
					{t('tech.detailLabel')}
				</p>
				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={activeItem.id}
						initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
						animate={{ opacity: 1, y: 0 }}
						exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
						transition={{
							duration: shouldReduceMotion ? 0 : 0.26,
							ease: [0.22, 1, 0.36, 1],
						}}
						className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/40 p-6 sm:p-8 min-h-55 sm:min-h-65 flex flex-col justify-between"
						aria-live="polite"
					>
						<div
							className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full blur-3xl opacity-20 transition-colors duration-500"
							style={{ backgroundColor: activeItem.color }}
							aria-hidden="true"
						/>
						<div
							className="pointer-events-none absolute inset-x-0 top-0 h-px"
							style={{
								background: `linear-gradient(90deg, transparent, ${activeItem.color}, transparent)`,
							}}
							aria-hidden="true"
						/>

						<div className="flex items-start gap-5 sm:gap-6">
							<div className="relative flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background/60">
								<span
									className="h-9 w-9 sm:h-11 sm:w-11 transition-colors duration-300"
									style={{
										backgroundColor: activeItem.color,
										maskImage: `url(${iconSrc(activeItem.icon)})`,
										WebkitMaskImage: `url(${iconSrc(activeItem.icon)})`,
										maskSize: 'contain',
										WebkitMaskSize: 'contain',
										maskRepeat: 'no-repeat',
										WebkitMaskRepeat: 'no-repeat',
										maskPosition: 'center',
										WebkitMaskPosition: 'center',
									}}
									aria-hidden="true"
								/>
							</div>
							<div className="min-w-0 pt-1">
								<p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground/80">
									{activeCategory.label}
								</p>
								<h3 className="mt-2 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
									{activeItem.name}
								</h3>
							</div>
						</div>

						<div className="mt-8 flex items-end justify-between gap-4">
							<div>
								<p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground/70 mb-2">
									{t('tech.noteLabel')}
								</p>
								<div className="flex items-center gap-2.5">
									<span
										className="h-1.5 w-1.5 rounded-full"
										style={{ backgroundColor: activeItem.color }}
										aria-hidden="true"
									/>
									<p className="text-sm sm:text-base text-muted-foreground">
										{activeItem.level}
									</p>
								</div>
							</div>
							<span className="font-mono text-[11px] text-muted-foreground/60 tabular-nums">
								{String(flatIndex + 1).padStart(2, '0')} /{' '}
								{String(allItems.length).padStart(2, '0')}
							</span>
						</div>
					</motion.div>
				</AnimatePresence>
			</div>

			<div className="flex flex-col gap-7">
				<p className="sr-only">{t('tech.listLabel')}</p>
				{categories.map((category) => (
					<div key={category.id}>
						<div className="flex items-center gap-3 mb-4">
							<h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
								{category.label}
							</h3>
							<span className="h-px flex-1 bg-border/70" aria-hidden="true" />
						</div>

						{/** biome-ignore lint/a11y/useSemanticElements: Role = Group */}
						<div
							className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3"
							role="group"
							aria-label={category.label}
						>
							{category.items.map((item) => {
								runningIndex += 1
								const index = runningIndex
								const isActive = item.id === activeItem.id
								return (
									<button
										key={item.id}
										ref={(el) => {
											buttonsRef.current[index] = el
										}}
										type="button"
										aria-pressed={isActive}
										aria-label={item.name}
										tabIndex={isActive ? 0 : -1}
										onClick={() => handleSelect(item.id)}
										onKeyDown={(e) => handleKeyDown(e, index)}
										className={cn(
											'group relative flex flex-col items-center justify-center gap-2.5 rounded-xl border px-2 py-4 sm:py-5 transition-all duration-200 outline-none',
											'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
											isActive
												? 'border-border bg-accent/50 text-foreground shadow-sm'
												: 'border-border/50 bg-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-accent/30',
										)}
									>
										<span
											className={cn(
												'h-7 w-7 sm:h-8 sm:w-8 transition-all duration-200',
												!isActive &&
													'bg-muted-foreground/70 group-hover:bg-foreground/80',
											)}
											style={{
												backgroundColor: isActive ? item.color : undefined,
												maskImage: `url(${iconSrc(item.icon)})`,
												WebkitMaskImage: `url(${iconSrc(item.icon)})`,
												maskSize: 'contain',
												WebkitMaskSize: 'contain',
												maskRepeat: 'no-repeat',
												WebkitMaskRepeat: 'no-repeat',
												maskPosition: 'center',
												WebkitMaskPosition: 'center',
											}}
											aria-hidden="true"
										/>
										<span
											className={cn(
												'text-[11px] sm:text-xs leading-none text-center transition-colors duration-200',
												isActive
													? 'text-foreground'
													: 'text-muted-foreground group-hover:text-foreground/90',
											)}
										>
											{item.name}
										</span>
										{isActive && (
											<motion.span
												layoutId={
													shouldReduceMotion ? undefined : 'tech-active-dot'
												}
												className="absolute top-2 right-2 h-1 w-1 rounded-full"
												style={{ backgroundColor: item.color }}
												aria-hidden="true"
											/>
										)}
									</button>
								)
							})}
						</div>
					</div>
				))}

				<p className="text-[11px] text-muted-foreground/70 px-1">
					{t('tech.selectHint')}
				</p>
			</div>
		</div>
	)
}
