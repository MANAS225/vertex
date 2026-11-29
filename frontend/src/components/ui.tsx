'use client';

import { forwardRef } from 'react';
import { motion } from 'framer-motion';

// ─── Button ──────────────────────────────────────────────────────────

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, children, className = '', disabled, ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center font-medium transition-all duration-200 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none';

    const variants = {
      primary:
        'bg-[var(--accent)] text-white hover:bg-[var(--accent-light)] active:scale-[0.98] shadow-sm',
      secondary:
        'bg-[var(--accent-pale)] text-[var(--accent)] hover:bg-[var(--accent-muted)] hover:text-white',
      ghost:
        'bg-transparent text-[var(--foreground)] hover:bg-[var(--card-border)]',
      danger:
        'bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400',
    };

    const sizes = {
      sm: 'text-sm px-4 py-1.5 gap-1.5',
      md: 'text-sm px-6 py-2.5 gap-2',
      lg: 'text-base px-8 py-3.5 gap-2.5',
    };

    return (
      <button
        ref={ref}
        className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg
            className="animate-spin -ml-1 h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

// ─── Card ────────────────────────────────────────────────────────────

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}

export function Card({ children, className = '', hover = false }: CardProps) {
  return (
    <div
      className={`bg-[var(--card-bg)] border border-[var(--card-border)] rounded-[var(--radius-md)] shadow-[var(--shadow-sm)] ${
        hover ? 'hover:shadow-[var(--shadow-md)] transition-shadow duration-200' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

// ─── Badge ───────────────────────────────────────────────────────────

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'warning';
  className?: string;
}

export function Badge({ children, variant = 'default', className = '' }: BadgeProps) {
  const variants = {
    default: 'bg-[var(--card-border)] text-[var(--text-secondary)]',
    accent: 'bg-[var(--accent-pale)] text-[var(--accent)]',
    warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  };

  return (
    <span
      className={`inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-full ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

// ─── AnimateIn ───────────────────────────────────────────────────────

interface AnimateInProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

export function AnimateIn({ children, className = '', delay = 0 }: AnimateInProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── ScrollReveal ────────────────────────────────────────────────────

export function ScrollReveal({ children, className = '', delay = 0 }: AnimateInProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── LevelMeter ──────────────────────────────────────────────────────

interface LevelMeterProps {
  level: number; // 0–1
  label: string;
  className?: string;
}

export function LevelMeter({ level, label, className = '' }: LevelMeterProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`} role="meter" aria-label={label} aria-valuenow={Math.round(level * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span className="text-xs text-[var(--text-secondary)] w-14 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-[var(--card-border)] rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-[var(--accent)] rounded-full"
          animate={{ width: `${Math.max(2, level * 100)}%` }}
          transition={{ duration: 0.1 }}
        />
      </div>
    </div>
  );
}

// ─── EmptyState ──────────────────────────────────────────────────────

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {icon && <div className="text-[var(--text-muted)] mb-4">{icon}</div>}
      <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-sm mb-6">{description}</p>
      {action}
    </div>
  );
}

// ─── ErrorBanner ─────────────────────────────────────────────────────

interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex items-center gap-3 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-[var(--radius-md)] text-sm text-red-700 dark:text-red-400"
      role="alert"
    >
      <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.072 16.5c-.77.833.192 2.5 1.732 2.5z" />
      </svg>
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-500 hover:text-red-700 p-1" aria-label="Dismiss error">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      )}
    </motion.div>
  );
}

// ─── BrowserBanner ───────────────────────────────────────────────────

export function BrowserBanner() {
  if (typeof window === 'undefined') return null;
  const isChromium = 'chrome' in window || navigator.userAgent.includes('Edg');
  if (isChromium) return null;

  return (
    <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-center text-sm text-amber-800 dark:text-amber-400" role="alert">
      Vertex works best in Chrome or Edge. Some audio features may not work in your browser.
    </div>
  );
}

// ─── ThemeToggle ─────────────────────────────────────────────────────

export { useTheme } from './theme-provider';
