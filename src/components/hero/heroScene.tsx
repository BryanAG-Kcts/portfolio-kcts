import { Canvas } from '@react-three/fiber'
import { type ComponentProps, useState } from 'react'
import { setConsoleFunction } from 'three'
import {
	CAMERA_FOV,
	CAMERA_POSITION,
	type ScenePalette,
} from './heroSceneConfig'
import { OrbitalFigure, SceneEnvironment } from './orbitalFigure'
import { StarField } from './starField'

// @react-three/fiber (v9) aún usa THREE.Clock, obsoleto desde three r183.
// Se omite solo ese aviso; el resto de mensajes de three sigue igual.
setConsoleFunction((type, message, ...params) => {
	if (message.includes('Clock: This module has been deprecated.')) return
	console[type](message, ...params)
})

const CAMERA_CONFIG = { position: CAMERA_POSITION, fov: CAMERA_FOV }
const DPR_FULL: [number, number] = [1, 1.75]
const DPR_COMPACT: [number, number] = [1, 1.25]
const GL_CONFIG = {
	antialias: true,
	alpha: true,
	powerPreference: 'high-performance' as const,
}

interface Props {
	palette: ScenePalette
	dark: boolean
	reducedMotion: boolean
	isVisible: boolean
	onReady: () => void
	figure: Omit<
		ComponentProps<typeof OrbitalFigure>,
		'palette' | 'dark' | 'reducedMotion'
	>
}

/** Canvas del hero: luces, estrellas y figura. */
export function HeroScene({
	palette,
	dark,
	reducedMotion,
	isVisible,
	onReady,
	figure,
}: Props) {
	const [compact] = useState(
		() => window.matchMedia('(max-width: 767px)').matches,
	)
	const activeFrameloop = reducedMotion ? 'demand' : 'always'

	return (
		<Canvas
			camera={CAMERA_CONFIG}
			dpr={compact ? DPR_COMPACT : DPR_FULL}
			frameloop={isVisible ? activeFrameloop : 'never'}
			gl={GL_CONFIG}
			onCreated={({ gl }) => {
				gl.setClearColor(0x000000, 0)
				onReady()
			}}
		>
			<SceneEnvironment dark={dark} />
			<ambientLight intensity={dark ? 0.45 : 0.7} />
			<directionalLight position={[5, 6, 8]} intensity={dark ? 2.2 : 2.5} />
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
				compact={compact}
				reducedMotion={reducedMotion}
				pointerRef={figure.pointerRef}
			/>
			<OrbitalFigure
				palette={palette}
				dark={dark}
				reducedMotion={reducedMotion}
				{...figure}
			/>
		</Canvas>
	)
}
