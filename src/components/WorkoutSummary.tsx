import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../contexts/SettingsContext';
import { 
  Edit3, Trash2, X, Clock, Scale, 
  ClipboardList, Zap, Link, ArrowRight, Copy, Check, Star, GripHorizontal
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { resolveWorkoutTimes } from '../utils/timeUtils';
import { formatWorkoutToImportText } from '../utils/workoutImportParser';
import { WheelThumb } from './WheelThumb';
import {
  formatCardioDisplay,
  isCardioExerciseName,
  resolveExerciseThumb,
} from '../utils/wheelConfig';
import { resolveHandleThumb } from '../utils/wheelConfig';

interface SetDetails {
  id: string;
  weight: string; 
  reps: string;
  tags?: string[]; // New structure
  rirColor?: string; // Legacy
  comment?: string;
}

interface ExerciseRow {
  id: string;
  name: string;
  isCircuit: boolean; 
  isBonus?: boolean;
  isCardio?: boolean;
  handle?: string;
  sets: SetDetails[];
  notes?: string;
  dropped?: boolean;
  children?: ExerciseRow[];
}

interface Workout {
  id: string;
  type: string;
  duration: string;
  startTime?: string;
  endTime?: string;
  bodyWeight: string;
  supplements: string[];
  notes: string;
  exercises: ExerciseRow[];
  date: string;
}

interface WorkoutSummaryProps {
  workout: Workout;
  onClose: () => void;
  onEdit: (workout: Workout) => void;
  onDelete: (id: string) => void;
}

interface TagMeta {
  key: string;
  label: string;
  priority: number; // Lower = higher importance in hierarchy
  bg: string;
  tint: string;
  border: string;
  titleRu: string;
  titleEn: string;
}

const TAG_META_MAP: Record<string, TagMeta> = {
  failure: {
    key: 'failure',
    label: '&&',
    priority: 1,
    bg: '#dc2626',
    tint: 'rgba(239, 68, 68, 0.14)',
    border: '#ef4444',
    titleRu: 'До отказа / Через силу (&&)',
    titleEn: 'To failure / Forced reps (&&)',
  },
  redNeg: {
    key: 'redNeg',
    label: '&&',
    priority: 1,
    bg: '#dc2626',
    tint: 'rgba(239, 68, 68, 0.14)',
    border: '#ef4444',
    titleRu: 'В отказ / РИР -1 (&&)',
    titleEn: 'To failure / RIR -1 (&&)',
  },
  till_failure: {
    key: 'till_failure',
    label: '&',
    priority: 2,
    bg: '#d97706',
    tint: 'rgba(234, 179, 8, 0.16)',
    border: '#eab308',
    titleRu: 'РИР 0 (&)',
    titleEn: 'RIR 0 (&)',
  },
  red0: {
    key: 'red0',
    label: '&',
    priority: 2,
    bg: '#d97706',
    tint: 'rgba(234, 179, 8, 0.16)',
    border: '#eab308',
    titleRu: 'РИР 0 (&)',
    titleEn: 'RIR 0 (&)',
  },
  red: {
    key: 'red',
    label: '!',
    priority: 2,
    bg: '#dc2626',
    tint: 'rgba(239, 68, 68, 0.14)',
    border: '#ef4444',
    titleRu: 'Тяжёлый (!)',
    titleEn: 'Max effort (!)',
  },
  rir_1: {
    key: 'rir_1',
    label: 'R1',
    priority: 3,
    bg: '#0d9488',
    tint: 'rgba(20, 184, 166, 0.15)',
    border: '#14b8a6',
    titleRu: 'Запас 1 повторение (RIR 1)',
    titleEn: '1 rep in reserve (RIR 1)',
  },
  rir_2_3: {
    key: 'rir_2_3',
    label: '@',
    priority: 4,
    bg: '#16a34a',
    tint: 'rgba(34, 197, 94, 0.15)',
    border: '#22c55e',
    titleRu: 'РИР 1–2 (@)',
    titleEn: 'RIR 1-2 (@)',
  },
  green: {
    key: 'green',
    label: '@',
    priority: 4,
    bg: '#16a34a',
    tint: 'rgba(34, 197, 94, 0.15)',
    border: '#22c55e',
    titleRu: 'РИР 1–2 (@)',
    titleEn: 'RIR 1-2 (@)',
  },
  approx: {
    key: 'approx',
    label: '?',
    priority: 5,
    bg: '#64748b',
    tint: 'rgba(148, 163, 184, 0.16)',
    border: '#94a3b8',
    titleRu: 'Примерно / Под вопросом (?)',
    titleEn: 'Approximate (?)',
  },
  warmup: {
    key: 'warmup',
    label: 'R',
    priority: 6,
    bg: '#2563eb',
    tint: 'rgba(59, 130, 246, 0.15)',
    border: '#3b82f6',
    titleRu: 'Разминочный (R)',
    titleEn: 'Warmup (R)',
  },
  cheating: {
    key: 'cheating',
    label: 'ch',
    priority: 7,
    bg: '#9333ea',
    tint: 'rgba(168, 85, 247, 0.15)',
    border: '#a855f7',
    titleRu: 'С читингом (ch)',
    titleEn: 'With cheating (ch)',
  },
  weight_up: {
    key: 'weight_up',
    label: '⬆️',
    priority: 8,
    bg: '#059669',
    tint: 'rgba(16, 185, 129, 0.14)',
    border: '#10b981',
    titleRu: 'Поднять вес на следующей тренировке (⬆️)',
    titleEn: 'Increase weight next workout (⬆️)',
  },
};

const getSortedTagsMeta = (rawTags: string[]): TagMeta[] => {
  const seen = new Set<string>();
  const resolved: TagMeta[] = [];
  rawTags.forEach((raw) => {
    if (!raw || raw === 'white') return;
    const meta = TAG_META_MAP[raw];
    if (meta && !seen.has(meta.label)) {
      seen.add(meta.label);
      resolved.push(meta);
    }
  });
  return resolved.sort((a, b) => a.priority - b.priority);
};

export const WorkoutSummary = ({ workout, onClose, onEdit, onDelete }: WorkoutSummaryProps) => {
  const { t, i18n } = useTranslation();
  const { formatDate } = useSettings();
  const { currentUser } = useAuth();
  const [copiedText, setCopiedText] = useState(false);
  const unit = i18n.language === 'ru' ? 'кг' : 'kg';
  const { startTime, endTime } = resolveWorkoutTimes(workout);
  const timeRangeText = startTime && endTime ? `${startTime} – ${endTime}` : startTime || endTime;

  const handleCopyAsText = async () => {
    try {
      const text = formatWorkoutToImportText(workout);
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch (err) {
      console.error('Copy failed', err);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const renderGroupedSets = (sets: SetDetails[], isCardioEx = false) => {
      const isRu = i18n.language === 'ru';
      if (isCardioEx) {
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', width: '100%' }}>
            {sets.map((set, idx) => {
              const rawTags = set.tags || [];
              const sortedTags = getSortedTagsMeta(rawTags);
              return (
                <div
                  key={set.id || idx}
                  style={{
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <div
                    style={{
                      minHeight: '32px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      backgroundColor: 'var(--color-primary-soft)',
                      border: '1.5px solid var(--color-primary)',
                      borderRadius: '10px',
                      padding: '4px 10px',
                    }}
                  >
                    <Clock size={14} color="var(--color-primary)" />
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--color-primary)' }}>
                      {formatCardioDisplay(set.reps || set.weight, isRu)}
                    </span>
                    {sortedTags.map((tagMeta) => (
                      <span
                        key={tagMeta.label}
                        title={isRu ? tagMeta.titleRu : tagMeta.titleEn}
                        style={{
                          fontSize: '0.68rem',
                          lineHeight: 1.15,
                          backgroundColor: tagMeta.bg,
                          color: '#ffffff',
                          padding: '1px 5px',
                          borderRadius: '5px',
                          fontWeight: 800,
                        }}
                      >
                        {tagMeta.label}
                      </span>
                    ))}
                  </div>
                  {set.comment && set.comment.trim() !== '' && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        color: 'var(--color-text-secondary)',
                        fontStyle: 'italic',
                        maxWidth: '160px',
                        textAlign: 'center',
                      }}
                    >
                      {set.comment}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      const weightRows: { weight: string; items: { set: SetDetails; index: number }[] }[] = [];
      let lastEffectiveWeight = '';

      sets.forEach((set, idx) => {
        const currentWeight = (set.weight || '').trim();
        if (weightRows.length === 0) {
          lastEffectiveWeight = currentWeight;
          weightRows.push({ weight: currentWeight, items: [{ set, index: idx }] });
        } else if (currentWeight !== '' && currentWeight !== lastEffectiveWeight) {
          lastEffectiveWeight = currentWeight;
          weightRows.push({ weight: currentWeight, items: [{ set, index: idx }] });
        } else {
          weightRows[weightRows.length - 1].items.push({ set, index: idx });
        }
      });

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%' }}>
          {weightRows.map((row, wIdx) => (
            <div
              key={`${row.weight}-${wIdx}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.6rem',
                flexWrap: 'wrap',
                marginLeft: wIdx > 0 ? `min(${wIdx * 16}px, 24%)` : '0px',
                paddingLeft: wIdx > 0 ? '0.65rem' : '0px',
                borderLeft: wIdx > 0 ? '2px solid var(--color-primary)' : 'none',
                paddingBottom: wIdx < weightRows.length - 1 ? '0.45rem' : 0,
                borderBottom: wIdx < weightRows.length - 1 ? '1px dashed var(--color-border)' : 'none',
              }}
            >
              {row.weight ? (
                <span
                  style={{
                    fontWeight: 800,
                    color: 'var(--color-primary)',
                    fontSize: '0.92rem',
                    backgroundColor: 'var(--color-primary-soft)',
                    padding: '0.2rem 0.55rem',
                    borderRadius: '8px',
                    minWidth: '54px',
                    textAlign: 'center',
                    flexShrink: 0,
                  }}
                >
                  {row.weight}{unit}
                </span>
              ) : (
                <span
                  style={{
                    fontWeight: 700,
                    color: 'var(--color-text-tertiary)',
                    fontSize: '0.85rem',
                    padding: '0.2rem 0.4rem',
                    flexShrink: 0,
                  }}
                >
                  ×
                </span>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', flex: 1, alignItems: 'flex-start' }}>
                {row.items.map(({ set, index }) => {
                  const rawTags = set.tags || (set.rirColor ? [set.rirColor] : []);
                  const sortedTags = getSortedTagsMeta(rawTags);
                  const primary = sortedTags[0];

                  return (
                    <div
                      key={set.id || index}
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '3px',
                      }}
                    >
                      <div
                        style={{
                          minHeight: '32px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          backgroundColor: primary ? primary.tint : 'var(--color-bg-card)',
                          border: `1.5px solid ${primary ? primary.border : 'var(--color-border)'}`,
                          borderRadius: '8px',
                          padding: '3px 8px',
                        }}
                      >
                        <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--color-text-primary)' }}>
                          {set.reps || '—'}
                        </span>

                        {sortedTags.length > 0 && (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            {sortedTags.map((tagMeta) => (
                              <span
                                key={tagMeta.label}
                                title={isRu ? tagMeta.titleRu : tagMeta.titleEn}
                                style={{
                                  fontSize: '0.68rem',
                                  lineHeight: 1.15,
                                  backgroundColor: tagMeta.bg,
                                  color: '#ffffff',
                                  padding: '1px 5px',
                                  borderRadius: '5px',
                                  fontWeight: 800,
                                  letterSpacing: '-0.01em',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {tagMeta.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {set.comment && set.comment.trim() !== '' && (
                        <span
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--color-text-secondary)',
                            fontStyle: 'italic',
                            maxWidth: '140px',
                            textAlign: 'center',
                            lineHeight: 1.2,
                          }}
                        >
                          {set.comment}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      );
  };

  const renderExercise = (ex: ExerciseRow, idx: number, indent: number = 0) => {
    const thumbUrl = resolveExerciseThumb(ex.name, currentUser?.wheelGroups);
    return (
    <div
      key={ex.id}
      className={`summary-ex-card ${ex.isBonus ? 'summary-ex-bonus' : ''}`}
      style={{
        paddingLeft: indent > 0 ? `${1.1 + indent * 1.2}rem` : undefined,
        borderColor: ex.dropped ? 'var(--color-danger)' : ex.isBonus ? '#f59e0b' : undefined,
        borderStyle: ex.isBonus ? 'dashed' : undefined,
        borderWidth: ex.isBonus ? '1.5px' : undefined,
        borderLeft: ex.isBonus ? '4px solid #f59e0b' : undefined,
        background: ex.isBonus
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.11) 0%, var(--color-bg-input) 100%)'
          : undefined,
        opacity: ex.dropped ? 0.6 : 1,
      }}
    >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textAlign: 'left', flex: 1, minWidth: 0 }}>
                {thumbUrl && (
                  <WheelThumb
                    src={thumbUrl}
                    alt={ex.name}
                    size={44}
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem', fontSize: '1.08rem', textDecoration: ex.dropped ? 'line-through' : 'none' }}>
                      {indent > 0 && <ArrowRight size={15} color="var(--color-primary)" />}
                      <span style={{ color: ex.isBonus ? '#f59e0b' : 'var(--color-primary)', fontSize: '0.82rem', opacity: 0.85 }}>#{idx+1}</span>
                      <span>{ex.name}</span>
                      {ex.isBonus && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            letterSpacing: '0.04em',
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(245, 158, 11, 0.22)',
                            color: '#d97706',
                            border: '1px solid rgba(245, 158, 11, 0.5)',
                          }}
                        >
                          <Star size={10} fill="currentColor" /> {t('bonus_short', 'БОНУС')}
                        </span>
                      )}
                      {ex.handle && (() => {
                        const handleThumb = resolveHandleThumb(ex.handle, currentUser?.handles);
                        return (
                          <span
                            title={t('handle_label', 'Handle / Grip')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '2px 7px 2px 3px',
                              borderRadius: '999px',
                              backgroundColor: 'rgba(59, 130, 246, 0.14)',
                              color: 'var(--color-primary)',
                              border: '1px solid rgba(59, 130, 246, 0.35)',
                            }}
                          >
                            {handleThumb ? (
                              <WheelThumb src={handleThumb} fallbackIcon="repeat" alt={ex.handle} size={18} />
                            ) : (
                              <GripHorizontal size={11} />
                            )}
                            {ex.handle}
                          </span>
                        );
                      })()}
                      {ex.isCircuit && <Link size={15} color="var(--color-streak-plan)" />}
                      {ex.dropped && <span style={{ color: 'var(--color-danger)', fontSize: '0.95rem', fontWeight: 900 }}>✕</span>}
                  </h3>
                  {ex.notes && (
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-secondary)', fontStyle: 'italic', display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
                          <ClipboardList size={14} style={{ marginTop: '2px', flexShrink: 0 }} /> {ex.notes}
                      </p>
                  )}
                </div>
            </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center', justifyContent: 'flex-start' }}>
            {renderGroupedSets(
              ex.sets,
              Boolean(ex.isCardio || isCardioExerciseName(ex.name, currentUser?.wheelGroups))
            )}
        </div>

        {/* Render swap children */}
        {ex.children && ex.children.length > 0 && (
          <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {ex.children.map((child, cIdx) => {
              const childThumb = resolveExerciseThumb(child.name, currentUser?.wheelGroups);
              return (
              <div key={child.id} style={{ paddingLeft: '0.85rem', borderLeft: '2px solid var(--color-primary)', marginLeft: '0.35rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.4rem' }}>
                  <ArrowRight size={14} color="var(--color-primary)" />
                  {childThumb && (
                    <WheelThumb src={childThumb} alt={child.name} size={24} />
                  )}
                  <strong style={{ fontSize: '0.95rem' }}>{child.name || `Swap ${cIdx + 1}`}</strong>
                </div>
                {child.notes && (
                  <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.78rem', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                    <ClipboardList size={12} style={{ marginRight: '0.25rem' }} />{child.notes}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  {renderGroupedSets(
                    child.sets,
                    Boolean(child.isCardio || isCardioExerciseName(child.name, currentUser?.wheelGroups))
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
    </div>
    );
  };

  return (
    <div className="workout-modal-overlay" onClick={onClose}>
      <div className="card full-screen-modal summary-modal-card" onClick={(e) => e.stopPropagation()}>
        
        <div className="form-header">
          <div style={{ textAlign: 'left', minWidth: 0 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                {formatDate(workout.date)}
            </span>
            <h2 style={{ margin: 0, fontSize: '1.35rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{workout.type || t('untiltled_workout', 'Untitled Workout')}</h2>
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexShrink: 0 }}>
              <button
                className="icon-btn"
                onClick={handleCopyAsText}
                style={copiedText ? { color: 'var(--color-success)' } : undefined}
                title={t('copy_workout_text', 'Копировать текстом (для вставки/дублирования)')}
              >
                {copiedText ? <Check size={18} /> : <Copy size={18} />}
              </button>
              <button className="icon-btn" onClick={() => onEdit(workout)} title={t('edit', 'Edit')}><Edit3 size={18} /></button>
              <button className="icon-btn" onClick={() => onDelete(workout.id)} style={{ color: 'var(--color-danger)' }} title={t('delete', 'Delete')}><Trash2 size={18} /></button>
              <div style={{ width: '1px', height: '20px', background: 'var(--color-border)', margin: '0 0.25rem' }} />
              <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
        </div>

        <div className="form-body summary-body">
          {(workout.duration || timeRangeText || workout.bodyWeight || (workout.supplements && workout.supplements.length > 0)) && (
            <div className="summary-meta-row">
               {(workout.duration || timeRangeText) && (
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                   <div style={{ backgroundColor: 'var(--color-bg-card)', padding: '0.55rem', borderRadius: '50%', border: '1px solid var(--color-border)' }}><Clock size={17} color="var(--color-primary)" /></div>
                   <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>{t('duration', 'Duration')}</div>
                      <strong style={{ fontSize: '0.95rem' }}>
                        {workout.duration ? `${workout.duration} ${t('min_short', 'min')}` : timeRangeText}
                      </strong>
                      {workout.duration && timeRangeText && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-primary)', fontWeight: 700 }}>
                          {timeRangeText}
                        </div>
                      )}
                   </div>
               </div>
               )}
               {workout.bodyWeight && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{ backgroundColor: 'var(--color-bg-card)', padding: '0.55rem', borderRadius: '50%', border: '1px solid var(--color-border)' }}><Scale size={17} color="var(--color-primary)" /></div>
                      <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: '0.68rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>{t('weight', 'Weight')}</div>
                          <strong style={{ fontSize: '0.95rem' }}>{workout.bodyWeight} {unit}</strong>
                      </div>
                  </div>
               )}
               {workout.supplements && workout.supplements.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{ backgroundColor: 'var(--color-bg-card)', padding: '0.55rem', borderRadius: '50%', border: '1px solid var(--color-border)' }}><Zap size={17} color="var(--color-primary)" /></div>
                      <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: '0.68rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>{t('supps', 'Supps')}</div>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>{workout.supplements.map(s => <span key={s} style={{ fontSize: '0.78rem', fontWeight: 600 }}>{s}</span>)}</div>
                      </div>
                  </div>
               )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'stretch' }}>
             {workout.exercises.map((ex, idx) => renderExercise(ex, idx))}
          </div>

          {workout.notes && (
              <div style={{ padding: '0.9rem 1rem', borderLeft: '4px solid var(--color-primary)', backgroundColor: 'var(--color-bg-input)', borderRadius: '0 var(--radius-md) var(--radius-md) 0', textAlign: 'left' }}>
                  <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--color-primary)' }}>{t('notes_label', 'Notes')}</h4>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>{workout.notes}</p>
              </div>
          )}
        </div>

        <div className="form-footer">
            <button className="btn-secondary" onClick={onClose}>{t('close', 'Close')}</button>
            <button className="btn-primary" onClick={() => onEdit(workout)}>{t('edit_workout', 'Edit Workout')}</button>
        </div>
      </div>
    </div>
  );
};
