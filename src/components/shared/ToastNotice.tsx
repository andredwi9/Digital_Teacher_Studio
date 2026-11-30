import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'info' | 'warning';
  text: string;
}

interface ToastNoticeProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastNotice: React.FC<ToastNoticeProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'border-[#16A34A]/30 bg-white text-slate-800'
      : toast.type === 'warning'
      ? 'border-amber-400/50 bg-white text-slate-800'
      : 'border-[#2563EB]/30 bg-white text-slate-800';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'warning'
      ? AlertTriangle
      : Info;

  const iconColor =
    toast.type === 'success'
      ? 'text-[#16A34A]'
      : toast.type === 'warning'
      ? 'text-amber-600'
      : 'text-[#2563EB]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-4 bottom-20 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 shadow-lg lg:bottom-6 ${styles}`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${iconColor}`} />
      <p className="text-sm font-medium text-slate-800">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
