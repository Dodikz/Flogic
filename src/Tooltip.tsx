import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type TooltipSide = 'top' | 'bottom';

export interface TooltipProps {
  label: string;
  shortcut?: string;
  side?: TooltipSide;
  delay?: number;
  disabled?: boolean;
  children: ReactNode;
}

function splitShortcut(shortcut: string): string[] {
  if (shortcut.length > 1 && shortcut.includes('+')) {
    return shortcut.split('+').filter(Boolean);
  }
  return [shortcut];
}

export function Tooltip({
  label,
  shortcut,
  side = 'top',
  delay = 280,
  disabled = false,
  children,
}: TooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; actualSide: TooltipSide } | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const computeAndShow = () => {
    if (disabled || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    let actualSide: TooltipSide = side;
    if (side === 'top' && rect.top < 48) actualSide = 'bottom';
    else if (side === 'bottom' && window.innerHeight - rect.bottom < 48) actualSide = 'top';

    const x = Math.min(Math.max(rect.left + rect.width / 2, 16), window.innerWidth - 16);
    const y = actualSide === 'top' ? rect.top - 8 : rect.bottom + 8;
    setPos({ x, y, actualSide });
  };

  const scheduleShow = () => {
    if (disabled) return;
    clearTimer();
    timerRef.current = window.setTimeout(computeAndShow, delay);
  };

  const hide = () => {
    clearTimer();
    setPos(null);
  };

  useEffect(() => () => clearTimer(), []);

  useLayoutEffect(() => {
    if (!pos || !tipRef.current) return;
    const w = tipRef.current.offsetWidth;
    const pad = 10;
    const minX = pad + w / 2;
    const maxX = window.innerWidth - pad - w / 2;
    const clampedX = minX > maxX ? window.innerWidth / 2 : Math.min(Math.max(pos.x, minX), maxX);
    if (Math.abs(clampedX - pos.x) > 0.5) {
      setPos((p) => (p ? { ...p, x: clampedX } : p));
    }
  }, [pos]);

  return (
    <span
      ref={anchorRef}
      className="wb-tip-anchor"
      onMouseEnter={scheduleShow}
      onMouseLeave={hide}
      onFocus={scheduleShow}
      onBlur={hide}
      onPointerDown={hide}
    >
      {children}
      {pos &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            className={`wb-tooltip is-${pos.actualSide}`}
            style={{ left: pos.x, top: pos.y }}
          >
            <span className="wb-tip-label">{label}</span>
            {shortcut && (
              <span className="wb-tip-keys" aria-hidden="true">
                {splitShortcut(shortcut).map((k, i) => (
                  <kbd key={i} className="wb-tip-kbd">
                    {k}
                  </kbd>
                ))}
              </span>
            )}
          </div>,
          document.body
        )}
    </span>
  );
}
