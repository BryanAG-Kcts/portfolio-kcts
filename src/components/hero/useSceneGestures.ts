import {
	type Dispatch,
	type PointerEvent as ReactPointerEvent,
	type SetStateAction,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react'
import {
	clampZoom,
	createGestureState,
	type GestureState,
	getPointerDistance,
	type PointerState,
} from './heroSceneConfig'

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

interface Options {
	isExpanded: boolean
	reducedMotion: boolean
	setZoom: Dispatch<SetStateAction<number>>
	/** Se pulsó la figura, sin arrastrar. */
	onActivate: () => void
}

/** Arrastre, inercia, pellizco y rueda sobre la escena 3D. */
export function useSceneGestures({
	isExpanded,
	reducedMotion,
	setZoom,
	onActivate,
}: Options) {
	const interactionRef = useRef<HTMLDivElement>(null)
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
	// Con movimiento reducido el canvas solo dibuja cuando se le pide.
	const wakeRef = useRef<(() => void) | null>(null)
	const draggingStateRef = useRef(false)
	const [isDragging, setIsDragging] = useState(false)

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
	}, [isExpanded, setZoom])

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
		wakeRef.current?.()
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

		wakeRef.current?.()
		if (shouldActivate) onActivate()
	}

	const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current
		if (!gesture.pointers.has(event.pointerId)) {
			pointerRef.current.active = false
			wakeRef.current?.()
		}
	}

	return {
		interactionRef,
		sceneRefs: { pointerRef, gestureRef, hitTestRef, wakeRef },
		isDragging,
		resetGestureTracking,
		pointerHandlers: {
			onPointerDown: handlePointerDown,
			onPointerMove: handlePointerMove,
			onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) =>
				finishPointer(event, false),
			onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) =>
				finishPointer(event, true),
			onPointerLeave: handlePointerLeave,
		},
	}
}
