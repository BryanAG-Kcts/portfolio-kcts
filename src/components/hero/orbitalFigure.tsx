import { useFrame, useThree } from '@react-three/fiber'
import type { RefObject } from 'react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import {
	type GestureState,
	INITIAL_ROT_X,
	INITIAL_ROT_Y,
	type PointerState,
	type RotationNudge,
	type ScenePalette,
} from './heroSceneConfig'
import { createHaloTexture } from './heroTextures'

const CAGE_SCALE = 1.36
const CORE_RADIUS = 1.05
const NODE_RADIUS = CORE_RADIUS * CAGE_SCALE
const HIT_RADIUS = 2.52
/** Tiempo que tardan en asentarse las transiciones con movimiento reducido. */
const SETTLE_MS = 1200

interface RingConfig {
	id: string
	radius: number
	tilt: [number, number, number]
	precessSpeed: number
	orbitSpeed: number
	offset: number
	twin: boolean
}

const RINGS: readonly RingConfig[] = [
	{
		id: 'inner',
		radius: 1.78,
		tilt: [1.12, 0.25, 0.2],
		precessSpeed: 0.14,
		orbitSpeed: 0.72,
		offset: 0.4,
		twin: false,
	},
	{
		id: 'middle',
		radius: 2.02,
		tilt: [-0.85, 0.95, -0.35],
		precessSpeed: -0.1,
		orbitSpeed: -0.52,
		offset: 2.1,
		twin: true,
	},
	{
		id: 'outer',
		radius: 2.26,
		tilt: [0.45, -1.05, 1.0],
		precessSpeed: 0.075,
		orbitSpeed: 0.36,
		offset: 4.2,
		twin: false,
	},
]

const scratchCenter = new THREE.Vector3()
const scratchScale = new THREE.Vector3()
const scratchSphere = new THREE.Sphere()
const scratchNdc = new THREE.Vector2()

function createIcosahedronNodes(): [number, number, number][] {
	const phi = (1 + Math.sqrt(5)) / 2
	const rawNodes: [number, number, number][] = [
		[-1, phi, 0],
		[1, phi, 0],
		[-1, -phi, 0],
		[1, -phi, 0],
		[0, -1, phi],
		[0, 1, phi],
		[0, -1, -phi],
		[0, 1, -phi],
		[phi, 0, -1],
		[phi, 0, 1],
		[-phi, 0, -1],
		[-phi, 0, 1],
	]

	return rawNodes.map(([x, y, z]) => {
		const length = Math.hypot(x, y, z)
		return [
			(x / length) * NODE_RADIUS,
			(y / length) * NODE_RADIUS,
			(z / length) * NODE_RADIUS,
		]
	})
}

function closestAngle(current: number, target: number): number {
	return (
		current + Math.atan2(Math.sin(target - current), Math.cos(target - current))
	)
}

function getResponsivePlacement(
	viewportWidth: number,
	viewportHeight: number,
	isExpanded: boolean,
) {
	if (isExpanded) {
		return {
			x: 0,
			y: viewportHeight * 0.035,
			scale: Math.min(
				1.42,
				Math.max(0.72, Math.min(viewportWidth, viewportHeight) / 5.2),
			),
		}
	}

	if (viewportWidth >= 11.4) {
		return {
			x: viewportWidth * 0.275,
			y: -0.06,
			scale: Math.min(1.04, Math.max(0.82, viewportWidth / 14.4)),
		}
	}

	return {
		x: 0,
		y: viewportHeight * 0.245,
		scale: Math.min(0.62, Math.max(0.5, viewportWidth / 6.8)),
	}
}

export function SceneEnvironment({ dark }: { dark: boolean }) {
	const { gl, scene } = useThree()

	useEffect(() => {
		const pmremGenerator = new THREE.PMREMGenerator(gl)
		const roomEnvironment = new RoomEnvironment()
		const environmentTarget = pmremGenerator.fromScene(roomEnvironment, 0.04)
		scene.environment = environmentTarget.texture

		return () => {
			if (scene.environment === environmentTarget.texture) {
				scene.environment = null
			}
			environmentTarget.dispose()
			roomEnvironment.dispose()
			pmremGenerator.dispose()
		}
	}, [gl, scene])

	useEffect(() => {
		scene.environmentIntensity = dark ? 0.48 : 0.78
	}, [dark, scene])

	return null
}

