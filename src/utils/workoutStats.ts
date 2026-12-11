import { isCardioExerciseName } from './wheelConfig';

interface SetLike {
  weight?: string | number;
  reps?: string | number;
}

interface ExerciseLike {
  name?: string;
  isCardio?: boolean;
  sets?: SetLike[];
  children?: ExerciseLike[];
}

interface WorkoutLike {
  exercises?: ExerciseLike[];
}

const sumExerciseTonnage = (ex: ExerciseLike): number => {
  if (ex.isCardio || isCardioExerciseName(ex.name)) {
    return 0;
  }
  let total = 0;
  if (Array.isArray(ex.sets)) {
    for (const s of ex.sets) {
      const w = parseFloat(String(s.weight ?? '').replace(',', '.'));
      const r = parseFloat(String(s.reps ?? '').replace(',', '.'));
      if (!Number.isNaN(w) && !Number.isNaN(r) && w > 0 && r > 0) {
        total += w * r;
      }
    }
  }
  if (Array.isArray(ex.children)) {
    for (const child of ex.children) {
      total += sumExerciseTonnage(child);
    }
  }
  return total;
};

export const calculateWorkoutTonnage = (workout: WorkoutLike): number => {
  if (!workout || !Array.isArray(workout.exercises)) return 0;
  return workout.exercises.reduce((sum, ex) => sum + sumExerciseTonnage(ex), 0);
};

export const calculateTotalTonnage = (workouts: WorkoutLike[]): number => {
  if (!Array.isArray(workouts)) return 0;
  return workouts.reduce((sum, w) => sum + calculateWorkoutTonnage(w), 0);
};

export const formatTonnage = (total: number, isRu: boolean, isImperial: boolean) => {
  const rounded = Math.round(total);
  const formatted = rounded.toLocaleString(isRu ? 'ru-RU' : 'en-US');
  const unit = isImperial ? 'lbs' : isRu ? 'кг' : 'kg';
  const tonsSub =
    !isImperial && rounded >= 1000
      ? `${(rounded / 1000).toFixed(1)} ${isRu ? 'т' : 't'}`
      : null;

  return {
    main: `${formatted} ${unit}`,
    tonsSub,
  };
};
