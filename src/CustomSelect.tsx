import { CSSProperties, ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
  icon?: ReactNode;
  style?: CSSProperties;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
  size?: 'sm' | 'md';
  fixedMenu?: boolean;
}

export function CustomSelect({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
  size = 'md',
  fixedMenu = false,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value) ?? options[0];

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) {
      setMenuStyle(undefined);
      return;
    }
    const tr = triggerRef.current.getBoundingClientRect();
    const mr = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const availBelow = vh - tr.bottom - 18;
    const availAbove = tr.top - 18;
    const flipUp = availBelow < mr.height && availAbove > availBelow;
    const maxH = Math.max(140, flipUp ? availAbove : availBelow);

    if (fixedMenu) {
      const mw = Math.max(mr.width, tr.width, 180);
      const left = tr.left + mw > vw - 12 ? Math.max(12, tr.right - mw) : Math.max(12, tr.left);
      setMenuStyle({
        position: 'fixed',
        zIndex: 2300,
        top: flipUp ? Math.max(12, tr.top - Math.min(mr.height, maxH) - 6) : tr.bottom + 6,
        left,
        minWidth: Math.max(tr.width, 180),
        maxHeight: maxH,
      });
      return;
    }

    const alignRight = tr.left + mr.width > vw - 12 && tr.right - mr.width >= 12;
    setMenuStyle({
      ...(alignRight ? { left: 'auto', right: 0 } : { left: 0, right: 'auto' }),
      ...(flipUp ? { top: 'auto', bottom: 'calc(100% + 6px)' } : {}),
      maxHeight: maxH,
    });
  }, [open, fixedMenu, options.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!fixedMenu) return;
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    if (fixedMenu) window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      if (fixedMenu) window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, fixedMenu]);

  const groups: { name?: string; items: SelectOption[] }[] = [];
  for (const opt of options) {
    const last = groups[groups.length - 1];
    if (last && last.name === opt.group) last.items.push(opt);
    else groups.push({ name: opt.group, items: [opt] });
  }

  return (
    <div ref={rootRef} className={`wb-select wb-select-${size} ${open ? 'open' : ''} ${className}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        className="wb-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="wb-select-val" style={selected?.style}>
          {selected?.icon}
          <span>{selected?.label}</span>
        </span>
        {open ? <ChevronUp size={15} className="wb-select-chev" /> : <ChevronDown size={15} className="wb-select-chev" />}
      </button>

      {open &&
        (() => {
          const menuNode = (
            <div ref={menuRef} className={`wb-select-menu ${fixedMenu ? 'is-fixed' : ''}`.trim()} style={menuStyle} role="listbox" aria-label={ariaLabel}>
              {groups.map((g, gi) => (
                <div key={g.name ?? gi} className="wb-select-group">
                  {g.name && <div className="wb-select-group-label">{g.name}</div>}
                  {g.items.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={`wb-select-option ${active ? 'on' : ''}`}
                        style={opt.style}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                      >
                        <span className="wb-select-val">
                          {opt.icon}
                          <span>{opt.label}</span>
                        </span>
                        {active && <Check size={15} className="wb-select-check" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          );
          return fixedMenu ? createPortal(menuNode, document.body) : menuNode;
        })()}
    </div>
  );
}
