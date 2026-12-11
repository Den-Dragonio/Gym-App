import React from 'react';
import {
  Flame, Dumbbell, Shield, Footprints, Zap, HeartPulse, CircleDot,
  ArrowUpFromLine, ArrowDownToLine, Repeat, Target, Timer, Wind, Activity,
} from 'lucide-react';

export const MAX_WHEEL_SLOTS = 7;
export const MAX_WHEEL_GROUPS = 7;

export type WheelIconId =
  | 'flame'
  | 'dumbbell'
  | 'shield'
  | 'footprints'
  | 'zap'
  | 'heart'
  | 'dot'
  | 'up'
  | 'down'
  | 'repeat'
  | 'target'
  | 'timer'
  | 'wind'
  | 'activity';

export interface WheelExerciseConfig {
  id: string;
  name: string;
  nameRu?: string;
  groups?: string[];
  icon?: WheelIconId;
  imageUrl?: string;
}

export interface WheelGroupConfig {
  id: string;
  name: string;
  nameRu?: string;
  color: string;
  icon?: WheelIconId;
  imageUrl?: string;
  isCore?: boolean;
  isCardio?: boolean;
  exercises: WheelExerciseConfig[];
}

export interface HandleOption {
  id: string;
  name: string;
  nameRu?: string;
  imageUrl?: string;
}

const getBaseUrl = (): string => {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
};

export const normalizeExerciseAssetUrl = (url?: string): string | undefined => {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/exercises/')) {
    return `${getBaseUrl()}${trimmed.slice(1)}`;
  }
  if (trimmed.startsWith('exercises/')) {
    return `${getBaseUrl()}${trimmed}`;
  }
  return trimmed;
};

export const exImg = (file: string) => `${getBaseUrl()}exercises/${file}.png`;

export const MUSCLE_IMAGE_BY_GROUP: Record<string, string> = {
  chest: exImg('muscle_chest'),
  back: exImg('muscle_back'),
  legs: exImg('muscle_legs'),
  shoulders: exImg('muscle_shoulders'),
  arms: exImg('muscle_arms'),
  core: exImg('muscle_core'),
  cardio: exImg('muscle_cardio'),
  activities: exImg('muscle_activities'),
};

export const DEFAULT_HANDLES: HandleOption[] = [
  { id: 'wide_bar', name: 'Wide Lat Bar', nameRu: 'Широкая перекладина', imageUrl: exImg('handle_wide_bar') },
  { id: 'v_bar', name: 'V-Bar Close Neutral', nameRu: 'V-образная узкая', imageUrl: exImg('handle_v_bar') },
  { id: 'straight_bar', name: 'Straight Bar', nameRu: 'Прямая рукоять', imageUrl: exImg('handle_straight_bar') },
  { id: 'rope', name: 'Rope Attachment', nameRu: 'Канат', imageUrl: exImg('handle_rope') },
  { id: 'd_handle', name: 'Single D-Handle', nameRu: 'Одиночная ручка', imageUrl: exImg('handle_d_handle') },
  { id: 'ez_bar', name: 'EZ-Curved Handle', nameRu: 'Изогнутая рукоять', imageUrl: exImg('handle_ez_bar') },
  { id: 'mag_medium', name: 'MAG Medium Grip', nameRu: 'MAG средний хват', imageUrl: exImg('handle_mag_medium') },
];

export function inferHandleImage(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('rope') || lower.includes('канат')) return exImg('handle_rope');
  if (lower.includes('v-bar') || lower.includes('v bar') || lower.includes('close') || lower.includes('узк')) return exImg('handle_v_bar');
  if (lower.includes('ez') || lower.includes('curved') || lower.includes('изогн')) return exImg('handle_ez_bar');
  if (lower.includes('mag')) return exImg('handle_mag_medium');
  if (lower.includes('d-handle') || lower.includes('single') || lower.includes('одиноч')) return exImg('handle_d_handle');
  if (lower.includes('straight') || lower.includes('прям')) return exImg('handle_straight_bar');
  return exImg('handle_wide_bar');
}

export function resolveHandleThumb(
  nameOrObj?: string | { name: string; imageUrl?: string },
  handles?: HandleOption[]
): string | undefined {
  if (!nameOrObj) return undefined;
  if (typeof nameOrObj !== 'string') {
    return normalizeExerciseAssetUrl(nameOrObj.imageUrl) || inferHandleImage(nameOrObj.name);
  }
  const clean = nameOrObj.trim().toLowerCase();
  if (!clean) return undefined;
  const list = handles || DEFAULT_HANDLES;
  const matched = list.find(
    (h) =>
      h.name.toLowerCase() === clean ||
      (h.nameRu && h.nameRu.toLowerCase() === clean)
  );
  if (matched?.imageUrl) return normalizeExerciseAssetUrl(matched.imageUrl);
  const def = DEFAULT_HANDLES.find(
    (h) =>
      h.name.toLowerCase() === clean ||
      (h.nameRu && h.nameRu.toLowerCase() === clean)
  );
  if (def?.imageUrl) return normalizeExerciseAssetUrl(def.imageUrl);
  return inferHandleImage(nameOrObj);
}

