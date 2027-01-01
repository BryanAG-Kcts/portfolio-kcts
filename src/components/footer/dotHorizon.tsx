import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Cactus } from './cactus'

const SPACING = 0.34
const COLUMNS = 196
const ROWS = 50
const NEAR_Z = 4
const STAR_COUNT = 140
const MAX_RIPPLES = 8
const CACTUS_Y = 1.5
const CACTUS_HIT_RADIUS = 0.65
const DRAG_SPEED = 0.012 // radianes por píxel

const SURFACE_VERTEX = /* glsl */ `
	uniform float uTime;
	uniform float uPixelRatio;
	uniform vec4 uRipples[${MAX_RIPPLES}]; // x, z, inicio, intensidad
	varying float vAlpha;

	void main() {
		vec3 p = position;
		float wave = sin(p.x * 0.7 + uTime * 0.6) * cos(p.z * 0.8 + uTime * 0.45) * 0.16
			+ sin(p.x * 0.28 - uTime * 0.3 + p.z * 0.4) * 0.12;

		float ripple = 0.0;
		for (int i = 0; i < ${MAX_RIPPLES}; i++) {
			vec4 r = uRipples[i];
			float age = uTime - r.z;
			if (r.w <= 0.0 || age < 0.0) continue;
			float offset = distance(p.xz, r.xy) - age * 2.6;
			ripple += cos(offset * 3.5) * exp(-offset * offset * 1.6) * exp(-age * 1.3) * r.w;
		}
		p.y += wave + ripple;

		vec4 view = modelViewMatrix * vec4(p, 1.0);
		float depth = -view.z;
		gl_Position = projectionMatrix * view;
		gl_PointSize = clamp(17.0 / depth, 1.3, 5.0) * uPixelRatio;
		vAlpha = smoothstep(17.0, 6.0, depth) * (0.4 + wave * 0.9)
			+ max(ripple, 0.0) * 2.2 * smoothstep(17.0, 9.0, depth);
	}
`

const STAR_VERTEX = /* glsl */ `
	uniform float uTime;
	uniform float uPixelRatio;
	attribute float aSeed;
	varying float vAlpha;

	void main() {
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		gl_PointSize = (1.2 + aSeed * 1.8) * uPixelRatio;
		vAlpha = 0.35 + 0.3 * sin(uTime * (0.5 + aSeed) + aSeed * 40.0);
	}
`

const DOT_FRAGMENT = /* glsl */ `
	uniform vec3 uColor;
	varying float vAlpha;

	void main() {
		float shape = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5));
		gl_FragColor = vec4(uColor, shape * clamp(vAlpha, 0.0, 1.0));
	}
`

function createSurfacePositions() {
	const positions = new Float32Array(COLUMNS * ROWS * 3)
	for (let row = 0; row < ROWS; row++) {
		for (let column = 0; column < COLUMNS; column++) {
			const index = (row * COLUMNS + column) * 3
			positions[index] = (column - (COLUMNS - 1) / 2) * SPACING
			positions[index + 2] = NEAR_Z - row * SPACING
		}
	}
	return positions
}

function pseudoRandom(seed: number) {
	const value = Math.sin(seed * 127.1) * 43758.5453
	return value - Math.floor(value)
}

function createStars() {
	const positions = new Float32Array(STAR_COUNT * 3)
	const seeds = new Float32Array(STAR_COUNT)
	for (let i = 0; i < STAR_COUNT; i++) {
		positions[i * 3] = (pseudoRandom(i + 1) - 0.5) * 70
		positions[i * 3 + 1] = 2 + pseudoRandom(i + 301) * 8
		positions[i * 3 + 2] = -14
		seeds[i] = pseudoRandom(i + 601)
	}
	return { positions, seeds }
}

interface Props {
	dark: boolean
	reducedMotion: boolean
}

