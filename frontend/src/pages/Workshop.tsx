import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import LogEditor from '../components/LogEditor';
import type { LogData } from '../components/LogEditor';
import ConfirmModal from '../components/ConfirmModal';
import type { ModalKind } from '../components/ConfirmModal';
import { useToast } from '../hooks/useToast';
import { useCreateLog, useUpdateLog } from '../hooks/useLogs';
import { useCognitions, useCognition, useUpdateCognition, useCreateCognition } from '../hooks/useCognitions';
import { useLog } from '../hooks/useLogs';
import { validateLog } from '../utils/validate';
import { errorTranslationKey } from '../api/client';

export default function Workshop() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  // Parse mode: new | new_cognition | edit_cognition:{id} | edit_log:{id}
  const modeParam = searchParams.get('mode') || 'new';
  const isNewMode = modeParam === 'new';
  const isNewCognitionMode = modeParam === 'new_cognition';
  const isEditCognition = modeParam.startsWith('edit_cognition:');
  const isEditLog = modeParam.startsWith('edit_log:');
  const editId = modeParam.includes(':') ? modeParam.split(':')[1] : null;

  // Log editor data
  const [logData, setLogData] = useState<LogData>({
    situation: '',
    analysis: '',
    result: '',
    experience: '',
  });

  // cognition_title (only displayed/required for isNewMode && !anchorCogId)
  const [cognitionTitle, setCognitionTitle] = useState('');

  // Cognition editor data (for edit_cognition / new_cognition modes)
  const [cogTitle, setCogTitle] = useState('');
  const [cogContent, setCogContent] = useState('');
  const [cogSourceText, setCogSourceText] = useState('');

  // Anchor cognition selection (for new and edit_log modes)
  const [anchorCogId, setAnchorCogId] = useState<string | null>(null);
  const [showAnchorPicker, setShowAnchorPicker] = useState(false);

  // Original data for dirty checking
  const [originalData, setOriginalData] = useState<{
    situation?: string; analysis?: string; result?: string; experience?: string;
    title?: string; content?: string; source_text?: string;
    cognition_title?: string;
  } | null>(null);

  // Discard modal
  const [showDiscard, setShowDiscard] = useState(false);
  const discardKind: ModalKind = isNewMode
    ? 'discard_log_draft'
    : (isEditCognition || isNewCognitionMode)
    ? 'discard_cognition_edit'
    : 'discard_log_edit';

  // Data fetching
  const { data: cog } = useCognition(isEditCognition ? editId : null);
  const { data: log } = useLog(isEditLog ? editId : null);
  const { data: activeCogs = [] } = useCognitions('active');

  // Mutations
  const createLogMutation = useCreateLog();
  const createCogMutation = useCreateCognition();
  const updateCogMutation = useUpdateCognition();
  const updateLogMutation = useUpdateLog();
  const idempotencyKey = useRef(crypto.randomUUID());
  const submissionLock = useRef(false);
  const mutationPending = createLogMutation.isPending || createCogMutation.isPending ||
    updateCogMutation.isPending || updateLogMutation.isPending;

  // Load existing data for edit modes
  useEffect(() => {
    if (isEditCognition && cog) {
      setCogTitle(cog.title);
      setCogContent(cog.content);
      setCogSourceText(cog.source_text);
      setOriginalData({ title: cog.title, content: cog.content, source_text: cog.source_text });
    }
  }, [isEditCognition, cog]);

  useEffect(() => {
    if (isEditLog && log) {
      const data = {
        situation: log.situation,
        analysis: log.analysis,
        result: log.result,
        experience: log.experience || '',
      };
      setLogData(data);
      setAnchorCogId(log.cognition_id);
      setOriginalData(data);
    }
  }, [isEditLog, log]);

  // Dirty check
  const isDirty = useMemo(() => {
    if (!originalData) {
      if (isNewCognitionMode) {
        return (
          cogTitle.trim() !== '' ||
          cogContent.trim() !== '' ||
          cogSourceText.trim() !== ''
        );
      }
      // New log mode (new + new+bound)
      return (
        cognitionTitle.trim() !== '' ||
        logData.situation.trim() !== '' ||
        logData.analysis.trim() !== '' ||
        logData.result.trim() !== '' ||
        logData.experience.trim() !== ''
      );
    }
    // Edit mode: compare with original
    const currentValues: Record<string, string | undefined> = {
      ...logData,
      title: cogTitle,
      content: cogContent,
      source_text: cogSourceText,
    };
    return Object.keys(originalData).some((key) => {
      const orig = (originalData as Record<string, string | undefined>)[key];
      const cur = currentValues[key];
      return cur !== orig;
    });
  }, [originalData, logData, cogTitle, cogContent, cogSourceText, cognitionTitle, isNewCognitionMode]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') handleCancel();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleSave();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Router blocker for unsaved changes
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty) {
        e.preventDefault();
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const handleCancel = () => {
    if (isDirty) {
      setShowDiscard(true);
    } else {
      exitWorkshop();
    }
  };

  const exitWorkshop = () => {
    if (isEditCognition && editId) {
      navigate(`/library?focus=cognition:${editId}`);
    } else if (isEditLog && editId) {
      navigate(`/library?focus=log:${editId}`);
    } else {
      navigate('/library');
    }
  };

  const handleSave = async () => {
    if (mutationPending || submissionLock.current) return;
    submissionLock.current = true;
    try {
      if (isEditCognition && editId) {
        // Validate cognition edit
        if (!cogTitle.trim() || !cogContent.trim() || !cogSourceText.trim()) {
          toast(t('workshop.toast.required_field'), 'error');
          submissionLock.current = false;
          return;
        }
        await updateCogMutation.mutateAsync({
          id: editId,
          title: cogTitle.trim(),
          content: cogContent.trim(),
          source_text: cogSourceText.trim(),
        });
        toast(t('toast.success.update_cognition'), 'success');
        navigate(`/library?focus=cognition:${editId}`);
      } else if (isNewCognitionMode) {
        // Validate new cognition
        if (!cogTitle.trim() || !cogContent.trim() || !cogSourceText.trim()) {
          toast(t('workshop.toast.required_field'), 'error');
          submissionLock.current = false;
          return;
        }
        const created = await createCogMutation.mutateAsync({
          idempotencyKey: idempotencyKey.current,
          data: {
            title: cogTitle.trim(),
            content: cogContent.trim(),
            source_text: cogSourceText.trim(),
          },
        });
        toast(t('toast.success.create'), 'success');
        navigate(`/library?focus=cognition:${created.id}`);
      } else {
        // Validate log
        const isNewCogMode = isNewMode && !anchorCogId;
        const validation = validateLog(
          logData.situation, logData.analysis, logData.result,
          isNewCogMode ? logData.experience : null, isNewCogMode,
          isNewCogMode ? cognitionTitle : null,
        );
        if (!validation.valid) {
          toast(t(validation.error!), 'error');
          submissionLock.current = false;
          return;
        }

        if (isEditLog && editId) {
          // Update existing log
          await updateLogMutation.mutateAsync({
            id: editId,
            situation: logData.situation.trim(),
            analysis: logData.analysis.trim(),
            result: logData.result.trim(),
            experience: logData.experience.trim() || null,
          });
          toast(t('toast.success.update_log'), 'success');
          navigate(`/library?focus=log:${editId}`);
        } else {
          // Create new log
          const result = await createLogMutation.mutateAsync({
            idempotencyKey: idempotencyKey.current,
            data: {
              cognition_id: anchorCogId || undefined,
              situation: logData.situation.trim(),
              analysis: logData.analysis.trim(),
              result: logData.result.trim(),
              experience: isNewCogMode ? logData.experience.trim() : (logData.experience.trim() || undefined),
              ...(isNewCogMode ? { cognition_title: cognitionTitle.trim() } : {}),
            },
          });
          toast(t('toast.success.create'), 'success');
          navigate(`/library?focus=cognition:${result.cognition_id}`);
        }
      }
    } catch (error) {
      submissionLock.current = false;
      toast(t(errorTranslationKey(error)), 'error');
    }
  };

  // Determine mode badge text
  const modeBadgeKey = isNewMode
    ? 'workshop.mode_badge.new'
    : isNewCognitionMode
    ? 'workshop.mode_badge.new_cognition'
    : isEditCognition
    ? 'workshop.mode_badge.edit_cognition'
    : 'workshop.mode_badge.edit_log';

  const showLogEditor = !isEditCognition && !isNewCognitionMode;
  const showCognitionEditor = isEditCognition || isNewCognitionMode;

  // cognition_title is only visible/required for isNewMode && !anchorCogId
  const isNewCognitionFlow = isNewMode && !anchorCogId;
  const showCognitionTitle = isNewMode; // hidden entirely once an anchor is picked

  // Determine if save button should be disabled
  const saveDisabled = mutationPending || (isEditCognition
    ? !cogTitle.trim() || !cogContent.trim() || !cogSourceText.trim()
    : isNewCognitionMode
    ? !cogTitle.trim() || !cogContent.trim() || !cogSourceText.trim()
    : !logData.situation.trim() || !logData.analysis.trim() || !logData.result.trim() ||
      (isNewCognitionFlow && (!cognitionTitle.trim() || !logData.experience.trim())));

  // Show experience field (hidden in edit_cognition / new_cognition modes)
  const showExperience = showLogEditor;
  const experienceRequired = isNewCognitionFlow;

  return (
    <div className="h-screen bg-stone-50 flex flex-col" data-testid="workshop-root">
      {/* Mode Badge */}
      <div className="bg-white border-b border-stone-200 h-14 px-6 flex items-center justify-between">
        <span
          className="text-xs uppercase tracking-wide text-stone-500 bg-stone-100 px-3 py-1 rounded"
          data-testid="workshop-mode-badge"
        >
          {t(modeBadgeKey)}
        </span>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Anchor Zone (for new and edit_log modes, NOT for new_cognition) */}
        {(isNewMode || isEditLog) && (
          <div
            className="w-[30%] border-r border-stone-200 bg-white p-4 overflow-y-auto"
            data-testid="workshop-anchor-zone"
          >
            {anchorCogId ? (
              <div data-testid={`anchor-selected-${anchorCogId}`}>
                <p className="text-sm font-medium text-stone-900 mb-2">{t('workshop.anchor.bound_cognition')}</p>
                <p className="text-sm text-stone-600">
                  {activeCogs.find((c) => c.id === anchorCogId)?.title || t('workshop.anchor.unknown_cognition')}
                </p>
                {isNewMode && (
                  <button
                    onClick={() => setAnchorCogId(null)}
                    className="mt-3 text-xs text-stone-500 hover:text-stone-700 underline"
                  >
                    {t('workshop.anchor.switch')}
                  </button>
                )}
              </div>
            ) : (
              <div data-testid="anchor-empty-mode">
                <p className="text-sm text-stone-500 mb-3">
                  {t('workshop.anchor.empty_mode')}
                </p>
                <p className="text-xs text-stone-400 mb-3" data-testid="empty-mode-explanation">
                  {t('workshop.anchor.empty_mode_explanation')}
                </p>
                <button
                  data-testid="anchor-select-btn"
                  onClick={() => setShowAnchorPicker(true)}
                  className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
                >
                  {t('workshop.anchor.select')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Right Editor */}
        <div className={`${showCognitionEditor ? 'w-full' : 'flex-1'} p-6 overflow-y-auto`}>
          {(isEditCognition || isEditLog) && !originalData ? (
            <div className="flex items-center gap-2 text-sm text-stone-500" data-testid="editor-loading">
              <Loader2 size={16} className="animate-spin" />
              {t('common.loading')}
            </div>
          ) : showCognitionEditor ? (
            <div className="space-y-4 max-w-3xl">
              <div>
                <label className="text-xs uppercase tracking-wide text-stone-500 block mb-1">
                  {t('workshop.placeholder.title')}
                </label>
                <input
                  data-testid={isNewCognitionMode ? 'cognition-new-title' : 'cognition-edit-title'}
                  type="text"
                  value={cogTitle}
                  onChange={(e) => setCogTitle(e.target.value)}
                  maxLength={120}
                  className="w-full rounded border border-stone-200 bg-white p-3 text-sm focus:border-stone-800 focus:outline-none"
                  placeholder={t('workshop.placeholder.title')}
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wide text-stone-500 block mb-1">
                  {t('workshop.placeholder.content')}
                </label>
                <textarea
                  data-testid={isNewCognitionMode ? 'cognition-new-content' : 'cognition-edit-content'}
                  rows={6}
                  value={cogContent}
                  onChange={(e) => setCogContent(e.target.value)}
                  className="w-full resize-none rounded border border-stone-200 bg-white p-3 text-sm focus:border-stone-800 focus:outline-none"
                  placeholder={t('workshop.placeholder.content')}
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wide text-stone-500 block mb-1">
                  {t('workshop.placeholder.source_text')}
                </label>
                <textarea
                  data-testid={isNewCognitionMode ? 'cognition-new-source-text' : 'cognition-edit-source-text'}
                  rows={4}
                  value={cogSourceText}
                  onChange={(e) => setCogSourceText(e.target.value)}
                  className="w-full resize-none rounded border border-stone-200 bg-white p-3 text-sm focus:border-stone-800 focus:outline-none"
                  placeholder={t('workshop.placeholder.source_text')}
                />
              </div>
            </div>
          ) : (
            <div className="max-w-3xl space-y-4">
              {/* cognition_title input — only in new log mode (before anchor chosen the experience becomes the new cog's content) */}
              {showCognitionTitle && (
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-wide text-stone-500">
                    {t('workshop.placeholder.cognition_title')}
                  </label>
                  <input
                    data-testid="log-field-cognition-title"
                    type="text"
                    value={cognitionTitle}
                    onChange={(e) => setCognitionTitle(e.target.value)}
                    maxLength={120}
                    className="w-full rounded border border-stone-200 bg-white p-3 text-sm focus:border-stone-800 focus:outline-none placeholder:text-stone-400"
                    placeholder={t('workshop.placeholder.cognition_title')}
                    disabled={!isNewCognitionFlow}
                  />
                  {!isNewCognitionFlow && (
                    <p className="text-xs text-stone-400">
                      {/* bound mode: this field is not used */}
                    </p>
                  )}
                </div>
              )}
              <LogEditor
                data={logData}
                onChange={setLogData}
                showExperience={showExperience}
                experienceRequired={experienceRequired}
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="bg-white border-t border-stone-200 h-14 px-6 flex items-center justify-between">
        <button
          data-testid="log-cancel"
          onClick={handleCancel}
          className="px-4 py-2 text-sm rounded border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors"
        >
          {t('workshop.btn.cancel')}
        </button>
        <button
          data-testid="log-submit"
          onClick={handleSave}
          disabled={saveDisabled}
          className="px-6 py-2 text-sm rounded bg-stone-800 text-white hover:bg-stone-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
        >
          {mutationPending && <Loader2 size={14} className="animate-spin inline mr-2" />}
          {isNewCognitionMode
            ? t('workshop.submit.create_cognition')
            : isNewMode
            ? t('workshop.submit.create')
            : isEditCognition
            ? t('workshop.submit.save_cognition')
            : t('workshop.submit.save_log')}
        </button>
      </div>

      {/* Anchor Picker Modal */}
      {showAnchorPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
          onClick={() => setShowAnchorPicker(false)}
        >
          <div
            className="bg-white rounded-lg shadow-lg w-full max-w-md mx-4 p-6 max-h-[70vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-medium text-stone-900 mb-4">{t('workshop.anchor.select')}</h3>
            <ul className="space-y-1">
              {activeCogs.map((cog) => (
                <li key={cog.id}>
                  <button
                    data-testid={`anchor-select-option-${cog.id}`}
                    onClick={() => {
                      setAnchorCogId(cog.id);
                      setShowAnchorPicker(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded text-sm text-stone-700 hover:bg-stone-100 transition-colors"
                  >
                    {cog.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Discard Modal */}
      <ConfirmModal
        kind={discardKind}
        open={showDiscard}
        onConfirm={() => { setShowDiscard(false); exitWorkshop(); }}
        onCancel={() => setShowDiscard(false)}
      />
    </div>
  );
}
