import React from 'react';
import { HStack } from './StackPrimitives';

export interface TooltipPayload {
  label: string;
  top: number;
  left?: number;
  right?: number;
}

export interface ToolbarSlotProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  variant?: 'default' | 'subtle';
  disabled?: boolean;
  tooltipSide?: 'left' | 'right';
  isDragging?: boolean;
  iconTintClass?: string;
  activeBgClass?: string;
  onTooltipChange?: (tooltip: TooltipPayload | null) => void;
}

/**
 * Circular 42x42px button slot inside the 60px vertical pill toolbar.
 * Uses pure HStack + callback state props so tooltips render at root level
 * (never clipped or offset by panel transforms) and port cleanly to Windows.
 */
export function ToolbarSlot({
  icon,
  label,
  active = false,
  onClick,
  variant = 'default',
  disabled = false,
  tooltipSide = 'right',
  isDragging = false,
  iconTintClass,
  activeBgClass,
  onTooltipChange,
}: ToolbarSlotProps) {
  const showTooltip = (e: React.SyntheticEvent<HTMLButtonElement>) => {
    if (isDragging || disabled || !onTooltipChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const top = rect.top + rect.height / 2;
    if (tooltipSide === 'right') {
      onTooltipChange({ label, top, left: rect.right + 16 });
    } else {
      onTooltipChange({ label, top, right: window.innerWidth - rect.left + 16 });
    }
  };

  const hideTooltip = () => onTooltipChange?.(null);

  const defaultActive =
    'bg-sky-600 text-white shadow-[0_2px_8px_-1px_rgba(2,132,199,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] dark:bg-sky-500 dark:text-white';

  const stateClasses = active
    ? activeBgClass ?? defaultActive
    : variant === 'subtle'
      ? 'text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-950 active:bg-slate-900/[0.11] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15'
      : `${iconTintClass ?? 'text-slate-800 dark:text-slate-100'} hover:bg-slate-900/[0.07] active:bg-slate-900/[0.12] dark:hover:bg-white/12 dark:active:bg-white/18`;

  return (
    <HStack align="center" justify="center" className="shrink-0">
      <button
        type="button"
        draggable={false}
        disabled={disabled}
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        onDragStart={(e) => e.preventDefault()}
        onPointerEnter={showTooltip}
        onPointerLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
        onPointerDown={hideTooltip}
        className={`flex h-[42px] w-[42px] shrink-0 touch-none select-none items-center justify-center rounded-full outline-none transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent disabled:cursor-not-allowed disabled:opacity-35 ${
          isDragging ? 'cursor-grabbing' : 'cursor-pointer active:scale-[0.94]'
        } ${stateClasses}`}
      >
        <span className="flex h-[18px] w-[18px] items-center justify-center">
          {icon}
        </span>
      </button>
    </HStack>
  );
}

/**
 * Clean horizontal hairline separator for grouping sections inside the vertical pill.
 */
export function ToolbarDivider() {
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className="my-0.5 h-px w-6 shrink-0 bg-slate-900/12 dark:bg-white/15"
    />
  );
}
