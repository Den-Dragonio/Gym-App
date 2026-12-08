import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Check,
  Plus,
  X,
  RotateCcw,
  Dumbbell,
  Shield,
  Footprints,
  Mountain,
  Zap,
  Flame,
  HeartPulse,
  Target,
  Activity,
  ArrowUp,
  ArrowDown,
  Repeat,
  ChevronsUp,
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { formatHHMM } from '../utils/timeUtils';
import './QuickWorkoutModal.css';

interface WheelOption {
  id: string;
  labelRu: string;
  labelEn: string;
  icon: React.ReactNode;
}

interface MuscleGroupDef extends WheelOption {
  exercises: WheelOption[];
}

const MUSCLE_GROUPS: MuscleGroupDef[] = [
  {
    id: 'chest',
    labelRu: 'Грудь',
    labelEn: 'Chest',
    icon: <Shield size={16} />,
    exercises: [
      { id: 'bench_press', labelRu: 'Жим лёжа', labelEn: 'Bench Press', icon: <Dumbbell size={15} /> },
      { id: 'incline_press', labelRu: 'Под углом', labelEn: 'Incline Press', icon: <ChevronsUp size={15} /> },
      { id: 'db_press', labelRu: 'Гантели', labelEn: 'Dumbbell Press', icon: <Dumbbell size={15} /> },
      { id: 'chest_fly', labelRu: 'Разводка', labelEn: 'Chest Fly', icon: <Repeat size={15} /> },
      { id: 'dips', labelRu: 'Брусья', labelEn: 'Dips', icon: <ArrowDown size={15} /> },
      { id: 'push_ups', labelRu: 'Отжимания', labelEn: 'Push-ups', icon: <ArrowUp size={15} /> },
      { id: 'crossover', labelRu: 'Кроссовер', labelEn: 'Cable Fly', icon: <Target size={15} /> },
    ],
  },
  {
    id: 'back',
    labelRu: 'Спина',
    labelEn: 'Back',
    icon: <Target size={16} />,
    exercises: [
      { id: 'pull_ups', labelRu: 'Подтягивания', labelEn: 'Pull-ups', icon: <ArrowUp size={15} /> },
      { id: 'lat_pulldown', labelRu: 'Верх. блок', labelEn: 'Lat Pulldown', icon: <ArrowDown size={15} /> },
      { id: 'barbell_row', labelRu: 'Тяга штанги', labelEn: 'Barbell Row', icon: <Dumbbell size={15} /> },
      { id: 'seated_row', labelRu: 'Гориз. тяга', labelEn: 'Seated Row', icon: <Repeat size={15} /> },
      { id: 'deadlift', labelRu: 'Становая', labelEn: 'Deadlift', icon: <Zap size={15} /> },
      { id: 'db_row', labelRu: 'Тяга гантели', labelEn: 'Dumbbell Row', icon: <Dumbbell size={15} /> },
      { id: 'hyperext', labelRu: 'Гиперэкст.', labelEn: 'Hyperextension', icon: <Activity size={15} /> },
    ],
  },
  {
    id: 'legs',
    labelRu: 'Ноги',
    labelEn: 'Legs',
    icon: <Footprints size={16} />,
    exercises: [
      { id: 'squat', labelRu: 'Приседания', labelEn: 'Squat', icon: <Dumbbell size={15} /> },
      { id: 'leg_press', labelRu: 'Жим ногами', labelEn: 'Leg Press', icon: <ChevronsUp size={15} /> },
      { id: 'rdl', labelRu: 'Румын. тяга', labelEn: 'Romanian DL', icon: <Zap size={15} /> },
      { id: 'lunges', labelRu: 'Выпады', labelEn: 'Lunges', icon: <Footprints size={15} /> },
      { id: 'leg_ext', labelRu: 'Разгибания', labelEn: 'Leg Extension', icon: <ArrowUp size={15} /> },
      { id: 'leg_curl', labelRu: 'Сгибания ног', labelEn: 'Leg Curl', icon: <ArrowDown size={15} /> },
      { id: 'calf_raise', labelRu: 'Икры', labelEn: 'Calf Raise', icon: <ChevronsUp size={15} /> },
    ],
  },
  {
    id: 'shoulders',
    labelRu: 'Плечи',
    labelEn: 'Shoulders',
    icon: <Mountain size={16} />,
    exercises: [
      { id: 'ohp', labelRu: 'Жим стоя', labelEn: 'Overhead Press', icon: <ArrowUp size={15} /> },
      { id: 'arnold', labelRu: 'Жим Арнольда', labelEn: 'Arnold Press', icon: <Dumbbell size={15} /> },
      { id: 'lat_raise', labelRu: 'Махи в стор.', labelEn: 'Lateral Raise', icon: <Activity size={15} /> },
      { id: 'front_raise', labelRu: 'Махи вперёд', labelEn: 'Front Raise', icon: <ChevronsUp size={15} /> },
      { id: 'rear_delt', labelRu: 'Задн. дельта', labelEn: 'Rear Delt Fly', icon: <Repeat size={15} /> },
      { id: 'face_pull', labelRu: 'Тяга к лицу', labelEn: 'Face Pull', icon: <Target size={15} /> },
    ],
  },
  {
    id: 'arms',
    labelRu: 'Руки',
    labelEn: 'Arms',
    icon: <Zap size={16} />,
    exercises: [
      { id: 'bb_curl', labelRu: 'Штанга биц.', labelEn: 'Barbell Curl', icon: <Dumbbell size={15} /> },
      { id: 'db_curl', labelRu: 'Гантели биц.', labelEn: 'Dumbbell Curl', icon: <Dumbbell size={15} /> },
      { id: 'hammer', labelRu: 'Молотки', labelEn: 'Hammer Curl', icon: <Zap size={15} /> },
      { id: 'pushdown', labelRu: 'Блок триц.', labelEn: 'Pushdown', icon: <ArrowDown size={15} /> },
      { id: 'french_press', labelRu: 'Франц. жим', labelEn: 'Skullcrusher', icon: <Activity size={15} /> },
      { id: 'preacher', labelRu: 'Скамья Скотта', labelEn: 'Preacher Curl', icon: <Target size={15} /> },
    ],
  },
  {
    id: 'core',
    labelRu: 'Пресс',
    labelEn: 'Core',
    icon: <Flame size={16} />,
    exercises: [
      { id: 'crunch', labelRu: 'Скручивания', labelEn: 'Crunches', icon: <Repeat size={15} /> },
      { id: 'leg_raise', labelRu: 'Подъём ног', labelEn: 'Leg Raise', icon: <ArrowUp size={15} /> },
      { id: 'plank', labelRu: 'Планка', labelEn: 'Plank', icon: <Flame size={15} /> },
      { id: 'twist', labelRu: 'Твист', labelEn: 'Russian Twist', icon: <Repeat size={15} /> },
      { id: 'ab_wheel', labelRu: 'Ролик', labelEn: 'Ab Wheel', icon: <Activity size={15} /> },
      { id: 'cable_crunch', labelRu: 'Молитва', labelEn: 'Cable Crunch', icon: <ArrowDown size={15} /> },
    ],
  },
  {
    id: 'cardio',
    labelRu: 'Кардио',
    labelEn: 'Cardio',
    icon: <HeartPulse size={16} />,
    exercises: [
      { id: 'run', labelRu: 'Бег', labelEn: 'Running', icon: <Activity size={15} /> },
      { id: 'bike', labelRu: 'Велосипед', labelEn: 'Cycling', icon: <Repeat size={15} /> },
      { id: 'elliptical', labelRu: 'Эллипс', labelEn: 'Elliptical', icon: <HeartPulse size={15} /> },
      { id: 'rowing', labelRu: 'Гребля', labelEn: 'Rowing', icon: <Zap size={15} /> },
      { id: 'jump_rope', labelRu: 'Скакалка', labelEn: 'Jump Rope', icon: <Flame size={15} /> },
      { id: 'stairs', labelRu: 'Лестница', labelEn: 'Stairmaster', icon: <ChevronsUp size={15} /> },
    ],
  },
];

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
}