export const ALL_EXERCISE_DEFINITIONS: WheelExerciseConfig[] = [
  // ── Chest (10 items; first 7 in default wheel, 3 in reserve) ──
  { id: 'bench_press', name: 'Bench Press', nameRu: 'Жим лёжа', groups: ['chest'], icon: 'dumbbell', imageUrl: exImg('bench_press') },
  { id: 'incline_bench', name: 'Incline Barbell Press', nameRu: 'Жим штанги в наклоне', groups: ['chest'], icon: 'up', imageUrl: exImg('incline_press') },
  { id: 'db_press', name: 'Flat Dumbbell Press', nameRu: 'Жим гантелей лёжа', groups: ['chest'], icon: 'dumbbell', imageUrl: exImg('db_press') },
  { id: 'incline_db_press', name: 'Incline Dumbbell Press', nameRu: 'Жим гантелей в наклоне', groups: ['chest'], icon: 'up', imageUrl: exImg('incline_db_press') },
  { id: 'pec_deck', name: 'Pec Deck Butterfly', nameRu: 'Бабочка (Пек-дек)', groups: ['chest'], icon: 'repeat', imageUrl: exImg('pec_deck') },
  { id: 'cable_crossover', name: 'Cable Crossover', nameRu: 'Кроссовер на блоках', groups: ['chest'], icon: 'target', imageUrl: exImg('crossover') },
  { id: 'dips_chest', name: 'Chest Dips', nameRu: 'Отжимания на брусьях', groups: ['chest', 'arms'], icon: 'down', imageUrl: exImg('dips') },
  { id: 'chest_fly', name: 'Dumbbell Flyes', nameRu: 'Разводка гантелей лёжа', groups: ['chest'], icon: 'repeat', imageUrl: exImg('chest_fly') },
  { id: 'push_ups', name: 'Push-Ups', nameRu: 'Отжимания от пола', groups: ['chest'], icon: 'activity', imageUrl: exImg('push_ups') },

  // ── Back (10+ items; first 7 in default wheel, others in reserve) ──
  { id: 'pull_ups', name: 'Pull-Ups', nameRu: 'Подтягивания', groups: ['back'], icon: 'up', imageUrl: exImg('pull_ups') },
  { id: 'lat_pulldown', name: 'Lat Pulldown', nameRu: 'Тяга верхнего блока', groups: ['back'], icon: 'down', imageUrl: exImg('lat_pulldown') },
  { id: 'seated_row', name: 'Seated Cable Row', nameRu: 'Горизонтальная тяга блока', groups: ['back'], icon: 'repeat', imageUrl: exImg('seated_row') },
  { id: 'chest_supported_row', name: 'Chest Supported Row', nameRu: 'Тяга с упором в грудь', groups: ['back'], icon: 'target', imageUrl: exImg('chest_supported_row') },
  { id: 'barbell_row', name: 'Barbell Row', nameRu: 'Тяга штанги в наклоне', groups: ['back'], icon: 'dumbbell', imageUrl: exImg('barbell_row') },
  { id: 'db_row', name: 'Standing Dumbbell Row', nameRu: 'Тяга гантели стоя', groups: ['back'], icon: 'dumbbell', imageUrl: exImg('db_row') },
  { id: 'hyperextension', name: 'Hyperextension', nameRu: 'Гиперекстензия', groups: ['back'], icon: 'up', imageUrl: exImg('hyperext') },
  { id: 'deadlift', name: 'Deadlift', nameRu: 'Становая тяга', groups: ['back', 'legs'], icon: 'flame', imageUrl: exImg('deadlift') },
  { id: 'straight_arm_pulldown', name: 'Straight Arm Pulldown', nameRu: 'Пуловер на верхнем блоке', groups: ['back'], icon: 'down', imageUrl: exImg('straight_arm_pulldown') },
  { id: 'gravitron', name: 'Assisted Pull-Ups', nameRu: 'Гравитрон', groups: ['back'], icon: 'up', imageUrl: exImg('gravitron') },

  // ── Legs (12 items; first 7 in default wheel, 5 in reserve) ──
  { id: 'squat', name: 'Barbell Squat', nameRu: 'Приседания со штангой', groups: ['legs'], icon: 'footprints', imageUrl: exImg('squat') },
  { id: 'smith_squat', name: 'Smith Machine Squat', nameRu: 'Присед в Смите', groups: ['legs'], icon: 'footprints', imageUrl: exImg('smith_squat') },
  { id: 'leg_press', name: 'Leg Press', nameRu: 'Жим ногами', groups: ['legs'], icon: 'up', imageUrl: exImg('leg_press') },
  { id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', nameRu: 'Болгарские выпады', groups: ['legs'], icon: 'footprints', imageUrl: exImg('bulgarian_split_squat') },
  { id: 'leg_extension', name: 'Leg Extension', nameRu: 'Разгибание ног', groups: ['legs'], icon: 'up', imageUrl: exImg('leg_ext') },
  { id: 'leg_curl', name: 'Leg Curl', nameRu: 'Сгибание ног', groups: ['legs'], icon: 'down', imageUrl: exImg('leg_curl') },
  { id: 'calf_raise', name: 'Calf Raises', nameRu: 'Подъёмы на икры', groups: ['legs'], icon: 'up', imageUrl: exImg('calf_raise') },
  { id: 'romanian_deadlift', name: 'Romanian Deadlift', nameRu: 'Румынская тяга', groups: ['legs', 'back'], icon: 'dumbbell', imageUrl: exImg('rdl') },
  { id: 'lunges', name: 'Walking Lunges', nameRu: 'Выпады', groups: ['legs'], icon: 'footprints', imageUrl: exImg('lunges') },
  { id: 'hip_abduction', name: 'Hip Abduction', nameRu: 'Разведение ног', groups: ['legs'], icon: 'repeat', imageUrl: exImg('hip_abduction') },
  { id: 'hip_adduction', name: 'Hip Adduction', nameRu: 'Сведение ног', groups: ['legs'], icon: 'repeat', imageUrl: exImg('hip_adduction') },
  { id: 'hip_thrust', name: 'Hip Thrust', nameRu: 'Ягодичный мост', groups: ['legs'], icon: 'up', imageUrl: exImg('hip_thrust') },

  // ── Shoulders (9 items; first 7 in default wheel, others in reserve / hybrid) ──
  { id: 'ohp', name: 'Overhead Press', nameRu: 'Армейский жим', groups: ['shoulders'], icon: 'up', imageUrl: exImg('ohp') },
  { id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', nameRu: 'Жим гантелей сидя', groups: ['shoulders'], icon: 'dumbbell', imageUrl: exImg('arnold') },
  { id: 'lateral_raise', name: 'Lateral Raises', nameRu: 'Махи гантелей в стороны', groups: ['shoulders'], icon: 'zap', imageUrl: exImg('lat_raise') },
  { id: 'cable_lateral_raise', name: 'Cable Lateral Raise', nameRu: 'Махи в стороны на кабеле', groups: ['shoulders'], icon: 'zap', imageUrl: exImg('cable_lateral_raise') },
  { id: 'front_raise', name: 'Front Raises', nameRu: 'Подъёмы перед собой', groups: ['shoulders'], icon: 'up', imageUrl: exImg('front_raise') },
  { id: 'reverse_pec_deck', name: 'Reverse Pec Deck', nameRu: 'Обратная бабочка', groups: ['shoulders', 'back'], icon: 'repeat', imageUrl: exImg('reverse_pec_deck') },
  { id: 'face_pull', name: 'Face Pull', nameRu: 'Тяга к лицу', groups: ['shoulders', 'back'], icon: 'target', imageUrl: exImg('face_pull') },
  { id: 'rear_delt_fly', name: 'Rear Delt Fly', nameRu: 'Разводка на заднюю дельту', groups: ['shoulders', 'back'], icon: 'repeat', imageUrl: exImg('rear_delt') },

  // ── Arms (8 items; first 7 in default wheel, 1+ in reserve) ──
  { id: 'barbell_curl', name: 'Barbell Bicep Curl', nameRu: 'Подъём штанги на бицепс', groups: ['arms'], icon: 'dumbbell', imageUrl: exImg('bb_curl') },
  { id: 'db_curl', name: 'Dumbbell Curl', nameRu: 'Подъём гантелей на бицепс', groups: ['arms'], icon: 'dumbbell', imageUrl: exImg('db_curl') },
  { id: 'incline_db_curl', name: 'Incline Dumbbell Curl', nameRu: 'Бицепс на наклонной скамье', groups: ['arms'], icon: 'dumbbell', imageUrl: exImg('incline_db_curl') },
  { id: 'cable_curl', name: 'Cable Bicep Curl', nameRu: 'Бицепс на кабеле', groups: ['arms'], icon: 'repeat', imageUrl: exImg('cable_curl') },
  { id: 'hammer_curl', name: 'Hammer Curls', nameRu: 'Молотки с гантелями', groups: ['arms'], icon: 'dumbbell', imageUrl: exImg('hammer') },
  { id: 'preacher_curl', name: 'Preacher Curl', nameRu: 'Сгибания Скотта', groups: ['arms'], icon: 'target', imageUrl: exImg('preacher') },
  { id: 'tricep_pushdown', name: 'Tricep Pushdown', nameRu: 'Разгибание на блоке вниз', groups: ['arms'], icon: 'down', imageUrl: exImg('pushdown') },
  { id: 'overhead_tricep_ext', name: 'Overhead Tricep Ext', nameRu: 'Разгибание из-за головы', groups: ['arms'], icon: 'up', imageUrl: exImg('overhead_tricep_ext') },
  { id: 'overhead_cable_tricep', name: 'Overhead Cable Tricep', nameRu: 'Трицепс на кабеле за головой', groups: ['arms'], icon: 'up', imageUrl: exImg('overhead_cable_tricep') },
  { id: 'skull_crusher', name: 'Skull Crusher', nameRu: 'Французский жим', groups: ['arms'], icon: 'dumbbell', imageUrl: exImg('french_press') },

  // ── Core (8 items; first 7 in default wheel, 1 in reserve) ──
  { id: 'crunch', name: 'Floor Crunches', nameRu: 'Скручивания на полу', groups: ['core'], icon: 'flame', imageUrl: exImg('crunch') },
  { id: 'cable_crunch', name: 'Cable Crunch', nameRu: 'Молитва на блоке', groups: ['core'], icon: 'down', imageUrl: exImg('cable_crunch') },
  { id: 'leg_raise', name: 'Lying Leg Raises', nameRu: 'Подъём ног лёжа', groups: ['core'], icon: 'up', imageUrl: exImg('leg_raise') },
  { id: 'hanging_leg_raise', name: 'Hanging Leg Raise', nameRu: 'Подъём ног в висе', groups: ['core'], icon: 'up', imageUrl: exImg('hanging_leg_raise') },
  { id: 'plank', name: 'Plank', nameRu: 'Планка', groups: ['core'], icon: 'timer', imageUrl: exImg('plank') },
  { id: 'russian_twist', name: 'Russian Twist', nameRu: 'Русский твист', groups: ['core'], icon: 'repeat', imageUrl: exImg('twist') },
  { id: 'ab_wheel', name: 'Ab Wheel Rollout', nameRu: 'Ролик для пресса', groups: ['core'], icon: 'flame', imageUrl: exImg('ab_wheel') },
  { id: 'dead_hang', name: 'Dead Hang', nameRu: 'Вис на турнике', groups: ['core', 'back'], icon: 'timer', imageUrl: exImg('pull_ups') },

  // ── Cardio (8 items; first 7 in default wheel, 1 in reserve) ──
  { id: 'treadmill', name: 'Treadmill', nameRu: 'Беговая дорожка', groups: ['cardio'], icon: 'wind', imageUrl: exImg('treadmill') },
  { id: 'cycling', name: 'Cycling', nameRu: 'Велотренажёр', groups: ['cardio'], icon: 'activity', imageUrl: exImg('bike') },
  { id: 'stairs', name: 'Stairmaster', nameRu: 'Лестница', groups: ['cardio'], icon: 'up', imageUrl: exImg('stairs') },
  { id: 'elliptical', name: 'Elliptical', nameRu: 'Эллипс', groups: ['cardio'], icon: 'heart', imageUrl: exImg('elliptical') },
  { id: 'run', name: 'Outdoor Run', nameRu: 'Бег', groups: ['cardio'], icon: 'wind', imageUrl: exImg('run') },
  { id: 'rowing', name: 'Rowing Machine', nameRu: 'Гребной тренажёр', groups: ['cardio'], icon: 'repeat', imageUrl: exImg('rowing') },
  { id: 'jump_rope', name: 'Jump Rope', nameRu: 'Скакалка', groups: ['cardio'], icon: 'zap', imageUrl: exImg('jump_rope') },

  // ── Extra Activities (Hybrid with Cardio) ──
  { id: 'boxing', name: 'Boxing', nameRu: 'Бокс', groups: ['activities', 'cardio'], icon: 'flame', imageUrl: exImg('boxing') },
  { id: 'swimming', name: 'Swimming', nameRu: 'Плавание', groups: ['activities', 'cardio'], icon: 'wind', imageUrl: exImg('swimming') },
  { id: 'tennis', name: 'Tennis', nameRu: 'Теннис', groups: ['activities', 'cardio'], icon: 'activity', imageUrl: exImg('tennis') },
  { id: 'table_tennis', name: 'Table Tennis', nameRu: 'Настольный теннис', groups: ['activities', 'cardio'], icon: 'activity', imageUrl: exImg('table_tennis') },
  { id: 'badminton', name: 'Badminton', nameRu: 'Бадминтон', groups: ['activities', 'cardio'], icon: 'wind', imageUrl: exImg('badminton') },
  { id: 'football', name: 'Football', nameRu: 'Футбол', groups: ['activities', 'cardio'], icon: 'footprints', imageUrl: exImg('football') },
  { id: 'basketball', name: 'Basketball', nameRu: 'Баскетбол', groups: ['activities', 'cardio'], icon: 'activity', imageUrl: exImg('basketball') },
];

const byId = (id: string): WheelExerciseConfig => {
  const found = ALL_EXERCISE_DEFINITIONS.find((e) => e.id === id);
  if (!found) {
    throw new Error(`Unknown default exercise id: ${id}`);
  }
  return { ...found };
};

export const DEFAULT_WHEEL_GROUPS: WheelGroupConfig[] = [
  {
    id: 'chest',
    name: 'Chest',
    nameRu: 'Грудь',
    color: '#ef4444',
    imageUrl: MUSCLE_IMAGE_BY_GROUP.chest,
    exercises: [
      byId('bench_press'),
      byId('incline_bench'),
      byId('db_press'),
      byId('incline_db_press'),
      byId('pec_deck'),
      byId('cable_crossover'),
      byId('dips_chest'),
    ],
  },
  {
    id: 'back',
    name: 'Back',
    nameRu: 'Спина',
    color: '#3b82f6',
    imageUrl: MUSCLE_IMAGE_BY_GROUP.back,
    exercises: [
      byId('pull_ups'),
      byId('lat_pulldown'),
      byId('seated_row'),
      byId('chest_supported_row'),
      byId('barbell_row'),
      byId('db_row'),
      byId('hyperextension'),
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    nameRu: 'Ноги',
    color: '#22c55e',
    imageUrl: MUSCLE_IMAGE_BY_GROUP.legs,
    exercises: [
      byId('squat'),
      byId('smith_squat'),
      byId('leg_press'),
      byId('bulgarian_split_squat'),
      byId('leg_extension'),
      byId('leg_curl'),
      byId('calf_raise'),
    ],
  },
  {
    id: 'shoulders',
    name: 'Shoulders',
    nameRu: 'Плечи',
    color: '#f59e0b',
    imageUrl: MUSCLE_IMAGE_BY_GROUP.shoulders,
    exercises: [
      byId('ohp'),
      byId('db_shoulder_press'),
      byId('lateral_raise'),
      byId('cable_lateral_raise'),
      byId('front_raise'),
      byId('reverse_pec_deck'),
      byId('face_pull'),
    ],
  },
  {
    id: 'arms',
    name: 'Arms',
    nameRu: 'Руки',
    color: '#8b5cf6',
    imageUrl: MUSCLE_IMAGE_BY_GROUP.arms,
    exercises: [
      byId('barbell_curl'),
      byId('db_curl'),
      byId('hammer_curl'),
      byId('preacher_curl'),
      byId('tricep_pushdown'),
      byId('overhead_tricep_ext'),
      byId('skull_crusher'),
    ],
  },
  {
    id: 'core',
    name: 'Core',
    nameRu: 'Пресс',
    color: '#06b6d4',
    icon: 'flame',
    isCore: true,
    imageUrl: MUSCLE_IMAGE_BY_GROUP.core,
    exercises: [
      byId('crunch'),
      byId('cable_crunch'),
      byId('leg_raise'),
      byId('hanging_leg_raise'),
      byId('plank'),
      byId('russian_twist'),
      byId('dead_hang'),
    ],
  },
  {
    id: 'cardio',
    name: 'Cardio',
    nameRu: 'Кардио',
    color: '#ec4899',
    icon: 'heart',
    isCardio: true,
    imageUrl: MUSCLE_IMAGE_BY_GROUP.cardio,
    exercises: [
      byId('treadmill'),
      byId('cycling'),
      byId('stairs'),
      byId('elliptical'),
      byId('run'),
      byId('rowing'),
      byId('jump_rope'),
    ],
  },
];

export const EXTRA_ACTIVITIES_GROUP: WheelGroupConfig = {
  id: 'activities',
  name: 'Extra Activities',
  nameRu: 'Доп. активности',
  color: '#64748b',
  icon: 'activity',
  isCardio: true,
  imageUrl: MUSCLE_IMAGE_BY_GROUP.activities,
  exercises: [
    byId('boxing'),
    byId('swimming'),
    byId('tennis'),
    byId('table_tennis'),
    byId('badminton'),
    byId('football'),
    byId('basketball'),
  ],
};

export const DEFAULT_EXERCISE_CATALOG: WheelExerciseConfig[] = ALL_EXERCISE_DEFINITIONS.map((e) => ({
  ...e,
  groups: [...(e.groups || [])],
}));

export const KNOWN_KEYWORD_IMAGES: { keywords: string[]; imageUrl: string; icon: WheelIconId }[] = [
  { keywords: ['smith', 'смит'], imageUrl: exImg('smith_squat'), icon: 'footprints' },
  { keywords: ['bulgarian', 'болгар'], imageUrl: exImg('bulgarian_split_squat'), icon: 'footprints' },
  { keywords: ['abduction', 'развед'], imageUrl: exImg('hip_abduction'), icon: 'repeat' },
  { keywords: ['adduction', 'свед'], imageUrl: exImg('hip_adduction'), icon: 'repeat' },
  { keywords: ['reverse pec', 'обратн', 'реверс бабоч'], imageUrl: exImg('reverse_pec_deck'), icon: 'repeat' },
  { keywords: ['pec deck', 'butterfly', 'бабочк'], imageUrl: exImg('pec_deck'), icon: 'repeat' },
  { keywords: ['incline db', 'incline dumbbell', 'гантел в наклон', 'гантелей в наклон'], imageUrl: exImg('incline_db_press'), icon: 'up' },
  { keywords: ['incline', 'наклон'], imageUrl: exImg('incline_press'), icon: 'up' },
  { keywords: ['bench press', 'жим лежа', 'жим лёжа', 'bench'], imageUrl: exImg('bench_press'), icon: 'dumbbell' },
  { keywords: ['dumbbell press', 'db press', 'жим гантел'], imageUrl: exImg('db_press'), icon: 'dumbbell' },
  { keywords: ['crossover', 'кроссовер'], imageUrl: exImg('crossover'), icon: 'target' },
  { keywords: ['fly', 'разводк'], imageUrl: exImg('chest_fly'), icon: 'repeat' },
  { keywords: ['dip', 'брус'], imageUrl: exImg('dips'), icon: 'down' },
  { keywords: ['push up', 'push-up', 'отжимани'], imageUrl: exImg('push_ups'), icon: 'activity' },
  { keywords: ['gravitron', 'гравитрон', 'assisted pull'], imageUrl: exImg('gravitron'), icon: 'up' },
  { keywords: ['pull up', 'pull-up', 'подтягив'], imageUrl: exImg('pull_ups'), icon: 'up' },
  { keywords: ['straight arm', 'пуловер'], imageUrl: exImg('straight_arm_pulldown'), icon: 'down' },
  { keywords: ['lat pulldown', 'верхн', 'вертикальн'], imageUrl: exImg('lat_pulldown'), icon: 'down' },
  { keywords: ['chest supported', 'упором в груд', 'чест супорт'], imageUrl: exImg('chest_supported_row'), icon: 'target' },
  { keywords: ['seated row', 'горизонт', 'тяга блок', 'cable row'], imageUrl: exImg('seated_row'), icon: 'repeat' },
  { keywords: ['romanian', 'румын'], imageUrl: exImg('rdl'), icon: 'dumbbell' },
  { keywords: ['deadlift', 'станов'], imageUrl: exImg('deadlift'), icon: 'flame' },
  { keywords: ['barbell row', 'тяга штанг'], imageUrl: exImg('barbell_row'), icon: 'dumbbell' },
  { keywords: ['db row', 'тяга гантел'], imageUrl: exImg('db_row'), icon: 'dumbbell' },
  { keywords: ['squat', 'присед'], imageUrl: exImg('squat'), icon: 'footprints' },
  { keywords: ['leg press', 'жим ног'], imageUrl: exImg('leg_press'), icon: 'up' },
  { keywords: ['lunge', 'выпад'], imageUrl: exImg('lunges'), icon: 'footprints' },
  { keywords: ['hip thrust', 'ягодичн', 'мостик'], imageUrl: exImg('hip_thrust'), icon: 'up' },
  { keywords: ['leg extension', 'разгиб', 'розгиб'], imageUrl: exImg('leg_ext'), icon: 'up' },
  { keywords: ['leg curl', 'сгиб', 'згиб'], imageUrl: exImg('leg_curl'), icon: 'down' },
  { keywords: ['calf', 'икр'], imageUrl: exImg('calf_raise'), icon: 'up' },
  { keywords: ['hyperextension', 'гиперэкстенз', 'гиперекстенз'], imageUrl: exImg('hyperext'), icon: 'up' },
  { keywords: ['cable lateral', 'махи на кабел', 'средняя на кабел'], imageUrl: exImg('cable_lateral_raise'), icon: 'zap' },
  { keywords: ['lateral raise', 'мах', 'латерал', 'дельт'], imageUrl: exImg('lat_raise'), icon: 'zap' },
  { keywords: ['arnold', 'арнольд'], imageUrl: exImg('arnold'), icon: 'dumbbell' },
  { keywords: ['overhead press', 'shoulder press', 'армейск', 'жим сидя'], imageUrl: exImg('ohp'), icon: 'up' },
  { keywords: ['front raise', 'перед собой'], imageUrl: exImg('front_raise'), icon: 'up' },
  { keywords: ['face pull', 'к лицу'], imageUrl: exImg('face_pull'), icon: 'target' },
  { keywords: ['rear delt', 'задн дельт'], imageUrl: exImg('rear_delt'), icon: 'repeat' },
  { keywords: ['hammer', 'молот'], imageUrl: exImg('hammer'), icon: 'dumbbell' },
  { keywords: ['preacher', 'скотт', 'причер'], imageUrl: exImg('preacher'), icon: 'target' },
  { keywords: ['pushdown', 'пушдаун', 'трицепс вниз'], imageUrl: exImg('pushdown'), icon: 'down' },
  { keywords: ['overhead cable tricep', 'кабеле за голов'], imageUrl: exImg('overhead_cable_tricep'), icon: 'up' },
  { keywords: ['из-за головы', 'overhead tricep', 'за головой'], imageUrl: exImg('overhead_tricep_ext'), icon: 'up' },
  { keywords: ['skull', 'француз'], imageUrl: exImg('french_press'), icon: 'dumbbell' },
  { keywords: ['incline db curl', 'наклонной скамье'], imageUrl: exImg('incline_db_curl'), icon: 'dumbbell' },
  { keywords: ['cable bicep', 'cable curl', 'бицепс на кабел'], imageUrl: exImg('cable_curl'), icon: 'repeat' },
  { keywords: ['bicep', 'curl', 'бицепс', 'брахиалис'], imageUrl: exImg('bb_curl'), icon: 'dumbbell' },
  { keywords: ['hanging leg', 'ног в висе'], imageUrl: exImg('hanging_leg_raise'), icon: 'up' },
  { keywords: ['cable crunch', 'молитв'], imageUrl: exImg('cable_crunch'), icon: 'down' },
  { keywords: ['crunch', 'скруч', 'пресс', 'abs', 'абс'], imageUrl: exImg('crunch'), icon: 'flame' },
  { keywords: ['dead hang', 'вис'], imageUrl: exImg('pull_ups'), icon: 'timer' },
  { keywords: ['plank', 'планк'], imageUrl: exImg('plank'), icon: 'timer' },
  { keywords: ['leg raise', 'подъём ног', 'подъем ног'], imageUrl: exImg('leg_raise'), icon: 'up' },
  { keywords: ['twist', 'твист'], imageUrl: exImg('twist'), icon: 'repeat' },
  { keywords: ['ab wheel', 'ролик'], imageUrl: exImg('ab_wheel'), icon: 'flame' },
  { keywords: ['treadmill', 'дорожк'], imageUrl: exImg('treadmill'), icon: 'wind' },
  { keywords: ['elliptical', 'эллипс'], imageUrl: exImg('elliptical'), icon: 'heart' },
  { keywords: ['stair', 'лестниц'], imageUrl: exImg('stairs'), icon: 'up' },
  { keywords: ['run', 'бег'], imageUrl: exImg('run'), icon: 'wind' },
  { keywords: ['bike', 'cycling', 'вело'], imageUrl: exImg('bike'), icon: 'activity' },
  { keywords: ['row machine', 'rowing', 'греб'], imageUrl: exImg('rowing'), icon: 'repeat' },
  { keywords: ['jump rope', 'скакалк'], imageUrl: exImg('jump_rope'), icon: 'zap' },
  { keywords: ['boxing', 'бокс', 'мішок'], imageUrl: exImg('boxing'), icon: 'flame' },
  { keywords: ['swimming', 'плаван'], imageUrl: exImg('swimming'), icon: 'wind' },
  { keywords: ['table tennis', 'настольн', 'ping pong'], imageUrl: exImg('table_tennis'), icon: 'activity' },
  { keywords: ['tennis', 'теннис'], imageUrl: exImg('tennis'), icon: 'activity' },
  { keywords: ['badminton', 'бадминтон'], imageUrl: exImg('badminton'), icon: 'wind' },
  { keywords: ['football', 'футбол', 'soccer'], imageUrl: exImg('football'), icon: 'footprints' },
  { keywords: ['basketball', 'баскетбол', 'баскет'], imageUrl: exImg('basketball'), icon: 'activity' },
];

export const ENGLISH_FITNESS_NAME_REGEX = /^[A-Za-z -]+$/;

export function validateEnglishFitnessName(raw: string): {
  valid: boolean;
  normalized: string;
  errorType?: 'empty' | 'too_short' | 'too_long' | 'invalid_chars';
} {
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, normalized: '', errorType: 'empty' };
  }
  if (!ENGLISH_FITNESS_NAME_REGEX.test(normalized)) {
    return { valid: false, normalized, errorType: 'invalid_chars' };
  }
  if (normalized.length < 2) {
    return { valid: false, normalized, errorType: 'too_short' };
  }
  if (normalized.length > 32) {
    return { valid: false, normalized, errorType: 'too_long' };
  }
  return { valid: true, normalized };
}

export function findDefaultGroup(nameOrId: string): WheelGroupConfig | undefined {
  const norm = nameOrId.trim().toLowerCase();
  const allDefaults = [...DEFAULT_WHEEL_GROUPS, EXTRA_ACTIVITIES_GROUP];
  return allDefaults.find(
    (g) =>
      g.id.toLowerCase() === norm ||
      g.name.toLowerCase() === norm ||
      (g.nameRu && g.nameRu.toLowerCase() === norm)
  );
}

export function findDefaultExercise(nameOrId: string): WheelExerciseConfig | undefined {
  const norm = nameOrId.trim().toLowerCase();
  return ALL_EXERCISE_DEFINITIONS.find(
    (e) =>
      e.id.toLowerCase() === norm ||
      e.name.toLowerCase() === norm ||
      (e.nameRu && e.nameRu.toLowerCase() === norm)
  );
}

export function getLocalizedGroupName(
  group: { name: string; nameRu?: string },
  lang: string
): string {
  if (lang === 'ru') {
    if (group.nameRu) return group.nameRu;
    const def = findDefaultGroup(group.name);
    if (def?.nameRu) return def.nameRu;
  }
  return group.name;
}

export function getLocalizedExerciseName(
  ex: { name: string; nameRu?: string },
  lang: string
): string {
  if (lang === 'ru') {
    if (ex.nameRu) return ex.nameRu;
    const def = findDefaultExercise(ex.name);
    if (def?.nameRu) return def.nameRu;
  }
  return ex.name;
}

export function getWheelOptionLabel(
  item: { name?: string; nameRu?: string; label?: string; labelRu?: string; labelEn?: string },
  isRu: boolean
): string {
  if (isRu) {
    if (item.nameRu) return item.nameRu;
    if (item.labelRu) return item.labelRu;
    if (item.name) {
      const defG = findDefaultGroup(item.name);
      if (defG?.nameRu) return defG.nameRu;
      const defE = findDefaultExercise(item.name);
      if (defE?.nameRu) return defE.nameRu;
      return item.name;
    }
    return item.label || item.labelEn || '';
  }
  return item.name || item.labelEn || item.label || '';
}

const CARDIO_KEYWORDS = [
  'treadmill', 'cycling', 'bicycle', 'bike', 'stair', 'elliptical',
  'outdoor run', 'running', 'run', 'jog', 'sprint', 'rowing', 'jump rope',
  'swimming', 'boxing', 'basketball', 'tennis', 'table tennis', 'badminton', 'football', 'cardio',
  'дорожк', 'бег', 'вело', 'лестниц', 'эллипс', 'греб', 'скакалк', 'плаван',
  'бокс', 'баскет', 'теннис', 'бадминтон', 'футбол', 'кардио',
];

export function isCardioExerciseName(
  name?: string,
  wheelGroups?: WheelGroupConfig[]
): boolean {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return false;
  if (wheelGroups) {
    const matchesCardioGroup = wheelGroups.some(
      (g) =>
        (g.isCardio || g.id === 'cardio' || g.id === 'activities') &&
        g.exercises?.some(
          (ex) => ex.name.toLowerCase() === clean || (ex.nameRu && ex.nameRu.toLowerCase() === clean)
        )
    );
    if (matchesCardioGroup) {
      return true;
    }
  }
  const def = findDefaultExercise(clean);
  if (def && ((def.groups || []).includes('cardio') || (def.groups || []).includes('activities'))) return true;
  return CARDIO_KEYWORDS.some((kw) => clean.includes(kw));
}

export function formatCardioDisplay(raw: string | undefined, isRu: boolean): string {
  const val = (raw || '').trim();
  if (!val) return '—';
  const mMatch = val.match(/^(\d+)\s*m$/i);
  if (mMatch) {
    return `${mMatch[1]} ${isRu ? 'мин' : 'min'}`;
  }
  if (/^\d+$/.test(val)) {
    return `${val} ${isRu ? 'мин' : 'min'}`;
  }
  return val;
}

export function inferExerciseMedia(
  name: string,
  fallbackIcon: WheelIconId = 'dumbbell'
): { imageUrl?: string; icon: WheelIconId } {
  const lower = name.toLowerCase();
  for (const entry of KNOWN_KEYWORD_IMAGES) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return { imageUrl: entry.imageUrl, icon: entry.icon };
    }
  }
  return { icon: fallbackIcon };
}

