import { lazy, Suspense, useEffect, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { SceneErrorBoundary } from '@/lib/scene'
import { FigurePoster } from './figurePoster'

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
