import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'

interface Props {
	lang: Locale
}

// Coordenadas en el viewBox de 100x60: la "W" de Casiopea.
const STARS = [
	{ id: 'curiosity', x: 12, y: 20, labelAbove: true },
	{ id: 'care', x: 31, y: 42, labelAbove: false },
	{ id: 'performance', x: 50, y: 24, labelAbove: true },
	{ id: 'openness', x: 69, y: 45, labelAbove: false },
	{ id: 'impact', x: 88, y: 17, labelAbove: true },
] as const

type StarId = (typeof STARS)[number]['id']

const EDGES = STARS.slice(1).map((to, index) => ({ from: STARS[index], to }))

export default function PrinciplesConstellation({ lang }: Props) {
	const t = getTranslations(lang)
	const shouldReduceMotion = useReducedMotion()
	const [activeId, setActiveId] = useState<StarId | null>(null)
	const [discovered, setDiscovered] = useState<StarId[]>([])

	const isComplete = discovered.length === STARS.length

	const handleSelect = (id: StarId) => {
		setActiveId(id)
		setDiscovered((prev) => (prev.includes(id) ? prev : [...prev, id]))
	}

	return (
		<div className="overflow-hidden rounded-2xl border border-border/70 bg-card/40">
			{/** biome-ignore lint/a11y/useSemanticElements: Role = Group */}
			<div
				className="relative aspect-5/3"
				role="group"
				aria-label={t('about.mapLabel')}
			>
				<div
					className="hero-cosmos-stars absolute inset-0 opacity-60"
					aria-hidden="true"
				/>
				<svg
					viewBox="0 0 100 60"
					className="absolute inset-0 h-full w-full text-foreground"
					aria-hidden="true"
				>
					{EDGES.map(({ from, to }) => {
						const coords = { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
						const isConnected =
							discovered.includes(from.id) && discovered.includes(to.id)
						return (
							<g key={to.id} stroke="currentColor">
								<line
									{...coords}
									strokeWidth={0.2}
									strokeDasharray="0.8 1.2"
									opacity={0.3}
								/>
								{isConnected && (
									<motion.line
										{...coords}
										strokeWidth={isComplete ? 0.5 : 0.35}
										initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
										animate={{ pathLength: 1 }}
										transition={{ duration: shouldReduceMotion ? 0 : 0.6 }}
									/>
								)}
							</g>
						)
					})}
				</svg>

				{STARS.map((star) => {
					const isActive = star.id === activeId
					const isDiscovered = discovered.includes(star.id)
					return (
						<button
							key={star.id}
							type="button"
							aria-pressed={isActive}
							onClick={() => handleSelect(star.id)}
							className="group absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
							style={{ left: `${star.x}%`, top: `${(star.y / 60) * 100}%` }}
						>
							<span
								className={cn(
									'absolute size-7 rounded-full border border-foreground/50 transition-all duration-300',
									isActive ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
								)}
								aria-hidden="true"
							/>
							<span
								className={cn(
									'size-3 rounded-full transition-all duration-300 group-hover:scale-125',
									isDiscovered
										? 'bg-foreground shadow-[0_0_14px_2px_color-mix(in_oklch,var(--foreground)_45%,transparent)]'
										: 'bg-muted-foreground motion-safe:animate-pulse',
								)}
								aria-hidden="true"
							/>
							<span
								className={cn(
									'absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] transition-colors sm:text-sm',
									star.labelAbove ? 'bottom-full' : 'top-full',
									isActive
										? 'font-medium text-foreground'
										: 'text-muted-foreground group-hover:text-foreground',
								)}
							>
								{t(`about.${star.id}.name`)}
							</span>
						</button>
					)
				})}
			</div>

			<div className="border-t border-border/70 p-5 sm:p-6">
				<div className="min-h-44 sm:min-h-36" aria-live="polite">
					<AnimatePresence mode="wait" initial={false}>
						<motion.div
							key={activeId ?? 'hint'}
							initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
							animate={{ opacity: 1, y: 0 }}
							exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
							transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
						>
							{activeId ? (
								<>
									<h3 className="font-heading text-xl font-semibold">
										{t(`about.${activeId}.title`)}
									</h3>
									<p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
										{t(`about.${activeId}.text`)}
									</p>
								</>
							) : (
								<p className="text-sm text-muted-foreground sm:text-base">
									{t('about.hint')}
								</p>
							)}
						</motion.div>
					</AnimatePresence>
				</div>

				{/* El resto de principios también está en el HTML, para buscadores. */}
				{STARS.filter((star) => star.id !== activeId).map((star) => (
					<div key={star.id} hidden>
						<h3>{t(`about.${star.id}.title`)}</h3>
						<p>{t(`about.${star.id}.text`)}</p>
					</div>
				))}

				<p
					className={cn(
						'mt-4 text-xs',
						isComplete ? 'text-foreground' : 'text-muted-foreground',
					)}
					role="status"
				>
					{isComplete
						? t('about.complete')
						: `${discovered.length} / ${STARS.length} ${t('about.progress')}`}
				</p>
			</div>
		</div>
	)
}
