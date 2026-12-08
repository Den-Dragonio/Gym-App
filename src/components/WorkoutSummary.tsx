import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../contexts/SettingsContext';
import { 
  Edit3, Trash2, X, Clock, Scale, 
  ClipboardList, Zap, Link, ArrowRight
} from 'lucide-react';
import { resolveWorkoutTimes } from '../utils/timeUtils';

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

const getRirLabel = (rir: string) => {
    switch(rir) {
        case 'warmup': return 'R';
        case 'approx': return '~';
        case 'rir_2_3': case 'green': return '@';
        case 'rir_1': return 'R1';
        case 'till_failure': case 'red0': return '&';
        case 'failure': case 'redNeg': return '&&';
        case 'cheating': return 'ch';
        case 'red': return '!';
        default: return '';
    }
};

const getRirColor = (rir: string) => {
    switch(rir) {
        case 'warmup': return 'rgba(59, 130, 246, 0.4)';
        case 'approx': return 'rgba(148, 163, 184, 0.4)';
        case 'rir_2_3': case 'green': return 'rgba(34, 197, 94, 0.4)';
        case 'rir_1': return 'rgba(20, 184, 166, 0.4)';
        case 'till_failure': return 'rgba(234, 179, 8, 0.4)';
        case 'failure': case 'redNeg': return 'rgba(239, 68, 68, 0.4)';
        case 'cheating': return 'rgba(168, 85, 247, 0.4)';
        default: return 'var(--color-bg-input)';
    }
};

const getRirBorderColor = (rir: string) => {
    switch(rir) {
        case 'warmup': return '#3b82f6';
        case 'approx': return '#94a3b8';
        case 'rir_2_3': case 'green': return '#22c55e';
        case 'rir_1': return '#14b8a6';
        case 'till_failure': case 'red0': return '#eab308';
        case 'failure': case 'redNeg': return '#ef4444';
        case 'cheating': return '#a855f7';
        case 'red': return '#ef4444';
        default: return 'var(--color-border)';
    }
};

export const WorkoutSummary = ({ workout, onClose, onEdit, onDelete }: WorkoutSummaryProps) => {
  const { t, i18n } = useTranslation();
  const { formatDate } = useSettings();
  const unit = i18n.language === 'ru' ? 'кг' : 'kg';
  const { startTime, endTime } = resolveWorkoutTimes(workout);
  const timeRangeText = startTime && endTime ? `${startTime} – ${endTime}` : startTime || endTime;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const renderGroupedSets = (sets: SetDetails[]) => {
      let lastEffectiveWeight = '';

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%' }}>
          {sets.map((set, sIdx) => {
            const currentWeight = (set.weight || '').trim();
            const isNewWeight = currentWeight !== '' && currentWeight !== lastEffectiveWeight;
            const displayWeight = currentWeight || lastEffectiveWeight;
            if (currentWeight !== '') lastEffectiveWeight = currentWeight;

            const rirTags = set.tags || (set.rirColor ? [set.rirColor] : []);
            const mainTag = rirTags[0] || 'white';
            const stepIndent = Math.min(sIdx, 5) * 10;

            return (
              <div
                key={set.id || sIdx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  flexWrap: 'wrap',
                  marginLeft: `${stepIndent}px`,
                  paddingLeft: '0.55rem',
                  borderLeft: `2px solid ${isNewWeight ? 'var(--color-primary)' : 'var(--color-border)'}`,
                }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-text-tertiary)', minWidth: '20px' }}>
                  #{sIdx + 1}
                </span>

                {displayWeight && (
                  <span
                    style={{
                      fontWeight: isNewWeight ? 800 : 600,
                      color: isNewWeight ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                      fontSize: '0.92rem',
                      minWidth: '52px',
                    }}
                  >
                    {displayWeight}{unit}
                  </span>
                )}

                <span style={{ color: 'var(--color-text-tertiary)', fontSize: '0.85rem' }}>×</span>

                <div
                  style={{
                    minWidth: '30px',
                    height: '26px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: getRirColor(mainTag),
                    border: `1px solid ${getRirBorderColor(mainTag)}`,
                    borderRadius: '6px',
                    position: 'relative',
                    padding: '0 6px',
                    boxShadow: rirTags.length > 1 ? '0 0 0 2px var(--color-bg-card), 2px 2px 0 2px var(--color-primary)' : 'none',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>{set.reps}</span>
                  {rirTags.map((tag, tIdx) => (
                    tag !== 'white' && (
                      <span
                        key={tIdx}
                        style={{
                          fontSize: '0.5rem',
                          position: 'absolute',
                          top: `${-6 - tIdx * 4}px`,
                          right: `${-6 + tIdx * 4}px`,
                          backgroundColor: getRirBorderColor(tag),
                          color: 'white',
                          padding: '0px 3px',
                          borderRadius: '4px',
                          fontWeight: 900,
                          zIndex: 10 - tIdx,
                        }}
                      >
                        {getRirLabel(tag)}
                      </span>
                    )
                  ))}
                </div>

                {set.comment && set.comment.trim() !== '' && (
                  <span
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--color-text-secondary)',
                      fontStyle: 'italic',
                      backgroundColor: 'var(--color-bg-card)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '999px',
                      padding: '0.12rem 0.55rem',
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
  };

  const renderExercise = (ex: ExerciseRow, idx: number, indent: number = 0) => (
    <div key={ex.id} className="summary-ex-card" style={{ 
        paddingLeft: indent > 0 ? `${1.1 + indent * 1.2}rem` : undefined,
        borderColor: ex.dropped ? 'var(--color-danger)' : undefined,
        opacity: ex.dropped ? 0.6 : 1
    }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
            <div style={{ textAlign: 'left' }}>
                <h3 style={{ margin: '0 0 0.35rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.08rem', textDecoration: ex.dropped ? 'line-through' : 'none' }}>
                    {indent > 0 && <ArrowRight size={15} color="var(--color-primary)" />}
                    <span style={{ color: 'var(--color-primary)', fontSize: '0.82rem', opacity: 0.75 }}>#{idx+1}</span>
                    {ex.name}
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center', justifyContent: 'flex-start' }}>
            {renderGroupedSets(ex.sets)}
        </div>

        {/* Render swap children */}
        {ex.children && ex.children.length > 0 && (
          <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {ex.children.map((child, cIdx) => (
              <div key={child.id} style={{ paddingLeft: '0.85rem', borderLeft: '2px solid var(--color-primary)', marginLeft: '0.35rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.4rem' }}>
                  <ArrowRight size={14} color="var(--color-primary)" />
                  <strong style={{ fontSize: '0.95rem' }}>{child.name || `Swap ${cIdx + 1}`}</strong>
                </div>
                {child.notes && (
                  <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.78rem', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                    <ClipboardList size={12} style={{ marginRight: '0.25rem' }} />{child.notes}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  {renderGroupedSets(child.sets)}
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );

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
