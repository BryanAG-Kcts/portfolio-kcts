import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import {
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'

export interface Certificate {
	id: string
	name: string
	issuer: string
	kind: string
	date: string
	href: string
}

interface Props {
	certificates: Certificate[]
	lang: Locale
}

interface Move {
	id: string
	to: 'back' | 'front'
	/** Hasta dónde sale la carta, en px. El signo indica el lado. */
	x: number
}

const MOVE_MS = 240
const SWIPE_DISTANCE = 90
const SWIPE_VELOCITY = 500
const MAX_TILT = 7
const SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const

// Postura de cada carta según su lugar en el mazo (0 = arriba).
const POSES = [
	{ rotate: 0, y: 0, scale: 1 },
	{ rotate: -4, y: 10, scale: 0.97 },
	{ rotate: 5, y: 16, scale: 0.94 },
	{ rotate: -8, y: 22, scale: 0.91 },
	{ rotate: 9, y: 26, scale: 0.88 },
]

export default function CertificateDeck({ certificates, lang }: Props) {
	const t = getTranslations(lang)
	const shouldReduceMotion = useReducedMotion() ?? false
	const [order, setOrder] = useState(() => certificates.map((c) => c.id))
	const [move, setMove] = useState<Move | null>(null)
	const deckRef = useRef<HTMLDivElement>(null)

	const topIndex = certificates.findIndex((c) => c.id === order[0])
	const top = certificates[topIndex]

	// La carta sale hacia un lado y, ya fuera, cambia de lugar en el mazo.
	useEffect(() => {
		if (!move) return
		const timer = window.setTimeout(() => {
			setOrder((prev) => {
				const rest = prev.filter((id) => id !== move.id)
				return move.to === 'back' ? [...rest, move.id] : [move.id, ...rest]
			})
			setMove(null)
		}, MOVE_MS)
		return () => window.clearTimeout(timer)
	}, [move])

	if (!top) return null

	const shuffle = (to: Move['to'], side: 1 | -1) => {
		if (move) return
		const id = to === 'back' ? order[0] : order[order.length - 1]
		if (shouldReduceMotion) {
			const rest = order.filter((other) => other !== id)
			setOrder(to === 'back' ? [...rest, id] : [id, ...rest])
			return
		}
		setMove({ id, to, x: side * (deckRef.current?.offsetWidth ?? 400) })
	}

	const showNext = () => shuffle('back', 1)
	const showPrevious = () => shuffle('front', -1)

	const handleKeyDown = (event: React.KeyboardEvent) => {
		if (event.key === 'ArrowRight') showNext()
		else if (event.key === 'ArrowLeft') showPrevious()
		else return
		event.preventDefault()
	}

	return (
		<div className="-mx-4 overflow-x-clip px-4 pb-4">
			<div
				ref={deckRef}
				className="relative mx-auto h-72 w-full max-w-104 sm:h-76"
			>
				{certificates.map((certificate, index) => (
					<DeckCard
						key={certificate.id}
						certificate={certificate}
						petals={7 + index * 2}
						position={order.indexOf(certificate.id)}
						total={certificates.length}
						exitX={move?.id === certificate.id ? move.x : 0}
						shouldReduceMotion={shouldReduceMotion}
						openLabel={t('certificates.open')}
						onSwipe={(side) => shuffle('back', side)}
					/>
				))}
			</div>

			{/** biome-ignore lint/a11y/useSemanticElements: Role = Group */}
			<div
				className="mt-14 flex items-center justify-center gap-5"
				role="group"
				aria-label={t('certificates.controls')}
				onKeyDown={handleKeyDown}
			>
				<Button
					variant="outline"
					size="icon-lg"
					aria-label={t('certificates.previous')}
					onClick={showPrevious}
				>
					<ArrowLeft aria-hidden="true" />
				</Button>
				<p
					className="min-w-12 text-center text-sm tabular-nums text-muted-foreground"
					aria-live="polite"
				>
					{topIndex + 1} / {certificates.length}
					<span className="sr-only">: {top.name}</span>
				</p>
				<Button
					variant="outline"
					size="icon-lg"
					aria-label={t('certificates.next')}
					onClick={showNext}
				>
					<ArrowRight aria-hidden="true" />
				</Button>
			</div>
			<p className="mt-4 text-center text-xs text-muted-foreground">
				{t('certificates.hint')}
			</p>
		</div>
	)
}

interface DeckCardProps {
	certificate: Certificate
	petals: number
	position: number
	total: number
	exitX: number
	shouldReduceMotion: boolean
	openLabel: string
	onSwipe: (side: 1 | -1) => void
}

function DeckCard({
	certificate,
	petals,
	position,
	total,
	exitX,
	shouldReduceMotion,
	openLabel,
	onSwipe,
}: DeckCardProps) {
	const isTop = position === 0
	const cardRef = useRef<HTMLElement>(null)
	const wasDragged = useRef(false)
	const x = useMotionValue(0)
	const dragRotate = useTransform(x, [-400, 400], [-14, 14])

	useEffect(() => {
		const controls = animate(
			x,
			exitX,
			exitX === 0 ? SPRING : { duration: MOVE_MS / 1000, ease: 'easeOut' },
		)
		return () => controls.stop()
	}, [exitX, x])

	const handleTilt = (event: React.PointerEvent<HTMLElement>) => {
		const card = cardRef.current
		if (!card || event.pointerType !== 'mouse') return
		const rect = event.currentTarget.getBoundingClientRect()
		const px = (event.clientX - rect.left) / rect.width
		const py = (event.clientY - rect.top) / rect.height
		card.style.setProperty('--mx', `${px * 100}%`)
		card.style.setProperty('--my', `${py * 100}%`)
		if (shouldReduceMotion) return
		card.style.setProperty('--rx', `${(0.5 - py) * MAX_TILT * 2}deg`)
		card.style.setProperty('--ry', `${(px - 0.5) * MAX_TILT * 2}deg`)
	}

	const resetTilt = () => {
		cardRef.current?.style.setProperty('--rx', '0deg')
		cardRef.current?.style.setProperty('--ry', '0deg')
	}

	return (
		<motion.div
			data-certificate={certificate.id}
			className={cn(
				'absolute inset-0',
				isTop && 'cursor-grab active:cursor-grabbing',
			)}
			style={{ x, rotate: dragRotate, zIndex: total - position }}
			inert={!isTop}
			drag={isTop && exitX === 0 ? 'x' : false}
			dragMomentum={false}
			onPointerDown={() => {
				wasDragged.current = false
			}}
			onDragStart={() => {
				wasDragged.current = true
			}}
			onDragEnd={(_, { offset, velocity }) => {
				const isSwipe =
					Math.abs(offset.x) > SWIPE_DISTANCE ||
					Math.abs(velocity.x) > SWIPE_VELOCITY
				if (isSwipe) onSwipe(offset.x > 0 ? 1 : -1)
				if (!isSwipe || shouldReduceMotion) {
					animate(x, 0, shouldReduceMotion ? { duration: 0 } : SPRING)
				}
			}}
			onClickCapture={(event) => {
				// Soltar un arrastre no cuenta como clic.
				if (wasDragged.current) {
					event.preventDefault()
					return
				}
				if (!(event.target as Element).closest('a')) onSwipe(1)
			}}
			onPointerMove={handleTilt}
			onPointerLeave={resetTilt}
		>
			<motion.div
				className="h-full"
				initial={false}
				animate={POSES[Math.min(position, POSES.length - 1)]}
				transition={shouldReduceMotion ? { duration: 0 } : SPRING}
			>
				<article
					ref={cardRef}
					className="group/card relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg shadow-black/10 transition-transform duration-200 ease-out transform-[perspective(900px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] sm:p-8 dark:shadow-black/40"
				>
					<Rosette petals={petals} className="opacity-15" />
					{/* El mismo sello, encendido solo alrededor del cursor. */}
					<div
						className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 mask-[radial-gradient(circle_9rem_at_var(--mx,50%)_var(--my,50%),black,transparent)] group-hover/card:opacity-100"
						aria-hidden="true"
					>
						<div className="absolute inset-0 bg-foreground/6" />
						<Rosette petals={petals} className="opacity-70" />
					</div>
					{isTop && (
						<motion.div
							className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 motion-reduce:hidden bg-linear-to-r from-transparent via-foreground/10 to-transparent"
							initial={{ x: '-150%' }}
							animate={{ x: '300%' }}
							transition={{ duration: 1.1, delay: 0.15, ease: 'easeInOut' }}
							aria-hidden="true"
						/>
					)}
					<div
						className="pointer-events-none absolute inset-2.5 rounded-lg border border-border/70"
						aria-hidden="true"
					/>

					<p className="relative text-sm font-medium">{certificate.issuer}</p>
					<h3 className="relative mt-auto max-w-[16ch] font-heading text-2xl leading-tight font-semibold text-balance sm:text-3xl">
						{certificate.name}
					</h3>
					<div className="relative mt-5 flex items-end justify-between gap-3">
						<p className="text-xs leading-snug text-muted-foreground sm:text-sm">
							{certificate.kind}
							<br />
							<span className="first-letter:uppercase inline-block">
								{certificate.date}
							</span>
						</p>
						<a
							href={certificate.href}
							target="_blank"
							rel="noopener"
							draggable={false}
							className={buttonVariants({ size: 'lg' })}
						>
							{openLabel}
							<span className="sr-only">: {certificate.name}</span>
							<ArrowUpRight aria-hidden="true" />
						</a>
					</div>
				</article>
			</motion.div>
		</motion.div>
	)
}

/** Sello de líneas entrelazadas, como el de los diplomas y billetes. */
function Rosette({
	petals,
	className,
}: {
	petals: number
	className?: string
}) {
	return (
		<svg
			viewBox="-50 -50 100 100"
			className={cn(
				'pointer-events-none absolute -top-14 -right-14 size-64',
				className,
			)}
			fill="none"
			stroke="currentColor"
			strokeWidth={0.4}
			aria-hidden="true"
		>
			{Array.from({ length: petals }, (_, index) => {
				const angle = (index * 180) / petals
				return (
					<g key={angle} transform={`rotate(${angle})`}>
						<ellipse rx={48} ry={17} />
						<ellipse rx={30} ry={9} />
					</g>
				)
			})}
		</svg>
	)
}
