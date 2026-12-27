import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/meta';

interface Props {
  lang?: Locale;
}

const labels: Record<Locale, { toDark: string; toLight: string }> = {
  es: { toDark: 'Cambiar a modo oscuro', toLight: 'Cambiar a modo claro' },
  en: { toDark: 'Switch to dark mode', toLight: 'Switch to light mode' },
};

export default function ThemeToggle({ lang = 'es' }: Props) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const nextDark = !dark;
    setDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
    localStorage.setItem('theme', nextDark ? 'dark' : 'light');
  };

  const text = dark ? labels[lang].toLight : labels[lang].toDark;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={text}
      aria-pressed={dark}
      title={text}
      className={cn(
        'fixed bottom-4 right-4 z-50 inline-flex size-10 items-center justify-center rounded-full',
        'border border-border bg-card text-foreground shadow-sm transition-colors',
        'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
