import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Upload,
  FileText,
  Copy,
  Check,
  AlertTriangle,
  X,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import {
  parseWorkoutsText,
  AI_IMPORT_PROMPT,
  ImportedWorkout,
} from '../utils/workoutImportParser';
import { addMinutesToHHMM } from '../utils/timeUtils';
import './WorkoutImportModal.css';

interface WorkoutImportModalProps {
  onClose: () => void;
  onSuccess?: (count: number) => void;
}

const SAMPLE_IMPORT_TEXT = `===
DATE: 2025-10-14
TIME: 19:00
DURATION: 70
TYPE: Chest & Triceps
BODYWEIGHT: 81.5
NOTES: Great pump, shoulder felt clean
EXERCISES:
- Bench Press | 60x12 [R], 80x10 [RIR2], 85x8 [RIR1], 85x7 [RIR0] ⬆️ | Pause at bottom
- Incline Dumbbell Press | 30x10 [RIR2], 30x9 [RIR1]
- Tricep Pushdown [GRIP: Rope Attachment] | 22x12 [?], 25x10 [RIR0]
===`;

export const WorkoutImportModal: React.FC<WorkoutImportModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawText, setRawText] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsed = useMemo(() => parseWorkoutsText(rawText), [rawText]);

  const totalExercises = useMemo(
    () => parsed.workouts.reduce((acc, w) => acc + w.exercises.length, 0),
    [parsed.workouts]
  );

  const totalSets = useMemo(
    () =>
      parsed.workouts.reduce(
        (acc, w) => acc + w.exercises.reduce((eAcc, ex) => eAcc + ex.sets.length, 0),
        0
      ),
    [parsed.workouts]
  );

  const handleFile = async (file: File) => {
    try {
      const content = await file.text();
      setRawText(content);
      setImportError('');
    } catch {
      setImportError(t('import_file_read_error', 'Не удалось прочитать файл.'));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_IMPORT_PROMPT);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleImport = async () => {
    if (!currentUser?.uid || parsed.workouts.length === 0 || isImporting) return;
    setIsImporting(true);
    setImportError('');

    try {
      // Firestore batch limit is 500 writes -> chunk by 400
      const CHUNK_SIZE = 400;
      const list: ImportedWorkout[] = parsed.workouts;

      for (let i = 0; i < list.length; i += CHUNK_SIZE) {
        const chunk = list.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        const workoutsCol = collection(db, 'workouts');

        chunk.forEach((w) => {
          const newRef = doc(workoutsCol);
          const durNum = parseInt(w.duration || '', 10);
          const endTime = w.timeLabel && !Number.isNaN(durNum) && durNum > 0
            ? addMinutesToHHMM(w.timeLabel, durNum)
            : '';
          batch.set(newRef, {
            userId: currentUser.uid,
            date: w.date,
            startTime: w.timeLabel || '',
            endTime,
            type: w.type,
            duration: w.duration,
            bodyWeight: w.bodyWeight,
            supplements: w.supplements,
            notes: w.notes,
            exercises: w.exercises,
          });
        });

        await batch.commit();
      }

      window.dispatchEvent(new CustomEvent('workout-saved'));
      if (onSuccess) onSuccess(list.length);
      onClose();
    } catch (err) {
      console.error('Import failed:', err);
      setImportError(t('import_save_error', 'Ошибка при сохранении в базу данных.'));
      setIsImporting(false);
    }
  };

  return (
    <div className="import-modal-overlay" onClick={onClose}>
      <div className="import-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="import-modal-header">
          <h2>
            <Upload size={20} color="var(--color-primary)" />
            {t('import_workouts', 'Импорт тренировок')}
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="import-modal-body">
          <div className="import-toolbar">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCopyPrompt}
              style={{ fontSize: '0.82rem' }}
            >
              {copiedPrompt ? <Check size={15} /> : <Copy size={15} />}
              {copiedPrompt
                ? t('prompt_copied', 'Промпт скопирован!')
                : t('copy_ai_prompt', 'Скопировать промпт для ИИ')}
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRawText(SAMPLE_IMPORT_TEXT)}
              style={{ fontSize: '0.82rem' }}
            >
              <Sparkles size={15} />
              {t('insert_sample', 'Вставить пример')}
            </button>
          </div>

          <div
            className={`import-dropzone ${isDragOver ? 'dragover' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
          >
            <FileText size={24} color="var(--color-primary)" />
            <strong style={{ fontSize: '0.88rem' }}>
              {t('drop_txt_here', 'Нажмите или перетащите .txt файл с тренировками')}
            </strong>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
              {t('or_paste_below', 'Или вставьте текст прямо в поле ниже')}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.text,text/plain"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>

          <textarea
            className="import-textarea"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={`===\nDATE: 2025-10-14\nTIME: 19:00\nDURATION: 70\nTYPE: Chest & Triceps\nEXERCISES:\n- Bench Press | 60x12 [R], 80x10 [RIR2], 85x8 [RIR1] ⬆️\n===`}
          />

          {(rawText.trim().length > 0 || importError) && (
            <div className="import-status-box">
              {importError && (
                <div style={{ color: 'var(--color-danger)', fontWeight: 600 }}>
                  {importError}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                {parsed.workouts.length > 0 ? (
                  <>
                    <CheckCircle2 size={16} color="var(--color-success)" />
                    <span>
                      <strong>{parsed.workouts.length}</strong>{' '}
                      {t('workouts_parsed', 'трен.')} · <strong>{totalExercises}</strong>{' '}
                      {t('excs_short', 'упр.')} · <strong>{totalSets}</strong>{' '}
                      {t('sets_short', 'подх.')}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={16} color="var(--color-warning)" />
                    <span>{t('no_valid_workouts', 'Не распознано ни одной тренировки.')}</span>
                  </>
                )}
              </div>

              {parsed.errors.length > 0 && (
                <div className="import-errors">
                  {parsed.errors.map((err, i) => (
                    <div key={i}>• {err}</div>
                  ))}
                </div>
              )}

              {parsed.workouts.length > 0 && (
                <div className="import-preview-list">
                  {parsed.workouts.slice(0, 4).map((w, idx) => (
                    <div key={idx} className="import-preview-item">
                      <div className="import-preview-top">
                        <span>{w.type}</span>
                        <span style={{ color: 'var(--color-primary)', fontSize: '0.78rem' }}>
                          {w.date.slice(0, 10)}
                          {w.timeLabel ? ` ${w.timeLabel}` : ''}
                        </span>
                      </div>
                      <div className="import-preview-meta">
                        {w.exercises.length} {t('excs_short', 'упр.')}
                        {w.duration ? ` • ${w.duration} min` : ''}
                        {w.notes ? ` • ${w.notes}` : ''}
                      </div>
                    </div>
                  ))}
                  {parsed.workouts.length > 4 && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
                      +{parsed.workouts.length - 4} {t('more_workouts', 'ещё...')}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="import-modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('cancel', 'Отмена')}
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={parsed.workouts.length === 0 || isImporting}
            onClick={handleImport}
          >
            <Upload size={16} />
            {isImporting
              ? t('importing', 'Импорт...')
              : `${t('import_btn', 'Импортировать')} (${parsed.workouts.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};
