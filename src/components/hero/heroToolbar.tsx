import {
	Focus,
	Maximize2,
	Minimize2,
	Sparkles,
	ZoomIn,
	ZoomOut,
} from 'lucide-react'
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { cn } from '@/lib/utils'
import { buttonVariants } from '../ui/button'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from './heroSceneConfig'

interface Props {
	lang: Locale
	zoom: number
	isExpanded: boolean
	expandButtonRef: RefObject<HTMLButtonElement | null>
	keyboardHintId: string
	onActivate: () => void
	onZoom: (delta: number) => void
	onRotate: (x: number, y: number) => void
	onReset: () => void
	onToggleExpanded: () => void
}

const ICON_BUTTON_CLASS = cn(
	buttonVariants({ variant: 'ghost', size: 'icon' }),
	'size-9 rounded-xl text-foreground/80 hover:text-foreground aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:hover:text-foreground/80 aria-disabled:cursor-not-allowed',
)

export function HeroToolbar({
	lang,
	zoom,
	isExpanded,
	expandButtonRef,
	keyboardHintId,
	onActivate,
	onZoom,
	onRotate,
	onReset,
	onToggleExpanded,
}: Props) {
	const t = getTranslations(lang)

	const handleToolbarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		switch (event.key) {
			case 'ArrowLeft':
				event.preventDefault()
				onRotate(0, -0.28)
				break
			case 'ArrowRight':
				event.preventDefault()
				onRotate(0, 0.28)
				break
			case 'ArrowUp':
				event.preventDefault()
				onRotate(-0.24, 0)
				break
			case 'ArrowDown':
				event.preventDefault()
				onRotate(0.24, 0)
				break
			case '+':
			case '=':
				event.preventDefault()
				onZoom(ZOOM_STEP)
				break
			case '-':
			case '_':
				event.preventDefault()
				onZoom(-ZOOM_STEP)
				break
			case '0':
				event.preventDefault()
				onReset()
				break
			default:
				break
		}
	}

	return (
		<div
			role="toolbar"
			aria-label={t('hero.controlsLabel')}
			aria-describedby={keyboardHintId}
			onKeyDown={handleToolbarKeyDown}
			className="pointer-events-auto absolute right-4 bottom-4 z-20 flex items-center gap-1 rounded-2xl border border-border/60 bg-background/75 p-1.5 shadow-lg shadow-black/5 backdrop-blur-md focus-within:ring-2 focus-within:ring-ring/40 sm:right-6 sm:bottom-6 sm:gap-1.5"
		>
			<button
				type="button"
				onClick={onActivate}
				aria-label={t('hero.triggerPulse')}
				title={t('hero.triggerPulse')}
				className={ICON_BUTTON_CLASS}
			>
				<Sparkles aria-hidden="true" />
			</button>
			<button
				type="button"
				onClick={() => onZoom(-ZOOM_STEP)}
				aria-disabled={zoom <= MIN_ZOOM + 0.001}
				aria-label={t('hero.zoomOut')}
				title={t('hero.zoomOut')}
				className={ICON_BUTTON_CLASS}
			>
				<ZoomOut aria-hidden="true" />
			</button>
			<button
				type="button"
				onClick={() => onZoom(ZOOM_STEP)}
				aria-disabled={zoom >= MAX_ZOOM - 0.001}
				aria-label={t('hero.zoomIn')}
				title={t('hero.zoomIn')}
				className={ICON_BUTTON_CLASS}
			>
				<ZoomIn aria-hidden="true" />
			</button>
			<button
				type="button"
				onClick={onReset}
				aria-label={t('hero.resetView')}
				title={t('hero.resetView')}
				className={ICON_BUTTON_CLASS}
			>
				<Focus aria-hidden="true" />
			</button>
			<button
				ref={expandButtonRef}
				type="button"
				onClick={onToggleExpanded}
				aria-pressed={isExpanded}
				aria-label={
					isExpanded ? t('hero.collapseScene') : t('hero.expandScene')
				}
				title={isExpanded ? t('hero.collapseScene') : t('hero.expandScene')}
				className={ICON_BUTTON_CLASS}
			>
				{isExpanded ? (
					<Minimize2 aria-hidden="true" />
				) : (
					<Maximize2 aria-hidden="true" />
				)}
			</button>
		</div>
	)
}
