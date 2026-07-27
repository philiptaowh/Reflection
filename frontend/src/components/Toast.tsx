import { useToast } from '../hooks/useToast';
import { Check, X, Info } from 'lucide-react';

const icons = {
  success: Check,
  error: X,
  info: Info,
};

const colors = {
  success: 'bg-green-50 border-green-200 text-green-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  info: 'bg-stone-50 border-stone-200 text-stone-800',
};

export default function ToastContainer() {
  const { toasts } = useToast();

  if (toasts.length === 0) return null;

  const latest = toasts[toasts.length - 1];
  const Icon = icons[latest.type];

  return (
    <div className="fixed top-4 right-4 z-50">
      <div
        data-testid="toast"
        role="status"
        aria-live="polite"
        className={`flex items-center gap-2 px-4 py-2.5 rounded border shadow-sm text-sm ${colors[latest.type]}`}
      >
        <Icon size={16} />
        <span>{latest.message}</span>
      </div>
    </div>
  );
}
