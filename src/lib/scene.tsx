import {
	Component,
	type ReactNode,
	type RefObject,
	useEffect,
	useState,
} from 'react'

interface SceneErrorBoundaryState {
	hasError: boolean
}

export class SceneErrorBoundary extends Component<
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

export function useIsDarkTheme(): boolean {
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

export function useReducedMotion(): boolean {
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

export function useInView(targetRef: RefObject<HTMLElement | null>): boolean {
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
