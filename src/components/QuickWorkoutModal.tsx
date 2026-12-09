import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Check,
  Plus,
  X,
  RotateCcw,
  Dumbbell,
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { formatHHMM } from '../utils/timeUtils';
import {
  WheelGroupConfig,
  WheelExerciseConfig,
  getWheelOptionLabel,
  renderWheelIcon,
  resolveWheelGroups,
} from '../utils/wheelConfig';
import './QuickWorkoutModal.css';

type RirTag = 'warmup' | 'rir_2_3' | 'till_failure';

interface LoggedSet {
  id: string;
  weight: string;
  reps: string;
  tags: RirTag[];
  comment?: string;
}

interface LoggedExercise {
  id: string;
  groupId: string;
  groupName: string;
  name: string;
  isCircuit: boolean;
  sets: LoggedSet[];
  notes: string;
}

const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

const describeRoundedWedge = (
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  startAngle: number,
  endAngle: number,
  cornerR = 9
) => {
  const span = endAngle - startAngle;
  const maxOuterAng = span / 2.6;
  const aOut = Math.min(maxOuterAng, (cornerR / rOut) * (180 / Math.PI));
  const aIn = Math.min(maxOuterAng, (cornerR / rIn) * (180 / Math.PI));

  const p1 = polarToCartesian(cx, cy, rOut, startAngle + aOut);
  const p2 = polarToCartesian(cx, cy, rOut, endAngle - aOut);
  const c2 = polarToCartesian(cx, cy, rOut, endAngle);
  const p3 = polarToCartesian(cx, cy, rOut - cornerR, endAngle);

  const p4 = polarToCartesian(cx, cy, rIn + cornerR, endAngle);
  const c3 = polarToCartesian(cx, cy, rIn, endAngle);
  const p5 = polarToCartesian(cx, cy, rIn, endAngle - aIn);

  const p6 = polarToCartesian(cx, cy, rIn, startAngle + aIn);
  const c4 = polarToCartesian(cx, cy, rIn, startAngle);
  const p7 = polarToCartesian(cx, cy, rIn + cornerR, startAngle);

  const p8 = polarToCartesian(cx, cy, rOut - cornerR, startAngle);
  const c1 = polarToCartesian(cx, cy, rOut, startAngle);

  const largeArc = span - aOut * 2 > 180 ? '1' : '0';
  const largeInnerArc = span - aIn * 2 > 180 ? '1' : '0';

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `Q ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `L ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    `Q ${c3.x.toFixed(2)} ${c3.y.toFixed(2)} ${p5.x.toFixed(2)} ${p5.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeInnerArc} 0 ${p6.x.toFixed(2)} ${p6.y.toFixed(2)}`,
    `Q ${c4.x.toFixed(2)} ${c4.y.toFixed(2)} ${p7.x.toFixed(2)} ${p7.y.toFixed(2)}`,
    `L ${p8.x.toFixed(2)} ${p8.y.toFixed(2)}`,
    `Q ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    'Z',
  ].join(' ');
};

interface DrumPickerProps {
  values: number[];
  value: number;
  onChange: (val: number) => void;
  unit?: string;
  onTickHaptic: () => void;
}

const ITEM_HEIGHT = 44;

const DrumPicker: React.FC<DrumPickerProps> = ({ values, value, onChange, unit, onTickHaptic }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastReportedRef = useRef<number>(value);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const idx = values.indexOf(value);
    if (idx === -1) return;
    const targetTop = idx * ITEM_HEIGHT;
    if (lastReportedRef.current !== value || Math.abs(el.scrollTop - targetTop) > 2) {
      lastReportedRef.current = value;
      el.scrollTo({ top: targetTop, behavior: 'auto' });
    }
  }, [value, values]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const idx = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)));
    const nextVal = values[idx];
    if (nextVal !== undefined && nextVal !== lastReportedRef.current) {
      lastReportedRef.current = nextVal;
      onTickHaptic();
      onChange(nextVal);
    }
  };

  const handleItemClick = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    onTickHaptic();
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
  };

  const selectedIdx = values.indexOf(value);

  return (
    <div
      ref={containerRef}
      className="qm-wheel-col"
      onScroll={handleScroll}
      onTouchMove={handleScroll}
      onPointerMove={(e) => {
        if (e.buttons > 0 || e.pointerType === 'touch') handleScroll();
      }}
    >
      <div className="qm-wheel-spacer" />
      {values.map((item, idx) => {
        const diff = Math.abs(idx - selectedIdx);
        const cls = diff === 0 ? 'selected' : diff === 1 ? 'near' : 'far';
        return (
          <div
            key={item}
            className={`qm-wheel-item ${cls}`}
            onClick={() => handleItemClick(idx)}
          >
            <span>{item}</span>
            {unit && diff === 0 && <span className="qm-wheel-unit">{unit}</span>}
          </div>
        );
      })}
      <div className="qm-wheel-spacer" />
    </div>
  );
};

interface SavedWorkoutPayload {
  id: string;
  userId: string;
  date: string;
  type: string;
  duration: string;
  bodyWeight: string;
  supplements: string[];
  notes: string;
  exercises: Array<{
    id: string;
    name: string;
    isCircuit: boolean;
    sets: LoggedSet[];
    notes: string;
  }>;
}

interface QuickWorkoutModalProps {
  onClose: () => void;
  onSuccess?: (workout: SavedWorkoutPayload) => void;
}

export const QuickWorkoutModal: React.FC<QuickWorkoutModalProps> = ({ onClose, onSuccess }) => {
  const { t, i18n } = useTranslation();
  const { currentUser } = useAuth();
  const { system } = useSettings();
  const isRu = i18n.language === 'ru';
  const weightUnit = system === 'imperial' ? 'lbs' : (isRu ? 'кг' : 'kg');

  const muscleGroups = useMemo(
    () => resolveWheelGroups(currentUser?.wheelGroups),
    [currentUser?.wheelGroups]
  );

  const [step, setStep] = useState<'muscle' | 'exercise' | 'sets'>('muscle');
  const [selectedGroup, setSelectedGroup] = useState<WheelGroupConfig | null>(null);
  const [selectedExerciseName, setSelectedExerciseName] = useState<string>('');
  const [activeWedgeId, setActiveWedgeId] = useState<string | null>(null);
  const [hoveredWedgeId, setHoveredWedgeId] = useState<string | null>(null);
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const isDraggingWheelRef = useRef(false);
  const lastHapticWedgeRef = useRef<string | null>(null);
  const lastVibrateTsRef = useRef<number>(0);
  const iosHapticLabelRef = useRef<HTMLLabelElement>(null);

  const triggerHaptic = (pattern: number | number[] = 18, force = false) => {
    const now = Date.now();
    if (!force && now - lastVibrateTsRef.current < 24) return;
    lastVibrateTsRef.current = now;

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
        return;
      } catch {
        // Ignore if blocked by browser policy
      }
    }
    // iOS 17.4+/18+ Taptic Engine fallback via native switch checkbox
    try {
      iosHapticLabelRef.current?.click();
    } catch {
      // Ignore if unsupported
    }
  };

  // Custom exercise input
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customExercise, setCustomExercise] = useState('');

  // Drum picker values
  const weightValues = useMemo(() => Array.from({ length: 251 }, (_, i) => i), []);
  const repValues = useMemo(() => Array.from({ length: 100 }, (_, i) => i + 1), []);

  const [weightInt, setWeightInt] = useState<number>(20);
  const [hasHalfKg, setHasHalfKg] = useState<boolean>(false);
  const [reps, setReps] = useState<number>(10);
  const [quickTag, setQuickTag] = useState<RirTag | null>(null);
  const [quickComment, setQuickComment] = useState<string>('');

  // Session accumulation
  const [startTime] = useState<number>(() => Date.now());
  const [completedExercises, setCompletedExercises] = useState<LoggedExercise[]>([]);
  const [currentSets, setCurrentSets] = useState<LoggedSet[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleRequestClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const totalSavedSets =
    completedExercises.reduce((acc, ex) => acc + ex.sets.length, 0) + currentSets.length;

  const getLabel = (item: { label?: string; labelRu?: string; labelEn?: string }) =>
    getWheelOptionLabel(item, isRu);

  const handleRequestClose = () => {
    if (totalSavedSets > 0) {
      if (!window.confirm(t('confirm_discard_workout', 'Discard current workout?'))) {
        return;
      }
    }
    onClose();
  };

  const handleSelectMuscle = (group: WheelGroupConfig) => {
    triggerHaptic(22, true);
    setActiveWedgeId(group.id);
    setHoveredWedgeId(null);
    setTimeout(() => {
      setSelectedGroup(group);
      setActiveWedgeId(null);
      setShowCustomInput(group.exercises.length === 0);
      setCustomExercise('');
      setStep('exercise');
    }, 110);
  };

  const enterExerciseSets = (exerciseName: string) => {
    const existingIdx = completedExercises.findIndex(
      (ex) => ex.name.toLowerCase() === exerciseName.toLowerCase()
    );
    if (existingIdx !== -1) {
      const existing = completedExercises[existingIdx];
      setCompletedExercises((prev) => prev.filter((_, idx) => idx !== existingIdx));
      setCurrentSets(existing.sets);
      const last = existing.sets[existing.sets.length - 1];
      if (last) {
        const w = parseFloat(last.weight) || 0;
        setWeightInt(Math.floor(w));
        setHasHalfKg(w % 1 >= 0.5);
        setReps(Math.max(1, parseInt(last.reps, 10) || 10));
      }
    } else {
      setCurrentSets([]);
      if (selectedGroup?.isCore || selectedGroup?.isCardio || selectedGroup?.id === 'core' || selectedGroup?.id === 'cardio') {
        setWeightInt(0);
        setHasHalfKg(false);
      } else if (weightInt === 0) {
        setWeightInt(20);
      }
    }
    setQuickTag(null);
    setQuickComment('');
    setSelectedExerciseName(exerciseName);
    setStep('sets');
  };

  const handleSelectExerciseWedge = (ex: WheelExerciseConfig) => {
    triggerHaptic(22, true);
    setActiveWedgeId(ex.id);
    setHoveredWedgeId(null);
    setTimeout(() => {
      setActiveWedgeId(null);
      enterExerciseSets(getLabel(ex));
    }, 110);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customExercise.trim();
    if (!trimmed) return;
    enterExerciseSets(trimmed);
  };

  const buildCurrentSetObj = (): LoggedSet => {
    const finalWeight = hasHalfKg ? `${weightInt}.5` : `${weightInt}`;
    const trimmedComment = quickComment.trim();
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      weight: finalWeight,
      reps: String(reps),
      tags: quickTag ? [quickTag] : [],
      ...(trimmedComment ? { comment: trimmedComment } : {}),
    };
  };

  const handleLogSet = () => {
    triggerHaptic(20, true);
    const newSet = buildCurrentSetObj();
    setCurrentSets((prev) => [...prev, newSet]);
    setQuickComment('');
  };

  const handleRemoveCurrentSet = (setId: string) => {
    setCurrentSets((prev) => prev.filter((s) => s.id !== setId));
  };

  const commitCurrentExerciseIfAny = (exercisesList: LoggedExercise[], includeDialedIfEmpty: boolean) => {
    if (!selectedExerciseName) return exercisesList;
    let setsToSave = currentSets;
    if (setsToSave.length === 0 && includeDialedIfEmpty) {
      setsToSave = [buildCurrentSetObj()];
    }
    if (setsToSave.length === 0) return exercisesList;

    const newEx: LoggedExercise = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      groupId: selectedGroup?.id || 'other',
      groupName: selectedGroup ? getLabel(selectedGroup) : 'Other',
      name: selectedExerciseName,
      isCircuit: false,
      sets: setsToSave,
      notes: '',
    };
    return [...exercisesList, newEx];
  };

  const handleNextExercise = () => {
    const updated = commitCurrentExerciseIfAny(completedExercises, currentSets.length === 0);
    setCompletedExercises(updated);
    setCurrentSets([]);
    setSelectedExerciseName('');
    setStep('muscle');
  };

  const handleFinishWorkout = async () => {
    if (!currentUser?.uid || isSaving) return;

    const shouldIncludeDialed = step === 'sets' && currentSets.length === 0 && completedExercises.length === 0;
    const finalExercises =
      step === 'sets'
        ? commitCurrentExerciseIfAny(completedExercises, shouldIncludeDialed)
        : completedExercises;

    if (finalExercises.length === 0) return;

    setIsSaving(true);
    try {
      const uniqueGroups = Array.from(new Set(finalExercises.map((e) => e.groupName)));
      const isPureCardio =
        finalExercises.length > 0 &&
        finalExercises.every((e) => {
          const grp = muscleGroups.find((g) => g.id === e.groupId);
          return grp?.isCardio || e.groupId === 'cardio';
        });
      const workoutType = isPureCardio
        ? 'Cardio'
        : uniqueGroups.join(', ');

      const endNow = new Date();
      const durationMinutes = Math.max(1, Math.round((endNow.getTime() - startTime) / 60000));

      const workoutData = {
        userId: currentUser.uid,
        date: new Date(startTime).toISOString(),
        startTime: formatHHMM(new Date(startTime)),
        endTime: formatHHMM(endNow),
        type: workoutType,
        duration: String(durationMinutes),
        bodyWeight: currentUser.weight || '',
        supplements: [],
        notes: '',
        exercises: finalExercises.map(({ id, name, isCircuit, sets, notes }) => ({
          id,
          name,
          isCircuit,
          sets,
          notes,
        })),
      };

      const docRef = await addDoc(collection(db, 'workouts'), workoutData);
      const savedWorkout = { id: docRef.id, ...workoutData };
      triggerHaptic([18, 35, 18], true);
      window.dispatchEvent(new CustomEvent('workout-saved', { detail: savedWorkout }));
      if (onSuccess) onSuccess(savedWorkout);
      onClose();
    } catch (err) {
      console.error('Error saving quick workout:', err);
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (step === 'sets') {
      if (currentSets.length > 0) {
        const updated = commitCurrentExerciseIfAny(completedExercises, false);
        setCompletedExercises(updated);
        setCurrentSets([]);
      }
      setStep('exercise');
    } else if (step === 'exercise') {
      setStep('muscle');
    }
  };

  const findWedgeAtPoint = <T extends { id: string }>(
    clientX: number,
    clientY: number,
    items: T[],
    startOffset: number,
    stepDeg: number
  ): T | null => {
    if (items.length === 0) return null;
    const stage = wheelStageRef.current;
    if (!stage) return null;
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const radius = rect.width / 2;
    const normR = Math.hypot(dx, dy) / radius;
    if (normR < 0.34 || normR > 1.2) return null;

    const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const rel = (((rawAngle - startOffset) % 360) + 360) % 360;
    const idx = Math.floor(rel / stepDeg) % items.length;
    return items[idx] || null;
  };

  const renderWheel = <T extends { id: string; label?: string; labelRu?: string; labelEn?: string; icon: WheelGroupConfig['icon'] }>(
    items: T[],
    onSelect: (item: T) => void,
    hubTitle: string,
    hubSub: string,
    hubIcon: React.ReactNode,
    onHubClick?: () => void
  ) => {
    if (items.length === 0) {
      return (
        <div
          style={{
            padding: '2rem 1rem',
            textAlign: 'center',
            color: 'rgba(226, 232, 240, 0.78)',
            fontSize: '0.88rem',
          }}
        >
          {t('no_exercises_in_group', 'Упражнений пока нет — добавьте ниже или в настройках кружка.')}
        </div>
      );
    }

    const count = items.length;
    const stepDeg = 360 / count;
    const startOffset = -90 - stepDeg / 2;
    const hoveredItem = items.find((i) => i.id === (activeWedgeId || hoveredWedgeId)) || null;

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('.qm-wheel-hub')) return;
      isDraggingWheelRef.current = true;
      const hit = findWedgeAtPoint(e.clientX, e.clientY, items, startOffset, stepDeg);
      lastHapticWedgeRef.current = hit ? hit.id : null;
      setHoveredWedgeId(hit ? hit.id : null);
      if (hit) triggerHaptic(18, true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const hit = findWedgeAtPoint(e.clientX, e.clientY, items, startOffset, stepDeg);
      const nextId = hit ? hit.id : null;
      if (isDraggingWheelRef.current) {
        if (nextId !== lastHapticWedgeRef.current) {
          lastHapticWedgeRef.current = nextId;
          if (nextId) triggerHaptic(18);
        }
        setHoveredWedgeId(nextId);
      } else if (e.pointerType === 'mouse') {
        setHoveredWedgeId(nextId);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingWheelRef.current) return;
      isDraggingWheelRef.current = false;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      const hit = findWedgeAtPoint(e.clientX, e.clientY, items, startOffset, stepDeg);
      const chosen = hit || items.find((item) => item.id === hoveredWedgeId) || null;
      lastHapticWedgeRef.current = null;
      setHoveredWedgeId(null);
      if (chosen) {
        onSelect(chosen);
      }
    };

    const handlePointerCancel = () => {
      isDraggingWheelRef.current = false;
      lastHapticWedgeRef.current = null;
      setHoveredWedgeId(null);
    };

    return (
      <div
        ref={wheelStageRef}
        className="qm-wheel-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => {
          if (!isDraggingWheelRef.current) setHoveredWedgeId(null);
        }}
      >
        <div className="qm-wheel-rotator">
          <svg viewBox="0 0 320 320" className="qm-wheel-svg">
            <defs>
              <linearGradient id="qmWedgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(51, 65, 85, 0.88)" />
                <stop offset="100%" stopColor="rgba(15, 23, 42, 0.94)" />
              </linearGradient>
              <linearGradient id="qmWedgeActiveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--color-primary)" />
                <stop offset="100%" stopColor="var(--color-primary-hover)" />
              </linearGradient>
            </defs>

            <circle cx="160" cy="160" r="158" className="qm-orbit-ring" />

            {items.map((item, idx) => {
              const gapDeg = count === 1 ? 0 : 6;
              const sAngle = startOffset + idx * stepDeg + gapDeg / 2;
              const eAngle = startOffset + (idx + 1) * stepDeg - gapDeg / 2;
              const isSelected = activeWedgeId === item.id;
              const isHovered = hoveredWedgeId === item.id;
              return (
                <path
                  key={item.id}
                  d={describeRoundedWedge(160, 160, 64, 154, sAngle, eAngle, count === 1 ? 0 : 10)}
                  className={`qm-wedge ${isHovered ? 'hovered' : ''} ${isSelected ? 'active' : ''}`}
                />
              );
            })}
          </svg>

          <div className="qm-wedge-labels">
            {items.map((item, idx) => {
              const midAngle = startOffset + idx * stepDeg + stepDeg / 2;
              const isSelected = activeWedgeId === item.id;
              const isHovered = hoveredWedgeId === item.id;
              const labelRadius = isSelected ? 117 : isHovered ? 114 : 109;
              const pos = polarToCartesian(160, 160, labelRadius, midAngle);
              const scale = isSelected ? 1.12 : isHovered ? 1.07 : 1;
              return (
                <div
                  key={item.id}
                  className={`qm-wedge-label ${isHovered ? 'hovered' : ''} ${isSelected ? 'active' : ''}`}
                  style={{
                    left: `${(pos.x / 320) * 100}%`,
                    top: `${(pos.y / 320) * 100}%`,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                  }}
                >
                  <span className="qm-wedge-icon-badge">{renderWheelIcon(item.icon, 15)}</span>
                  <span className="qm-wedge-text">{getLabel(item)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={`qm-wheel-hub ${onHubClick ? 'clickable' : ''} ${hoveredItem ? 'previewing' : ''}`}
          onClick={() => {
            if (onHubClick) {
              triggerHaptic(18, true);
              onHubClick();
            }
          }}
        >
          <span className="qm-hub-icon">
            {hoveredItem ? renderWheelIcon(hoveredItem.icon, 18) : hubIcon}
          </span>
          <span className="qm-hub-title">
            {hoveredItem ? getLabel(hoveredItem) : hubTitle}
          </span>
          <span className="qm-hub-sub">
            {hoveredItem ? t('release_to_pick', 'Отпустите') : hubSub}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="quick-modal-overlay" onClick={handleRequestClose}>
      {/* Hidden iOS Taptic Engine switch fallback */}
      <label
        ref={iosHapticLabelRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '-9999px',
          opacity: 0,
          pointerEvents: 'none',
        }}
      >
        <input
          type="checkbox"
          tabIndex={-1}
          ref={(el) => {
            if (el) el.setAttribute('switch', '');
          }}
        />
      </label>
      <div className="quick-modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="qm-topbar">
          <div className="qm-topbar-left">
            {step !== 'muscle' && (
              <button className="qm-icon-btn" onClick={handleBack} aria-label="Back">
                <ArrowLeft size={18} />
              </button>
            )}
          </div>

          <div className="qm-topbar-center">
            {totalSavedSets > 0 && (
              <span className="qm-step-pill">
                {completedExercises.length + (currentSets.length > 0 ? 1 : 0)}{' '}
                {t('excs_short', isRu ? 'упр.' : 'ex')} · {totalSavedSets}{' '}
                {t('sets_short', isRu ? 'подх.' : 'sets')}
              </span>
            )}
          </div>

          <button className="qm-icon-btn" onClick={handleRequestClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className={`qm-body ${step === 'sets' ? 'sets-mode' : ''}`}>
          {step === 'muscle' && (
            <>
              <div className="qm-title">{t('pick_muscle_group', 'Группа мышц')}</div>
              <div className="qm-subtitle">
                {t('tap_wheel_sector', 'Нажмите или проведите по кругу')}
              </div>

              {renderWheel(
                muscleGroups,
                (item) => handleSelectMuscle(item),
                t('muscle_hub', 'Мышцы'),
                completedExercises.length > 0
                  ? `${completedExercises.length} ${isRu ? 'упр. готово' : 'ex done'}`
                  : t('step_1_of_3', 'Шаг 1 / 3'),
                <Dumbbell size={18} />
              )}

              {completedExercises.length > 0 && (
                <div className="qm-actions">
                  <button
                    className="qm-btn-finish"
                    onClick={handleFinishWorkout}
                    disabled={isSaving}
                  >
                    <Check size={18} />
                    {isSaving
                      ? t('saving', 'Сохранение...')
                      : `${t('finish_workout', 'Завершить')} (${totalSavedSets} ${isRu ? 'подх.' : 'sets'})`}
                  </button>
                </div>
              )}
            </>
          )}

          {step === 'exercise' && selectedGroup && (
            <>
              <div className="qm-title">{getLabel(selectedGroup)}</div>
              <div className="qm-subtitle">
                {t('pick_exercise', 'Выберите упражнение')}
              </div>

              {renderWheel(
                selectedGroup.exercises,
                handleSelectExerciseWedge,
                getLabel(selectedGroup),
                `← ${t('back_to_muscles', 'назад')}`,
                renderWheelIcon(selectedGroup.icon, 18),
                () => setStep('muscle')
              )}

              <div className="qm-custom-row">
                {!showCustomInput ? (
                  <button
                    className="qm-custom-trigger"
                    onClick={() => setShowCustomInput(true)}
                  >
                    + {t('custom_exercise', 'Своё упражнение')}
                  </button>
                ) : (
                  <form className="qm-custom-form" onSubmit={handleCustomSubmit}>
                    <input
                      type="text"
                      autoFocus
                      value={customExercise}
                      onChange={(e) => setCustomExercise(e.target.value)}
                      placeholder={t('exercise_name', 'Название упражнения...')}
                    />
                    <button type="submit" className="btn-primary">
                      OK
                    </button>
                  </form>
                )}
              </div>
            </>
          )}

          {step === 'sets' && (
            <>
              <div className="qm-exercise-banner">
                <div>
                  <div className="qm-exercise-banner-group">
                    {selectedGroup ? getLabel(selectedGroup) : ''}
                  </div>
                  <div className="qm-exercise-banner-title">{selectedExerciseName}</div>
                </div>
                <button
                  className="qm-icon-btn"
                  onClick={() => setStep('exercise')}
                  title={t('change_exercise', 'Сменить упражнение')}
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              {currentSets.length > 0 && (
                <div className="qm-logged-sets">
                  {currentSets.map((s, idx) => (
                    <span
                      key={s.id}
                      className="qm-set-chip"
                      style={{ marginLeft: `${Math.min(idx, 5) * 8}px` }}
                    >
                      <span className="qm-set-chip-num">#{idx + 1}</span>
                      <span>
                        {s.weight}
                        {weightUnit} × {s.reps}
                        {s.tags?.includes('warmup') ? ' [R]' : ''}
                      </span>
                      {s.comment && (
                        <span className="qm-set-chip-comment">{s.comment}</span>
                      )}
                      <button
                        className="qm-set-chip-del"
                        onClick={() => handleRemoveCurrentSet(s.id)}
                        aria-label="Remove set"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="qm-tags-strip">
                {[
                  { id: 'warmup' as RirTag, label: isRu ? 'R Разминка' : 'R Warmup' },
                  { id: 'rir_2_3' as RirTag, label: isRu ? '@ Рабочий' : '@ Working' },
                  { id: 'till_failure' as RirTag, label: isRu ? '& До отказа' : '& Failure' },
                ].map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={`qm-mini-tag ${tag.id} ${quickTag === tag.id ? 'active' : ''}`}
                    onClick={() => setQuickTag(quickTag === tag.id ? null : tag.id)}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>

              <div className="qm-pickers-card">
                <div className="qm-pickers-headers">
                  <div>
                    {t('weight_label', 'Вес')} ({weightUnit})
                    <button
                      type="button"
                      className={`qm-half-btn ${hasHalfKg ? 'active' : ''}`}
                      onClick={() => setHasHalfKg(!hasHalfKg)}
                    >
                      .5
                    </button>
                  </div>
                  <div>{t('reps_label', 'Повторы')}</div>
                </div>

                <div className="qm-pickers-row">
                  <div className="qm-picker-highlight" />
                  <div className="qm-picker-divider">×</div>

                  <DrumPicker
                    values={weightValues}
                    value={weightInt}
                    onChange={setWeightInt}
                    unit={hasHalfKg ? `.5 ${weightUnit}` : weightUnit}
                    onTickHaptic={() => triggerHaptic(14)}
                  />

                  <DrumPicker
                    values={repValues}
                    value={reps}
                    onChange={setReps}
                    onTickHaptic={() => triggerHaptic(14)}
                  />
                </div>
              </div>

              <input
                type="text"
                className="qm-comment-input"
                placeholder={t('set_comment_placeholder', 'Комментарий к подходу...')}
                value={quickComment}
                onChange={(e) => setQuickComment(e.target.value)}
              />

              <div className="qm-actions">
                <button className="qm-btn-set" onClick={handleLogSet}>
                  <Plus size={20} />
                  {currentSets.length === 0
                    ? `${t('log_set_num', 'Подход')} #1`
                    : `${t('next_set_num', 'Следующий подход')} (#${currentSets.length + 1})`}
                </button>

                <div className="qm-btn-row">
                  <button className="qm-btn-secondary" onClick={handleNextExercise}>
                    <Plus size={16} />
                    {t('next_exercise', 'Упражнение')}
                  </button>
                  <button
                    className="qm-btn-finish"
                    onClick={handleFinishWorkout}
                    disabled={isSaving}
                  >
                    <Check size={16} />
                    {isSaving
                      ? t('saving', 'Сохр...')
                      : totalSavedSets > 0
                      ? `${t('finish', 'Завершить')} (${totalSavedSets})`
                      : t('finish', 'Завершить')}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
