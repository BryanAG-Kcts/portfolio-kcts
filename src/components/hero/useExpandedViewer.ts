import { type RefObject, useEffect, useRef } from 'react'

interface Options {
	isExpanded: boolean
	wrapperRef: RefObject<HTMLElement | null>
	onClose: () => void
	/** Se llama al abrir y al cerrar. Debe ser estable. */
	onTransition: () => void
}

/** Vista expandida como diálogo: bloquea el scroll, retiene el foco y cierra con Escape. */
export function useExpandedViewer({
	isExpanded,
	wrapperRef,
	onClose,
	onTransition,
}: Options) {
	const expandButtonRef = useRef<HTMLButtonElement>(null)
	const wasExpandedRef = useRef(false)

	useEffect(() => {
		if (!isExpanded) {
			if (wasExpandedRef.current) {
				wasExpandedRef.current = false
				expandButtonRef.current?.focus({ preventScroll: true })
			}
			return
		}

		wasExpandedRef.current = true
		onTransition()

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
				onClose()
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
			onTransition()
		}
	}, [isExpanded, onClose, onTransition, wrapperRef])

	return expandButtonRef
}
