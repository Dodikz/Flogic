import { ReactNode, useEffect, useRef, useState } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  maxWidth?: number;
  children: ReactNode;
}

export function Modal({ open, onClose, maxWidth, children }: ModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const cachedChildren = useRef<ReactNode>(children);
  if (open) cachedChildren.current = children;

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, 180);
    return () => window.clearTimeout(t);
  }, [open, rendered]);

  if (!rendered) return null;

  return (
    <div
      className={`wb-modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={onClose}
    >
      <div
        className={`wb-modal ${closing ? 'is-closing' : ''}`}
        style={maxWidth ? { maxWidth } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {open ? children : cachedChildren.current}
      </div>
    </div>
  );
}