export function resolveExerciseThumb(
  exOrName: string | { name: string; icon?: WheelIconId; imageUrl?: string },
  wheelGroups?: WheelGroupConfig[]
): string | undefined {
  if (typeof exOrName !== 'string') {
    if (exOrName.imageUrl) return normalizeExerciseAssetUrl(exOrName.imageUrl);
    return inferExerciseMedia(exOrName.name, exOrName.icon || 'dumbbell').imageUrl;
  }
  const clean = exOrName.trim().toLowerCase();
  if (!clean) return undefined;
  if (wheelGroups) {
    for (const g of wheelGroups) {
      const found = (g.exercises || []).find(
        (item) =>
          item.name.toLowerCase() === clean ||
          (item.nameRu && item.nameRu.toLowerCase() === clean)
      );
      if (found?.imageUrl) return normalizeExerciseAssetUrl(found.imageUrl);
    }
  }
  const def = findDefaultExercise(exOrName);
  if (def?.imageUrl) return normalizeExerciseAssetUrl(def.imageUrl);
  return inferExerciseMedia(exOrName, 'dumbbell').imageUrl;
}

export function renderWheelIcon(iconId?: WheelIconId, size = 18): React.ReactNode {
  switch (iconId) {
    case 'flame':
      return <Flame size={size} />;
    case 'shield':
      return <Shield size={size} />;
    case 'footprints':
      return <Footprints size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'heart':
      return <HeartPulse size={size} />;
    case 'dot':
      return <CircleDot size={size} />;
    case 'up':
      return <ArrowUpFromLine size={size} />;
    case 'down':
      return <ArrowDownToLine size={size} />;
    case 'repeat':
      return <Repeat size={size} />;
    case 'target':
      return <Target size={size} />;
    case 'timer':
      return <Timer size={size} />;
    case 'wind':
      return <Wind size={size} />;
    case 'activity':
      return <Activity size={size} />;
    case 'dumbbell':
    default:
      return <Dumbbell size={size} />;
  }
}

