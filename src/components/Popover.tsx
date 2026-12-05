import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

/** A small floating panel placed under (or above) an anchor rect. Closes on Escape or outside click. */
export function Popover({ anchor, onClose, children }: { anchor: DOMRect; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // Re-position after every render, since content size changes (view ↔ edit).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    let top = anchor.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, anchor.top - h - 8);
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - w - 8));
    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className="popover-backdrop" onMouseDown={onClose} />
      <div ref={ref} className="popover card" role="dialog">
        {children}
      </div>
    </>
  );
}
