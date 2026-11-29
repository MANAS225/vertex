'use client';

import { useEffect, useRef, useState, Suspense, lazy } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ScrollReveal, AnimateIn } from '@/components/ui';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAudioLevels } from '@/hooks/use-audio-levels';
import { useVisualQuality } from '@/hooks/use-visual-quality';
import { VoiceFlow } from '@/components/voice-flow';
import { LiveBackground } from '@/components/live-bg';

// Lazy-load 3D scene so first paint never waits for Three.js
const LandingScene = lazy(() => import('@/components/landing-scene'));

const STEPS = [
  {
    num: '01',
    title: 'Record',
    desc: 'Pick microphone, browser tab, or both. Hit record and start your meeting.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Live transcript',
    desc: 'See every word as it is spoken. Speaker labels, timestamps, all in real time.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Smart notes',
    desc: 'Get a summary, decisions, and action items with owners and due dates. Share with one click.',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
];

export function LandingClient() {
  const { quality, isTabHidden } = useVisualQuality('high');
  const [heroNear, setHeroNear] = useState(true);
  const heroRef = useRef<HTMLElement>(null);
  const levelsRef = useAudioLevels({
    demoMode: true,
    paused: isTabHidden || quality === 'off' || !heroNear,
  });

  const scrollRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroNear(entry.isIntersecting),
      { rootMargin: '120px 0px', threshold: 0 }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRef.current = Math.min(1, Math.max(0, window.scrollY / max));
    };
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  const show3DScene = quality === 'high' || quality === 'medium';

  return (
    <>
      <LiveBackground levelsRef={levelsRef} quality={quality} paused={isTabHidden} />

      {show3DScene && (
        <Suspense fallback={null}>
          <LandingScene
            levelsRef={levelsRef}
            scrollRef={scrollRef}
            mouseRef={mouseRef}
            quality={quality}
            active={!isTabHidden}
          />
        </Suspense>
      )}

      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-[var(--background)]/80 backdrop-blur-lg border-b border-[var(--card-border)]">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
            <span className="text-[var(--accent)] text-xl" aria-hidden="true">◉</span>
            Vertex
          </span>
          <div className="flex items-center gap-2">
            <Link
              href="/app"
              className="text-sm bg-[var(--accent)] text-white px-4 py-1.5 rounded-full hover:bg-[var(--accent-light)] transition-colors active:scale-[0.98]"
            >
              Start recording
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section ref={heroRef} className="relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-32">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <AnimateIn>
              <div>
                <h1
                  className="text-4xl md:text-5xl lg:text-6xl leading-tight tracking-tight mb-6"
                  style={{ fontFamily: 'var(--font-dm-serif)' }}
                >
                  Open a tab.{' '}
                  <span className="text-gradient">Start talking.</span>
                </h1>
                <p className="text-lg text-[var(--text-secondary)] mb-8 max-w-lg leading-relaxed">
                  Vertex records your browser calls, shows a live transcript, and writes shareable meeting notes when you hang up.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href="/app"
                    className="inline-flex items-center gap-2 bg-[var(--accent)] text-white px-8 py-3.5 rounded-full text-base font-medium hover:bg-[var(--accent-light)] transition-all active:scale-[0.98] shadow-sm"
                  >
                    <span className="w-3 h-3 rounded-full bg-red-400 animate-pulse" aria-hidden="true" />
                    Start recording
                  </Link>
                  <span className="text-sm text-[var(--text-muted)]">
                    No install · No meeting bot · Free
                  </span>
                </div>
              </div>
            </AnimateIn>

            {/* Hero VoiceFlow demo card */}
            <AnimateIn delay={0.15}>
              <div className="bg-[var(--card-bg)]/80 backdrop-blur-md border border-[var(--card-border)] rounded-[var(--radius-lg)] p-6 shadow-[var(--shadow-lg)]">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-3">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#3A7A52]" /> You
                    <span className="w-2 h-2 rounded-full bg-[#E07A47] ml-2" /> Remote
                  </span>
                  <span>Live voice flow</span>
                </div>
                <VoiceFlow
                  levelsRef={levelsRef}
                  quality={quality}
                  variant="hero"
                  paused={isTabHidden || !heroNear}
                  className="w-full h-44 rounded-xl bg-[var(--background)]/60"
                />
              </div>
            </AnimateIn>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <h2
              className="text-3xl md:text-4xl text-center mb-16"
              style={{ fontFamily: 'var(--font-dm-serif)' }}
            >
              How it works
            </h2>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map((step, i) => (
              <ScrollReveal key={step.num} delay={i * 0.1}>
                <div className="bg-[var(--card-bg)]/85 backdrop-blur-sm border border-[var(--card-border)] rounded-[var(--radius-lg)] p-8 shadow-[var(--shadow-sm)] h-full hover:shadow-[var(--shadow-md)] transition-shadow">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--accent-pale)] flex items-center justify-center text-[var(--accent)] mb-6">
                    {step.icon}
                  </div>
                  <div className="text-xs font-medium text-[var(--accent)] mb-2">{step.num}</div>
                  <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Product preview */}
      <section className="py-20 md:py-28 bg-[var(--card-bg)]/70 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6">
          <ScrollReveal>
            <div className="bg-[var(--background)]/90 border border-[var(--card-border)] rounded-[var(--radius-lg)] overflow-hidden shadow-[var(--shadow-lg)]">
              <div className="flex items-center gap-2 px-4 py-3 bg-[var(--card-bg)] border-b border-[var(--card-border)]">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400/60" />
                  <div className="w-3 h-3 rounded-full bg-amber-400/60" />
                  <div className="w-3 h-3 rounded-full bg-green-400/60" />
                </div>
                <div className="flex-1 ml-3 bg-[var(--card-border)] rounded-md px-3 py-1 text-xs text-[var(--text-muted)] max-w-xs">
                  vertex.app/app
                </div>
              </div>
              <div className="p-8 md:p-12">
                <div className="flex items-center gap-4 mb-6">
                  <div className="text-2xl font-mono tracking-wider tabular-nums">04:32</div>
                  <div className="flex-1 h-2 bg-[var(--card-border)] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[var(--accent)] rounded-full"
                      animate={quality === 'off' ? undefined : { width: ['20%', '60%', '30%', '45%', '20%'] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                  <div className="px-3 py-1.5 bg-red-500/10 text-red-600 dark:text-red-400 rounded-full text-xs font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    Recording
                  </div>
                </div>
                <div className="space-y-3">
                  {[
                    { speaker: 'You', text: 'What if we push onboarding to three weeks?', time: '2:14' },
                    { speaker: 'Remote', text: 'Settings page is low-impact anyway, I am fine deprioritizing it.', time: '2:28' },
                    { speaker: 'You', text: 'Good. Second thing: the API rate limiting.', time: '2:41' },
                  ].map((line, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.2 + i * 0.12 }}
                      className="flex gap-3 text-sm"
                    >
                      <span className="text-xs text-[var(--text-muted)] w-8 mt-0.5 tabular-nums">{line.time}</span>
                      <span className="text-xs font-medium text-[var(--accent)] w-14 mt-0.5">{line.speaker}</span>
                      <span className="text-[var(--foreground)]">{line.text}</span>
                    </motion.div>
                  ))}
                  <motion.div
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.6 }}
                    className="flex gap-3 text-sm"
                  >
                    <span className="text-xs text-[var(--text-muted)] w-8 mt-0.5 tabular-nums">2:55</span>
                    <span className="text-xs font-medium text-[var(--accent)] w-14 mt-0.5">Remote</span>
                    <span className="text-[var(--text-muted)] italic">Backend team has the token bucket impl...</span>
                  </motion.div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Privacy line */}
      <section className="py-20 md:py-28">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-[var(--accent-pale)] rounded-full mb-6">
              <svg className="w-5 h-5 text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span className="text-sm font-medium text-[var(--accent)]">Privacy first</span>
            </div>
            <h2
              className="text-3xl md:text-4xl mb-4"
              style={{ fontFamily: 'var(--font-dm-serif)' }}
            >
              No install. No meeting bot.
            </h2>
            <p className="text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl mx-auto">
              Vertex runs entirely in your browser. Your audio is processed in real time and never stored on our servers. No bots joining your calls, no extensions to install, no data leaving your machine.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 md:py-28 bg-[var(--card-bg)]/70">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <h2
              className="text-3xl md:text-4xl mb-6"
              style={{ fontFamily: 'var(--font-dm-serif)' }}
            >
              Ready to try?
            </h2>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 bg-[var(--accent)] text-white px-8 py-3.5 rounded-full text-base font-medium hover:bg-[var(--accent-light)] transition-all active:scale-[0.98] shadow-sm"
            >
              Start your first recording
            </Link>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
