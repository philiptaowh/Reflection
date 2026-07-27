import { useCallback, useSyncExternalStore } from 'react';

type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

let toastId = 0;
let listeners: Array<() => void> = [];
let toasts: Toast[] = [];

function emit() {
  listeners.forEach((l) => l());
}

export function useToast() {
  const state = useSyncExternalStore(
    useCallback((cb: () => void) => {
      listeners.push(cb);
      return () => {
        listeners = listeners.filter((l) => l !== cb);
      };
    }, []),
    () => toasts,
  );

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++toastId;
    toasts = [...toasts, { id, message, type }];
    emit();
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
      emit();
    }, 3000);
  }, []);

  return { toasts: state, toast: addToast };
}
