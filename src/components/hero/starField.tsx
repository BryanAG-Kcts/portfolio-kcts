import { useFrame } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CAMERA_Z, type PointerState } from './heroSceneConfig'
import { createStarTexture } from './heroTextures'

// Stars cover the FULL celestial sphere around the camera, not just a front cap.
// A uniform sphere distribution is invariant under any 3D rotation, so the sky
// density in view stays constant forever (stars set on one side and rise on the other).
const LAYER_CONFIGS = [
	{
		id: 'far',
		seed: 19,
		count: 3200,
		minRadius: 46,
		maxRadius: 62,
		size: 0.42,
		darkOpacity: 0.85,
		lightOpacity: 0.72,
		speed: 0.0065,
		twinkleSpeed: 0.65,
		phase: 0.4,
	},
	{
		id: 'mid',
		seed: 47,
		count: 1600,
		minRadius: 33,
		maxRadius: 45,
		size: 0.56,
		darkOpacity: 0.92,
		lightOpacity: 0.82,
		speed: -0.0095,
		twinkleSpeed: 0.95,
		phase: 1.7,
	},
	{
		id: 'near',
		seed: 83,
		count: 520,
		minRadius: 22,
		maxRadius: 32,
		size: 0.72,
		darkOpacity: 1,
		lightOpacity: 0.92,
		speed: 0.0135,
		twinkleSpeed: 1.35,
		phase: 3.1,
	},
] as const

const DARK_STAR_COLORS = [
	'#ffffff',
	'#ffffff',
	'#dbeafe',
	'#cffafe',
	'#ede9fe',
	'#fef3c7',
]

const LIGHT_STAR_COLORS = [
	'#334155',
	'#475569',
	'#4f46e5',
	'#64748b',
	'#0369a1',
	'#334155',
]

function createRandom(seed: number): () => number {
	let value = seed >>> 0
	return () => {
		value = (value + 0x6d2b79f5) >>> 0
		let mixed = Math.imul(value ^ (value >>> 15), 1 | value)
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
	}
}

interface StarLayerData {
	positions: Float32Array
	darkColors: Float32Array
	lightColors: Float32Array
}

function createLayerData(
	seed: number,
	count: number,
	minRadius: number,
	maxRadius: number,
): StarLayerData {
	const random = createRandom(seed)
	const positions = new Float32Array(count * 3)
	const darkColors = new Float32Array(count * 3)
	const lightColors = new Float32Array(count * 3)
	const darkPalette = DARK_STAR_COLORS.map((hex) => new THREE.Color(hex))
	const lightPalette = LIGHT_STAR_COLORS.map((hex) => new THREE.Color(hex))

	for (let index = 0; index < count; index++) {
		// Uniform sampling over the whole sphere: cosine uniform in [-1, 1].
		const cosine = random() * 2 - 1
		const sine = Math.sqrt(1 - cosine * cosine)
		const angle = random() * Math.PI * 2
		const radius = minRadius + random() * (maxRadius - minRadius)
		const offset = index * 3

		positions[offset] = sine * Math.cos(angle) * radius
		positions[offset + 1] = sine * Math.sin(angle) * radius
		positions[offset + 2] = -cosine * radius

		const darkColor =
			darkPalette[Math.floor(random() * darkPalette.length)] ?? darkPalette[0]
		const lightColor =
			lightPalette[Math.floor(random() * lightPalette.length)] ??
			lightPalette[0]

		if (darkColor) {
			darkColors[offset] = darkColor.r
			darkColors[offset + 1] = darkColor.g
			darkColors[offset + 2] = darkColor.b
		}
		if (lightColor) {
			lightColors[offset] = lightColor.r
			lightColors[offset + 1] = lightColor.g
			lightColors[offset + 2] = lightColor.b
		}
	}

	return { positions, darkColors, lightColors }
}

interface StarFieldProps {
	dark: boolean
	/** Menos estrellas, para pantallas pequeñas. */
	compact: boolean
	reducedMotion: boolean
	pointerRef: RefObject<PointerState>
}

