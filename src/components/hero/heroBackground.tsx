import { Canvas } from '@react-three/fiber'

const CAMERA_CONFIG = { position: [0, 0, 10], fov: 45 }
export function HeroBackground() {
	return (
		<figure className="cursor-grab w-full h-full">
			<Canvas camera={CAMERA_CONFIG}></Canvas>
		</figure>
	)
}
