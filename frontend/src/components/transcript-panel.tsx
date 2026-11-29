'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { motion } from 'framer-motion';
import type { TranscriptLine } from '@/lib/types';

interface TranscriptPanelProps {
  lines: TranscriptLine[];
  partialLine?: { speaker: string; text: string; ts: number } | null;
  highlights?: number[];
  isLive?: boolean;
  onLineClick?: (line: TranscriptLine) => void;
  focusedLineId?: string | null;
}

function formatTimestamp(ts: number): string {
  const m = Math.floor(ts / 60);
  const s = Math.floor(ts % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TranscriptPanel({
  lines,
  partialLine,
  highlights = [],
  isLive = false,
  onLineClick,
  focusedLineId,
}: TranscriptPanelProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [isAutoScroll, setIsAutoScroll] = useState(true);
  const prevLineCount = useRef(lines.length);

  const allItems = [
    ...lines,
    ...(partialLine
      ? [
          {
            id: '__partial__',
            speaker: partialLine.speaker,
            text: partialLine.text,
            ts: partialLine.ts,
            isFinal: false,
          },
        ]
      : []),
  ];

  const virtualizer = useVirtualizer({
    count: allItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 10,
  });

  // Auto-scroll when new lines arrive
  useEffect(() => {
    if (isAutoScroll && lines.length > prevLineCount.current) {
      virtualizer.scrollToIndex(allItems.length - 1, { align: 'end', behavior: 'smooth' });
    }
    prevLineCount.current = lines.length;
  }, [lines.length, allItems.length, isAutoScroll, virtualizer]);

  // Detect user scroll
  const handleScroll = useCallback(() => {
    const el = parentRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    setIsAutoScroll(atBottom);
  }, []);

  const jumpToLive = useCallback(() => {
    virtualizer.scrollToIndex(allItems.length - 1, { align: 'end', behavior: 'smooth' });
    setIsAutoScroll(true);
  }, [virtualizer, allItems.length]);

  const isHighlighted = (ts: number) =>
    highlights.some((h) => Math.abs(h - ts) < 2);

  return (
    <div className="relative">
      <div
        ref={parentRef}
        onScroll={handleScroll}
        className="h-[400px] overflow-auto"
        role="log"
        aria-label="Transcript"
        aria-live={isLive ? 'polite' : undefined}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const item = allItems[virtualRow.index];
            const highlighted = isHighlighted(item.ts);
            const focused = item.id === focusedLineId;

            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <button
                  className={`w-full text-left px-4 py-2.5 flex gap-3 transition-opacity duration-200 group ${
                    focused
                      ? 'bg-[var(--accent-pale)] border-l-2 border-[var(--accent)]'
                      : highlighted
                      ? 'bg-amber-50/60 dark:bg-amber-900/10 border-l-2 border-amber-400'
                      : 'hover:bg-[var(--card-border)]/40 border-l-2 border-transparent'
                  } ${onLineClick ? 'cursor-pointer' : 'cursor-default'}`}
                  onClick={() => onLineClick?.(item)}
                  tabIndex={onLineClick ? 0 : -1}
                  aria-label={`${item.speaker} at ${formatTimestamp(item.ts)}: ${item.text}`}
                >
                  {highlighted && (
                    <span className="text-amber-500 mt-0.5 shrink-0" aria-label="Highlighted">★</span>
                  )}
                  <span className="text-xs text-[var(--text-muted)] mt-0.5 shrink-0 w-10 tabular-nums">
                    {formatTimestamp(item.ts)}
                  </span>
                  <span className="text-xs font-medium text-[var(--accent)] shrink-0 w-16 mt-0.5 truncate">
                    {item.speaker}
                  </span>
                  <span
                    className={`text-sm flex-1 ${
                      item.isFinal
                        ? 'text-[var(--foreground)]'
                        : 'text-[var(--text-muted)] italic'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Jump to live button */}
      {isLive && !isAutoScroll && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="absolute bottom-4 left-1/2 -translate-x-1/2"
        >
          <button
            onClick={jumpToLive}
            className="bg-[var(--accent)] text-white text-xs px-4 py-2 rounded-full shadow-lg hover:bg-[var(--accent-light)] transition-colors flex items-center gap-1.5"
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
            Jump to live
          </button>
        </motion.div>
      )}
    </div>
  );
}
