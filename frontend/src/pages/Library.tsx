import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import SearchBar from '../components/SearchBar';
import ExperienceCard from '../components/ExperienceCard';
import ConfirmModal from '../components/ConfirmModal';
import type { ModalKind } from '../components/ConfirmModal';
import { useToast } from '../hooks/useToast';
import {
  useCognitions,
  useCognition,
  useCognitionLogs,
  useAbandonCognition,
  useRestoreCognition,
} from '../hooks/useCognitions';
import { useLogs, useLog, useDeleteLog } from '../hooks/useLogs';
import type { ReflectionLog } from '../types/api';
import { errorTranslationKey } from '../api/client';

export default function Library() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Selections
  const [selectedCogId, setSelectedCogId] = useState<string | null>(null);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  // Sidebar state
  const [search, setSearch] = useState('');
  const [showAbandoned, setShowAbandoned] = useState(false);
  const [showLogList, setShowLogList] = useState(false);
  const [logFilterCogId, setLogFilterCogId] = useState<string | null>(null);

  // Modal state
  const [modal, setModal] = useState<{ kind: ModalKind; open: boolean }>({
    kind: 'abandon', open: false,
  });
  const [modalCogId, setModalCogId] = useState<string | null>(null);
  const [modalLogId, setModalLogId] = useState<string | null>(null);
  const [viewerLog, setViewerLog] = useState<ReflectionLog | null>(null);

  // Data
  const { data: activeCogs = [], isLoading } = useCognitions('active');
  const { data: abandonedCogs = [] } = useCognitions('abandoned');
  const { data: allLogs = [] } = useLogs(logFilterCogId || undefined);
  const { data: selectedCog } = useCognition(selectedCogId);
  const { data: selectedLog } = useLog(selectedLogId);
  const { data: cogLogs = [] } = useCognitionLogs(selectedCogId);

  // Mutations
  const abandonMutation = useAbandonCognition();
  const restoreMutation = useRestoreCognition();
  const deleteLogMutation = useDeleteLog();

  // Aggregate pending state — any in-flight mutation disables confirm buttons
  // (defense-in-depth: prevents double-click collision with state-machine guards)
  const mutationPending =
    abandonMutation.isPending ||
    restoreMutation.isPending ||
    deleteLogMutation.isPending;

  // Sync focus param changes to state
  useEffect(() => {
    const fp = searchParams.get('focus') || '';
    if (fp.startsWith('cognition:')) {
      const id = fp.split(':')[1];
      setSelectedCogId(id);
      setSelectedLogId(null);
    } else if (fp.startsWith('log:')) {
      const id = fp.split(':')[1];
      setSelectedLogId(id);
      setSelectedCogId(null);
    }
  }, [searchParams]);

  // Select cognition
  const selectCognition = (id: string) => {
    setSelectedCogId(id);
    setSelectedLogId(null);
    setSearchParams({ focus: `cognition:${id}` });
  };

  // Select log
  const selectLog = (id: string) => {
    setSelectedLogId(id);
    setSelectedCogId(null);
    setSearchParams({ focus: `log:${id}` });
  };

  // Filter active cognitions by search
  const filteredActiveCogs = useMemo(() => {
    if (!search.trim()) return activeCogs;
    const kw = search.trim().toLowerCase();
    return activeCogs.filter((c) => c.title.toLowerCase().includes(kw));
  }, [activeCogs, search]);

  // Logs with experience (for experience cards in cognition detail)
  const experiences = cogLogs.filter((l) => l.experience && l.experience.trim());

  // Handlers
  const handleAbandon = (cogId: string) => {
    if (mutationPending) return;
    setModalCogId(cogId);
    setModal({ kind: 'abandon', open: true });
  };
  const handleRestore = (id: string) => {
    if (mutationPending) return;
    setModalCogId(id);
    setModal({ kind: 'restore', open: true });
  };
  const handleDeleteLog = (id: string) => {
    if (mutationPending) return;
    setModalLogId(id);
    setModal({ kind: 'delete_log', open: true });
  };
  const handleModalConfirm = async (reason?: string) => {
    if (mutationPending) return;
    setModal({ ...modal, open: false });
    try {
      if (modal.kind === 'abandon' && modalCogId && reason) {
        await abandonMutation.mutateAsync({ id: modalCogId, reason });
        toast(t('toast.success.abandon'), 'success');
      } else if (modal.kind === 'restore' && modalCogId && reason) {
        await restoreMutation.mutateAsync({ id: modalCogId, reason });
        toast(t('toast.success.restore'), 'success');
      } else if (modal.kind === 'delete_log' && modalLogId) {
        await deleteLogMutation.mutateAsync(modalLogId);
        toast(t('toast.success.update_log'), 'success');
        // Clear selected log so right panel doesn't show stale data
        if (selectedLogId === modalLogId) {
          setSelectedLogId(null);
          setSearchParams({});
        }
      }
    } catch (error) {
      toast(t(errorTranslationKey(error)), 'error');
    }
  };

  const handleViewRelatedLogs = (cogId: string) => {
    setLogFilterCogId(cogId);
    setShowLogList(true);
  };

  return (
    <div
      className="grid grid-cols-[30%_1fr] h-[calc(100vh-3.5rem)] bg-stone-50"
      data-testid="library-page"
    >
      {/* Left Sidebar */}
      <div className="border-r border-stone-200 bg-white overflow-y-auto p-4 space-y-4">
        <SearchBar value={search} onChange={setSearch} />

        {/* Active Cognitions */}
        <div>
          <h2 className="text-xs uppercase tracking-wide text-stone-500 mb-2">
            {t('library.section.active')}
          </h2>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 bg-stone-200 rounded animate-pulse" />
              ))}
            </div>
          ) : filteredActiveCogs.length === 0 ? (
            <div className="text-center py-8" data-testid="library-empty">
              <BookOpen size={32} className="mx-auto text-stone-300 mb-2" />
              <p className="text-sm text-stone-400">{t('library.empty')}</p>
            </div>
          ) : search && filteredActiveCogs.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-4" data-testid="cognition-search-empty">
              {t('library.search.empty')}
            </p>
          ) : (
            <ul data-testid="cognition-list-active" className="space-y-1">
              {filteredActiveCogs.map((cog) => (
                <li key={cog.id}>
                  <button
                    data-testid={`cognition-item-${cog.id}`}
                    onClick={() => selectCognition(cog.id)}
                    className={`w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                      selectedCogId === cog.id
                        ? 'bg-stone-100 text-stone-900 font-medium'
                        : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {cog.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Abandoned Toggle */}
        <div>
          <button
            data-testid="cognition-list-abandoned-toggle"
            onClick={() => setShowAbandoned(!showAbandoned)}
            className="flex items-center gap-1 text-xs uppercase tracking-wide text-stone-500 hover:text-stone-700 w-full text-left"
          >
            {showAbandoned ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            {t('library.section.abandoned_toggle')} ({abandonedCogs.length})
          </button>
          {showAbandoned && (
            <ul data-testid="cognition-list-abandoned" className="space-y-1 mt-2">
              {abandonedCogs.map((cog) => (
                <li key={cog.id}>
                  <button
                    data-testid={`cognition-item-${cog.id}`}
                    onClick={() => selectCognition(cog.id)}
                    className={`w-full text-left px-3 py-2 rounded text-sm transition-colors opacity-60 ${
                      selectedCogId === cog.id
                        ? 'bg-stone-100 text-stone-900'
                        : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {cog.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Log List Toggle */}
        <div>
          <button
            data-testid="log-list-toggle"
            onClick={() => setShowLogList(!showLogList)}
            className="flex items-center gap-1 text-xs uppercase tracking-wide text-stone-500 hover:text-stone-700 w-full text-left"
          >
            {showLogList ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            {t('library.section.logs_toggle')}
          </button>
          {showLogList && (
            <div data-testid="log-list" className="space-y-1 mt-2">
              {allLogs.length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-4" data-testid="library-empty-logs">
                  {t('library.empty_logs')}
                </p>
              ) : (
                allLogs.map((log) => (
                  <button
                    key={log.id}
                    data-testid={`log-item-${log.id}`}
                    onClick={() => selectLog(log.id)}
                    className={`w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                      selectedLogId === log.id
                        ? 'bg-stone-100 text-stone-900'
                        : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span className="truncate block">{log.situation.slice(0, 60)}...</span>
                    <span className="text-xs text-stone-400">
                      {new Date(log.created_at).toLocaleDateString('zh-CN')}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Detail Area */}
      <div className="overflow-y-auto p-6">
        {/* Cognition Detail */}
        {selectedCog && (
          <div data-testid="cognition-detail">
            <h2 className="text-xl font-medium text-stone-900 mb-4" data-testid="cognition-detail-title">
              {selectedCog.title}
            </h2>
            <p
              className="text-base leading-relaxed text-stone-800 mb-6 select-text"
              data-testid="cognition-detail-content"
            >
              {selectedCog.content}
            </p>

            {/* Source */}
            <div className="mb-6" data-testid="cognition-detail-source">
              <h3 className="text-xs uppercase tracking-wide text-stone-500 mb-2">
                {t('detail.section.source')}
              </h3>
              <div className="bg-stone-100 rounded p-3 text-sm text-stone-600 whitespace-pre-wrap">
                {selectedCog.source_text}
              </div>
            </div>

            {/* Experience Cards */}
            <div className="mb-6" data-testid="cognition-detail-experiences-title">
              <h3 className="text-xs uppercase tracking-wide text-stone-500 mb-2">
                {t('detail.section.experiences_title')} ({experiences.length})
              </h3>
              {experiences.length === 0 ? (
                <p className="text-sm text-stone-400" data-testid="experience-empty">
                  {t('detail.experience.empty')}
                </p>
              ) : (
                <div className="space-y-2">
                  {experiences.map((log) => (
                    <ExperienceCard
                      key={log.id}
                      log={log}
                      onClick={() => setViewerLog(log)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 flex-wrap" data-testid="cognition-detail-actions">
              <button
                data-testid="cognition-btn-edit"
                onClick={() => window.location.href = `/workshop?mode=edit_cognition:${selectedCog.id}`}
                className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
              >
                {t('detail.btn.edit_cognition')}
              </button>
              {selectedCog.status === 'active' ? (
                <button
                  data-testid="cognition-btn-abandon"
                  onClick={() => handleAbandon(selectedCog.id)}
                  disabled={mutationPending}
                  className="px-4 py-2 text-sm rounded bg-red-700 text-white hover:bg-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  {abandonMutation.isPending && <Loader2 size={14} className="animate-spin" />}
                  {t('detail.btn.abandon')}
                </button>
              ) : (
                <button
                  data-testid="cognition-btn-restore"
                  onClick={() => handleRestore(selectedCog.id)}
                  disabled={mutationPending}
                  className="px-4 py-2 text-sm rounded bg-orange-100 text-orange-900 hover:bg-orange-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  {restoreMutation.isPending && <Loader2 size={14} className="animate-spin" />}
                  {t('detail.btn.restore')}
                </button>
              )}
              <button
                data-testid="cognition-btn-related-logs"
                onClick={() => handleViewRelatedLogs(selectedCog.id)}
                className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
              >
                {t('detail.btn.view_related_logs')}
              </button>
            </div>
          </div>
        )}

        {/* Log Detail */}
        {selectedLog && (
          <div data-testid="log-detail">
            <div className="space-y-4 mb-6">
              {[
                { key: 'situation', testId: 'log-detail-situation' },
                { key: 'analysis', testId: 'log-detail-analysis' },
                { key: 'result', testId: 'log-detail-result' },
                { key: 'experience', testId: 'log-detail-experience' },
              ].map(({ key, testId }) => {
                const value = selectedLog[key as keyof ReflectionLog];
                if (!value) return null;
                return (
                  <div key={key} data-testid={testId}>
                    <h3 className="text-xs uppercase tracking-wide text-stone-500 mb-1">
                      {t(`workshop.field.${key}`)}
                    </h3>
                    <p className="text-sm text-stone-800 whitespace-pre-wrap select-text">
                      {typeof value === 'string' ? value : ''}
                    </p>
                  </div>
                );
              })}
            </div>
            {!selectedLog.experience && selectedLog.cognition_id && (
              <p className="mb-4 rounded border border-stone-200 bg-stone-100 p-3 text-sm text-stone-600" data-testid="log-promoted-experience-note">
                {t('detail.log.promoted_experience_note')}
              </p>
            )}
            <div className="flex gap-2">
              <button
                data-testid="log-btn-edit"
                onClick={() => window.location.href = `/workshop?mode=edit_log:${selectedLog.id}`}
                className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
              >
                {t('detail.btn.edit_log')}
              </button>
              <button
                data-testid="log-btn-delete"
                onClick={() => handleDeleteLog(selectedLog.id)}
                disabled={mutationPending}
                className="px-4 py-2 text-sm rounded bg-red-700 text-white hover:bg-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
              >
                {deleteLogMutation.isPending && <Loader2 size={14} className="animate-spin" />}
                {t('detail.btn.delete_log')}
              </button>
              <button
                data-testid="log-btn-cognition"
                onClick={() => selectCognition(selectedLog.cognition_id)}
                className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
              >
                {t('detail.btn.view_cognition')}
              </button>
            </div>
          </div>
        )}

        {/* Empty */}
        {!selectedCog && !selectedLog && (
          <div className="flex items-center justify-center h-full">
            <p className="text-stone-400">{t('library.select_hint')}</p>
          </div>
        )}
      </div>

      {/* Log Viewer Modal */}
      {viewerLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
          onClick={() => setViewerLog(null)}
          data-testid="log-viewer-modal"
        >
          <div
            className="bg-white rounded-lg shadow-lg w-full max-w-2xl mx-4 p-6 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-medium text-stone-900 mb-4">{t('log_viewer.title')}</h3>
            {['situation', 'analysis', 'result', 'experience'].map((field) => {
              const value = viewerLog[field as keyof ReflectionLog];
              if (!value) return null;
              return (
                <div key={field} className="mb-4">
                  <h4 className="text-xs uppercase tracking-wide text-stone-500 mb-1">
                    {t(`workshop.field.${field}`)}
                  </h4>
                  <p className="text-sm text-stone-800 whitespace-pre-wrap">{String(value)}</p>
                </div>
              );
            })}
            <button
              onClick={() => setViewerLog(null)}
              className="mt-4 px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100"
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Confirm Modal — confirm button disabled while in-flight to prevent double-fire */}
      <ConfirmModal
        kind={modal.kind}
        open={modal.open}
        loading={mutationPending}
        onConfirm={handleModalConfirm}
        onCancel={() => setModal({ ...modal, open: false })}
      />
    </div>
  );
}
