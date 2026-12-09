import React from 'react';
import {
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

export type WheelIconId =
  | 'dumbbell'
  | 'shield'
  | 'footprints'
  | 'mountain'
  | 'zap'
  | 'flame'
  | 'heart'
  | 'target'
  | 'activity'
  | 'arrowUp'
  | 'arrowDown'
  | 'repeat'
  | 'chevronsUp';

export interface WheelExerciseConfig {
  id: string;
  label?: string;
  labelRu?: string;
  labelEn?: string;
  icon: WheelIconId;
}

export interface WheelGroupConfig {
  id: string;
  label?: string;
  labelRu?: string;
  labelEn?: string;
  icon: WheelIconId;
  isCardio?: boolean;
  isCore?: boolean;
  exercises: WheelExerciseConfig[];
}

export const WHEEL_ICON_OPTIONS: { id: WheelIconId; labelRu: string; labelEn: string }[] = [
  { id: 'dumbbell', labelRu: 'Гантель', labelEn: 'Dumbbell' },
  { id: 'shield', labelRu: 'Грудь/Щит', labelEn: 'Shield' },
  { id: 'target', labelRu: 'Цель', labelEn: 'Target' },
  { id: 'footprints', labelRu: 'Ноги', labelEn: 'Legs' },
  { id: 'mountain', labelRu: 'Плечи', labelEn: 'Shoulders' },
  { id: 'zap', labelRu: 'Молния', labelEn: 'Zap' },
  { id: 'flame', labelRu: 'Огонь', labelEn: 'Flame' },
  { id: 'heart', labelRu: 'Кардио', labelEn: 'Heart' },
  { id: 'activity', labelRu: 'Пульс', labelEn: 'Activity' },
  { id: 'arrowUp', labelRu: 'Вверх', labelEn: 'Up' },
  { id: 'arrowDown', labelRu: 'Вниз', labelEn: 'Down' },
  { id: 'repeat', labelRu: 'Повтор', labelEn: 'Repeat' },
  { id: 'chevronsUp', labelRu: 'Прогресс', labelEn: 'Boost' },
];

export const renderWheelIcon = (iconId: WheelIconId | undefined, size = 16): React.ReactNode => {
  switch (iconId) {
    case 'shield':
      return <Shield size={size} />;
    case 'footprints':
      return <Footprints size={size} />;
    case 'mountain':
      return <Mountain size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'flame':
      return <Flame size={size} />;
    case 'heart':
      return <HeartPulse size={size} />;
    case 'target':
      return <Target size={size} />;
    case 'activity':
      return <Activity size={size} />;
    case 'arrowUp':
      return <ArrowUp size={size} />;
    case 'arrowDown':
      return <ArrowDown size={size} />;
    case 'repeat':
      return <Repeat size={size} />;
    case 'chevronsUp':
      return <ChevronsUp size={size} />;
    case 'dumbbell':
    default:
      return <Dumbbell size={size} />;
  }
};

export const getWheelOptionLabel = (
  item: { label?: string; labelRu?: string; labelEn?: string },
  isRu: boolean
): string => {
  if (item.label && item.label.trim()) return item.label;
  if (isRu) return item.labelRu || item.labelEn || '';
  return item.labelEn || item.labelRu || '';
};

export const DEFAULT_WHEEL_GROUPS: WheelGroupConfig[] = [
  {
    id: 'chest',
    labelRu: 'Грудь',
    labelEn: 'Chest',
    icon: 'shield',
    exercises: [
      { id: 'bench_press', labelRu: 'Жим лёжа', labelEn: 'Bench Press', icon: 'dumbbell' },
      { id: 'incline_press', labelRu: 'Под углом', labelEn: 'Incline Press', icon: 'chevronsUp' },
      { id: 'db_press', labelRu: 'Гантели', labelEn: 'Dumbbell Press', icon: 'dumbbell' },
      { id: 'chest_fly', labelRu: 'Разводка', labelEn: 'Chest Fly', icon: 'repeat' },
      { id: 'dips', labelRu: 'Брусья', labelEn: 'Dips', icon: 'arrowDown' },
      { id: 'push_ups', labelRu: 'Отжимания', labelEn: 'Push-ups', icon: 'arrowUp' },
      { id: 'crossover', labelRu: 'Кроссовер', labelEn: 'Cable Fly', icon: 'target' },
    ],
  },
  {
    id: 'back',
    labelRu: 'Спина',
    labelEn: 'Back',
    icon: 'target',
    exercises: [
      { id: 'pull_ups', labelRu: 'Подтягивания', labelEn: 'Pull-ups', icon: 'arrowUp' },
      { id: 'lat_pulldown', labelRu: 'Верх. блок', labelEn: 'Lat Pulldown', icon: 'arrowDown' },
      { id: 'barbell_row', labelRu: 'Тяга штанги', labelEn: 'Barbell Row', icon: 'dumbbell' },
      { id: 'seated_row', labelRu: 'Гориз. тяга', labelEn: 'Seated Row', icon: 'repeat' },
      { id: 'deadlift', labelRu: 'Становая', labelEn: 'Deadlift', icon: 'zap' },
      { id: 'db_row', labelRu: 'Тяга гантели', labelEn: 'Dumbbell Row', icon: 'dumbbell' },
      { id: 'hyperext', labelRu: 'Гиперэкст.', labelEn: 'Hyperextension', icon: 'activity' },
    ],
  },
  {
    id: 'legs',
    labelRu: 'Ноги',
    labelEn: 'Legs',
    icon: 'footprints',
    exercises: [
      { id: 'squat', labelRu: 'Приседания', labelEn: 'Squat', icon: 'dumbbell' },
      { id: 'leg_press', labelRu: 'Жим ногами', labelEn: 'Leg Press', icon: 'chevronsUp' },
      { id: 'rdl', labelRu: 'Румын. тяга', labelEn: 'Romanian DL', icon: 'zap' },
      { id: 'lunges', labelRu: 'Выпады', labelEn: 'Lunges', icon: 'footprints' },
      { id: 'leg_ext', labelRu: 'Разгибания', labelEn: 'Leg Extension', icon: 'arrowUp' },
      { id: 'leg_curl', labelRu: 'Сгибания ног', labelEn: 'Leg Curl', icon: 'arrowDown' },
      { id: 'calf_raise', labelRu: 'Икры', labelEn: 'Calf Raise', icon: 'chevronsUp' },
    ],
  },
  {
    id: 'shoulders',
    labelRu: 'Плечи',
    labelEn: 'Shoulders',
    icon: 'mountain',
    exercises: [
      { id: 'ohp', labelRu: 'Жим стоя', labelEn: 'Overhead Press', icon: 'arrowUp' },
      { id: 'arnold', labelRu: 'Жим Арнольда', labelEn: 'Arnold Press', icon: 'dumbbell' },
      { id: 'lat_raise', labelRu: 'Махи в стор.', labelEn: 'Lateral Raise', icon: 'activity' },
      { id: 'front_raise', labelRu: 'Махи вперёд', labelEn: 'Front Raise', icon: 'chevronsUp' },
      { id: 'rear_delt', labelRu: 'Задн. дельта', labelEn: 'Rear Delt Fly', icon: 'repeat' },
      { id: 'face_pull', labelRu: 'Тяга к лицу', labelEn: 'Face Pull', icon: 'target' },
    ],
  },
  {
    id: 'arms',
    labelRu: 'Руки',
    labelEn: 'Arms',
    icon: 'zap',
    exercises: [
      { id: 'bb_curl', labelRu: 'Штанга биц.', labelEn: 'Barbell Curl', icon: 'dumbbell' },
      { id: 'db_curl', labelRu: 'Гантели биц.', labelEn: 'Dumbbell Curl', icon: 'dumbbell' },
      { id: 'hammer', labelRu: 'Молотки', labelEn: 'Hammer Curl', icon: 'zap' },
      { id: 'pushdown', labelRu: 'Блок триц.', labelEn: 'Pushdown', icon: 'arrowDown' },
      { id: 'french_press', labelRu: 'Франц. жим', labelEn: 'Skullcrusher', icon: 'activity' },
      { id: 'preacher', labelRu: 'Скамья Скотта', labelEn: 'Preacher Curl', icon: 'target' },
    ],
  },
  {
    id: 'core',
    labelRu: 'Пресс',
    labelEn: 'Core',
    icon: 'flame',
    isCore: true,
    exercises: [
      { id: 'crunch', labelRu: 'Скручивания', labelEn: 'Crunches', icon: 'repeat' },
      { id: 'leg_raise', labelRu: 'Подъём ног', labelEn: 'Leg Raise', icon: 'arrowUp' },
      { id: 'plank', labelRu: 'Планка', labelEn: 'Plank', icon: 'flame' },
      { id: 'twist', labelRu: 'Твист', labelEn: 'Russian Twist', icon: 'repeat' },
      { id: 'ab_wheel', labelRu: 'Ролик', labelEn: 'Ab Wheel', icon: 'activity' },
      { id: 'cable_crunch', labelRu: 'Молитва', labelEn: 'Cable Crunch', icon: 'arrowDown' },
    ],
  },
  {
    id: 'cardio',
    labelRu: 'Кардио',
    labelEn: 'Cardio',
    icon: 'heart',
    isCardio: true,
    exercises: [
      { id: 'run', labelRu: 'Бег', labelEn: 'Running', icon: 'activity' },
      { id: 'bike', labelRu: 'Велосипед', labelEn: 'Cycling', icon: 'repeat' },
      { id: 'elliptical', labelRu: 'Эллипс', labelEn: 'Elliptical', icon: 'heart' },
      { id: 'rowing', labelRu: 'Гребля', labelEn: 'Rowing', icon: 'zap' },
      { id: 'jump_rope', labelRu: 'Скакалка', labelEn: 'Jump Rope', icon: 'flame' },
      { id: 'stairs', labelRu: 'Лестница', labelEn: 'Stairmaster', icon: 'chevronsUp' },
    ],
  },
];

export const cloneDefaultWheelGroups = (): WheelGroupConfig[] =>
  DEFAULT_WHEEL_GROUPS.map((g) => ({
    ...g,
    exercises: g.exercises.map((ex) => ({ ...ex })),
  }));

export const resolveWheelGroups = (saved?: WheelGroupConfig[] | null): WheelGroupConfig[] => {
  if (!Array.isArray(saved) || saved.length === 0) {
    return cloneDefaultWheelGroups();
  }
  const cleaned = saved
    .filter((g) => g && typeof g.id === 'string')
    .map((g) => ({
      ...g,
      icon: g.icon || 'dumbbell',
      exercises: Array.isArray(g.exercises)
        ? g.exercises.filter((ex) => ex && typeof ex.id === 'string').map((ex) => ({
            ...ex,
            icon: ex.icon || 'dumbbell',
          }))
        : [],
    }));
  return cleaned.length > 0 ? cleaned : cloneDefaultWheelGroups();
};
