import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './config';

/**
 * Shared Firestore contract between GymTracker and the companion Looksmax app.
 * Both apps authenticate against the same Firebase project (`gym-app-9e72b`).
 *
 * - GymTracker owns: `workouts/*` and writes `users/{uid}/companionSync/fitness`
 * - Looksmax app owns: `looksmax_routines/*`, `looksmax_logs/*`, `looksmax_goals/*`
 *   and writes `users/{uid}/companionSync/looksmax`
 */

export const LOOKSMAX_APP_URL = 'https://den-dragonio.github.io/looksmaxxxing/#/';

export const COMPANION_COLLECTION = 'companionSync';
export const FITNESS_SYNC_DOC = 'fitness';
export const LOOKSMAX_SYNC_DOC = 'looksmax';

export const LOOKSMAX_COLLECTIONS = {
  routines: 'looksmax_routines',
  logs: 'looksmax_logs',
  goals: 'looksmax_goals',
} as const;

export type CompanionFocusArea =
  | 'neck'
  | 'posture_back'
  | 'shoulders'
  | 'core'
  | 'cardio'
  | 'legs'
  | 'chest'
  | 'arms'
  | 'activities';

export interface FitnessCompanionSummary {
  schemaVersion: 1;
  userId: string;
  workedOutToday: boolean;
  lastWorkoutDate: string | null;
  lastWorkoutType: string;
  lastWorkoutDurationMin: number;
  workoutsLast7Days: number;
  workoutsLast30Days: number;
  totalWorkouts: number;
  bodyWeight: string;
  recentFocus: CompanionFocusArea[];
  updatedAt: string;
}

export interface LooksmaxCompanionSummary {
  schemaVersion?: number;
  userId: string;
  routineCompletedToday?: boolean;
  completionRatePercent?: number;
  currentStreakDays?: number;
  activeFocusTags?: string[];
  updatedAt?: string;
}

export interface LooksmaxRoutineItem {
  id?: string;
  userId: string;
  title: string;
  category: 'softmax' | 'appealmax' | 'skincare' | 'haircare' | 'posture' | 'hydration' | 'supplements' | 'sleep';
  timeOfDay: 'morning' | 'daytime' | 'evening' | 'anytime';
  reminderTime?: string; // HH:mm
  enabled: boolean;
  createdAt: string;
}

export interface LooksmaxDailyLog {
  id?: string;
  userId: string;
  date: string; // YYYY-MM-DD
  completedRoutineIds: string[];
  waterLiters?: number;
  sleepHours?: number;
  appealScore?: number; // 1-10 self check-in
  notes?: string;
  gymSyncedDone?: boolean;
  updatedAt: string;
}

export interface LooksmaxGoal {
  id?: string;
  userId: string;
  category: 'softmax' | 'appealmax' | 'physique';
  title: string;
  targetDate?: string;
  status: 'active' | 'paused' | 'completed';
  notes?: string;
  createdAt: string;
}

interface WorkoutLike {
  date: string;
  type?: string;
  duration?: string;
  bodyWeight?: string;
  exercises?: { name?: string; children?: { name?: string }[] }[];
}

const toLocalYmd = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const detectFocusFromWorkouts = (recentWorkouts: WorkoutLike[]): CompanionFocusArea[] => {
  const found = new Set<CompanionFocusArea>();
  const textParts: string[] = [];

  for (const w of recentWorkouts) {
    if (w.type) textParts.push(w.type.toLowerCase());
    for (const ex of w.exercises || []) {
      if (ex.name) textParts.push(ex.name.toLowerCase());
      for (const ch of ex.children || []) {
        if (ch.name) textParts.push(ch.name.toLowerCase());
      }
    }
  }

  const blob = textParts.join(' ');
  if (/neck|шея|трапец/.test(blob)) found.add('neck');
  if (/back|pull|row|lat|hyper|спин|тяга|гипер/.test(blob)) found.add('posture_back');
  if (/shoulder|delt|lateral|плеч|дельт|махи/.test(blob)) found.add('shoulders');
  if (/core|abs|plank|crunch|пресс|планк|скруч/.test(blob)) found.add('core');
  if (/cardio|run|treadmill|cycl|ellip|stair|кардио|бег|дорож|вело/.test(blob)) found.add('cardio');
  if (/leg|squat|lunge|calf|ног|присед|выпад/.test(blob)) found.add('legs');
  if (/chest|bench|pec|груд|жим|бабоч/.test(blob)) found.add('chest');
  if (/arm|bicep|tricep|curl|рук|бицеп|трицеп/.test(blob)) found.add('arms');
  if (/box|swim|tennis|football|basket|бокс|плаван|теннис|бадмин|футбол|баскет/.test(blob)) {
    found.add('activities');
  }

  return Array.from(found);
};

