import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Locale } from '@/i18n/meta'
import { getTranslations } from '@/i18n/ui'
import { Button } from './ui/button'

interface Props {
	lang?: Locale
}

export default function ThemeToggle({ lang = 'es' }: Props) {
	const t = getTranslations(lang)
	const [dark, setDark] = useState(false)

	useEffect(() => {
		setDark(document.documentElement.classList.contains('dark'))
	}, [])

	const toggleTheme = () => {
		const nextDark = !dark
		setDark(nextDark)
		document.documentElement.classList.toggle('dark', nextDark)
		document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light'
		localStorage.setItem('theme', nextDark ? 'dark' : 'light')
	}

	const text = t(dark ? 'themeToggle.toLight' : 'themeToggle.toDark')
	return (
		<Button
			onClick={toggleTheme}
			aria-label={text}
			aria-pressed={dark}
			title={text}
			size="icon"
			variant="outline"
		>
			{dark ? <Sun /> : <Moon />}
		</Button>
	)
}
