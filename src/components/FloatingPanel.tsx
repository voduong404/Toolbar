import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChevronUp } from 'lucide-react';
import { VStack } from './StackPrimitives';

export interface EdgeFlags {
  left: boolean;
  right: boolean;
  top: boolean;
  bottom: boolean;
}

export interface PanelPosition {
  x: number;
  y: number;
}

export interface PanelStatus {
  x: number;
  y: number;
  width: number;
  height: number;
  isDragging: boolean;
  clampedEdges: EdgeFlags;
  tooltipSide: 'left' | 'right';
}

const EMPTY_EDGES: EdgeFlags = {
  left: false,
  right: false,
  top: false,
  bottom: false,
};

/**
 * Movement distance (px) before a press anywhere on the panel becomes a drag.
 * - Press + release (< 5px): normal click on the button underneath.
 * - Press + move (>= 5px) OR Alt/Super + drag (0px): drags whole panel smoothly
 *   without triggering or affecting any inner button.
 */
const DRAG_THRESHOLD_PX = 5;

function clampToViewport(
  x: number,
  y: number,
  panelW: number,
  panelH: number,
  edgeMargin: number
): { x: number; y: number; edges: EdgeFlags } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const minX = edgeMargin;
  const maxX = Math.max(edgeMargin, vw - panelW - edgeMargin);
  const minY = edgeMargin;
  const maxY = Math.max(edgeMargin, vh - panelH - edgeMargin);

  const clampedX = Math.min(Math.max(x, minX), maxX);
  const clampedY = Math.min(Math.max(y, minY), maxY);

  return {
    x: Math.round(clampedX),
    y: Math.round(clampedY),
    edges: {
      left: x <= minX,
      right: x >= maxX,
      top: y <= minY,
      bottom: y >= maxY,
    },
  };
}

function readStoredPosition(storageKey?: string): PanelPosition | null {
  if (!storageKey) return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PanelPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeStoredPosition(storageKey: string | undefined, pos: PanelPosition) {
  if (!storageKey) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(pos));
  } catch {
    // Ignore storage errors
  }
}

export interface FloatingPanelProps {
  children: React.ReactNode;
  defaultPosition?: PanelPosition;
  edgeMargin?: number;
  storageKey?: string;
  resetSignal?: number;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onHeaderTooltipChange?: (tooltip: { label: string; top: number; left?: number; right?: number } | null) => void;
  isReorderingRef?: React.MutableRefObject<boolean>;
  ariaLabel?: string;
  collapseTooltip?: string;
  expandTooltip?: string;
  collapseAriaLabel?: string;
  expandAriaLabel?: string;
  collapsedStatusDot?: 'none' | 'recording' | 'paused';
  className?: string;
  onStatusChange?: (status: PanelStatus) => void;
}

interface ActiveGesture {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPanelX: number;
  startPanelY: number;
  panelW: number;
  panelH: number;
  active: boolean;
  captured: boolean;
}

/**
 * Vertical pill floating toolbar styled like macOS NSPanel,
 * composed with VStack + plain state for straightforward Windows porting.
 *
 * Uses direct GPU transform updates + rAF-batched status updates + real pointer
 * capture once drag activates so dragging from anywhere (even directly on top
 * of buttons) stays silky-smooth with zero stutter or unintended clicks.
 */