const hydrateGroupConfig = (g: WheelGroupConfig): WheelGroupConfig => {
  const defGroup = findDefaultGroup(g.id) || findDefaultGroup(g.name);
  const resolvedExercises = (g.exercises || []).slice(0, MAX_WHEEL_SLOTS).map((ex) => {
    const defEx = findDefaultExercise(ex.id) || findDefaultExercise(ex.name);
    const inferred = inferExerciseMedia(ex.name, ex.icon);
    const baseGroups = ex.groups && ex.groups.length > 0 ? ex.groups : defEx?.groups || [g.id];
    const groups =
      defEx && (defEx.groups || []).includes('cardio') && baseGroups.includes('activities')
        ? Array.from(new Set([...baseGroups, 'cardio']))
        : baseGroups;
    return {
      ...ex,
      nameRu: ex.nameRu || defEx?.nameRu,
      groups,
      icon: ex.icon || defEx?.icon || inferred.icon,
      imageUrl: defEx?.imageUrl || normalizeExerciseAssetUrl(ex.imageUrl) || inferred.imageUrl,
    };
  });

  return {
    ...g,
    nameRu: g.nameRu || defGroup?.nameRu,
    isCardio: g.isCardio ?? defGroup?.isCardio,
    imageUrl:
      defGroup?.imageUrl ||
      normalizeExerciseAssetUrl(g.imageUrl) ||
      MUSCLE_IMAGE_BY_GROUP[g.id] ||
      resolvedExercises[0]?.imageUrl,
    exercises: resolvedExercises,
  };
};

