import { lazy, Suspense, useEffect, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { SceneErrorBoundary } from '@/lib/scene'

// Three.js pesa mucho: queda en su propio chunk y solo se pide al activar la escena.
const HeroBackground = lazy(() =>
	import('./heroBackground').then((module) => ({
		default: module.HeroBackground,
	})),
)

interface Props {
	lang: Locale
}

/** En pantallas anchas la escena se carga sola; en móvil, al tocar la figura. */
export function HeroSceneLoader({ lang }: Props) {
	const t = getTranslations(lang)
	const [isActive, setIsActive] = useState(false)

	useEffect(() => {
		if (window.matchMedia('(min-width: 768px)').matches) setIsActive(true)
	}, [])

	const poster = (
		<button
			type="button"
			onClick={() => setIsActive(true)}
			disabled={isActive}
			className="absolute top-[26%] left-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-2 rounded-2xl p-2 outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
		>
			<FigurePoster isLoading={isActive} />
			<span className="rounded-full border border-border/50 bg-background/65 px-3.5 py-1.5 text-[11px] text-muted-foreground">
				{t(isActive ? 'hero.loadingScene' : 'hero.activateScene')}
			</span>
		</button>
	)

	if (!isActive) return poster

	return (
		<SceneErrorBoundary>
			<Suspense fallback={poster}>
				<HeroBackground lang={lang} />
			</Suspense>
		</SceneErrorBoundary>
	)
}

/** Versión estática de la figura 3D: núcleo icosaédrico y tres órbitas. */
function FigurePoster({ isLoading }: { isLoading: boolean }) {
	return (
		<svg
			viewBox="-50 -50 100 100"
			className={`size-[min(26svh,60vw)] text-sky-600 dark:text-sky-300 ${isLoading ? 'motion-safe:animate-pulse' : ''}`}
			fill="none"
			stroke="currentColor"
			strokeWidth={0.6}
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<g opacity={0.6}>
				<ellipse rx={36} ry={13} transform="rotate(-24)" />
				<ellipse rx={41} ry={16} transform="rotate(38)" />
				<ellipse rx={46} ry={19} transform="rotate(100)" />
			</g>
			<path
				d="M0-22 19-11V11L0 22-19 11V-11Z"
				fill="currentColor"
				fillOpacity={0.25}
			/>
			<path d="M0-13 11.3 6.5H-11.3ZM0-22V-13M19-11 0-13-19-11M19-11 11.3 6.5 19 11M-19-11-11.3 6.5-19 11M11.3 6.5 0 22-11.3 6.5" />
			<g fill="currentColor" stroke="none">
				<circle cx={33} cy={-14.6} r={2} />
				<circle cx={-32.3} cy={-25.2} r={2} />
				<circle cx={-8} cy={45.3} r={2} />
			</g>
		</svg>
	)
}