export function FloatingPanel({
  children,
  defaultPosition = { x: 28, y: 96 },
  edgeMargin = 12,
  storageKey,
  resetSignal = 0,
  isCollapsed = false,
  onToggleCollapse,
  onHeaderTooltipChange,
  isReorderingRef,
  ariaLabel = 'Thanh công cụ nổi',
  collapseTooltip = 'Thu gọn',
  expandTooltip = 'Mở rộng',
  collapseAriaLabel = 'Thu gọn thanh công cụ',
  expandAriaLabel = 'Mở rộng thanh công cụ',
  collapsedStatusDot = 'none',
  className = '',
  onStatusChange,
}: FloatingPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);
  const suppressClickRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const pendingStatusRef = useRef<PanelStatus | null>(null);
  const isInitialResetRef = useRef(true);

  const initialPosRef = useRef<PanelPosition>(
    readStoredPosition(storageKey) ?? defaultPosition
  );
  const positionRef = useRef<PanelPosition>(initialPosRef.current);
  const [isDragging, setIsDragging] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const applyTransform = useCallback((x: number, y: number) => {
    const el = panelRef.current;
    if (el) {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }, []);

  const scheduleStatus = useCallback(
    (status: PanelStatus, immediate = false) => {
      if (!onStatusChange) return;
      if (immediate) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        pendingStatusRef.current = null;
        onStatusChange(status);
        return;
      }
      pendingStatusRef.current = status;
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingStatusRef.current) {
            const next = pendingStatusRef.current;
            pendingStatusRef.current = null;
            onStatusChange(next);
          }
        });
      }
    },
    [onStatusChange]
  );

  const buildStatus = (
    x: number,
    y: number,
    width: number,
    height: number,
    dragging: boolean,
    edges: EdgeFlags
  ): PanelStatus => ({
    x,
    y,
    width: Math.round(width),
    height: Math.round(height),
    isDragging: dragging,
    clampedEdges: edges,
    tooltipSide: x + width / 2 > window.innerWidth * 0.55 ? 'left' : 'right',
  });

  const reClamp = useCallback(
    (candidateX: number, candidateY: number, persist = false) => {
      const el = panelRef.current;
      if (!el) return;
      const scroller = scrollRef.current;
      if (scroller) {
        const overflow = scroller.scrollHeight > scroller.clientHeight + 1;
        setIsOverflowing((prev) => (prev === overflow ? prev : overflow));
      } else {
        setIsOverflowing(false);
      }
      const rect = el.getBoundingClientRect();
      const { x, y } = clampToViewport(
        candidateX,
        candidateY,
        rect.width,
        rect.height,
        edgeMargin
      );
      positionRef.current = { x, y };
      applyTransform(x, y);
      if (persist) {
        writeStoredPosition(storageKey, { x, y });
      }
      scheduleStatus(buildStatus(x, y, rect.width, rect.height, false, EMPTY_EDGES), true);
    },
    [applyTransform, edgeMargin, scheduleStatus, storageKey]
  );

  // Initial position & clamp before first paint
  useLayoutEffect(() => {
    reClamp(positionRef.current.x, positionRef.current.y, false);
  }, [reClamp]);

  // Reset position when resetSignal increments
  useEffect(() => {
    if (isInitialResetRef.current) {
      isInitialResetRef.current = false;
      return;
    }
    reClamp(defaultPosition.x, defaultPosition.y, true);
  }, [resetSignal, defaultPosition.x, defaultPosition.y, reClamp]);

  // Auto re-clamp on panel content resize or viewport resize (skipped while dragging)
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    const handleViewportResize = () => {
      if (gestureRef.current?.active) return;
      reClamp(positionRef.current.x, positionRef.current.y, true);
    };

    const resizeObserver = new ResizeObserver(() => {
      if (gestureRef.current?.active) return;
      reClamp(positionRef.current.x, positionRef.current.y, false);
    });

    resizeObserver.observe(el);
    window.addEventListener('resize', handleViewportResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleViewportResize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [reClamp]);

  const tryCapture = (pointerId: number) => {
    const el = panelRef.current;
    if (!el) return false;
    try {
      el.setPointerCapture(pointerId);
      return true;
    } catch {
      return false;
    }
  };

  const tryRelease = (pointerId: number) => {
    const el = panelRef.current;
    if (!el) return;
    try {
      if (el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore if already released
    }
  };

  const activateDrag = useCallback((gesture: ActiveGesture) => {
    if (gesture.active) return;
    gesture.active = true;
    gesture.captured = tryCapture(gesture.pointerId);
    setIsDragging(true);
    document.body.style.userSelect = 'none';
  }, []);

  const finishGesture = useCallback(
    (pointerId: number) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== pointerId) return;

      gestureRef.current = null;
      if (gesture.captured) {
        tryRelease(pointerId);
      }

      if (gesture.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);

        setIsDragging(false);
        document.body.style.userSelect = '';

        writeStoredPosition(storageKey, positionRef.current);
        scheduleStatus(
          buildStatus(
            positionRef.current.x,
            positionRef.current.y,
            gesture.panelW,
            gesture.panelH,
            false,
            EMPTY_EDGES
          ),
          true
        );
      }
    },
    [scheduleStatus, storageKey]
  );

  // Document-level move/up listeners ensure smooth tracking even outside panel bounds
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || e.pointerId !== gesture.pointerId) return;

      // Hold-to-reorder owns this gesture; abort panel dragging synchronously
      if (isReorderingRef?.current) {
        gestureRef.current = null;
        return;
      }

      const dx = e.clientX - gesture.startClientX;
      const dy = e.clientY - gesture.startClientY;

      if (!gesture.active) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        activateDrag(gesture);
      }

      e.preventDefault();

      const { x, y, edges } = clampToViewport(
        gesture.startPanelX + dx,
        gesture.startPanelY + dy,
        gesture.panelW,
        gesture.panelH,
        edgeMargin
      );

      positionRef.current = { x, y };
      applyTransform(x, y);
      scheduleStatus(
        buildStatus(x, y, gesture.panelW, gesture.panelH, true, edges)
      );
    };

    const handleUp = (e: PointerEvent) => {
      finishGesture(e.pointerId);
    };

    document.addEventListener('pointermove', handleMove, { passive: false });
    document.addEventListener('pointerup', handleUp);
    document.addEventListener('pointercancel', handleUp);

    return () => {
      document.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerup', handleUp);
      document.removeEventListener('pointercancel', handleUp);
      document.body.style.userSelect = '';
    };
  }, [activateDrag, applyTransform, edgeMargin, finishGesture, isReorderingRef, scheduleStatus]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isReorderingRef?.current) return;

    const el = panelRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const instantDrag = e.altKey || e.metaKey;
    suppressClickRef.current = false;

    const gesture: ActiveGesture = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanelX: positionRef.current.x,
      startPanelY: positionRef.current.y,
      panelW: rect.width,
      panelH: rect.height,
      active: false,
      captured: false,
    };
    gestureRef.current = gesture;

    if (instantDrag) {
      e.preventDefault();
      activateDrag(gesture);
      const { x, y, edges } = clampToViewport(
        positionRef.current.x,
        positionRef.current.y,
        rect.width,
        rect.height,
        edgeMargin
      );
      scheduleStatus(buildStatus(x, y, rect.width, rect.height, true, edges), true);
    }
  };

  // Swallow trailing click in capture phase right after a drag so buttons never misfire
  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 48 : 16;
    let dx = 0;
    let dy = 0;

    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else if (e.key === 'Home') {
      e.preventDefault();
      reClamp(defaultPosition.x, defaultPosition.y, true);
      return;
    } else return;

    e.preventDefault();
    reClamp(positionRef.current.x + dx, positionRef.current.y + dy, true);
  };

  const showToggleTooltip = (e: React.SyntheticEvent<HTMLButtonElement>) => {
    if (isDragging || !onHeaderTooltipChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const top = rect.top + rect.height / 2;
    const label = isCollapsed ? expandTooltip : collapseTooltip;
    const isRightSide = rect.left + rect.width / 2 > window.innerWidth * 0.55;
    if (isRightSide) {
      onHeaderTooltipChange({ label, top, right: window.innerWidth - rect.left + 16 });
    } else {
      onHeaderTooltipChange({ label, top, left: rect.right + 16 });
    }
  };

  const hideToggleTooltip = () => onHeaderTooltipChange?.(null);

  return (
    <VStack
      ref={panelRef}
      role="toolbar"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      data-dragging={isDragging ? 'true' : 'false'}
      data-collapsed={isCollapsed ? 'true' : 'false'}
      padding={isCollapsed ? 0 : 8}
      spacing={0}
      align="center"
      justify={isCollapsed ? 'center' : 'start'}
      draggable={false}
      onDragStart={handleDragStart}
      onPointerDown={handlePointerDown}
      onClickCapture={handleClickCapture}
      style={{
        transform: `translate3d(${positionRef.current.x}px, ${positionRef.current.y}px, 0)`,
        maxHeight: `calc(100dvh - ${edgeMargin * 2}px)`,
        borderRadius: isCollapsed ? '50%' : '30px',
        willChange: 'transform',
      }}
      className={`nspanel-surface fixed left-0 top-0 z-40 w-[60px] min-w-[60px] touch-none select-none ${
        isCollapsed ? 'h-[60px] min-h-[60px] aspect-square overflow-hidden' : ''
      } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} ${className}`}
    >
      {/* Top circular button: exact center (x+30, y+30) stays locked in both states */}
      {onToggleCollapse && (
        <button
          type="button"
          draggable={false}
          aria-label={isCollapsed ? expandAriaLabel : collapseAriaLabel}
          aria-expanded={!isCollapsed}
          onClick={onToggleCollapse}
          onKeyDown={handleHandleKeyDown}
          onDragStart={(e) => e.preventDefault()}
          onPointerEnter={showToggleTooltip}
          onPointerLeave={hideToggleTooltip}
          onFocus={showToggleTooltip}
          onBlur={hideToggleTooltip}
          onPointerDown={hideToggleTooltip}
          className={`relative flex shrink-0 touch-none select-none items-center justify-center rounded-full outline-none transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:ring-2 focus-visible:ring-sky-500 ${
            isCollapsed
              ? 'h-full w-full text-slate-800 hover:bg-slate-900/[0.05] dark:text-slate-100 dark:hover:bg-white/[0.07]'
              : 'h-[42px] min-h-[42px] w-[42px] min-w-[42px] text-slate-600 hover:bg-slate-900/[0.07] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white'
          } ${
            isDragging
              ? 'cursor-grabbing'
              : 'cursor-pointer active:scale-[0.94]'
          }`}
        >
          <ChevronUp
            strokeWidth={2}
            className={`h-[18px] w-[18px] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isCollapsed ? 'rotate-180' : 'rotate-0'
            }`}
          />
          {isCollapsed && collapsedStatusDot !== 'none' && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute right-3 top-3 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#1c1e24] ${
                collapsedStatusDot === 'recording' ? 'bg-rose-500' : 'bg-amber-500'
              }`}
            />
          )}
        </button>
      )}

      {/* Collapsible body: overflow-visible when fitting viewport so held icon scale/ring never clips */}
      {!isCollapsed && (
        <div
          ref={scrollRef}
          style={{ marginTop: onToggleCollapse ? '6px' : '0px' }}
          className={
            isOverflowing
              ? 'no-scrollbar -mx-2 w-[calc(100%+16px)] overflow-y-auto overscroll-contain px-2 py-1.5'
              : 'w-full overflow-visible'
          }
        >
          <VStack
            spacing={6}
            align="center"
            className="w-full touch-none"
          >
            {children}
          </VStack>
        </div>
      )}
    </VStack>
  );
}