/** Returns all configured groups (active first 7 slots + any off-wheel reserve groups after index 6). */
export function resolveEditableGroups(
  saved?: WheelGroupConfig[] | null,
  savedCatalog?: WheelExerciseConfig[] | null
): WheelGroupConfig[] {
  if (!saved || saved.length === 0) {
    return [...DEFAULT_WHEEL_GROUPS, EXTRA_ACTIVITIES_GROUP].map((g) => ({
      ...g,
      exercises: g.exercises.slice(0, MAX_WHEEL_SLOTS).map((e) => ({ ...e })),
    }));
  }

  const hydrated = saved.map(hydrateGroupConfig);
  const hasActivitiesGroup = hydrated.some((g) => g.id === EXTRA_ACTIVITIES_GROUP.id);
  const knewAboutActivities =
    hasActivitiesGroup ||
    Boolean(
      savedCatalog?.some(
        (ex) => ex.id === 'boxing' || (ex.groups || []).includes(EXTRA_ACTIVITIES_GROUP.id)
      )
    );

  if (!knewAboutActivities) {
    hydrated.push({
      ...EXTRA_ACTIVITIES_GROUP,
      exercises: EXTRA_ACTIVITIES_GROUP.exercises.map((e) => ({ ...e })),
    });
  }

  return hydrated;
}

