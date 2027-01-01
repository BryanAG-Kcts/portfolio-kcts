import type { Ref } from 'react'
import type { Group } from 'three'

const ARMS = [
	{ id: 'left', side: -1, y: -0.02, height: 0.2 },
	{ id: 'right', side: 1, y: 0.14, height: 0.15 },
]

/** Cactus de pocos polígonos sobre una pequeña roca. */
export function Cactus({ ref }: { ref?: Ref<Group> }) {
	const green = <meshStandardMaterial color="#4d9a68" flatShading />

	return (
		<group ref={ref}>
			<mesh>
				<capsuleGeometry args={[0.15, 0.62, 3, 8]} />
				{green}
			</mesh>

			{ARMS.map(({ id, side, y, height }) => (
				<group key={id} position={[side * 0.2, y, 0]}>
					<mesh rotation={[0, 0, Math.PI / 2]}>
						<capsuleGeometry args={[0.07, 0.16, 2, 7]} />
						{green}
					</mesh>
					<mesh position={[side * 0.1, height / 2 + 0.02, 0]}>
						<capsuleGeometry args={[0.075, height, 2, 7]} />
						{green}
					</mesh>
				</group>
			))}

			<mesh position={[0.03, 0.48, 0.03]}>
				<icosahedronGeometry args={[0.07, 0]} />
				<meshStandardMaterial color="#f472b6" flatShading />
			</mesh>

			<mesh position={[0, -0.47, 0]} scale={[1, 0.5, 1]}>
				<icosahedronGeometry args={[0.34, 0]} />
				<meshStandardMaterial color="#8a8580" flatShading />
			</mesh>
		</group>
	)
}
