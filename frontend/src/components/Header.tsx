import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Plus, ChevronDown } from 'lucide-react';
import HealthIndicator from './HealthIndicator';

export default function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  // Close on click outside or Escape
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (
        menuRef.current?.contains(e.target as Node) ||
        triggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pickLog = () => {
    setOpen(false);
    navigate('/workshop?mode=new');
  };
  const pickCognition = () => {
    setOpen(false);
    navigate('/workshop?mode=new_cognition');
  };

  return (
    <header
      className="bg-white border-b border-stone-200 h-14 px-6 flex items-center justify-between"
      data-testid="header"
    >
      <div className="flex items-center gap-3">
        <span
          className="text-base font-medium text-stone-700 select-none"
          data-testid="header-app-name"
        >
          {t('header.app_name')}
        </span>
        <HealthIndicator />
      </div>
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="bg-stone-800 text-white hover:bg-stone-900 px-4 py-1.5 rounded text-sm font-medium transition-colors flex items-center gap-1"
          data-testid="record-new-btn"
        >
          <Plus size={16} />
          {t('header.record')}
          <ChevronDown size={14} />
        </button>
        {open && (
          <div
            ref={menuRef}
            role="menu"
            aria-label={t('header.record.menu.title')}
            data-testid="record-new-menu"
            className="absolute right-0 mt-2 w-48 bg-white border border-stone-200 rounded shadow-lg z-50 py-1"
          >
            <button
              type="button"
              role="menuitem"
              data-testid="record-new-log-btn"
              onClick={pickLog}
              className="w-full text-left px-3 py-2 text-sm text-stone-700 hover:bg-stone-100 transition-colors"
            >
              {t('header.record.menu.log_option')}
            </button>
            <button
              type="button"
              role="menuitem"
              data-testid="record-new-cognition-btn"
              onClick={pickCognition}
              className="w-full text-left px-3 py-2 text-sm text-stone-700 hover:bg-stone-100 transition-colors"
            >
              {t('header.record.menu.cognition_option')}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
