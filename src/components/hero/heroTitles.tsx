import { useEffect, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations, type TranslationKey } from '@/i18n/ui'

interface Props {
	lang: Locale
}

const TITLE_KEYS = [
	'hero.title1',
	'hero.title2',
	'hero.title3',
	'hero.title4',
] as const satisfies readonly TranslationKey[]

const SLIDE_INTERVAL_MS = 3000

function getGreetingKey(hour: number): TranslationKey {
	if (hour >= 6 && hour < 12) return 'hero.greetings1'
	if (hour >= 12 && hour < 19) return 'hero.greetings2'
	return 'hero.greetings3'
}

function getTitleText(
	t: ReturnType<typeof getTranslations>,
	index: number,
	greetingKey: TranslationKey | null,
): string {
	return index === 0 && greetingKey
		? `${t('hero.title1').trimEnd()} ${t(greetingKey)}`
		: t(TITLE_KEYS[index])
}

export function HeroTitles({ lang }: Props) {
	const t = getTranslations(lang)
	const [step, setStep] = useState(0)
	const [greetingKey, setGreetingKey] = useState<TranslationKey | null>(null)

	const activeIndex = step % TITLE_KEYS.length
	const previousIndex = step === 0 ? null : (step - 1) % TITLE_KEYS.length
	const activeText = getTitleText(t, activeIndex, greetingKey)

	useEffect(() => {
		setGreetingKey(getGreetingKey(new Date().getHours()))

		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return
		}

		const interval = setInterval(() => {
			setStep((current) => current + 1)
		}, SLIDE_INTERVAL_MS)

		return () => clearInterval(interval)
	}, [])

	const slideClass =
		'col-start-1 row-start-1 text-2xl font-bold motion-reduce:animate-none sm:text-3xl md:text-4xl lg:text-5xl'

	return (
		<div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 px-4 text-center">
			<div className="mx-auto mb-1.5 grid place-items-center">
				<p className="sr-only" aria-live="polite">
					{activeText}
				</p>

				{previousIndex !== null && (
					<p
						key={`exit-${step}`}
						aria-hidden="true"
						className={`${slideClass} pointer-events-none animate-out fade-out slide-out-to-bottom-8 duration-500 fill-mode-forwards`}
					>
						{getTitleText(t, previousIndex, greetingKey)}
					</p>
				)}

				<p
					key={`enter-${step}`}
					aria-hidden="true"
					className={`${slideClass} ${
						step === 0
							? ''
							: 'animate-in fade-in slide-in-from-bottom-8 delay-500 duration-500 fill-mode-both'
					}`}
				>
					{activeText}
				</p>
			</div>

			<p className="text-sm sm:text-base">Bryan David Álvarez Galvis</p>
		</div>
	)
}
