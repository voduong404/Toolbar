import React from 'react';

export type StackAlign = 'start' | 'center' | 'end' | 'stretch';
export type StackJustify = 'start' | 'center' | 'end' | 'between';

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  spacing?: number;
  padding?: number;
  paddingX?: number;
  paddingY?: number;
  align?: StackAlign;
  justify?: StackJustify;
  wrap?: boolean;
  children?: React.ReactNode;
}

const ALIGN_MAP: Record<StackAlign, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

const JUSTIFY_MAP: Record<StackJustify, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
};

function buildPaddingStyle(
  padding?: number,
  paddingX?: number,
  paddingY?: number,
  spacing?: number,
  baseStyle?: React.CSSProperties
): React.CSSProperties {
  const resolvedX = paddingX !== undefined ? paddingX : padding;
  const resolvedY = paddingY !== undefined ? paddingY : padding;

  const style: React.CSSProperties = {
    ...(spacing !== undefined ? { gap: `${spacing}px` } : {}),
    ...(resolvedY !== undefined
      ? { paddingTop: `${resolvedY}px`, paddingBottom: `${resolvedY}px` }
      : {}),
    ...(resolvedX !== undefined
      ? { paddingLeft: `${resolvedX}px`, paddingRight: `${resolvedX}px` }
      : {}),
    ...baseStyle,
  };

  return style;
}

/**
 * Declarative vertical stack primitive.
 * Maps 1:1 to WinUI/Avalonia `<StackPanel Orientation="Vertical">` or SwiftUI `VStack`.
 */
export const VStack = React.forwardRef<HTMLDivElement, StackProps>(function VStack(
  {
    spacing = 0,
    padding,
    paddingX,
    paddingY,
    align = 'center',
    justify = 'start',
    wrap = false,
    className = '',
    style,
    children,
    ...rest
  },
  ref
) {
  return (
    <div
      ref={ref}
      className={`flex flex-col ${ALIGN_MAP[align]} ${JUSTIFY_MAP[justify]} ${
        wrap ? 'flex-wrap' : ''
      } ${className}`}
      style={buildPaddingStyle(padding, paddingX, paddingY, spacing, style)}
      {...rest}
    >
      {children}
    </div>
  );
});

/**
 * Declarative horizontal stack primitive.
 * Maps 1:1 to WinUI/Avalonia `<StackPanel Orientation="Horizontal">` or SwiftUI `HStack`.
 */
export const HStack = React.forwardRef<HTMLDivElement, StackProps>(function HStack(
  {
    spacing = 0,
    padding,
    paddingX,
    paddingY,
    align = 'center',
    justify = 'start',
    wrap = false,
    className = '',
    style,
    children,
    ...rest
  },
  ref
) {
  return (
    <div
      ref={ref}
      className={`flex flex-row ${ALIGN_MAP[align]} ${JUSTIFY_MAP[justify]} ${
        wrap ? 'flex-wrap' : ''
      } ${className}`}
      style={buildPaddingStyle(padding, paddingX, paddingY, spacing, style)}
      {...rest}
    >
      {children}
    </div>
  );
});
