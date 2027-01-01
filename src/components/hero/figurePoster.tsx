/** Versión estática de la figura 3D: núcleo icosaédrico y tres órbitas. */
export function FigurePoster({ isLoading = false }: { isLoading?: boolean }) {
	return (
		<svg
			viewBox="-50 -50 100 100"
			className={`size-[min(26svh,60vw)] text-sky-600 dark:text-sky-300 ${isLoading ? 'motion-safe:animate-pulse' : ''}`}
			fill="none"
			stroke="currentColor"
			strokeWidth={0.6}
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<g opacity={0.6}>
				<ellipse rx={36} ry={13} transform="rotate(-24)" />
				<ellipse rx={41} ry={16} transform="rotate(38)" />
				<ellipse rx={46} ry={19} transform="rotate(100)" />
			</g>
			<path
				d="M0-22 19-11V11L0 22-19 11V-11Z"
				fill="currentColor"
				fillOpacity={0.25}
			/>
			<path d="M0-13 11.3 6.5H-11.3ZM0-22V-13M19-11 0-13-19-11M19-11 11.3 6.5 19 11M-19-11-11.3 6.5-19 11M11.3 6.5 0 22-11.3 6.5" />
			<g fill="currentColor" stroke="none">
				<circle cx={33} cy={-14.6} r={2} />
				<circle cx={-32.3} cy={-25.2} r={2} />
				<circle cx={-8} cy={45.3} r={2} />
			</g>
		</svg>
	)
}
