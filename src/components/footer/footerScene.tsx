import { Canvas } from '@react-three/fiber'
import { useRef } from 'react'
import {
	SceneErrorBoundary,
	useInView,
	useIsDarkTheme,
	useReducedMotion,
} from '@/lib/scene'
import { DotHorizon } from './dotHorizon'

const CAMERA_CONFIG = {
	position: [0, 1.5, 6] as [number, number, number],
	fov: 45,
}

export default function FooterScene() {
	const wrapperRef = useRef<HTMLDivElement>(null)
	const dark = useIsDarkTheme()
	const reducedMotion = useReducedMotion()
	const inView = useInView(wrapperRef)

	const activeFrameloop = reducedMotion ? 'demand' : 'always'

	return (
		<div
			ref={wrapperRef}
			aria-hidden="true"
			className="pointer-events-none absolute inset-x-0 bottom-0 h-104 mask-t-from-60% mask-t-to-100%"
		>
			<SceneErrorBoundary>
				<Canvas
					camera={CAMERA_CONFIG}
					dpr={[1, 1.75]}
					frameloop={inView ? activeFrameloop : 'never'}
					gl={{ antialias: true, alpha: true }}
					style={{ pointerEvents: 'none' }}
					onCreated={({ camera }) => camera.lookAt(0, 1.3, 0)}
				>
					<hemisphereLight
						args={['#ffffff', '#3f3f46', dark ? 1.1 : 2]}
						key={dark ? 'dark' : 'light'}
					/>
					<directionalLight position={[-3, 5, 5]} intensity={dark ? 2 : 2.6} />
					<DotHorizon dark={dark} reducedMotion={reducedMotion} />
				</Canvas>
			</SceneErrorBoundary>
		</div>
	)
}
