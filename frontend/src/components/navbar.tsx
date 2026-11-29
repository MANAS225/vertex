'use client';

import Link from 'next/link';
import { ThemeToggle } from '@/components/theme-toggle';

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 bg-[var(--background)]/80 backdrop-blur-lg border-b border-[var(--card-border)]">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
          <span className="text-[var(--accent)] text-xl" aria-hidden="true">◉</span>
          <span>Vertex</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/meetings"
            className="text-sm text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors px-3 py-1.5 rounded-full hover:bg-[var(--card-border)]"
          >
            Meetings
          </Link>
          <Link
            href="/app"
            className="text-sm bg-[var(--accent)] text-white px-4 py-1.5 rounded-full hover:bg-[var(--accent-light)] transition-colors"
          >
            New recording
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
}
