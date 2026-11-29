'use client';

import { useTheme } from '@/components/theme-provider';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  const cycle = () => {
    const order: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system'];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]);
  };

  const icon = theme === 'dark' ? '🌙' : theme === 'light' ? '☀️' : '💻';
  const label = `Theme: ${theme}`;

  return (
    <button
      onClick={cycle}
      className="p-2 rounded-full hover:bg-[var(--card-border)] transition-colors text-sm"
      aria-label={label}
      title={label}
    >
      {icon}
    </button>
  );
}
