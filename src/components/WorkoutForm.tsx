import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Plus, Trash2, CheckCircle2, ChevronDown, Link, Unlink, Clock, MessageSquare,
  ArrowRight, X, Star, GripHorizontal
} from 'lucide-react';
import './WorkoutForm.css';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getUserDocument, updateWorkout } from '../firebase/db';
import { WheelThumb } from './WheelThumb';
import {
  getLocalizedExerciseName,
  isCardioExerciseName,
  resolveExerciseThumb,
  resolveHandleThumb,
  resolveHandles,
  type HandleOption,
} from '../utils/wheelConfig';
import {
  addMinutesToHHMM,
  diffMinutesHHMM,
  parseHHMM,
  resolveWorkoutTimes,
} from '../utils/timeUtils';

const DEFAULT_WORKOUT_NAMES = ['Split', 'Full Body', 'Cardio', 'Chest & Triceps', 'Back & Biceps', 'Leg Day', 'Dancing', 'Boxing', 'Basketball', 'Football', 'Tennis', 'Swimming', 'Yoga', 'Pilates'];
const DEFAULT_EXERCISES = ['Bench Press', 'Squat', 'Deadlift', 'Pull-up', 'Push-up', 'Bicep Curl', 'Sprint', 'Leg Press'];
const DEFAULT_SUPPLEMENTS = ['Magnesium', 'Collagen', 'Vitamin B', 'Vitamin C', 'BCAA', 'Whey Protein', 'Arginine'];

type RirTag = 'warmup' | 'approx' | 'rir_2_3' | 'rir_1' | 'till_failure' | 'failure' | 'cheating' | 'weight_up';

interface SetDetails {
  id: string;
  weight: string; 
  reps: string;
  tags: RirTag[];
  comment?: string;
}

type SetField = 'weight' | 'reps' | 'tags' | 'comment';

interface ExerciseRow {
  id: string;
  name: string;
  isCircuit: boolean; 
  isBonus?: boolean;
  handle?: string;
  sets: SetDetails[];
  notes?: string;
  dropped?: boolean;
  children?: ExerciseRow[]; // swapped exercises (max 5 deep)
}

interface WorkoutFormProps {
  onClose: () => void;
  date: Date;
  initialData?: any;
  onSuccess?: (workout: any) => void;
}

const makeEmptySets = (prefix: string): SetDetails[] => [
  { id: `${prefix}-1`, weight: '', reps: '', tags: [] },
  { id: `${prefix}-2`, weight: '', reps: '', tags: [] },
  { id: `${prefix}-3`, weight: '', reps: '', tags: [] }
];

const TAG_COLOR_MAP: Record<string, string> = {
  warmup: 'rgba(59, 130, 246, 0.4)',      // Blue
  approx: 'rgba(148, 163, 184, 0.4)',      // Gray/Slate
  rir_2_3: 'rgba(34, 197, 94, 0.4)',      // Green
  rir_1: 'rgba(20, 184, 166, 0.4)',       // Teal (RIR 1)
  till_failure: 'rgba(234, 179, 8, 0.4)',  // Yellow/Orange (&)
  failure: 'rgba(239, 68, 68, 0.4)',       // Red (&&)
  cheating: 'rgba(168, 85, 247, 0.4)',     // Purple (ch)
  weight_up: 'rgba(16, 185, 129, 0.34)'    // Emerald (⬆️ increase next session)
};

const getSetBoxBackground = (tags: RirTag[]) => {
  if (tags.length === 0) return 'var(--color-bg-card)';
  if (tags.length === 1) return TAG_COLOR_MAP[tags[0]];
  
  const colors = tags.map(t => TAG_COLOR_MAP[t] || 'var(--color-bg-card)');
  const step = 100 / colors.length;
  // Use hard stops for each color share
  const gradientParts = colors.map((color, i) => `${color} ${i * step}% ${(i + 1) * step}%`);
  return `linear-gradient(135deg, ${gradientParts.join(', ')})`;
};

const oldColorToTag = (color: string): RirTag => {
  switch(color) {
    case 'warmup': return 'warmup';
    case 'approx': return 'approx';
    case 'green': return 'rir_2_3';
    case 'red0': case 'red': return 'till_failure';
    case 'redNeg': return 'failure';
    case 'cheating': return 'cheating';
    default: return 'approx';
  }
};

