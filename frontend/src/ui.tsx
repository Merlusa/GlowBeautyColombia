import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

const paths: Record<string, string> = {
  home: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  cart: 'M2 3h3l3 12h11l3-9H6M9 21h.01M18 21h.01',
  box: 'm12 3 9 5v9l-9 5-9-5V8l9-5Zm0 10 9-5M3 8l9 5v9M7.5 5.5l9 5',
  layers: 'm12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  bag: 'M5 7h14l2 14H3L5 7Zm3 0V5a4 4 0 0 1 8 0v2',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM18 8a3 3 0 0 1 0 6M22 21v-2a4 4 0 0 0-3-4',
  tag: 'M3 3h8l10 10-8 8L3 11V3Zm4 4h.01',
  chart: 'M4 21V11h4v10M10 21V3h4v18M16 21V7h4v14',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  alert: 'm12 3 10 18H2L12 3Zm0 6v5M12 17h.01',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  chevron: 'm8 10 4 4 4-4',
  collapse: 'M4 3h16v18H4V3Zm5 0v18m7-13-4 4 4 4',
  expand: 'M4 3h16v18H4V3Zm5 0v18m4-13 4 4-4 4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M6 18 18 6',
  refresh: 'M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12 4 4L19 6',
  edit: 'm16 3 5 5-12 12H4v-5L16 3ZM14 5l5 5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  lotus: 'M12 2c-4 4-4 8 0 12 4-4 4-8 0-12ZM12 18C5 18 2 14 2 7c6 0 10 4 10 11Zm0 0c7 0 10-4 10-11-6 0-10 4-10 11ZM4 19c5 4 11 4 16 0',
};

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.box} /></svg>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: string;
  loading?: boolean;
  iconOnly?: boolean;
};

export function Button({ variant = 'primary', icon, loading, iconOnly, className = '', children, disabled, type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={`button button--${variant} ${iconOnly ? 'button--icon' : ''} ${className}`}>
    {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}{children}
  </button>;
}

/** Accessible disclosure: click outside, Escape and navigation close the panel. */
export function HeaderPopover({ id, label, trigger, children, className = '' }: { id: string; label: string; trigger: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('hashchange', close);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('hashchange', close); };
  }, [open]);
  return <div ref={root} className={`header-popover ${className}`} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
    <button ref={button} type="button" className="button button--ghost popover-trigger" aria-label={label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>{trigger}</button>
    {open && <section className="popover-panel" id={id} aria-label={label}>{children}</section>}
  </div>;
}

export function Modal({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className="modal" aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className="modal-header"><h2>{title}</h2><Button variant="ghost" icon="close" iconOnly aria-label="Cerrar ventana" disabled={busy} onClick={onClose} /></div>{children}
  </dialog>;
}
