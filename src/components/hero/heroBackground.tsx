import { useCallback, useId, useRef, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import {
	SceneErrorBoundary,
	useInView,
	useIsDarkTheme,
	useReducedMotion,
} from '@/lib/scene'
import { cn } from '@/lib/utils'
import { HeroScene } from './heroScene'
import {
	clampZoom,
	DEFAULT_ZOOM,
	type RotationNudge,
	SCENE_PALETTES,
} from './heroSceneConfig'
import { HeroToolbar } from './heroToolbar'
import { useExpandedViewer } from './useExpandedViewer'
import { useSceneGestures } from './useSceneGestures'

interface HeroBackgroundProps {
	lang: Locale
}

export function HeroBackground({ lang }: HeroBackgroundProps) {
	const t = getTranslations(lang)
	const dark = useIsDarkTheme()
	const reducedMotion = useReducedMotion()

	const wrapperRef = useRef<HTMLDivElement>(null)

	const [paletteIndex, setPaletteIndex] = useState(0)
	const [zoom, setZoom] = useState(DEFAULT_ZOOM)
	const [pulseToken, setPulseToken] = useState(0)
	const [resetToken, setResetToken] = useState(0)
	const [rotationNudge, setRotationNudge] = useState<RotationNudge>({
		id: 0,
		x: 0,
		y: 0,
	})
	const [isHovered, setIsHovered] = useState(false)
	const [isExpanded, setIsExpanded] = useState(false)
	const [webglReady, setWebglReady] = useState(false)
	const [announcement, setAnnouncement] = useState('')

	const inView = useInView(wrapperRef)
	const keyboardHintId = useId()
	const palette = SCENE_PALETTES[paletteIndex] ?? SCENE_PALETTES[0]

	const activateFigure = useCallback(() => {
		const nextIndex = (paletteIndex + 1) % SCENE_PALETTES.length
		const nextPalette = SCENE_PALETTES[nextIndex]
		setPaletteIndex(nextIndex)
		setPulseToken((token) => token + 1)
		if (nextPalette) {
			setAnnouncement(
				`${t('hero.pulseAnnouncement')} ${t(nextPalette.nameKey)}`,
			)
		}
	}, [paletteIndex, t])

	const adjustZoom = useCallback((delta: number) => {
		setZoom((current) => clampZoom(current + delta))
	}, [])

	const resetView = useCallback(() => {
		setZoom(DEFAULT_ZOOM)
		setResetToken((token) => token + 1)
	}, [])

	const toggleExpanded = useCallback(() => {
		setIsExpanded((current) => !current)
	}, [])

	const closeExpanded = useCallback(() => {
		setIsExpanded(false)
	}, [])

	const rotateBy = useCallback((x: number, y: number) => {
		setRotationNudge((nudge) => ({ id: nudge.id + 1, x, y }))
	}, [])

	const {
		interactionRef,
		sceneRefs,
		isDragging,
		resetGestureTracking,
		pointerHandlers,
	} = useSceneGestures({
		isExpanded,
		reducedMotion,
		setZoom,
		onActivate: activateFigure,
	})

	const expandButtonRef = useExpandedViewer({
		isExpanded,
		wrapperRef,
		onClose: closeExpanded,
		onTransition: resetGestureTracking,
	})

	const cursorClass = isDragging
		? 'cursor-grabbing'
		: isHovered
			? 'cursor-pointer'
			: 'cursor-grab'
	return (
		// biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-modal is only set when role is "dialog".
		<div
			ref={wrapperRef}
			data-slot="hero-viewer"
			data-webgl-ready={webglReady ? 'true' : undefined}
			role={isExpanded ? 'dialog' : undefined}
			aria-modal={isExpanded ? true : undefined}
			aria-label={isExpanded ? t('hero.viewerExpandedLabel') : undefined}
			className={
				isExpanded
					? 'hero-cosmos-bg fixed inset-0 z-50 select-none overflow-hidden overscroll-contain outline-none'
					: 'absolute inset-0 select-none'
			}
		>
			<span id={keyboardHintId} className="sr-only">
				{t('hero.keyboardHint')}
			</span>
			<span className="sr-only" aria-live="polite">
				{announcement}
			</span>

			<div
				ref={interactionRef}
				data-slot="hero-interaction"
				aria-hidden="true"
				{...pointerHandlers}
				style={{ touchAction: isExpanded ? 'none' : 'pan-y pinch-zoom' }}
				className={cn('absolute inset-0 z-0', cursorClass)}
			>
				<SceneErrorBoundary>
					<HeroScene
						palette={palette}
						dark={dark}
						reducedMotion={reducedMotion}
						isVisible={inView}
						onReady={() => setWebglReady(true)}
						figure={{
							...sceneRefs,
							zoom,
							isExpanded,
							pulseToken,
							resetToken,
							rotationNudge,
							onHoverChange: setIsHovered,
						}}
					/>
				</SceneErrorBoundary>
			</div>

			{!isExpanded && (
				<div
					aria-hidden="true"
					className="hero-text-veil pointer-events-none absolute inset-0 z-5"
				/>
			)}

			<div className="pointer-events-none absolute bottom-20 left-1/2 z-20 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 sm:bottom-6 sm:left-6 sm:translate-x-0">
				<div className="flex items-center justify-center gap-2 rounded-full border border-border/50 bg-background/65 px-3.5 py-2 text-[11px] text-muted-foreground shadow-sm backdrop-blur-md sm:text-xs">
					<span
						aria-hidden="true"
						className="size-1.5 shrink-0 rounded-full"
						style={{
							backgroundColor: dark ? palette.ring : palette.lightRing,
							boxShadow: dark ? `0 0 10px ${palette.ring}` : undefined,
						}}
					/>

					<span className="truncate">
						{isExpanded ? t('hero.hintExpanded') : t('hero.hintDefault')}
					</span>
					{isExpanded && (
						<kbd className="hidden rounded border border-border/70 bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-foreground/80 md:inline-block">
							Esc
						</kbd>
					)}
				</div>
			</div>

			<HeroToolbar
				lang={lang}
				zoom={zoom}
				isExpanded={isExpanded}
				expandButtonRef={expandButtonRef}
				keyboardHintId={keyboardHintId}
				onActivate={activateFigure}
				onZoom={adjustZoom}
				onRotate={rotateBy}
				onReset={resetView}
				onToggleExpanded={toggleExpanded}
			/>
		</div>
	)
}
