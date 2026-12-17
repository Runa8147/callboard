import { useEffect } from 'react';
import { Check, Info, X } from 'lucide-react';

export type ToastMessage = {
  id: number;
  message: string;
  tone?: 'success' | 'info';
};

type ToastProps = {
  toast: ToastMessage | null;
  onDismiss: () => void;
};

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  return (
    <div className={`toast no-print tone-${toast.tone ?? 'success'}`} role="status" aria-live="polite">
      {toast.tone === 'info' ? (
        <Info size={16} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Check size={16} strokeWidth={2.2} aria-hidden="true" />
      )}
      <span>{toast.message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message">
        <X size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
