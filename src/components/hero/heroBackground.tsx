import { Canvas } from '@react-three/fiber'
import {
	Focus,
	Maximize2,
	Minimize2,
	Sparkles,
	ZoomIn,
	ZoomOut,
} from 'lucide-react'

// @react-three/fiber (v9) still instantiates THREE.Clock internally, while three r183+
// deprecates Clock in favor of Timer. Filter only this known upstream warning.
if (typeof console !== 'undefined') {
	const originalWarn = console.warn.bind(console)
	let filtered = false
	console.warn = (...args: unknown[]) => {
		if (
			!filtered &&
			typeof args[0] === 'string' &&
			args[0].includes('THREE.Clock: This module has been deprecated.')
		) {
			filtered = true
			console.warn = originalWarn
			return
		}
		originalWarn(...args)
	}
}

import {
	Component,
	type KeyboardEvent as ReactKeyboardEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'
import { buttonVariants } from '../ui/button'
import {
	CAMERA_FOV,
	CAMERA_POSITION,
	clampZoom,
	createGestureState,
	DEFAULT_ZOOM,
	type GestureState,
	getPointerDistance,
	MAX_ZOOM,
	MIN_ZOOM,
	type PointerState,
	type RotationNudge,
	SCENE_PALETTES,
	ZOOM_STEP,
} from './heroSceneConfig'
import { OrbitalFigure, SceneEnvironment } from './orbitalFigure'
import { StarField } from './starField'

const CAMERA_CONFIG = { position: CAMERA_POSITION, fov: CAMERA_FOV }
const GL_CONFIG = {
	antialias: true,
	alpha: true,
	powerPreference: 'high-performance' as const,
}

interface SceneErrorBoundaryState {
	hasError: boolean
}

class SceneErrorBoundary extends Component<
	{ children: ReactNode },
	SceneErrorBoundaryState
> {
	state: SceneErrorBoundaryState = { hasError: false }

	static getDerivedStateFromError(): SceneErrorBoundaryState {
		return { hasError: true }
	}

	render() {
		return this.state.hasError ? null : this.props.children
	}
}

function useIsDarkTheme(): boolean {
	const [dark, setDark] = useState(
		() =>
			typeof document !== 'undefined' &&
			document.documentElement.classList.contains('dark'),
	)

	useEffect(() => {
		const root = document.documentElement
		const update = () => setDark(root.classList.contains('dark'))
		update()

		const observer = new MutationObserver(update)
		observer.observe(root, { attributes: true, attributeFilter: ['class'] })
		return () => observer.disconnect()
	}, [])

	return dark
}

function useReducedMotion(): boolean {
	const [reducedMotion, setReducedMotion] = useState(
		() =>
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches,
	)

	useEffect(() => {
		const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
		const update = () => setReducedMotion(mediaQuery.matches)
		update()
		mediaQuery.addEventListener('change', update)
		return () => mediaQuery.removeEventListener('change', update)
	}, [])

	return reducedMotion
}

function useInView(targetRef: RefObject<HTMLElement | null>): boolean {
	const [inView, setInView] = useState(true)

	useEffect(() => {
		const element = targetRef.current
		if (!element || typeof IntersectionObserver === 'undefined') return

		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0]
				if (entry) setInView(entry.isIntersecting)
			},
			{ threshold: 0.02 },
		)
		observer.observe(element)
		return () => observer.disconnect()
	}, [targetRef])

	return inView
}

function getFirstTwoPointers(gesture: GestureState) {
	const iterator = gesture.pointers.values()
	const first = iterator.next().value
	const second = iterator.next().value
	return { first, second }
}

function releasePointerCaptureSafely(
	element: HTMLElement,
	pointerId: number,
): void {
	try {
		if (element.hasPointerCapture(pointerId)) {
			element.releasePointerCapture(pointerId)
		}
	} catch {
		// Pointer capture may already have been released by the browser.
	}
}

interface HeroBackgroundProps {
	lang: Locale
}