/** Returns only the active groups displayed on the Quick Wheel (first MAX_WHEEL_GROUPS slots). */
export function resolveWheelGroups(saved?: WheelGroupConfig[] | null): WheelGroupConfig[] {
  if (!saved || saved.length === 0) {
    return DEFAULT_WHEEL_GROUPS.slice(0, MAX_WHEEL_GROUPS).map((g) => ({
      ...g,
      exercises: g.exercises.slice(0, MAX_WHEEL_SLOTS).map((e) => ({ ...e })),
    }));
  }

  return saved.slice(0, MAX_WHEEL_GROUPS).map(hydrateGroupConfig);
}

export function resolveExerciseCatalog(
  saved?: WheelExerciseConfig[] | null,
  wheelGroups?: WheelGroupConfig[] | null
): WheelExerciseConfig[] {
  const map = new Map<string, WheelExerciseConfig>();

  for (const defEx of DEFAULT_EXERCISE_CATALOG) {
    map.set(defEx.id, { ...defEx, groups: [...(defEx.groups || [])] });
  }

  if (saved && Array.isArray(saved)) {
    for (const ex of saved) {
      const existing = map.get(ex.id);
      const defEx = findDefaultExercise(ex.id) || findDefaultExercise(ex.name);
      const inferred = inferExerciseMedia(ex.name, ex.icon);
      const baseGroups =
        ex.groups && ex.groups.length > 0
          ? ex.groups
          : existing?.groups || defEx?.groups || ['chest'];
      const mergedGroups =
        defEx && (defEx.groups || []).includes('cardio') && baseGroups.includes('activities')
          ? Array.from(new Set([...baseGroups, 'cardio']))
          : baseGroups;
      map.set(ex.id, {
        ...(existing || {}),
        ...ex,
        nameRu: ex.nameRu || existing?.nameRu || defEx?.nameRu,
        groups: mergedGroups,
        icon: ex.icon || existing?.icon || defEx?.icon || inferred.icon,
        imageUrl:
          defEx?.imageUrl ||
          existing?.imageUrl ||
          normalizeExerciseAssetUrl(ex.imageUrl) ||
          inferred.imageUrl,
      });
    }
  }

  if (wheelGroups) {
    for (const g of wheelGroups) {
      for (const ex of g.exercises || []) {
        const existing = map.get(ex.id);
        if (existing) {
          const mergedGroups = Array.from(new Set([...(existing.groups || []), g.id]));
          map.set(ex.id, { ...existing, groups: mergedGroups });
        } else {
          const defEx = findDefaultExercise(ex.id) || findDefaultExercise(ex.name);
          const inferred = inferExerciseMedia(ex.name, ex.icon);
          map.set(ex.id, {
            ...ex,
            nameRu: ex.nameRu || defEx?.nameRu,
            groups: ex.groups && ex.groups.length > 0 ? ex.groups : [g.id],
            icon: ex.icon || defEx?.icon || inferred.icon,
            imageUrl: defEx?.imageUrl || normalizeExerciseAssetUrl(ex.imageUrl) || inferred.imageUrl,
          });
        }
      }
    }
  }

  return Array.from(map.values());
}

export function resolveHandles(saved?: HandleOption[] | string[] | null): HandleOption[] {
  if (!saved || saved.length === 0) {
    return DEFAULT_HANDLES.map((h) => ({ ...h }));
  }
  return saved.map((item, idx) => {
    if (typeof item === 'string') {
      const match = DEFAULT_HANDLES.find((d) => d.name.toLowerCase() === item.toLowerCase());
      return match
        ? { ...match }
        : {
            id: `handle_${idx}_${item.toLowerCase().replace(/\s+/g, '_')}`,
            name: item,
            imageUrl: inferHandleImage(item),
          };
    }
    const def = DEFAULT_HANDLES.find((d) => d.id === item.id || d.name.toLowerCase() === item.name.toLowerCase());
    return {
      ...item,
      nameRu: item.nameRu || def?.nameRu,
      imageUrl: def?.imageUrl || normalizeExerciseAssetUrl(item.imageUrl) || inferHandleImage(item.name),
    };
  });
}
