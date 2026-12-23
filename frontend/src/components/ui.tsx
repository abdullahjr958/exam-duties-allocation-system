import { cloneElement, isValidElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Inbox, LoaderCircle, X } from 'lucide-react';
import { ApiError } from '../api';

export function PageHeader({ eyebrow = 'ACADEMIC OPERATIONS', title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-actions">{action}</div>}</div>;
}
export function Loading({ label = 'Loading your workspace…' }: { label?: string }) { return <div className="loading" role="status"><LoaderCircle className="animate-spin" size={23} /><span>{label}</span></div>; }
export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  const fields = error instanceof ApiError && error.fields ? collectMessages(error.fields) : [];
  const guidance = error instanceof ApiError ? ({ STALE_DRAFT: 'The draft changed in another session. The latest draft has been requested; review it before trying again.', STALE_INPUTS: 'Staff, availability, rooms, or exams changed. Generate a fresh draft or revise the latest publication.' } as Record<string, string>)[error.code] : undefined;
  return <div className="notice error" role="alert"><AlertCircle size={19} /><div><strong>{message}</strong>{guidance && <p>{guidance}</p>}{fields.length > 0 && <ul>{fields.map((text, i) => <li key={i}>{text}</li>)}</ul>}{retry && <button className="text-button" onClick={retry}>Try again <ArrowRight size={14} /></button>}</div></div>;
}
function collectMessages(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectMessages);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectMessages);
  return [];
}
export function Success({ children }: { children: ReactNode }) { return <div className="notice success" role="status"><CheckCircle2 size={18} /><span>{children}</span></div>; }
export function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) { return <div className="empty"><span className="empty-icon"><Inbox size={28} /></span><h3>{title}</h3><p>{description}</p>{action}</div>; }
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  const id = useId();
  const control = isValidElement(children) ? cloneElement(children as ReactElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>, { id, 'aria-describedby': [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined, 'aria-invalid': !!error }) : children;
  return <div className="field"><label htmlFor={id}>{label}</label>{control}{hint && <small id={`${id}-hint`}>{hint}</small>}{error && <span id={`${id}-error`} className="field-error" role="alert">{error}</span>}</div>;
}
export function Modal({ title, description, children, onClose }: { title: string; description?: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = ref.current;
    const focusable = () => Array.from(element?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]') ?? []);
    focusable()[0]?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const nodes = focusable(); const first = nodes[0]; const last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', handler);
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <div className="modal-backdrop"><div ref={ref} role="dialog" aria-modal="true" aria-labelledby="modal-title" className="modal"><div className="modal-heading"><div><h2 id="modal-title">{title}</h2>{description && <p>{description}</p>}</div><button aria-label="Close dialog" className="icon-button" onClick={onClose}><X size={20} /></button></div>{children}</div></div>;
}
export function Stat({ label, value, note, icon }: { label: string; value: ReactNode; note?: string; icon?: ReactNode }) { return <div className="stat-card"><div className="stat-label">{label}{icon && <span>{icon}</span>}</div><div className="stat-value">{value}</div>{note && <small>{note}</small>}</div>; }
