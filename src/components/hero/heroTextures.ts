import * as THREE from 'three'

type GradientStop = readonly [offset: number, color: string]

export function createRadialTexture(
	size: number,
	stops: readonly GradientStop[],
): THREE.CanvasTexture {
	const canvas = document.createElement('canvas')
	canvas.width = size
	canvas.height = size

	const context = canvas.getContext('2d')
	if (context) {
		const half = size / 2
		const gradient = context.createRadialGradient(
			half,
			half,
			0,
			half,
			half,
			half,
		)
		for (const [offset, color] of stops) {
			gradient.addColorStop(offset, color)
		}
		context.fillStyle = gradient
		context.fillRect(0, 0, size, size)
	}

	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.needsUpdate = true
	return texture
}

export function createStarTexture(): THREE.CanvasTexture {
	return createRadialTexture(64, [
		[0, 'rgba(255, 255, 255, 1)'],
		[0.24, 'rgba(255, 255, 255, 0.98)'],
		[0.45, 'rgba(255, 255, 255, 0.45)'],
		[0.72, 'rgba(255, 255, 255, 0.12)'],
		[1, 'rgba(255, 255, 255, 0)'],
	])
}

export function createHaloTexture(): THREE.CanvasTexture {
	return createRadialTexture(128, [
		[0, 'rgba(255, 255, 255, 0.85)'],
		[0.22, 'rgba(255, 255, 255, 0.48)'],
		[0.52, 'rgba(255, 255, 255, 0.14)'],
		[1, 'rgba(255, 255, 255, 0)'],
	])
}