export function DotHorizon({ dark, reducedMotion }: Props) {
	const { gl, camera, size, viewport, invalidate } = useThree()
	const cactusRef = useRef<THREE.Group>(null)

	const surfacePositions = useMemo(createSurfacePositions, [])
	const stars = useMemo(createStars, [])
	// Ambos materiales comparten estos objetos, así basta con actualizarlos una vez.
	const uniforms = useMemo(
		() => ({
			uTime: { value: 0 },
			uPixelRatio: { value: 1 },
			uColor: { value: new THREE.Color() },
			uRipples: {
				value: Array.from(
					{ length: MAX_RIPPLES },
					() => new THREE.Vector4(0, 0, 0, 0),
				),
			},
		}),
		[],
	)

	uniforms.uPixelRatio.value = viewport.dpr
	uniforms.uColor.value.set(dark ? '#fafafa' : '#18181b')

	const interaction = useRef({
		pointer: new THREE.Vector2(),
		moved: false,
		clicked: false,
		nextRipple: 0,
		lastRipple: new THREE.Vector3(Number.POSITIVE_INFINITY, 0, 0),
		lastRippleAt: 0,
		spin: 0,
		hovered: false,
		dragging: false,
		suppressClick: false,
		angle: 0,
		tilt: 0,
		velocity: 0,
		sinceRelease: 0,
	})

	const scratch = useMemo(
		() => ({
			raycaster: new THREE.Raycaster(),
			ground: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
			cactus: new THREE.Sphere(new THREE.Vector3(), CACTUS_HIT_RADIUS),
			hit: new THREE.Vector3(),
		}),
		[],
	)

	// En pantallas anchas queda a la derecha; en móvil se acerca al centro.
	const halfWidth =
		6 * Math.tan(THREE.MathUtils.degToRad(22.5)) * (size.width / size.height)
	const cactusX = Math.min(halfWidth * 0.52, 4.2)

	// El canvas está detrás del contenido, por eso se escucha en todo el footer.
	useEffect(() => {
		const footer = gl.domElement.closest('footer')
		if (!footer) return
		const state = interaction.current
		const drag = { id: -1, x: 0, y: 0, startX: 0, startY: 0, time: 0 }

		const isOn = (event: Event, selector: string) =>
			event.target instanceof Element && event.target.closest(selector) !== null

		const updatePointer = (event: MouseEvent) => {
			const rect = gl.domElement.getBoundingClientRect()
			state.pointer.set(
				((event.clientX - rect.left) / rect.width) * 2 - 1,
				1 - ((event.clientY - rect.top) / rect.height) * 2,
			)
		}
		const hitsCactus = (event: MouseEvent) => {
			if (isOn(event, 'a')) return false
			updatePointer(event)
			scratch.raycaster.setFromCamera(state.pointer, camera)
			scratch.cactus.center.set(cactusX, CACTUS_Y, 0)
			return scratch.raycaster.ray.intersectsSphere(scratch.cactus)
		}
		const setHovered = (hovered: boolean) => {
			state.hovered = hovered
			const cursor = state.dragging ? 'grabbing' : 'grab'
			footer.style.cursor = hovered ? cursor : ''
		}

		const handleDown = (event: PointerEvent) => {
			if (!event.isPrimary || event.button !== 0) return
			state.suppressClick = false
			if (!hitsCactus(event)) return
			state.dragging = true
			state.velocity = 0
			drag.id = event.pointerId
			drag.x = drag.startX = event.clientX
			drag.y = drag.startY = event.clientY
			drag.time = event.timeStamp
			setHovered(true)
		}
		const handleDrag = (event: PointerEvent) => {
			if (!state.dragging || event.pointerId !== drag.id) return
			const turn = (event.clientX - drag.x) * DRAG_SPEED
			const elapsed = Math.max(event.timeStamp - drag.time, 1) / 1000
			state.angle += turn
			state.tilt = THREE.MathUtils.clamp(
				state.tilt + (event.clientY - drag.y) * DRAG_SPEED,
				-0.7,
				0.7,
			)
			state.velocity = THREE.MathUtils.clamp(turn / elapsed, -12, 12)
			drag.x = event.clientX
			drag.y = event.clientY
			drag.time = event.timeStamp
			if (
				Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5
			) {
				state.suppressClick = true
			}
			invalidate()
		}
		const handleRelease = (event: PointerEvent) => {
			if (!state.dragging || event.pointerId !== drag.id) return
			state.dragging = false
			state.sinceRelease = 0
			// Si se sostuvo quieto antes de soltar, no hay impulso.
			if (event.timeStamp - drag.time > 80) state.velocity = 0
			setHovered(event.pointerType === 'mouse' && hitsCactus(event))
		}
		const handleMove = (event: PointerEvent) => {
			if (state.dragging) return
			setHovered(event.pointerType === 'mouse' && hitsCactus(event))
			updatePointer(event)
			state.moved = true
		}
		const handleLeave = () => {
			if (!state.dragging) setHovered(false)
		}
		const handleClick = (event: MouseEvent) => {
			if (state.suppressClick || isOn(event, 'a')) return
			updatePointer(event)
			state.clicked = true
		}
		// Los clics repetidos en zonas vacías seleccionan el texto cercano: se evita
		// ahí, pero los textos en sí se pueden seguir seleccionando.
		const handleMouseDown = (event: MouseEvent) => {
			const isRepeatedOnEmpty = event.detail > 1 && !isOn(event, 'a, p, h2')
			if (isRepeatedOnEmpty || hitsCactus(event)) event.preventDefault()
		}

		footer.addEventListener('pointerdown', handleDown)
		footer.addEventListener('pointermove', handleMove, { passive: true })
		footer.addEventListener('pointerleave', handleLeave)
		footer.addEventListener('mousedown', handleMouseDown)
		footer.addEventListener('click', handleClick)
		window.addEventListener('pointermove', handleDrag, { passive: true })
		window.addEventListener('pointerup', handleRelease)
		window.addEventListener('pointercancel', handleRelease)
		return () => {
			footer.removeEventListener('pointerdown', handleDown)
			footer.removeEventListener('pointermove', handleMove)
			footer.removeEventListener('pointerleave', handleLeave)
			footer.removeEventListener('mousedown', handleMouseDown)
			footer.removeEventListener('click', handleClick)
			window.removeEventListener('pointermove', handleDrag)
			window.removeEventListener('pointerup', handleRelease)
			window.removeEventListener('pointercancel', handleRelease)
			state.dragging = false
			footer.style.cursor = ''
		}
	}, [gl, camera, cactusX, invalidate, scratch])

	useFrame((_, delta) => {
		const state = interaction.current
		const cactus = cactusRef.current

		// Sin animaciones, el cactus solo gira mientras se arrastra.
		if (reducedMotion) {
			cactus?.rotation.set(state.tilt, state.angle, 0)
			return
		}

		const dt = Math.min(delta, 0.05)
		const time = uniforms.uTime.value + dt
		uniforms.uTime.value = time

		const addRipple = (x: number, z: number, strength: number) => {
			uniforms.uRipples.value[state.nextRipple]?.set(x, z, time, strength)
			state.nextRipple = (state.nextRipple + 1) % MAX_RIPPLES
		}

		if (state.moved || state.clicked) {
			const { raycaster, ground, cactus: cactusSphere, hit } = scratch
			raycaster.setFromCamera(state.pointer, camera)
			cactusSphere.center.set(cactusX, CACTUS_Y, 0)
			const onCactus = raycaster.ray.intersectsSphere(cactusSphere)

			if (onCactus && state.clicked) {
				// Con tope, para que muchos clics seguidos no lo aceleren sin fin.
				state.spin = Math.min(state.spin + Math.PI * 4, Math.PI * 8)
				addRipple(cactusX, 0, 0.55)
			} else if (!onCactus && raycaster.ray.intersectPlane(ground, hit)) {
				if (state.clicked) {
					addRipple(hit.x, hit.z, 0.55)
				} else if (
					time - state.lastRippleAt > 0.22 &&
					hit.distanceTo(state.lastRipple) > 0.5
				) {
					addRipple(hit.x, hit.z, 0.13)
					state.lastRipple.copy(hit)
					state.lastRippleAt = time
				}
			}
			state.moved = false
			state.clicked = false
		}

		if (!cactus) return
		const { damp } = THREE.MathUtils
		state.spin = damp(state.spin, 0, 1.8, dt)

		if (!state.dragging) {
			state.sinceRelease += dt
			state.angle += state.velocity * dt
			state.velocity = damp(state.velocity, 0, 2.2, dt)
			// Tras el impulso vuelve a mirar al frente por el camino más corto.
			if (state.sinceRelease > 1.8) {
				const front = Math.round(state.angle / (Math.PI * 2)) * Math.PI * 2
				state.angle = damp(state.angle, front, 1.6, dt)
				state.tilt = damp(state.tilt, 0, 1.6, dt)
			}
		}

		// Se balancea de frente para que siempre se reconozca; al pulsarlo da dos vueltas.
		cactus.rotation.set(
			state.tilt,
			Math.sin(time * 0.5) * 0.55 - state.spin + state.angle,
			0.14 + Math.sin(time * 0.7) * 0.07,
		)
		cactus.position.y = CACTUS_Y + Math.sin(time * 0.9) * 0.09
		cactus.scale.setScalar(
			damp(cactus.scale.x, state.hovered ? 1.12 : 1, 8, dt),
		)
	})

	return (
		<>
			<points frustumCulled={false}>
				<bufferGeometry>
					<bufferAttribute
						attach="attributes-position"
						args={[surfacePositions, 3]}
					/>
				</bufferGeometry>
				<shaderMaterial
					args={[
						{
							uniforms,
							vertexShader: SURFACE_VERTEX,
							fragmentShader: DOT_FRAGMENT,
							transparent: true,
							depthWrite: false,
						},
					]}
				/>
			</points>

			<points frustumCulled={false}>
				<bufferGeometry>
					<bufferAttribute
						attach="attributes-position"
						args={[stars.positions, 3]}
					/>
					<bufferAttribute attach="attributes-aSeed" args={[stars.seeds, 1]} />
				</bufferGeometry>
				<shaderMaterial
					args={[
						{
							uniforms,
							vertexShader: STAR_VERTEX,
							fragmentShader: DOT_FRAGMENT,
							transparent: true,
							depthWrite: false,
						},
					]}
				/>
			</points>

			<group position-x={cactusX}>
				<group position-y={reducedMotion ? CACTUS_Y : 0}>
					<Cactus ref={cactusRef} />
				</group>
			</group>
		</>
	)
}
