import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface ScrollableBarProps {
  children: React.ReactNode;
  scrollStep?: number;
  scrollLeftLabel?: string;
  scrollRightLabel?: string;
  className?: string;
  innerClassName?: string;
}

/**
 * Horizontal scrollable HStack wrapper that automatically reveals compact
 * left/right chevron arrows whenever its content overflows horizontally.
 * Maps cleanly to a horizontal ScrollViewer with repeat arrow buttons on Windows.
 */
export function ScrollableBar({
  children,
  scrollStep = 140,
  scrollLeftLabel = 'Cuộn sang trái',
  scrollRightLabel = 'Cuộn sang phải',
  className = '',
  innerClassName = '',
}: ScrollableBarProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const overflowing = maxScroll > 1;
    setHasOverflow(overflowing);
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(overflowing && el.scrollLeft < maxScroll - 1);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    updateScrollState();
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(el);

    // Observe content child width changes too (e.g. button label changes)
    const firstChild = el.firstElementChild;
    if (firstChild) resizeObserver.observe(firstChild);

    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    return () => {
      resizeObserver.disconnect();
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, children]);

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * scrollStep, behavior: 'smooth' });
  };

  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      <div
        ref={scrollerRef}
        className="no-scrollbar w-full min-w-0 overflow-x-auto scroll-smooth"
      >
        <div
          className={`flex items-center ${
            hasOverflow ? 'w-max min-w-full' : 'w-full'
          } ${innerClassName}`}
        >
          {children}
        </div>
      </div>

      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label={scrollLeftLabel}
          className="absolute left-1 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-900/12 bg-white/95 text-slate-700 shadow-sm transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-white/18 dark:bg-slate-800/95 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label={scrollRightLabel}
          className="absolute right-1 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-900/12 bg-white/95 text-slate-700 shadow-sm transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-white/18 dark:bg-slate-800/95 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}