export function StarField({
	dark,
	compact,
	reducedMotion,
	pointerRef,
}: StarFieldProps) {
	const tiltGroupRef = useRef<THREE.Group>(null)
	const layerGroupsRef = useRef<(THREE.Group | null)[]>([])
	const materialRefs = useRef<(THREE.PointsMaterial | null)[]>([])

	const layers = useMemo(
		() =>
			LAYER_CONFIGS.map((config) => ({
				...config,
				...createLayerData(
					config.seed,
					compact ? Math.round(config.count * 0.4) : config.count,
					config.minRadius,
					config.maxRadius,
				),
			})),
		[compact],
	)

	const texture = useMemo(() => createStarTexture(), [])

	useEffect(() => {
		texture.needsUpdate = true
		return () => {
			texture.dispose()
		}
	}, [texture])

	const elapsedRef = useRef(0)

	useFrame((_state, delta) => {
		const dt = Math.min(delta, 0.05)
		elapsedRef.current += dt
		const elapsed = elapsedRef.current
		const tiltGroup = tiltGroupRef.current

		if (tiltGroup) {
			const motionFactor = reducedMotion ? 0 : 1
			const pointerX = pointerRef.current.active ? pointerRef.current.x : 0
			const pointerY = pointerRef.current.active ? pointerRef.current.y : 0

			// The star dome is centered on the camera: these signs move stars against the cursor.
			const targetX = -pointerY * 0.026 * motionFactor
			const targetY = pointerX * 0.032 * motionFactor
			const targetZ = -pointerX * 0.004 * motionFactor

			tiltGroup.rotation.x = THREE.MathUtils.damp(
				tiltGroup.rotation.x,
				targetX,
				3.5,
				dt,
			)
			tiltGroup.rotation.y = THREE.MathUtils.damp(
				tiltGroup.rotation.y,
				targetY,
				3.5,
				dt,
			)
			tiltGroup.rotation.z = THREE.MathUtils.damp(
				tiltGroup.rotation.z,
				targetZ,
				3.5,
				dt,
			)
		}

		layers.forEach((layer, index) => {
			const group = layerGroupsRef.current[index]
			const material = materialRefs.current[index]

			if (group && !reducedMotion) {
				group.rotation.y += dt * layer.speed
				group.rotation.x += dt * layer.speed * 0.28
				group.rotation.z += dt * layer.speed * 0.16
			}

			if (material) {
				const baseOpacity = dark ? layer.darkOpacity : layer.lightOpacity
				const twinkle = reducedMotion
					? 1
					: 0.86 + 0.14 * Math.sin(elapsed * layer.twinkleSpeed + layer.phase)
				material.opacity = THREE.MathUtils.damp(
					material.opacity,
					baseOpacity * twinkle,
					4,
					dt,
				)
			}
		})
	})

	return (
		<group ref={tiltGroupRef} position={[0, 0, CAMERA_Z]}>
			{layers.map((layer, index) => (
				<group
					key={layer.id}
					ref={(node) => {
						layerGroupsRef.current[index] = node
					}}
				>
					<points frustumCulled={false}>
						<bufferGeometry>
							<bufferAttribute
								attach="attributes-position"
								args={[layer.positions, 3]}
							/>
							<bufferAttribute
								attach="attributes-color"
								args={[dark ? layer.darkColors : layer.lightColors, 3]}
							/>
						</bufferGeometry>
						<pointsMaterial
							key={dark ? 'dark-stars' : 'light-stars'}
							ref={(node) => {
								materialRefs.current[index] = node
							}}
							map={texture}
							size={layer.size}
							vertexColors
							transparent
							depthWrite={false}
							sizeAttenuation
							blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
							opacity={dark ? layer.darkOpacity : layer.lightOpacity}
							toneMapped={false}
						/>
					</points>
				</group>
			))}
		</group>
	)
}