export const buildFitnessCompanionSummary = (
  uid: string,
  workouts: WorkoutLike[],
  profileWeight?: string
): FitnessCompanionSummary => {
  const now = new Date();
  const todayStr = toLocalYmd(now);
  const cutoff7 = now.getTime() - 7 * 86400000;
  const cutoff30 = now.getTime() - 30 * 86400000;

  const sorted = [...workouts].sort((a, b) => {
    const ta = new Date(a.date).getTime();
    const tb = new Date(b.date).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });

  const latest = sorted[0];
  let workedOutToday = false;
  let last7 = 0;
  let last30 = 0;

  for (const w of sorted) {
    const d = new Date(w.date);
    if (Number.isNaN(d.getTime())) continue;
    if (toLocalYmd(d) === todayStr) workedOutToday = true;
    const ms = d.getTime();
    if (ms >= cutoff7) last7 += 1;
    if (ms >= cutoff30) last30 += 1;
  }

  const latestWeight =
    sorted.find((w) => (w.bodyWeight || '').trim())?.bodyWeight ||
    profileWeight ||
    '';

  return {
    schemaVersion: 1,
    userId: uid,
    workedOutToday,
    lastWorkoutDate: latest?.date || null,
    lastWorkoutType: latest?.type || '',
    lastWorkoutDurationMin: latest?.duration ? parseInt(latest.duration, 10) || 0 : 0,
    workoutsLast7Days: last7,
    workoutsLast30Days: last30,
    totalWorkouts: sorted.length,
    bodyWeight: String(latestWeight),
    recentFocus: detectFocusFromWorkouts(sorted.slice(0, 5)),
    updatedAt: now.toISOString(),
  };
};

const lastSyncSignatureByUid = new Map<string, string>();

/**
 * Keeps `users/{uid}/companionSync/fitness` synced when workouts change,
 * avoiding redundant writes during normal page loads via signature diffing.
 */
export const syncFitnessCompanionSummary = async (
  uid: string,
  workouts: WorkoutLike[],
  profileWeight?: string
): Promise<void> => {
  if (!uid) return;
  try {
    const summary = buildFitnessCompanionSummary(uid, workouts, profileWeight);
    const sig = JSON.stringify({
      t: summary.workedOutToday,
      d: summary.lastWorkoutDate,
      y: summary.lastWorkoutType,
      n7: summary.workoutsLast7Days,
      n30: summary.workoutsLast30Days,
      tot: summary.totalWorkouts,
      w: summary.bodyWeight,
      f: summary.recentFocus,
    });
    if (lastSyncSignatureByUid.get(uid) === sig) return;

    const ref = doc(db, 'users', uid, COMPANION_COLLECTION, FITNESS_SYNC_DOC);
    await setDoc(ref, summary, { merge: true });
    lastSyncSignatureByUid.set(uid, sig);
  } catch (err) {
    console.warn('Companion fitness sync skipped:', err);
  }
};

export const getLooksmaxCompanionSummary = async (
  uid: string
): Promise<LooksmaxCompanionSummary | null> => {
  if (!uid) return null;
  try {
    const ref = doc(db, 'users', uid, COMPANION_COLLECTION, LOOKSMAX_SYNC_DOC);
    const snap = await getDoc(ref);
    return snap.exists() ? (snap.data() as LooksmaxCompanionSummary) : null;
  } catch {
    return null;
  }
};
