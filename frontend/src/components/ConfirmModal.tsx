import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export type ModalKind =
  | 'abandon'
  | 'restore'
  | 'delete_log'
  | 'discard_log_draft'
  | 'discard_cognition_edit'
  | 'discard_log_edit';

interface Props {
  kind: ModalKind;
  open: boolean;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
  loading?: boolean;
}

export default function ConfirmModal({ kind, open, onConfirm, onCancel, loading }: Props) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const needsReason = kind === 'abandon' || kind === 'restore';
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !loading) onCancel();
    }
    if (open) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel, loading]);

  if (!open) return null;

  const isDanger = kind === 'abandon' || kind === 'delete_log';
  const isWarning = kind === 'restore';
  const confirmDisabled = needsReason && reason.trim().length < 4;

  function confirmBtnClass() {
    if (isDanger) return 'bg-red-700 text-white hover:bg-red-800';
    if (isWarning) return 'bg-orange-100 text-orange-900 hover:bg-orange-200';
    return 'bg-stone-800 text-white hover:bg-stone-900';
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      data-testid="confirm-modal"
    >
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md mx-4 p-6" aria-busy={loading}>
        <h3
          className="text-lg font-medium text-stone-900 mb-4"
          data-testid="confirm-modal-title"
        >
          {t(`modal.${kind}.title`)}
        </h3>

        {kind === 'delete_log' && (
          <p className="text-sm text-stone-600 mb-4">{t('modal.delete_log.body')}</p>
        )}

        {kind.startsWith('discard') && (
          <p className="text-sm text-stone-600 mb-4">{t(`modal.${kind}.body`)}</p>
        )}

        {needsReason && (
          <div className="mb-4">
            <label className="block text-sm text-stone-600 mb-1">
              {t(`modal.${kind}.reason_label`)}
            </label>
            <textarea
              ref={inputRef}
              data-testid="confirm-modal-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="w-full resize-none rounded border border-stone-200 p-2 text-sm focus:border-stone-800 focus:outline-none"
              placeholder={t(`modal.${kind}.reason_required`)}
            />
            {needsReason && reason.trim().length > 0 && reason.trim().length < 4 && (
              <p className="text-xs text-red-600 mt-1">{t(`modal.${kind}.reason_required`)}</p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onCancel}
            disabled={loading}
            data-testid="confirm-modal-cancel"
            className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {kind.startsWith('discard') ? t(`modal.${kind}.cancel`) : t('common.cancel')}
          </button>
          <button
            onClick={() => onConfirm(needsReason ? reason : undefined)}
            disabled={confirmDisabled || loading}
            data-testid="confirm-modal-confirm"
            className={`px-4 py-2 text-sm rounded font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 ${confirmBtnClass()}`}
          >
            {loading && (
              <span
                aria-hidden="true"
                className="inline-block w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"
              />
            )}
            {t(`modal.${kind}.confirm`)}
          </button>
        </div>
      </div>
    </div>
  );
}
