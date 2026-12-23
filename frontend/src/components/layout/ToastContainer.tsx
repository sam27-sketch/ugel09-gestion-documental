import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import type { ToastItem } from '../../types';

interface ToastContainerProps {
  toasts: ToastItem[];
}

export function ToastContainer({ toasts }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tipo}`}>
          {t.tipo === 'success' && <CheckCircle2 size={16} />}
          {t.tipo === 'error' && <AlertCircle size={16} />}
          {t.tipo === 'info' && <Info size={16} />}
          <span>{t.mensaje}</span>
        </div>
      ))}
    </div>
  );
}
