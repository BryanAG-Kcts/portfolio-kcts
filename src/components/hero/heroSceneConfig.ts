import type { TranslationKey } from '@/i18n/ui'

export const CAMERA_POSITION: [number, number, number] = [0, 0, 10]
export const CAMERA_Z = CAMERA_POSITION[2]
export const CAMERA_FOV = 45

export const MIN_ZOOM = 0.8
export const MAX_ZOOM = 1.5
export const DEFAULT_ZOOM = 1
export const ZOOM_STEP = 0.12

export const INITIAL_ROT_X = 0.34
export const INITIAL_ROT_Y = -0.46

export interface ScenePalette {
	id: string
	nameKey: TranslationKey
	core: string
	secondary: string
	accent: string
	ring: string
	lightRing: string
}

export const SCENE_PALETTES: readonly ScenePalette[] = [
	{
		id: 'nebula',
		nameKey: 'hero.paletteNebula',
		core: '#38bdf8',
		secondary: '#818cf8',
		accent: '#e879f9',
		ring: '#67e8f9',
		lightRing: '#0284c7',
	},
	{
		id: 'solar',
		nameKey: 'hero.paletteSolar',
		core: '#fb923c',
		secondary: '#f43f5e',
		accent: '#fbbf24',
		ring: '#fdba74',
		lightRing: '#ea580c',
	},
	{
		id: 'aurora',
		nameKey: 'hero.paletteAurora',
		core: '#34d399',
		secondary: '#2dd4bf',
		accent: '#a3e635',
		ring: '#6ee7b7',
		lightRing: '#059669',
	},
	{
		id: 'orbit',
		nameKey: 'hero.paletteOrbit',
		core: '#a78bfa',
		secondary: '#f472b6',
		accent: '#38bdf8',
		ring: '#c4b5fd',
		lightRing: '#7c3aed',
	},
]

export interface PointerState {
	x: number
	y: number
	active: boolean
	pointerType: string
}

export type GestureMode = 'idle' | 'pending' | 'rotate' | 'pinch'

export interface TrackedPointer {
	x: number
	y: number
}

export interface GestureState {
	pointers: Map<number, TrackedPointer>
	mode: GestureMode
	startX: number
	startY: number
	lastX: number
	lastY: number
	lastMoveTime: number
	movedDistance: number
	pinchDistance: number
	targetRotX: number
	targetRotY: number
	velocityX: number
	velocityY: number
	inertiaX: number
	inertiaY: number
	lastInteractionAt: number
	suppressClick: boolean
}

export function createGestureState(): GestureState {
	return {
		pointers: new Map(),
		mode: 'idle',
		startX: 0,
		startY: 0,
		lastX: 0,
		lastY: 0,
		lastMoveTime: 0,
		movedDistance: 0,
		pinchDistance: 0,
		targetRotX: INITIAL_ROT_X,
		targetRotY: INITIAL_ROT_Y,
		velocityX: 0,
		velocityY: 0,
		inertiaX: 0,
		inertiaY: 0,
		lastInteractionAt: 0,
		suppressClick: false,
	}
}

export interface RotationNudge {
	id: number
	x: number
	y: number
}

export function clampZoom(value: number): number {
	return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

export function getPointerDistance(
	a: TrackedPointer,
	b: TrackedPointer,
): number {
	return Math.hypot(a.x - b.x, a.y - b.y)
}