interface OrbitalFigureProps {
	palette: ScenePalette
	dark: boolean
	reducedMotion: boolean
	zoom: number
	isExpanded: boolean
	pulseToken: number
	resetToken: number
	rotationNudge: RotationNudge
	gestureRef: RefObject<GestureState>
	pointerRef: RefObject<PointerState>
	hitTestRef: RefObject<((clientX: number, clientY: number) => boolean) | null>
	wakeRef: RefObject<(() => void) | null>
	onHoverChange: (hovered: boolean) => void
}

export function OrbitalFigure({
	palette,
	dark,
	reducedMotion,
	zoom,
	isExpanded,
	pulseToken,
	resetToken,
	rotationNudge,
	gestureRef,
	pointerRef,
	hitTestRef,
	wakeRef,
	onHoverChange,
}: OrbitalFigureProps) {
	const viewport = useThree((state) => state.viewport)
	const { camera, gl, raycaster, invalidate } = useThree()

	const rootGroupRef = useRef<THREE.Group>(null)
	const scaleGroupRef = useRef<THREE.Group>(null)
	const dragGroupRef = useRef<THREE.Group>(null)
	const idleGroupRef = useRef<THREE.Group>(null)
	const coreGroupRef = useRef<THREE.Group>(null)
	const cageGroupRef = useRef<THREE.Group>(null)
	const nodeMeshRef = useRef<THREE.InstancedMesh>(null)
	const haloRef = useRef<THREE.Sprite>(null)
	const pulseRingRef = useRef<THREE.Mesh>(null)
	const coreMaterialRef = useRef<THREE.MeshStandardMaterial>(null)
	const haloMaterialRef = useRef<THREE.SpriteMaterial>(null)
	const pulseMaterialRef = useRef<THREE.MeshBasicMaterial>(null)
	const precessRefs = useRef<(THREE.Group | null)[]>([])
	const orbitRefs = useRef<(THREE.Group | null)[]>([])

	const nodePositions = useMemo(() => createIcosahedronNodes(), [])
	const haloTexture = useMemo(() => createHaloTexture(), [])

	const hoverRef = useRef(false)
	const hoverAmountRef = useRef(0)
	const energyRef = useRef(0)
	const pulseProgressRef = useRef(1)
	const idleBlendRef = useRef(0)
	const initialPlacementRef = useRef<ReturnType<
		typeof getResponsivePlacement
	> | null>(null)
	if (initialPlacementRef.current === null) {
		initialPlacementRef.current = getResponsivePlacement(
			viewport.width,
			viewport.height,
			isExpanded,
		)
	}
	const initialPlacement = initialPlacementRef.current
	const baseScaleRef = useRef(initialPlacement.scale)
	const currentZoomRef = useRef(zoom)
	const basePositionRef = useRef({
		x: initialPlacement.x,
		y: initialPlacement.y,
	})

	useLayoutEffect(() => {
		const instancedMesh = nodeMeshRef.current
		if (!instancedMesh) return

		const dummy = new THREE.Object3D()
		nodePositions.forEach(([x, y, z], index) => {
			dummy.position.set(x, y, z)
			dummy.updateMatrix()
			instancedMesh.setMatrixAt(index, dummy.matrix)
		})
		instancedMesh.instanceMatrix.needsUpdate = true
		instancedMesh.computeBoundingSphere()
	}, [nodePositions])

	useLayoutEffect(() => {
		if (dragGroupRef.current) {
			dragGroupRef.current.rotation.order = 'YXZ'
		}
	}, [])

	useEffect(() => {
		haloTexture.needsUpdate = true
		return () => {
			haloTexture.dispose()
		}
	}, [haloTexture])

	const triggerPulse = useCallback(() => {
		const gesture = gestureRef.current
		gesture.lastInteractionAt = performance.now()

		if (reducedMotion) {
			energyRef.current = 0.45
			pulseProgressRef.current = 1
			return
		}

		energyRef.current = 1
		pulseProgressRef.current = 0
		gesture.targetRotY += 0.38
		gesture.targetRotX -= 0.14
	}, [gestureRef, reducedMotion])

	useEffect(() => {
		if (pulseToken > 0) {
			triggerPulse()
		}
	}, [pulseToken, triggerPulse])

	useEffect(() => {
		if (resetToken === 0) return

		const group = dragGroupRef.current
		const gesture = gestureRef.current
		const currentX = group ? group.rotation.x : gesture.targetRotX
		const currentY = group ? group.rotation.y : gesture.targetRotY

		gesture.targetRotX = closestAngle(currentX, INITIAL_ROT_X)
		gesture.targetRotY = closestAngle(currentY, INITIAL_ROT_Y)
		gesture.inertiaX = 0
		gesture.inertiaY = 0
		gesture.lastInteractionAt = performance.now()
	}, [resetToken, gestureRef])

	useEffect(() => {
		if (rotationNudge.id === 0) return

		const gesture = gestureRef.current
		gesture.targetRotX += rotationNudge.x
		gesture.targetRotY += rotationNudge.y
		gesture.inertiaX = 0
		gesture.inertiaY = 0
		gesture.lastInteractionAt = performance.now()
	}, [rotationNudge, gestureRef])

	useEffect(() => {
		const testHit = (clientX: number, clientY: number): boolean => {
			const scaleGroup = scaleGroupRef.current
			if (!scaleGroup) return false

			const rect = gl.domElement.getBoundingClientRect()
			if (rect.width <= 0 || rect.height <= 0) return false

			scaleGroup.updateWorldMatrix(true, false)
			scaleGroup.getWorldPosition(scratchCenter)
			scaleGroup.getWorldScale(scratchScale)
			scratchSphere.center.copy(scratchCenter)
			scratchSphere.radius = HIT_RADIUS * scratchScale.x

			const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1
			const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1
			scratchNdc.set(ndcX, ndcY)
			raycaster.setFromCamera(scratchNdc, camera)

			return raycaster.ray.intersectsSphere(scratchSphere)
		}

		hitTestRef.current = testHit
		return () => {
			if (hitTestRef.current === testHit) {
				hitTestRef.current = null
			}
		}
	}, [camera, gl, hitTestRef, raycaster])

	const awakeUntilRef = useRef(0)
	const wake = useCallback(() => {
		awakeUntilRef.current = performance.now() + SETTLE_MS
		invalidate()
	}, [invalidate])

	useEffect(() => {
		wakeRef.current = wake
		return () => {
			wakeRef.current = null
		}
	}, [wake, wakeRef])

	// biome-ignore lint/correctness/useExhaustiveDependencies: redibuja al cambiar cualquiera de estos valores
	useEffect(() => {
		wake()
	}, [
		wake,
		palette,
		dark,
		reducedMotion,
		zoom,
		isExpanded,
		pulseToken,
		resetToken,
		rotationNudge,
		viewport.width,
		viewport.height,
	])

	const elapsedRef = useRef(0)

	useFrame((state, delta) => {
		const dt = Math.min(delta, 0.05)
		elapsedRef.current += dt
		const elapsed = elapsedRef.current
		const gesture = gestureRef.current
		const isInteracting =
			gesture.mode === 'pending' ||
			gesture.mode === 'rotate' ||
			gesture.mode === 'pinch'

		// 1. Hover from a bounding sphere around the sculpture (no mesh raycasting cost).
		let nextHover = false
		const pointer = pointerRef.current
		const scaleGroup = scaleGroupRef.current

		if (scaleGroup && pointer.active && pointer.pointerType !== 'touch') {
			scaleGroup.updateWorldMatrix(true, false)
			scaleGroup.getWorldPosition(scratchCenter)
			scaleGroup.getWorldScale(scratchScale)
			scratchSphere.center.copy(scratchCenter)
			scratchSphere.radius = HIT_RADIUS * scratchScale.x
			scratchNdc.set(pointer.x, pointer.y)
			state.raycaster.setFromCamera(scratchNdc, state.camera)
			nextHover = state.raycaster.ray.intersectsSphere(scratchSphere)
		}

		if (nextHover !== hoverRef.current) {
			hoverRef.current = nextHover
			onHoverChange(nextHover)
		}

		// 2. Smooth scale, zoom and responsive placement.
		hoverAmountRef.current = THREE.MathUtils.damp(
			hoverAmountRef.current,
			hoverRef.current ? 1 : 0,
			8,
			dt,
		)
		energyRef.current = THREE.MathUtils.damp(
			energyRef.current,
			0,
			reducedMotion ? 6 : 2.6,
			dt,
		)
		currentZoomRef.current = THREE.MathUtils.damp(
			currentZoomRef.current,
			zoom,
			8,
			dt,
		)

		const placement = getResponsivePlacement(
			viewport.width,
			viewport.height,
			isExpanded,
		)
		const targetX = placement.x
		const targetY = placement.y
		const targetScale = placement.scale

		const placementDamping = reducedMotion ? 14 : 5
		basePositionRef.current.x = THREE.MathUtils.damp(
			basePositionRef.current.x,
			targetX,
			placementDamping,
			dt,
		)
		basePositionRef.current.y = THREE.MathUtils.damp(
			basePositionRef.current.y,
			targetY,
			placementDamping,
			dt,
		)
		baseScaleRef.current = THREE.MathUtils.damp(
			baseScaleRef.current,
			targetScale,
			placementDamping,
			dt,
		)

		const bob = reducedMotion ? 0 : Math.sin(elapsed * 0.9) * 0.075
		if (rootGroupRef.current) {
			rootGroupRef.current.position.set(
				basePositionRef.current.x,
				basePositionRef.current.y + bob,
				0,
			)
		}

		if (scaleGroup) {
			const hoverScale =
				1 + hoverAmountRef.current * 0.075 + energyRef.current * 0.035
			scaleGroup.scale.setScalar(
				baseScaleRef.current * currentZoomRef.current * hoverScale,
			)
		}

		// 3. User rotation + release inertia.
		if (!isInteracting && !reducedMotion) {
			gesture.targetRotY += gesture.inertiaY * dt
			gesture.targetRotX += gesture.inertiaX * dt
			gesture.inertiaY = THREE.MathUtils.damp(gesture.inertiaY, 0, 4.2, dt)
			gesture.inertiaX = THREE.MathUtils.damp(gesture.inertiaX, 0, 4.2, dt)
		}

		const dragGroup = dragGroupRef.current
		if (dragGroup) {
			const rotationDamping = isInteracting || reducedMotion ? 14 : 7.5
			dragGroup.rotation.x = THREE.MathUtils.damp(
				dragGroup.rotation.x,
				gesture.targetRotX,
				rotationDamping,
				dt,
			)
			dragGroup.rotation.y = THREE.MathUtils.damp(
				dragGroup.rotation.y,
				gesture.targetRotY,
				rotationDamping,
				dt,
			)
		}

		// 4. Autonomous kinetic motion, paused for reduced motion.
		const now = performance.now()
		if (reducedMotion && now < awakeUntilRef.current) state.invalidate()
		const shouldIdle =
			!reducedMotion &&
			!isInteracting &&
			!hoverRef.current &&
			now - gesture.lastInteractionAt > 1800
		idleBlendRef.current = THREE.MathUtils.damp(
			idleBlendRef.current,
			shouldIdle ? 1 : 0,
			2.2,
			dt,
		)

		if (!reducedMotion) {
			if (idleGroupRef.current) {
				idleGroupRef.current.rotation.y += dt * 0.13 * idleBlendRef.current
			}
			if (coreGroupRef.current) {
				coreGroupRef.current.rotation.y +=
					dt *
					(0.2 + energyRef.current * 0.7) *
					(0.55 + idleBlendRef.current * 0.45)
			}
			if (cageGroupRef.current) {
				cageGroupRef.current.rotation.y -=
					dt * 0.1 * (0.6 + idleBlendRef.current * 0.4)
				cageGroupRef.current.rotation.z += dt * 0.035
			}

			const speedMultiplier =
				1 + energyRef.current * 2.2 + hoverAmountRef.current * 0.7
			RINGS.forEach((ring, index) => {
				const precessGroup = precessRefs.current[index]
				const orbitGroup = orbitRefs.current[index]
				if (precessGroup) {
					precessGroup.rotation.y += dt * ring.precessSpeed * speedMultiplier
				}
				if (orbitGroup) {
					orbitGroup.rotation.z += dt * ring.orbitSpeed * speedMultiplier
				}
			})
		}

		// 5. Emissive feedback, halo and expanding pulse ring.
		if (coreMaterialRef.current) {
			const baseEmissive = dark ? 0.2 : 0.08
			coreMaterialRef.current.emissiveIntensity =
				baseEmissive + energyRef.current * 0.95 + hoverAmountRef.current * 0.22
		}

		if (haloRef.current && haloMaterialRef.current) {
			const haloScale =
				5.1 + energyRef.current * 1.5 + hoverAmountRef.current * 0.45
			haloRef.current.scale.set(haloScale, haloScale, 1)
			haloMaterialRef.current.opacity = dark
				? 0.24 + energyRef.current * 0.28 + hoverAmountRef.current * 0.08
				: 0.15 + energyRef.current * 0.1 + hoverAmountRef.current * 0.05
		}

		const pulseRing = pulseRingRef.current
		const pulseMaterial = pulseMaterialRef.current
		if (pulseRing && pulseMaterial) {
			if (pulseProgressRef.current < 1 && !reducedMotion) {
				pulseProgressRef.current = Math.min(
					1,
					pulseProgressRef.current + dt * 1.55,
				)
				const progress = pulseProgressRef.current
				const easedProgress = 1 - (1 - progress) ** 3
				const scale = 1.35 + easedProgress * 4.2
				pulseRing.visible = true
				pulseRing.scale.setScalar(scale)
				pulseMaterial.opacity = (1 - progress) ** 2 * (dark ? 0.85 : 0.6)
			} else {
				pulseRing.visible = false
				pulseMaterial.opacity = 0
			}
		}
	})

	const coreColor = useMemo(
		() => new THREE.Color(palette.core).multiplyScalar(dark ? 0.78 : 0.86),
		[dark, palette.core],
	)
	const ringColor = dark ? palette.ring : palette.lightRing

	return (
		<group
			ref={rootGroupRef}
			position={[initialPlacement.x, initialPlacement.y, 0]}
		>
			<group ref={scaleGroupRef} scale={initialPlacement.scale}>
				<sprite ref={haloRef} position={[0, 0, -0.8]} scale={[5.1, 5.1, 1]}>
					<spriteMaterial
						key={dark ? 'halo-dark' : 'halo-light'}
						ref={haloMaterialRef}
						map={haloTexture}
						color={ringColor}
						transparent
						opacity={0.2}
						depthWrite={false}
						blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
						toneMapped={false}
					/>
				</sprite>

				<mesh ref={pulseRingRef} visible={false} position={[0, 0, 0.2]}>
					<ringGeometry args={[0.94, 1, 96]} />
					<meshBasicMaterial
						key={dark ? 'pulse-dark' : 'pulse-light'}
						ref={pulseMaterialRef}
						color={ringColor}
						transparent
						opacity={0}
						side={THREE.DoubleSide}
						depthWrite={false}
						blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
						toneMapped={false}
					/>
				</mesh>

				<group ref={dragGroupRef} rotation={[INITIAL_ROT_X, INITIAL_ROT_Y, 0]}>
					<group ref={idleGroupRef}>
						<group ref={coreGroupRef}>
							<mesh>
								<icosahedronGeometry args={[CORE_RADIUS, 0]} />
								<meshStandardMaterial
									ref={coreMaterialRef}
									color={coreColor}
									emissive={palette.core}
									emissiveIntensity={dark ? 0.2 : 0.08}
									metalness={dark ? 0.46 : 0.36}
									roughness={0.24}
									flatShading
								/>
							</mesh>
							<mesh scale={1.015}>
								<icosahedronGeometry args={[CORE_RADIUS, 0]} />
								<meshBasicMaterial
									color={ringColor}
									wireframe
									transparent
									opacity={dark ? 0.34 : 0.3}
									depthWrite={false}
									toneMapped={false}
								/>
							</mesh>
						</group>

						<group ref={cageGroupRef} rotation={[0.2, 0.4, 0.1]}>
							<mesh scale={CAGE_SCALE}>
								<icosahedronGeometry args={[CORE_RADIUS, 0]} />
								<meshBasicMaterial
									color={palette.secondary}
									wireframe
									transparent
									opacity={dark ? 0.26 : 0.22}
									depthWrite={false}
									toneMapped={false}
								/>
							</mesh>
							<instancedMesh
								ref={nodeMeshRef}
								args={[undefined, undefined, 12]}
							>
								<octahedronGeometry args={[0.055, 0]} />
								<meshBasicMaterial color={ringColor} toneMapped={false} />
							</instancedMesh>
						</group>

						{RINGS.map((ring, index) => (
							<group
								key={ring.id}
								ref={(node) => {
									precessRefs.current[index] = node
								}}
							>
								<group rotation={ring.tilt}>
									<mesh>
										<torusGeometry args={[ring.radius, 0.014, 10, 160]} />
										<meshBasicMaterial
											color={ringColor}
											transparent
											opacity={dark ? 0.5 : 0.42}
											depthWrite={false}
											toneMapped={false}
										/>
									</mesh>
									<group
										ref={(node) => {
											orbitRefs.current[index] = node
										}}
										rotation={[0, 0, ring.offset]}
									>
										<mesh position={[ring.radius, 0, 0]}>
											<octahedronGeometry args={[0.11, 0]} />
											<meshStandardMaterial
												color={palette.accent}
												emissive={palette.accent}
												emissiveIntensity={dark ? 0.55 : 0.25}
												metalness={0.3}
												roughness={0.25}
												flatShading
											/>
										</mesh>
										{ring.twin && (
											<mesh position={[-ring.radius, 0, 0]}>
												<sphereGeometry args={[0.075, 16, 16]} />
												<meshStandardMaterial
													color={palette.secondary}
													emissive={palette.secondary}
													emissiveIntensity={dark ? 0.45 : 0.2}
													metalness={0.3}
													roughness={0.3}
												/>
											</mesh>
										)}
									</group>
								</group>
							</group>
						))}
					</group>
				</group>
			</group>
		</group>
	)
}