export function HeroBackground({ lang }: HeroBackgroundProps) {
	const t = getTranslations(lang)
	const dark = useIsDarkTheme()
	const reducedMotion = useReducedMotion()

	const wrapperRef = useRef<HTMLDivElement>(null)
	const interactionRef = useRef<HTMLDivElement>(null)
	const expandButtonRef = useRef<HTMLButtonElement>(null)
	const wasExpandedRef = useRef(false)

	const pointerRef = useRef<PointerState>({
		x: 0,
		y: 0,
		active: false,
		pointerType: 'mouse',
	})
	const gestureRef = useRef<GestureState>(createGestureState())
	const hitTestRef = useRef<
		((clientX: number, clientY: number) => boolean) | null
	>(null)
	const draggingStateRef = useRef(false)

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
	const [isDragging, setIsDragging] = useState(false)
	const [isExpanded, setIsExpanded] = useState(false)
	const [webglReady, setWebglReady] = useState(false)
	const [announcement, setAnnouncement] = useState('')

	const inView = useInView(wrapperRef)
	const keyboardHintId = useId()
	const palette = SCENE_PALETTES[paletteIndex] ?? SCENE_PALETTES[0]

	const syncDragging = useCallback((next: boolean) => {
		if (draggingStateRef.current !== next) {
			draggingStateRef.current = next
			setIsDragging(next)
		}
	}, [])

	const resetGestureTracking = useCallback(() => {
		const gesture = gestureRef.current
		gesture.pointers.clear()
		gesture.mode = 'idle'
		gesture.movedDistance = 0
		gesture.inertiaX = 0
		gesture.inertiaY = 0
		gesture.velocityX = 0
		gesture.velocityY = 0
		pointerRef.current.active = false
		syncDragging(false)
	}, [syncDragging])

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

	useEffect(() => {
		if (!isExpanded) {
			if (wasExpandedRef.current) {
				wasExpandedRef.current = false
				expandButtonRef.current?.focus({ preventScroll: true })
			}
			return
		}

		wasExpandedRef.current = true
		resetGestureTracking()

		const body = document.body
		const previousOverflow = body.style.overflow
		const previousPaddingRight = body.style.paddingRight
		const previousOverscrollBehavior = body.style.overscrollBehavior
		const scrollbarWidth =
			window.innerWidth - document.documentElement.clientWidth

		body.style.overflow = 'hidden'
		body.style.overscrollBehavior = 'none'
		if (scrollbarWidth > 0) {
			const computedPadding =
				Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
			body.style.paddingRight = `${computedPadding + scrollbarWidth}px`
		}

		expandButtonRef.current?.focus({ preventScroll: true })

		const handleDialogKeyDown = (event: globalThis.KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault()
				closeExpanded()
				return
			}

			if (event.key !== 'Tab') return

			const wrapper = wrapperRef.current
			if (!wrapper) return

			const buttons = Array.from(
				wrapper.querySelectorAll<HTMLButtonElement>('button'),
			)
			const firstButton = buttons[0]
			const lastButton = buttons[buttons.length - 1]
			if (!firstButton || !lastButton) return

			const activeElement = document.activeElement
			const focusOutsideDialog =
				!(activeElement instanceof Node) || !wrapper.contains(activeElement)

			if (
				focusOutsideDialog ||
				(event.shiftKey && activeElement === firstButton) ||
				(!event.shiftKey && activeElement === lastButton)
			) {
				event.preventDefault()
				;(event.shiftKey ? lastButton : firstButton).focus()
			}
		}
		window.addEventListener('keydown', handleDialogKeyDown)

		return () => {
			body.style.overflow = previousOverflow
			body.style.paddingRight = previousPaddingRight
			body.style.overscrollBehavior = previousOverscrollBehavior
			window.removeEventListener('keydown', handleDialogKeyDown)
			resetGestureTracking()
		}
	}, [closeExpanded, isExpanded, resetGestureTracking])

	// Wheel-to-zoom only exists in expanded mode and uses a native non-passive listener.
	useEffect(() => {
		const element = interactionRef.current
		if (!isExpanded || !element) return

		const handleWheel = (event: WheelEvent) => {
			event.preventDefault()
			const unitScale =
				event.deltaMode === 1
					? 16
					: event.deltaMode === 2
						? window.innerHeight
						: 1
			setZoom((current) =>
				clampZoom(current - event.deltaY * unitScale * 0.0011),
			)
		}

		element.addEventListener('wheel', handleWheel, { passive: false })
		return () => element.removeEventListener('wheel', handleWheel)
	}, [isExpanded])

	useEffect(() => {
		const handleWindowBlur = () => resetGestureTracking()
		window.addEventListener('blur', handleWindowBlur)
		return () => window.removeEventListener('blur', handleWindowBlur)
	}, [resetGestureTracking])

	const updateScenePointer = (
		clientX: number,
		clientY: number,
		pointerType: string,
		element: HTMLElement,
	) => {
		const rect = element.getBoundingClientRect()
		if (rect.width <= 0 || rect.height <= 0) return

		pointerRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
		pointerRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1
		pointerRef.current.active = true
		pointerRef.current.pointerType = pointerType
	}

	const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (event.pointerType === 'mouse' && event.button !== 0) return

		const gesture = gestureRef.current
		const now = performance.now()

		gesture.pointers.set(event.pointerId, {
			x: event.clientX,
			y: event.clientY,
		})
		try {
			event.currentTarget.setPointerCapture(event.pointerId)
		} catch {
			// Some synthetic events do not support capture.
		}

		updateScenePointer(
			event.clientX,
			event.clientY,
			event.pointerType,
			event.currentTarget,
		)
		gesture.inertiaX = 0
		gesture.inertiaY = 0
		gesture.lastInteractionAt = now

		if (gesture.pointers.size === 1) {
			gesture.mode = 'pending'
			gesture.startX = gesture.lastX = event.clientX
			gesture.startY = gesture.lastY = event.clientY
			gesture.lastMoveTime = now
			gesture.movedDistance = 0
			gesture.velocityX = 0
			gesture.velocityY = 0
			gesture.suppressClick = false
			syncDragging(true)
		} else if (gesture.pointers.size === 2) {
			gesture.suppressClick = true
			gesture.movedDistance = 100
			if (isExpanded) {
				const { first, second } = getFirstTwoPointers(gesture)
				gesture.mode = 'pinch'
				gesture.pinchDistance =
					first && second ? getPointerDistance(first, second) : 0
				syncDragging(true)
			} else {
				// Normal hero keeps native browser pinch-zoom untouched.
				gesture.mode = 'idle'
				syncDragging(false)
			}
		} else {
			gesture.mode = 'idle'
			gesture.suppressClick = true
			syncDragging(false)
		}
	}

	const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		updateScenePointer(
			event.clientX,
			event.clientY,
			event.pointerType,
			event.currentTarget,
		)

		const gesture = gestureRef.current
		const trackedPointer = gesture.pointers.get(event.pointerId)
		if (!trackedPointer) return

		trackedPointer.x = event.clientX
		trackedPointer.y = event.clientY
		const now = performance.now()

		if (gesture.mode === 'pinch') {
			if (!isExpanded || gesture.pointers.size < 2) return
			const { first, second } = getFirstTwoPointers(gesture)
			if (!first || !second) return

			const distance = getPointerDistance(first, second)
			if (gesture.pinchDistance > 8 && distance > 8) {
				const factor = distance / gesture.pinchDistance
				setZoom((current) => clampZoom(current * factor))
			}
			gesture.pinchDistance = distance
			gesture.lastInteractionAt = now
			return
		}

		if (gesture.pointers.size !== 1 || gesture.mode === 'idle') return

		if (gesture.mode === 'pending') {
			const totalX = event.clientX - gesture.startX
			const totalY = event.clientY - gesture.startY
			gesture.movedDistance = Math.hypot(totalX, totalY)
			if (gesture.movedDistance < 7) return

			const isTouchVerticalIntent =
				!isExpanded &&
				event.pointerType !== 'mouse' &&
				Math.abs(totalY) > Math.abs(totalX)

			if (isTouchVerticalIntent) {
				// Hand vertical gestures back to native page scrolling.
				gesture.mode = 'idle'
				gesture.suppressClick = true
				gesture.velocityX = 0
				gesture.velocityY = 0
				releasePointerCaptureSafely(event.currentTarget, event.pointerId)
				syncDragging(false)
				return
			}

			gesture.mode = 'rotate'
			syncDragging(true)
		}

		const dx = event.clientX - gesture.lastX
		const dy = event.clientY - gesture.lastY
		const rotationDeltaX = dy * 0.0075
		const rotationDeltaY = dx * 0.0075
		const dtMs = Math.max(8, Math.min(60, now - gesture.lastMoveTime))

		gesture.targetRotX += rotationDeltaX
		gesture.targetRotY += rotationDeltaY
		gesture.movedDistance = Math.hypot(
			event.clientX - gesture.startX,
			event.clientY - gesture.startY,
		)
		gesture.velocityX =
			gesture.velocityX * 0.65 + (rotationDeltaX / dtMs) * 0.35
		gesture.velocityY =
			gesture.velocityY * 0.65 + (rotationDeltaY / dtMs) * 0.35
		gesture.lastX = event.clientX
		gesture.lastY = event.clientY
		gesture.lastMoveTime = now
		gesture.lastInteractionAt = now
	}

	const finishPointer = (
		event: ReactPointerEvent<HTMLDivElement>,
		cancelled: boolean,
	) => {
		const gesture = gestureRef.current
		if (!gesture.pointers.has(event.pointerId)) {
			if (cancelled) resetGestureTracking()
			return
		}

		const wasRotating = gesture.mode === 'rotate'
		const isTap =
			!cancelled &&
			!gesture.suppressClick &&
			gesture.mode !== 'pinch' &&
			gesture.pointers.size === 1 &&
			gesture.movedDistance <= 6

		releasePointerCaptureSafely(event.currentTarget, event.pointerId)
		gesture.pointers.delete(event.pointerId)

		const shouldActivate =
			isTap && (hitTestRef.current?.(event.clientX, event.clientY) ?? false)

		if (gesture.pointers.size === 0) {
			if (
				wasRotating &&
				!cancelled &&
				!reducedMotion &&
				gesture.movedDistance > 6
			) {
				gesture.inertiaY = Math.max(
					-3.2,
					Math.min(3.2, gesture.velocityY * 1000 * 0.32),
				)
				gesture.inertiaX = Math.max(
					-3.2,
					Math.min(3.2, gesture.velocityX * 1000 * 0.32),
				)
			} else {
				gesture.inertiaX = 0
				gesture.inertiaY = 0
			}
			gesture.mode = 'idle'
			gesture.movedDistance = 0
			gesture.suppressClick = false
			syncDragging(false)
		} else {
			// After a multi-touch gesture, wait for all fingers to lift.
			gesture.mode = 'idle'
			gesture.inertiaX = 0
			gesture.inertiaY = 0
			gesture.suppressClick = true
			syncDragging(false)
		}

		gesture.lastInteractionAt = performance.now()
		if (event.pointerType === 'touch' || cancelled) {
			pointerRef.current.active = false
		}

		if (shouldActivate) activateFigure()
	}

	const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current
		if (!gesture.pointers.has(event.pointerId)) {
			pointerRef.current.active = false
		}
	}

	const handleToolbarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		switch (event.key) {
			case 'ArrowLeft':
				event.preventDefault()
				setRotationNudge((nudge) => ({ id: nudge.id + 1, x: 0, y: -0.28 }))
				break
			case 'ArrowRight':
				event.preventDefault()
				setRotationNudge((nudge) => ({ id: nudge.id + 1, x: 0, y: 0.28 }))
				break
			case 'ArrowUp':
				event.preventDefault()
				setRotationNudge((nudge) => ({ id: nudge.id + 1, x: -0.24, y: 0 }))
				break
			case 'ArrowDown':
				event.preventDefault()
				setRotationNudge((nudge) => ({ id: nudge.id + 1, x: 0.24, y: 0 }))
				break
			case '+':
			case '=':
				event.preventDefault()
				adjustZoom(ZOOM_STEP)
				break
			case '-':
			case '_':
				event.preventDefault()
				adjustZoom(-ZOOM_STEP)
				break
			case '0':
				event.preventDefault()
				resetView()
				break
			default:
				break
		}
	}

	const cursorClass = isDragging
		? 'cursor-grabbing'
		: isHovered
			? 'cursor-pointer'
			: 'cursor-grab'
	const iconButtonClass = cn(
		buttonVariants({ variant: 'ghost', size: 'icon' }),
		'size-9 rounded-xl text-foreground/80 hover:text-foreground aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:hover:text-foreground/80 aria-disabled:cursor-not-allowed',
	)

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
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={(event) => finishPointer(event, false)}
				onPointerCancel={(event) => finishPointer(event, true)}
				onPointerLeave={handlePointerLeave}
				style={{ touchAction: isExpanded ? 'none' : 'pan-y pinch-zoom' }}
				className={cn('absolute inset-0 z-0', cursorClass)}
			>
				<SceneErrorBoundary>
					<Canvas
						camera={CAMERA_CONFIG}
						dpr={[1, 1.75]}
						frameloop={inView ? 'always' : 'never'}
						gl={GL_CONFIG}
						onCreated={({ gl }) => {
							gl.setClearColor(0x000000, 0)
							setWebglReady(true)
						}}
					>
						<SceneEnvironment dark={dark} />
						<ambientLight intensity={dark ? 0.45 : 0.7} />
						<directionalLight
							position={[5, 6, 8]}
							intensity={dark ? 2.2 : 2.5}
						/>
						<directionalLight
							position={[-6, -3, 5]}
							intensity={0.9}
							color={palette.secondary}
						/>
						<pointLight
							position={[-4, 3, 5]}
							intensity={28}
							distance={20}
							decay={2}
							color={palette.ring}
						/>
						<pointLight
							position={[4, -4, -3]}
							intensity={22}
							distance={20}
							decay={2}
							color={palette.accent}
						/>
						<StarField
							dark={dark}
							reducedMotion={reducedMotion}
							pointerRef={pointerRef}
						/>
						{palette && (
							<OrbitalFigure
								palette={palette}
								dark={dark}
								reducedMotion={reducedMotion}
								zoom={zoom}
								isExpanded={isExpanded}
								pulseToken={pulseToken}
								resetToken={resetToken}
								rotationNudge={rotationNudge}
								gestureRef={gestureRef}
								pointerRef={pointerRef}
								hitTestRef={hitTestRef}
								onHoverChange={setIsHovered}
							/>
						)}
					</Canvas>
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

			<div
				role="toolbar"
				aria-label={t('hero.controlsLabel')}
				aria-describedby={keyboardHintId}
				onKeyDown={handleToolbarKeyDown}
				className="pointer-events-auto absolute right-4 bottom-4 z-20 flex items-center gap-1 rounded-2xl border border-border/60 bg-background/75 p-1.5 shadow-lg shadow-black/5 backdrop-blur-md focus-within:ring-2 focus-within:ring-ring/40 sm:right-6 sm:bottom-6 sm:gap-1.5"
			>
				<button
					type="button"
					onClick={activateFigure}
					aria-label={t('hero.triggerPulse')}
					title={t('hero.triggerPulse')}
					className={iconButtonClass}
				>
					<Sparkles aria-hidden="true" />
				</button>
				<button
					type="button"
					onClick={() => adjustZoom(-ZOOM_STEP)}
					aria-disabled={zoom <= MIN_ZOOM + 0.001}
					aria-label={t('hero.zoomOut')}
					title={t('hero.zoomOut')}
					className={iconButtonClass}
				>
					<ZoomOut aria-hidden="true" />
				</button>
				<button
					type="button"
					onClick={() => adjustZoom(ZOOM_STEP)}
					aria-disabled={zoom >= MAX_ZOOM - 0.001}
					aria-label={t('hero.zoomIn')}
					title={t('hero.zoomIn')}
					className={iconButtonClass}
				>
					<ZoomIn aria-hidden="true" />
				</button>
				<button
					type="button"
					onClick={resetView}
					aria-label={t('hero.resetView')}
					title={t('hero.resetView')}
					className={iconButtonClass}
				>
					<Focus aria-hidden="true" />
				</button>
				<button
					ref={expandButtonRef}
					type="button"
					onClick={toggleExpanded}
					aria-pressed={isExpanded}
					aria-label={
						isExpanded ? t('hero.collapseScene') : t('hero.expandScene')
					}
					title={isExpanded ? t('hero.collapseScene') : t('hero.expandScene')}
					className={iconButtonClass}
				>
					{isExpanded ? (
						<Minimize2 aria-hidden="true" />
					) : (
						<Maximize2 aria-hidden="true" />
					)}
				</button>
			</div>
		</div>
	)
}