export const WorkoutForm = ({ onClose, date, initialData, onSuccess }: WorkoutFormProps) => {
  const { t, i18n } = useTranslation();
  const { currentUser } = useAuth();
  const { formatDate } = useSettings();
  const unit = i18n.language === 'ru' ? 'кг' : 'kg';
  
  const resolvedInitialTimes = initialData
    ? resolveWorkoutTimes(initialData)
    : { startTime: '', endTime: '' };

  const [workoutName, setWorkoutName] = useState(initialData?.type || '');
  const [bodyWeight, setBodyWeight] = useState(initialData?.bodyWeight || '');
  const [showWorkoutDropdown, setShowWorkoutDropdown] = useState(false);
  const [durationStr, setDurationStr] = useState(initialData?.duration || ''); 
  const [startTimeStr, setStartTimeStr] = useState(resolvedInitialTimes.startTime);
  const [endTimeStr, setEndTimeStr] = useState(resolvedInitialTimes.endTime);
  const [notes, setNotes] = useState(initialData?.notes || '');
  
  const [selectedSupplements, setSelectedSupplements] = useState<string[]>(initialData?.supplements || []);
  const [suppDropdownOpen, setSuppDropdownOpen] = useState(false);

  const [focusedExerciseRow, setFocusedExerciseRow] = useState<string | null>(null);

  // Dynamic lists from profile
  const [userWorkoutNames, setUserWorkoutNames] = useState<string[]>(DEFAULT_WORKOUT_NAMES);
  const [userSupplements, setUserSupplements] = useState<string[]>(DEFAULT_SUPPLEMENTS);
  const [userExercises, setUserExercises] = useState<string[]>(DEFAULT_EXERCISES);
  const [userHandles, setUserHandles] = useState<HandleOption[]>(() => resolveHandles());

  useEffect(() => {
    const fetchUserLists = async () => {
      if (!currentUser?.uid) return;
      const profile = await getUserDocument(currentUser.uid);
      if (profile) {
        if (profile.workoutNames) setUserWorkoutNames(profile.workoutNames);
        if (profile.supplements) setUserSupplements(profile.supplements);
        if (profile.exerciseNames) setUserExercises(profile.exerciseNames);
        setUserHandles(resolveHandles(profile.handles));
      }
    };
    fetchUserLists();
  }, [currentUser, initialData]);

  const [rows, setRows] = useState<ExerciseRow[]>(() => {
    if (initialData?.exercises) {
        return initialData.exercises.map((row: any) => ({
            ...row,
            sets: row.sets.map((s: any) => ({
                ...s,
                tags: s.tags || (s.rirColor ? [oldColorToTag(s.rirColor)] : []),
                comment: s.comment || '',
            }))
        }));
    }
    const initialRows: ExerciseRow[] = [];
    for (let i = 0; i < 5; i++) {
        initialRows.push({
            id: `row-${i}`,
            name: '',
            isCircuit: false,
            notes: '',
            sets: makeEmptySets(`set-${i}`)
        });
    }
    return initialRows;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const addRow = () => {
    const id = Date.now().toString();
    setRows([...rows, {
      id,
      name: '',
      isCircuit: false,
      notes: '',
      sets: makeEmptySets(`s-${id}`)
    }]);
  };

  const removeRow = (rowId: string) => {
    setRows(rows.filter(r => r.id !== rowId));
  };

  const updateRow = (rowId: string, field: string, value: any) => {
    setRows(rows.map(r => r.id === rowId ? { ...r, [field]: value } : r));
  };

  // --- Drop: simple toggle ---
  const toggleDrop = (rowId: string) => {
    setRows(rows.map(r => r.id === rowId ? { ...r, dropped: !r.dropped } : r));
  };

  // --- Swap: add child exercise row (max 5 deep) ---
  const getSwapDepth = (row: ExerciseRow): number => {
    if (!row.children || row.children.length === 0) return 0;
    return row.children.length;
  };

  const addSwap = (rowId: string) => {
    setRows(rows.map(r => {
      if (r.id === rowId) {
        const depth = getSwapDepth(r);
        if (depth >= 5) return r;
        const childId = `swap-${rowId}-${Date.now()}`;
        const newChild: ExerciseRow = {
          id: childId,
          name: '',
          isCircuit: false,
          notes: '',
          sets: makeEmptySets(childId),
        };
        return { ...r, children: [...(r.children || []), newChild] };
      }
      return r;
    }));
  };

  const updateChild = (parentId: string, childId: string, field: string, value: any) => {
    setRows(rows.map(r => {
      if (r.id === parentId && r.children) {
        return {
          ...r,
          children: r.children.map(c => c.id === childId ? { ...c, [field]: value } : c)
        };
      }
      return r;
    }));
  };

  const removeChild = (parentId: string, childId: string) => {
    setRows(rows.map(r => {
      if (r.id === parentId && r.children) {
        return { ...r, children: r.children.filter(c => c.id !== childId) };
      }
      return r;
    }));
  };

  const updateChildSet = (parentId: string, childId: string, setId: string, field: SetField, value: any) => {
    let finalValue = value;
    if (field === 'weight') finalValue = validateWeight(value);
    setRows(rows.map(r => {
      if (r.id === parentId && r.children) {
        return {
          ...r,
          children: r.children.map(c => {
            if (c.id === childId) {
              return { ...c, sets: c.sets.map(s => {
                if (s.id === setId) {
                  if (field === 'tags') {
                    const tag = value as RirTag;
                    const tags = s.tags.includes(tag) ? s.tags.filter(t => t !== tag) : [...s.tags, tag];
                    return { ...s, tags };
                  }
                  return { ...s, [field]: finalValue };
                }
                return s;
              }) };
            }
            return c;
          })
        };
      }
      return r;
    }));
  };

  const addSetToChild = (parentId: string, childId: string) => {
    setRows(rows.map(r => {
      if (r.id === parentId && r.children) {
        return {
          ...r,
          children: r.children.map(c => {
            if (c.id === childId) {
              const lastSet = c.sets[c.sets.length - 1];
              return { ...c, sets: [...c.sets, { id: Date.now().toString(), weight: lastSet?.weight || '', reps: lastSet?.reps || '', tags: lastSet?.tags || [], comment: '' }] };
            }
            return c;
          })
        };
      }
      return r;
    }));
  };

  const removeSetFromChild = (parentId: string, childId: string, setId: string) => {
    setRows(rows.map(r => {
      if (r.id === parentId && r.children) {
        return {
          ...r,
          children: r.children.map(c => {
            if (c.id === childId) {
              if (c.sets.length <= 1) return c;
              return { ...c, sets: c.sets.filter(s => s.id !== setId) };
            }
            return c;
          })
        };
      }
      return r;
    }));
  };

  const validateWeight = (val: string) => {
      return val.replace(/[^0-9.,]/g, '');
  };

  const updateSet = (rowId: string, setId: string, field: SetField, value: any) => {
    let finalValue = value;
    if (field === 'weight') finalValue = validateWeight(value);
    setRows(rows.map(r => {
      if (r.id === rowId) {
        return { ...r, sets: r.sets.map(s => {
          if (s.id === setId) {
            if (field === 'tags') {
              const tag = value as RirTag;
              const tags = s.tags.includes(tag) ? s.tags.filter(t => t !== tag) : [...s.tags, tag];
              return { ...s, tags };
            }
            return { ...s, [field]: finalValue };
          }
          return s;
        }) };
      }
      return r;
    }));
  };

  const addSetToRow = (rowId: string) => {
    setRows(rows.map(r => {
      if (r.id === rowId) {
        const lastSet = r.sets[r.sets.length - 1];
        return { ...r, sets: [...r.sets, { id: Date.now().toString(), weight: lastSet ? lastSet.weight : '', reps: lastSet ? lastSet.reps : '', tags: lastSet ? lastSet.tags : [], comment: '' }] };
      }
      return r;
    }));
  };

  const removeSetFromRow = (rowId: string, setId: string) => {
    setRows(rows.map(r => {
      if (r.id === rowId) {
        if (r.sets.length <= 1) return r; 
        return { ...r, sets: r.sets.filter(s => s.id !== setId) };
      }
      return r;
    }));
  };

  const toggleSupplement = (supp: string) => {
    if (!selectedSupplements.includes(supp)) {
      setSelectedSupplements([...selectedSupplements, supp]);
    }
    setSuppDropdownOpen(false);
  };

  const handleStartTimeChange = (val: string) => {
    setStartTimeStr(val);
    if (val && endTimeStr) {
      const diff = diffMinutesHHMM(val, endTimeStr);
      if (diff !== null) setDurationStr(String(diff));
    } else if (val && durationStr) {
      const dur = parseInt(durationStr, 10);
      if (!Number.isNaN(dur) && dur > 0) {
        const computedEnd = addMinutesToHHMM(val, dur);
        if (computedEnd) setEndTimeStr(computedEnd);
      }
    }
  };

  const handleEndTimeChange = (val: string) => {
    setEndTimeStr(val);
    if (startTimeStr && val) {
      const diff = diffMinutesHHMM(startTimeStr, val);
      if (diff !== null) setDurationStr(String(diff));
    }
  };

  const handleDurationChange = (val: string) => {
    setDurationStr(val);
    const dur = parseInt(val, 10);
    if (startTimeStr && !Number.isNaN(dur) && dur >= 0) {
      const computedEnd = addMinutesToHHMM(startTimeStr, dur);
      if (computedEnd) setEndTimeStr(computedEnd);
    }
  };

  const handleSave = async () => {
     if (!currentUser?.uid) return;
     const baseDate = new Date(initialData?.date || date.toISOString());
     const parsedStart = parseHHMM(startTimeStr);
     if (parsedStart && !Number.isNaN(baseDate.getTime())) {
       baseDate.setHours(parsedStart.hh, parsedStart.mm, 0, 0);
     }

     let computedDuration = durationStr;
     if (!computedDuration && startTimeStr && endTimeStr) {
       const diff = diffMinutesHHMM(startTimeStr, endTimeStr);
       if (diff !== null) computedDuration = String(diff);
     }

     const workoutData = {
        userId: currentUser.uid,
        date: !Number.isNaN(baseDate.getTime()) ? baseDate.toISOString() : (initialData?.date || date.toISOString()),
        type: workoutName,
        duration: computedDuration,
        startTime: startTimeStr,
        endTime: endTimeStr,
        bodyWeight: bodyWeight,
        supplements: selectedSupplements,
        notes: notes,
        exercises: rows
          .filter((r) => r.name.trim() !== '')
          .map((r) => ({
            ...r,
            ...(r.handle ? { handle: r.handle } : {}),
          })),
      };

     try {
       if (initialData?.id) {
          await updateWorkout(initialData.id, workoutData);
          if (onSuccess) onSuccess({ id: initialData.id, ...workoutData });
       } else {
          const docRef = await addDoc(collection(db, 'workouts'), workoutData);
          if (onSuccess) onSuccess({ id: docRef.id, ...workoutData });
       }
       window.dispatchEvent(new CustomEvent('workout-saved'));
       onClose();
     } catch (err) {
       console.error(err);
     }
  };

  // Compute progressive step depth ONLY when weight changes across consecutive sets
  const getWeightStepDepths = (sets: SetDetails[]): number[] => {
    const depths: number[] = [];
    let currentDepth = 0;
    let lastEffectiveWeight = '';
    sets.forEach((s, idx) => {
      const w = (s.weight || '').trim();
      if (idx === 0) {
        lastEffectiveWeight = w;
      } else if (w !== '' && w !== lastEffectiveWeight) {
        lastEffectiveWeight = w;
        currentDepth++;
      }
      depths.push(currentDepth);
    });
    return depths;
  };

  // Render a set row ("лесенкой" by weight change, or time picker for cardio, with inline comment)
  const renderSetBox = (set: SetDetails, sIdx: number, weightDepth: number, onUpdate: (setId: string, field: SetField, value: any) => void, onRemove: (setId: string) => void, isCardioRow = false) => (
    <div
      key={set.id}
      className="set-box set-box-tree"
      style={{
        background: getSetBoxBackground(set.tags),
        ['--tree-indent' as string]: isCardioRow ? '0px' : `${Math.min(weightDepth, 5) * 14}px`,
      }}
    >
      <div className="set-main-line">
        <span className="set-label">#{sIdx + 1}</span>
        {isCardioRow ? (
          <>
            <div className="set-inputs" style={{ gap: '0.35rem' }}>
              <Clock size={14} color="var(--color-primary)" />
              <input
                type="text"
                className="reps-input"
                style={{ width: '92px' }}
                placeholder={i18n.language === 'ru' ? '20 мин' : '20m / 20:30'}
                value={set.reps}
                onChange={(e) => onUpdate(set.id, 'reps', e.target.value)}
              />
            </div>
            <div className="set-tags-grid">
              <button
                type="button"
                title={i18n.language === 'ru' ? 'Примерно (?)' : 'Approximate (?)'}
                className={`tag-btn tag-approx ${set.tags.includes('approx') ? 'active' : ''}`}
                onClick={() => onUpdate(set.id, 'tags', 'approx')}
              >
                ?
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="set-inputs">
              <input type="text" className="weight-input" placeholder={unit} value={set.weight} onChange={(e) => onUpdate(set.id, 'weight', e.target.value)} />
              <span className="set-divider">×</span>
              <input type="text" className="reps-input" placeholder="rps" value={set.reps} onChange={(e) => onUpdate(set.id, 'reps', e.target.value)} />
            </div>
            <div className="set-tags-grid">
              {[
                { id: 'warmup', label: 'R', color: 'warmup', title: i18n.language === 'ru' ? 'Разминка (R)' : 'Warmup (R)' },
                { id: 'approx', label: '?', color: 'approx', title: i18n.language === 'ru' ? 'Примерно (?)' : 'Approximate (?)' },
                { id: 'rir_2_3', label: '@', color: 'rir-2-3', title: i18n.language === 'ru' ? 'РИР 1-2 (@)' : 'RIR 1-2 (@)' },
                { id: 'till_failure', label: '&', color: 'till-failure', title: i18n.language === 'ru' ? 'РИР 0 (&)' : 'RIR 0 (&)' },
                { id: 'failure', label: '&&', color: 'failure', title: i18n.language === 'ru' ? 'В отказ / РИР -1 (&&)' : 'To failure / RIR -1 (&&)' },
                { id: 'cheating', label: 'ch', color: 'cheating', title: i18n.language === 'ru' ? 'Читинг (ch)' : 'Cheating (ch)' },
                { id: 'weight_up', label: '⬆️', color: 'weight-up', title: i18n.language === 'ru' ? 'Поднять вес на следующей тренировке (⬆️)' : 'Increase weight next session (⬆️)' }
              ].map(tag => (
                <button 
                  key={tag.id}
                  type="button"
                  title={tag.title}
                  className={`tag-btn tag-${tag.color} ${set.tags.includes(tag.id as RirTag) ? 'active' : ''}`}
                  onClick={() => onUpdate(set.id, 'tags', tag.id)}
                >
                  {tag.label}
                </button>
              ))}
            </div>
          </>
        )}
        <button type="button" className="del-set" onClick={() => onRemove(set.id)} title={t('delete', 'Delete')}>&times;</button>
      </div>
      <div className="set-comment-row">
        <MessageSquare size={12} color="var(--color-text-tertiary)" style={{ flexShrink: 0 }} />
        <input
          type="text"
          className="set-comment-input"
          placeholder={t('set_comment_placeholder', 'Комментарий к подходу...')}
          value={set.comment || ''}
          onChange={(e) => onUpdate(set.id, 'comment', e.target.value)}
        />
      </div>
    </div>
  );

  return (
    <div className="workout-modal-overlay">
      <div className="workout-form card glass full-screen-modal">
        <div className="form-header">
          <div style={{display: 'flex', flexDirection: 'column'}}>
             <span style={{ fontSize: '0.875rem', color: 'var(--color-primary)', fontWeight: 600 }}>{formatDate(date.toISOString())}</span>
             <h2>{initialData ? t('edit_workout', 'Edit Workout') : t('log_workout', 'Log Workout')}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>

        <div className="form-body no-scroll-wrapper">
          <div className="header-meta">
            <div className="workout-title-row">
                <div className="workout-title-container">
                <input 
                    type="text" 
                    className="input-field header-input minimal" 
                    placeholder={t('workout_type_placeholder', 'Workout Type (e.g. Cardio, Chest...)')}
                    value={workoutName}
                    onFocus={() => setShowWorkoutDropdown(true)}
                    onBlur={() => setTimeout(() => setShowWorkoutDropdown(false), 200)}
                    onChange={e => setWorkoutName(e.target.value)}
                    style={{ textAlign: 'left' }}
                />
                {showWorkoutDropdown && (
                    <div className="autocomplete-dropdown glass" style={{ width: '300px', left: '0' }}>
                    {userWorkoutNames.filter(n => n.toLowerCase().includes(workoutName.toLowerCase())).map(name => (
                        <div key={name} className="autocomplete-item" onClick={() => setWorkoutName(name)}>
                        {name}
                        </div>
                    ))}
                    </div>
                )}
                </div>

                <div className="workout-duration-container">
                    <Clock size={18} color="var(--color-primary)" />
                    <input 
                      type="number" 
                      className="minimal" 
                      style={{width: '52px', background: 'transparent', textAlign: 'center', fontSize: '1.1rem', fontWeight: 'bold'}} 
                      placeholder="—"
                      value={durationStr} 
                      onChange={e => handleDurationChange(e.target.value)} 
                    />
                    <span style={{color: 'var(--color-text-secondary)', fontSize: '0.82rem'}}>{t('min_short', 'min')}</span>
                </div>

                <div className="workout-time-range">
                  <label className="workout-time-chip" title={t('start_time', 'Start')}>
                    <span className="workout-time-label">{t('start_time', 'Начало')}</span>
                    <input
                      type="time"
                      className="minimal workout-time-input"
                      value={startTimeStr}
                      onChange={e => handleStartTimeChange(e.target.value)}
                    />
                  </label>
                  <span style={{ color: 'var(--color-text-tertiary)', fontWeight: 700 }}>–</span>
                  <label className="workout-time-chip" title={t('end_time', 'End')}>
                    <span className="workout-time-label">{t('end_time', 'Конец')}</span>
                    <input
                      type="time"
                      className="minimal workout-time-input"
                      value={endTimeStr}
                      onChange={e => handleEndTimeChange(e.target.value)}
                    />
                  </label>
                </div>
                
                <div className="workout-duration-container" title="Current Bodyweight">
                    <span>⚖️</span>
                    <input 
                      type="text" 
                      className="minimal" 
                      style={{width: '62px', background: 'transparent', textAlign: 'center', fontSize: '1.1rem', fontWeight: 'bold'}} 
                      value={bodyWeight} 
                      onChange={e => setBodyWeight(validateWeight(e.target.value))} 
                    />
                    <span style={{color: 'var(--color-text-secondary)', fontSize: '0.82rem'}}>{unit}</span>
                </div>
            </div>

            <div className="supplements-section" style={{ justifyContent: 'flex-start' }}>
              <div style={{ position: 'relative' }}>
                <button className="btn-secondary add-supp-btn" onClick={() => setSuppDropdownOpen(!suppDropdownOpen)}>
                  {t('add_supps', '+ Supps')} <ChevronDown size={14} />
                </button>
                {suppDropdownOpen && (
                  <div className="supp-dropdown glass">
                    {userSupplements.filter(s => !selectedSupplements.includes(s)).map(supp => (
                      <div key={supp} className="supp-item" onClick={() => toggleSupplement(supp)}>{supp}</div>
                    ))}
                  </div>
                )}
              </div>
              <div className="supp-tags">
                {selectedSupplements.map(supp => (
                  <span key={supp} className="supp-tag">
                    {supp} <button onClick={() => setSelectedSupplements(selectedSupplements.filter(s => s !== supp))}>&times;</button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="table-scroll-area">
              {rows.map((row) => {
                const rowThumb = resolveExerciseThumb(row.name, currentUser?.wheelGroups);
                return (
                <div key={row.id} className={`exercise-card ${row.dropped ? 'exercise-dropped' : ''} ${row.isBonus ? 'exercise-bonus' : ''}`}>
                  {/* Row 1: Circuit + Bonus + Thumb + Exercise Name + Delete */}
                  <div className="exercise-card-header" style={{ position: 'relative' }}>
                    <button 
                       type="button"
                       className={`circuit-btn ${row.isCircuit ? 'active' : ''}`} 
                       onClick={() => updateRow(row.id, 'isCircuit', !row.isCircuit)}
                       title="Super-Set"
                    >
                      {row.isCircuit ? <Link size={16} /> : <Unlink size={16} color="var(--color-text-tertiary)" />}
                    </button>

                      <button
                      type="button"
                      className={`bonus-btn ${row.isBonus ? 'active' : ''}`}
                      onClick={() => updateRow(row.id, 'isBonus', !row.isBonus)}
                      title={t('bonus_exercise_tip', 'Bonus exercise')}
                    >
                      <Star size={15} fill={row.isBonus ? 'currentColor' : 'none'} />
                    </button>

                    {rowThumb && (
                      <WheelThumb
                        src={rowThumb}
                        alt={row.name}
                        size={30}
                        className="form-ex-thumb"
                      />
                    )}

                    <input 
                      type="text" 
                      className="input-field minimal exercise-name-input" 
                      placeholder={t('exercise_name', 'Exercise name...')}
                      value={row.name}
                      onFocus={() => setFocusedExerciseRow(row.id)}
                      onBlur={() => setTimeout(() => setFocusedExerciseRow(null), 200)}
                      onChange={e => updateRow(row.id, 'name', e.target.value)}
                      style={row.dropped ? { textDecoration: 'line-through', opacity: 0.5 } : undefined}
                    />
                    {row.isBonus && (
                      <span className="bonus-pill-mini">{t('bonus_short', 'BONUS')}</span>
                    )}
                    {(userHandles.length > 0 || row.handle) && (
                      <label
                        title={t('handle_label', 'Handle / Grip')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: '1px solid var(--color-border)',
                          background: row.handle ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                          color: row.handle ? 'var(--color-primary)' : 'var(--color-text-tertiary)',
                          fontSize: '0.72rem',
                          maxWidth: '145px',
                          flexShrink: 0,
                        }}
                      >
                        {row.handle ? (
                          <WheelThumb
                            src={resolveHandleThumb(row.handle, userHandles)}
                            fallbackIcon="repeat"
                            alt={row.handle}
                            size={16}
                          />
                        ) : (
                          <GripHorizontal size={12} />
                        )}
                        <select
                          value={row.handle || ''}
                          onChange={(e) => updateRow(row.id, 'handle', e.target.value)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            outline: 'none',
                            maxWidth: '110px',
                            cursor: 'pointer',
                          }}
                        >
                          <option value="">{t('no_handle', 'No Handle')}</option>
                          {userHandles.map((h) => {
                            const hLabel = getLocalizedExerciseName({ name: h.name, nameRu: h.nameRu }, i18n.language || 'en');
                            return (
                              <option key={h.id} value={hLabel}>
                                {hLabel}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    )}
                    <button type="button" className="icon-btn" onClick={() => removeRow(row.id)} style={{ color: 'var(--color-text-tertiary)' }}>
                      <Trash2 size={16}/>
                    </button>

                    {focusedExerciseRow === row.id && (
                      <div className="autocomplete-dropdown glass" style={{position: 'absolute', top: '42px', left: '2rem', zIndex: 50, width: 'calc(100% - 5rem)'}}>
                        {userExercises.filter(ex => ex.toLowerCase().includes(row.name.toLowerCase())).map(ex => (
                          <div key={ex} className="autocomplete-item" onClick={() => updateRow(row.id, 'name', ex)}>{ex}</div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Row 2: Sets stacked ("лесенкой" when weight changes) + action buttons */}
                  <div className="exercise-sets-row" style={{ paddingLeft: '2rem' }}>
                    {(() => {
                      const depths = getWeightStepDepths(row.sets);
                      const rowIsCardio = isCardioExerciseName(row.name, currentUser?.wheelGroups);
                      return row.sets.map((set, sIdx) =>
                        renderSetBox(
                          set,
                          sIdx,
                          depths[sIdx] || 0,
                          (setId, field, value) => updateSet(row.id, setId, field, value),
                          (setId) => removeSetFromRow(row.id, setId),
                          rowIsCardio
                        )
                      );
                    })()}
                    
                    <div className="sets-actions-bar">
                      {row.dropped && <span className="drop-marker" title={t('dropped', 'Dropped')}>✕</span>}
                      <button type="button" className="add-set-mini" onClick={() => addSetToRow(row.id)} title={t('add_set', 'Add Set')}>
                        + {t('add_set', 'Подход')}
                      </button>
                      <button type="button" className="action-btn-mini swap-btn" onClick={() => addSwap(row.id)} title={t('swap_exercise', 'Switch Exercise')} disabled={getSwapDepth(row) >= 5}>
                        <ArrowRight size={16} />
                      </button>
                      <button type="button" className={`action-btn-mini drop-btn ${row.dropped ? 'drop-active' : ''}`} onClick={() => toggleDrop(row.id)} title={t('drop_exercise', 'Drop Exercise')}>
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Swap children (indented sub-exercises) */}
                  {row.children && row.children.map((child, cIdx) => (
                    <div key={child.id} className="swap-child-row" style={{ marginLeft: `${Math.min(cIdx + 1, 3) * 1.5}rem` }}>
                      <div className="swap-arrow-line">
                        <ArrowRight size={14} color="var(--color-primary)" />
                      </div>
                      <div className="swap-child-content">
                        <div className="exercise-card-header">
                          <input 
                            type="text" 
                            className="input-field minimal exercise-name-input" 
                            placeholder={t('new_exercise', 'New exercise...')}
                            value={child.name}
                            onChange={e => updateChild(row.id, child.id, 'name', e.target.value)}
                          />
                          <button className="icon-btn" onClick={() => removeChild(row.id, child.id)} style={{ color: 'var(--color-text-tertiary)' }}>
                            <Trash2 size={14}/>
                          </button>
                        </div>
                        <div className="exercise-sets-row">
                          {(() => {
                            const depths = getWeightStepDepths(child.sets);
                            return child.sets.map((set, sIdx) =>
                              renderSetBox(
                                set,
                                sIdx,
                                depths[sIdx] || 0,
                                (setId, field, value) => updateChildSet(row.id, child.id, setId, field, value),
                                (setId) => removeSetFromChild(row.id, child.id, setId)
                              )
                            );
                          })()}
                          <div className="sets-actions-bar">
                            <button type="button" className="add-set-mini" onClick={() => addSetToChild(row.id, child.id)} title={t('add_set', 'Add Set')}>+ {t('add_set', 'Подход')}</button>
                          </div>
                        </div>
                        <div className="exercise-note-row" style={{ opacity: child.notes ? 1 : 0.5, paddingLeft: 0 }}>
                          <MessageSquare size={12} color="var(--color-primary)" />
                          <input type="text" className="exercise-note-input" placeholder={t('ex_notes', 'Note...')} value={child.notes || ''} onChange={e => updateChild(row.id, child.id, 'notes', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Row 3: Exercise note */}
                  <div className="exercise-note-row" style={{ opacity: row.notes ? 1 : 0.5 }}>
                    <MessageSquare size={14} color="var(--color-primary)" />
                    <input type="text" className="exercise-note-input" placeholder={t('ex_notes', 'Note about this exercise...')} value={row.notes || ''} onChange={e => updateRow(row.id, 'notes', e.target.value)} />
                  </div>
                </div>
                );
              })}
              
              <button className="btn-secondary add-row-main" onClick={addRow}>
                <Plus size={16} /> {t('add_exercise', 'Add Exercise')}
              </button>

              <div className="session-notes-wrapper">
                <textarea className="input-field" placeholder={t('notes_placeholder', 'ЗАМЕТКИ')} rows={3} value={notes} onChange={e => setNotes(e.target.value)} style={{ fontWeight: 'bold', textAlign: 'left', width: '100%' }} />
              </div>
          </div>
        </div>

        <div className="form-footer">
          <button className="btn-secondary" onClick={onClose}>{t('cancel', 'Cancel')}</button>
          <button className="btn-primary flex-center" onClick={handleSave}>
            <CheckCircle2 size={18} /> {initialData ? t('update_workout', 'Update Workout') : t('save_workout', 'Finish Workout')}
          </button>
        </div>
      </div>
    </div>
  );
};
