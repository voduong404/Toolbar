import React, { useEffect, useRef, useState } from 'react';
import { VStack } from './StackPrimitives';
import { ToolbarSlot, type TooltipPayload } from './ToolbarSlot';

const HOLD_DELAY_MS = 260;
const CANCEL_MOVE_PX = 5;
const SLOT_HEIGHT_PX = 42;
const SLOT_GAP_PX = 6;
const SLOT_STRIDE_PX = SLOT_HEIGHT_PX + SLOT_GAP_PX;
const DELETE_MAGNET_PX = 18;
const TOOLBAR_AREA_PAD_X = 20;
const TOOLBAR_AREA_PAD_Y = 14;

export interface ReorderableToolItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconTintClass?: string;
  activeBgClass?: string;
}

export interface DragGhostState {
  itemId: string;
  label: string;
  icon: React.ReactNode;
  iconTintClass?: string;
  clientX: number;
  clientY: number;
  overDeleteZone: boolean;
}

export interface ReorderableToolListProps {
  items: ReorderableToolItem[];
  activeId: string;
  tooltipSide: 'left' | 'right';
  isPanelDragging: boolean;
  isReorderingRef: React.MutableRefObject<boolean>;
  deleteZoneRef: React.RefObject<HTMLDivElement | null>;
  ghostRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemoveToArchive: (itemId: string) => void;
  onDragGhostChange: (ghost: DragGhostState | null) => void;
  onTooltipChange: (tooltip: TooltipPayload | null) => void;
}

interface ReorderState {
  active: boolean;
  fromIndex: number;
  targetIndex: number;
  overDeleteZone: boolean;
}

interface HoldGesture {
  pointerId: number;
  fromIndex: number;
  item: ReorderableToolItem;
  startX: number;
  startY: number;
  active: boolean;
  insideToolbar: boolean;
  targetIndex: number;
  overDeleteZone: boolean;
  timerId: number | null;
}

function isPointerInsideRect(
  x: number,
  y: number,
  rect: DOMRect,
  margin: number
): boolean {
  return (
    x >= rect.left - margin &&
    x <= rect.right + margin &&
    y >= rect.top - margin &&
    y <= rect.bottom + margin
  );
}

/**
 * Vertical VStack of press-and-hold reorderable & removable toolbar icons.
 * - Quick click (< 260ms, < 5px): activates the tool normally.
 * - Immediate drag (>= 5px before 260ms): yields to whole-toolbar dragging.
 * - Press & hold (260ms, < 5px): lifts a root-level floating ghost so the icon
 *   can be smoothly reordered vertically OR dropped onto the red Delete Zone
 *   (keeping its template saved inside Kho lưu trữ).
 */