const ITEM_HEIGHT = 44;

const triggerHaptic = (pattern: number | number[] = 10) => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore if vibration is blocked by browser policy
    }
  }
};

const DrumPicker: React.FC<DrumPickerProps> = ({ values, value, onChange, unit }) => {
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
      triggerHaptic(5);
      onChange(nextVal);
    }
  };

  const handleItemClick = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
  };

  const selectedIdx = values.indexOf(value);

  return (
    <div
      ref={containerRef}
      className="qm-wheel-col"
      onScroll={handleScroll}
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

  const [step, setStep] = useState<'muscle' | 'exercise' | 'sets'>('muscle');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroupDef | null>(null);
  const [selectedExerciseName, setSelectedExerciseName] = useState<string>('');
  const [activeWedgeId, setActiveWedgeId] = useState<string | null>(null);
  const [hoveredWedgeId, setHoveredWedgeId] = useState<string | null>(null);
  const [wheelSpin, setWheelSpin] = useState(0);
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const isDraggingWheelRef = useRef(false);
  const lastHapticWedgeRef = useRef<string | null>(null);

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

  const getLabel = (item: WheelOption) => (isRu ? item.labelRu : item.labelEn);

  const handleRequestClose = () => {
    if (totalSavedSets > 0) {
      if (!window.confirm(t('confirm_discard_workout', 'Discard current workout?'))) {
        return;
      }
    }
    onClose();
  };

  const handleSelectMuscle = (group: MuscleGroupDef) => {
    triggerHaptic(16);
    setActiveWedgeId(group.id);
    setHoveredWedgeId(null);
    setWheelSpin((prev) => prev + 36);
    setTimeout(() => {
      setSelectedGroup(group);
      setActiveWedgeId(null);
      setShowCustomInput(false);
      setCustomExercise('');
      setStep('exercise');
    }, 150);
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
      if (selectedGroup?.id === 'core' || selectedGroup?.id === 'cardio') {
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

  const handleSelectExerciseWedge = (ex: WheelOption) => {
    triggerHaptic(16);
    setActiveWedgeId(ex.id);
    setHoveredWedgeId(null);
    setWheelSpin((prev) => prev + 36);
    setTimeout(() => {
      setActiveWedgeId(null);
      enterExerciseSets(getLabel(ex));
    }, 150);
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
    triggerHaptic(14);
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
        finalExercises.length > 0 && finalExercises.every((e) => e.groupId === 'cardio');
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
      triggerHaptic([14, 30, 14]);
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

  const findWedgeAtPoint = (
    clientX: number,
    clientY: number,
    items: WheelOption[],
    startOffset: number,
    stepDeg: number
  ): WheelOption | null => {
    const stage = wheelStageRef.current;
    if (!stage) return null;
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const radius = rect.width / 2;
    const normR = Math.hypot(dx, dy) / radius;
    if (normR < 0.34 || normR > 1.15) return null;

    const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const localAngle = rawAngle - wheelSpin;
    const rel = (((localAngle - startOffset) % 360) + 360) % 360;
    const idx = Math.floor(rel / stepDeg) % items.length;
    return items[idx] || null;
  };

  const renderWheel = (
    items: WheelOption[],
    onSelect: (item: WheelOption) => void,
    hubTitle: string,
    hubSub: string,
    hubIcon: React.ReactNode,
    onHubClick?: () => void
  ) => {
    const count = items.length;
    const stepDeg = 360 / count;
    const startOffset = -90 - stepDeg / 2;
    const hoveredItem = items.find((i) => i.id === (activeWedgeId || hoveredWedgeId)) || null;

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      const hit = findWedgeAtPoint(e.clientX, e.clientY, items, startOffset, stepDeg);
      if (!hit) return;
      isDraggingWheelRef.current = true;
      lastHapticWedgeRef.current = hit.id;
      setHoveredWedgeId(hit.id);
      triggerHaptic(10);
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
          if (nextId) triggerHaptic(8);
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
        <div
          className="qm-wheel-rotator"
          style={{ transform: `rotate(${wheelSpin}deg)` }}
        >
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
              const gapDeg = 6;
              const sAngle = startOffset + idx * stepDeg + gapDeg / 2;
              const eAngle = startOffset + (idx + 1) * stepDeg - gapDeg / 2;
              const isSelected = activeWedgeId === item.id;
              const isHovered = hoveredWedgeId === item.id;
              return (
                <path
                  key={item.id}
                  d={describeRoundedWedge(160, 160, 64, 154, sAngle, eAngle, 10)}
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
                    transform: `translate(-50%, -50%) rotate(${-wheelSpin}deg) scale(${scale})`,
                  }}
                >
                  <span className="qm-wedge-icon-badge">{item.icon}</span>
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
              triggerHaptic(10);
              onHubClick();
            }
          }}
        >
          <span className="qm-hub-icon">{hoveredItem ? hoveredItem.icon : hubIcon}</span>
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
                MUSCLE_GROUPS,
                (item) => handleSelectMuscle(item as MuscleGroupDef),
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
                selectedGroup.icon,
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
                  />

                  <DrumPicker
                    values={repValues}
                    value={reps}
                    onChange={setReps}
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