export function ReorderableToolList({
  items,
  activeId,
  tooltipSide,
  isPanelDragging,
  isReorderingRef,
  deleteZoneRef,
  ghostRef,
  onSelect,
  onReorder,
  onRemoveToArchive,
  onDragGhostChange,
  onTooltipChange,
}: ReorderableToolListProps) {
  const itemCountRef = useRef(items.length);
  itemCountRef.current = items.length;

  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const onRemoveRef = useRef(onRemoveToArchive);
  onRemoveRef.current = onRemoveToArchive;

  const onGhostRef = useRef(onDragGhostChange);
  onGhostRef.current = onDragGhostChange;

  const onTooltipChangeRef = useRef(onTooltipChange);
  onTooltipChangeRef.current = onTooltipChange;

  const listRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<HoldGesture | null>(null);
  const suppressClickRef = useRef(false);

  const [reorderState, setReorderState] = useState<ReorderState>({
    active: false,
    fromIndex: -1,
    targetIndex: -1,
    overDeleteZone: false,
  });

  const clearHoldTimer = (gesture: HoldGesture | null) => {
    if (gesture && gesture.timerId !== null) {
      window.clearTimeout(gesture.timerId);
      gesture.timerId = null;
    }
  };

  // Cancel any pending hold if the whole panel started dragging first
  useEffect(() => {
    if (isPanelDragging && gestureRef.current && !gestureRef.current.active) {
      clearHoldTimer(gestureRef.current);
      gestureRef.current = null;
    }
  }, [isPanelDragging]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || e.pointerId !== gesture.pointerId) return;

      const dx = e.clientX - gesture.startX;
      const dy = e.clientY - gesture.startY;

      if (!gesture.active) {
        // User moved immediately -> yield to whole-panel drag
        if (Math.hypot(dx, dy) >= CANCEL_MOVE_PX) {
          clearHoldTimer(gesture);
          gestureRef.current = null;
        }
        return;
      }

      e.preventDefault();

      // Hit-test the red Delete Drop Zone
      const zoneEl = deleteZoneRef.current;
      const prevOverDeleteZone = gesture.overDeleteZone;
      const overDeleteZone = zoneEl
        ? isPointerInsideRect(
            e.clientX,
            e.clientY,
            zoneEl.getBoundingClientRect(),
            DELETE_MAGNET_PX
          )
        : false;
      gesture.overDeleteZone = overDeleteZone;

      // Hit-test the toolbar icon stack area once per move; only reorder inside it
      const listEl = listRef.current;
      let insideToolbar = false;
      if (!overDeleteZone && listEl) {
        const lr = listEl.getBoundingClientRect();
        insideToolbar =
          e.clientX >= lr.left - TOOLBAR_AREA_PAD_X &&
          e.clientX <= lr.right + TOOLBAR_AREA_PAD_X &&
          e.clientY >= lr.top - TOOLBAR_AREA_PAD_Y &&
          e.clientY <= lr.bottom + TOOLBAR_AREA_PAD_Y;
      }
      gesture.insideToolbar = insideToolbar;

      const count = itemCountRef.current;
      let targetIndex = gesture.fromIndex;
      if (insideToolbar) {
        const clampedDy = Math.max(
          -gesture.fromIndex * SLOT_STRIDE_PX,
          Math.min((count - 1 - gesture.fromIndex) * SLOT_STRIDE_PX, dy)
        );
        const rawTarget =
          gesture.fromIndex + Math.round(clampedDy / SLOT_STRIDE_PX);
        targetIndex = Math.max(0, Math.min(count - 1, rawTarget));
      }
      gesture.targetIndex = targetIndex;

      // Move ghost directly on GPU without re-rendering App on every pointermove pixel
      const ghostEl = ghostRef.current;
      if (ghostEl) {
        ghostEl.style.transform = `translate3d(${e.clientX - 18}px, ${
          e.clientY - 18
        }px, 0) scale(${overDeleteZone ? 0.82 : 0.92})`;
      }

      // Only notify App when delete-zone hover state actually flips
      if (prevOverDeleteZone !== overDeleteZone) {
        onGhostRef.current({
          itemId: gesture.item.id,
          label: gesture.item.label,
          icon: gesture.item.icon,
          iconTintClass: gesture.item.iconTintClass,
          clientX: e.clientX,
          clientY: e.clientY,
          overDeleteZone,
        });
      }

      setReorderState((prev) =>
        prev.active &&
        prev.fromIndex === gesture.fromIndex &&
        prev.targetIndex === targetIndex &&
        prev.overDeleteZone === overDeleteZone
          ? prev
          : {
              active: true,
              fromIndex: gesture.fromIndex,
              targetIndex,
              overDeleteZone,
            }
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || e.pointerId !== gesture.pointerId) return;

      clearHoldTimer(gesture);
      gestureRef.current = null;

      if (gesture.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);

        isReorderingRef.current = false;
        document.body.style.userSelect = '';

        const { fromIndex, targetIndex, insideToolbar, overDeleteZone, item } =
          gesture;
        onGhostRef.current(null);
        setReorderState({
          active: false,
          fromIndex: -1,
          targetIndex: -1,
          overDeleteZone: false,
        });

        if (overDeleteZone) {
          onRemoveRef.current(item.id);
        } else if (insideToolbar && fromIndex !== targetIndex) {
          onReorderRef.current(fromIndex, targetIndex);
        }
      }
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: false });
    document.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointercancel', handlePointerUp);
      clearHoldTimer(gestureRef.current);
      isReorderingRef.current = false;
      onGhostRef.current(null);
      document.body.style.userSelect = '';
    };
  }, [deleteZoneRef, ghostRef, isReorderingRef]);

  const handleItemPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    index: number,
    item: ReorderableToolItem
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.altKey || e.metaKey) return;

    suppressClickRef.current = false;
    clearHoldTimer(gestureRef.current);

    const gesture: HoldGesture = {
      pointerId: e.pointerId,
      fromIndex: index,
      item,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      insideToolbar: true,
      targetIndex: index,
      overDeleteZone: false,
      timerId: null,
    };

    gesture.timerId = window.setTimeout(() => {
      if (gestureRef.current !== gesture) return;
      gesture.timerId = null;
      gesture.active = true;
      isReorderingRef.current = true;
      document.body.style.userSelect = 'none';
      onTooltipChangeRef.current(null);

      try {
        navigator.vibrate?.(12);
      } catch {
        // Haptics optional
      }

      onGhostRef.current({
        itemId: item.id,
        label: item.label,
        icon: item.icon,
        iconTintClass: item.iconTintClass,
        clientX: gesture.startX,
        clientY: gesture.startY,
        overDeleteZone: false,
      });

      setReorderState({
        active: true,
        fromIndex: index,
        targetIndex: index,
        overDeleteZone: false,
      });
    }, HOLD_DELAY_MS);

    gestureRef.current = gesture;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const getItemTransform = (index: number): string => {
    if (!reorderState.active) return 'translate3d(0, 0, 0)';
    const { fromIndex, targetIndex } = reorderState;
    if (fromIndex === targetIndex) {
      return 'translate3d(0, 0, 0)';
    }
    if (index === fromIndex) {
      return `translate3d(0, ${(targetIndex - fromIndex) * SLOT_STRIDE_PX}px, 0)`;
    }
    if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) {
      return `translate3d(0, ${-SLOT_STRIDE_PX}px, 0)`;
    }
    if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) {
      return `translate3d(0, ${SLOT_STRIDE_PX}px, 0)`;
    }
    return 'translate3d(0, 0, 0)';
  };

  if (items.length === 0) return null;

  return (
    <VStack
      ref={listRef}
      spacing={SLOT_GAP_PX}
      align="center"
      className="relative w-full touch-none"
      onClickCapture={handleClickCapture}
    >
      {items.map((item, index) => {
        const isHeld = reorderState.active && index === reorderState.fromIndex;
        return (
          <div
            key={item.id}
            data-reorder-item={item.id}
            onPointerDown={(e) => handleItemPointerDown(e, index, item)}
            style={{
              transform: getItemTransform(index),
              transition: reorderState.active
                ? 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease'
                : 'none',
            }}
            className={`relative shrink-0 rounded-full touch-none ${
              isHeld
                ? 'opacity-25 outline-1 outline-dashed outline-slate-900/25 dark:outline-white/25'
                : 'opacity-100'
            }`}
          >
            <ToolbarSlot
              icon={item.icon}
              label={item.label}
              active={activeId === item.id}
              tooltipSide={tooltipSide}
              isDragging={isPanelDragging || reorderState.active}
              iconTintClass={item.iconTintClass}
              activeBgClass={item.activeBgClass}
              onTooltipChange={onTooltipChange}
              onClick={() => onSelect(item.id)}
            />
          </div>
        );
      })}
    </VStack>
  );
}
