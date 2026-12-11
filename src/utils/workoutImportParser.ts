export type ImportRirTag =
  | 'warmup'
  | 'approx'
  | 'rir_2_3'
  | 'rir_1'
  | 'till_failure'
  | 'failure'
  | 'cheating'
  | 'weight_up';

export interface ImportedSet {
  id: string;
  weight: string;
  reps: string;
  tags: ImportRirTag[];
  comment?: string;
}

export interface ImportedExercise {
  id: string;
  name: string;
  isCircuit: boolean;
  isBonus?: boolean;
  dropped?: boolean;
  handle?: string;
  sets: ImportedSet[];
  notes: string;
}

export interface ImportedWorkout {
  date: string; // ISO
  timeLabel?: string;
  type: string;
  duration: string;
  bodyWeight: string;
  supplements: string[];
  notes: string;
  exercises: ImportedExercise[];
}

export interface ParseWorkoutsResult {
  workouts: ImportedWorkout[];
  errors: string[];
}

const mapTagToken = (raw: string): ImportRirTag | null => {
  const token = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!token) return null;
  if (token === 'r' || token === 'р' || token === 'w' || token === 'warmup' || token === 'разминка') return 'warmup';
  if (token === '?' || token === '~' || token === 'approx' || token === 'примерно') return 'approx';
  if (
    token === '@' ||
    token === 'rir2' ||
    token === 'rir3' ||
    token === 'rir2-3' ||
    token === 'rir23'
  ) {
    return 'rir_2_3';
  }
  if (token === 'rir1') return 'rir_1';
  if (
    token === '&' ||
    token === 'rir0' ||
    token === 'failure' ||
    token === 'отказ' ||
    token === 'доотказа'
  ) {
    return 'till_failure';
  }
  if (token === '&&' || token === 'beyond' || token === 'заотказ') return 'failure';
  if (token === 'ch' || token === 'cheat' || token === 'cheating' || token === 'читинг') {
    return 'cheating';
  }
  if (
    token === '⬆️' ||
    token === '⬆' ||
    token === '↑' ||
    token === 'up' ||
    token === '+вес' ||
    token === 'вес+' ||
    token === '+weight' ||
    token === 'weight_up' ||
    token === 'nextup' ||
    token === 'next_up'
  ) {
    return 'weight_up';
  }
  return null;
};

const parseSetsPart = (
  setsRaw: string,
  workoutIdx: number,
  exIdx: number,
  errors: string[]
): ImportedSet[] => {
  if (!setsRaw.trim()) return [];
  // Split sets by comma ONLY outside brackets [...]
  const setTokens: string[] = [];
  let current = '';
  let depth = 0;
  for (const ch of setsRaw) {
    if (ch === '[') depth++;
    else if (ch === ']') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      if (current.trim()) setTokens.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) setTokens.push(current.trim());

  const parsedSets: ImportedSet[] = [];
  setTokens.forEach((token, sIdx) => {
    const hasOuterArrow = /⬆️|⬆|↑/.test(token);
    const commentMatch = token.match(/\{([^}]*)\}/);
    const setComment = commentMatch && commentMatch[1] ? commentMatch[1].trim() : '';
    const bracketMatch = token.match(/\[([^\]]*)\]/);
    const cleanMain = token
      .replace(/\[[^\]]*\]/g, '')
      .replace(/\{[^}]*\}/g, '')
      .replace(/⬆️|⬆|↑/g, '')
      .trim();
    const match = cleanMain.match(/^([0-9]+(?:[.,][0-9]+)?)\s*[xх×*]\s*([0-9]+)$/i);

    if (!match) {
      errors.push(
        `Тренировка #${workoutIdx + 1}, упражнение #${exIdx + 1}: неверный формат подхода "${token}" (ожидается например 80x10 [RIR1])`
      );
      return;
    }

    const weight = match[1].replace(',', '.');
    const reps = match[2];
    const tags: ImportRirTag[] = [];

    if (bracketMatch && bracketMatch[1]) {
      const rawTags = bracketMatch[1].split(/[,;/]+/);
      rawTags.forEach((rt) => {
        const mapped = mapTagToken(rt);
        if (mapped && !tags.includes(mapped)) {
          tags.push(mapped);
        }
      });
    }
    if (hasOuterArrow && !tags.includes('weight_up')) {
      tags.push('weight_up');
    }

    parsedSets.push({
      id: `imp-${workoutIdx}-${exIdx}-${sIdx}-${Date.now()}`,
      weight,
      reps,
      tags,
      ...(setComment ? { comment: setComment } : {}),
    });
  });

  return parsedSets;
};

export const parseWorkoutsText = (rawText: string): ParseWorkoutsResult => {
  const errors: string[] = [];
  const workouts: ImportedWorkout[] = [];

  const trimmed = rawText.trim();
  if (!trimmed) return { workouts, errors };

  // Split by lines containing only === (at least 3 equals signs)
  const rawBlocks = trimmed
    .split(/^\s*={3,}\s*$/m)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  rawBlocks.forEach((block, wIdx) => {
    const lines = block.split(/\r?\n/);
    let dateStr = '';
    let timeStr = '';
    let duration = '';
    let type = '';
    let bodyWeight = '';
    let supplements: string[] = [];
    let notes = '';
    let inExercises = false;
    const exercises: ImportedExercise[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (inExercises && line.startsWith('-')) {
        const content = line.slice(1).trim();
        const parts = content.split('|').map((p) => p.trim());
        const namePartRaw = parts[0] || '';
        const setsPart = parts[1] || '';
        const exNote = parts.slice(2).join(' | ').trim();

        const isCircuit = /\[(ss|circuit)\]/i.test(namePartRaw);
        const isBonus = /\[(bonus|бонус)\]/i.test(namePartRaw);
        const dropped = /\[(drop|dropped)\]/i.test(namePartRaw);
        const gripMatch = namePartRaw.match(/\[(?:grip|handle|рукоять)\s*:\s*([^\]]+)\]/i);
        const handle = gripMatch ? gripMatch[1].trim() : '';
        const exName = namePartRaw
          .replace(/\[(ss|circuit|bonus|бонус|drop|dropped)\]/gi, '')
          .replace(/\[(?:grip|handle|рукоять)\s*:[^\]]*\]/gi, '')
          .trim();

        if (!exName) {
          errors.push(`Workout #${wIdx + 1}: empty exercise name in line "${line}"`);
          continue;
        }

        const sets = parseSetsPart(setsPart, wIdx, exercises.length, errors);
        exercises.push({
          id: `imp-ex-${wIdx}-${exercises.length}-${Date.now()}`,
          name: exName,
          isCircuit,
          isBonus,
          dropped,
          ...(handle ? { handle } : {}),
          sets,
          notes: exNote,
        });
        continue;
      }

      const kvMatch = line.match(/^([A-ZА-Я_]+)\s*:\s*(.*)$/i);
      if (!kvMatch) {
        if (inExercises) {
          errors.push(`Тренировка #${wIdx + 1}: строка упражнения должна начинаться с "- ": "${line}"`);
        }
        continue;
      }

      const key = kvMatch[1].toUpperCase();
      const val = kvMatch[2].trim();

      if (key === 'EXERCISES' || key === 'УПРАЖНЕНИЯ') {
        inExercises = true;
        continue;
      }

      inExercises = false;
      if (key === 'DATE' || key === 'ДАТА') {
        const dtParts = val.split(/\s+/);
        dateStr = dtParts[0] || '';
        if (dtParts[1] && !timeStr) timeStr = dtParts[1];
      } else if (key === 'TIME' || key === 'ВРЕМЯ') {
        timeStr = val;
      } else if (key === 'DURATION' || key === 'ДЛИТЕЛЬНОСТЬ') {
        duration = val.replace(/[^0-9]/g, '');
      } else if (key === 'TYPE' || key === 'ТИП') {
        type = val;
      } else if (key === 'BODYWEIGHT' || key === 'ВЕС') {
        bodyWeight = val.replace(',', '.').replace(/[^0-9.]/g, '');
      } else if (key === 'SUPPLEMENTS' || key === 'ДОБАВКИ') {
        supplements = val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (key === 'NOTES' || key === 'ЗАМЕТКИ') {
        notes = val;
      }
    }

    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      errors.push(
        `Тренировка #${wIdx + 1}: неверная или отсутствует дата DATE (нужен формат YYYY-MM-DD, получено "${dateStr || 'пусто'}")`
      );
      return;
    }

    const validTime = /^\d{1,2}:\d{2}$/.test(timeStr) ? timeStr.padStart(5, '0') : '12:00';
    const parsedDate = new Date(`${dateStr}T${validTime}:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push(`Тренировка #${wIdx + 1}: некорректная дата/время "${dateStr} ${validTime}"`);
      return;
    }

    if (exercises.length === 0) {
      errors.push(`Тренировка #${wIdx + 1} (${dateStr}): нет ни одного упражнения.`);
      return;
    }

    workouts.push({
      date: parsedDate.toISOString(),
      timeLabel: /^\d{1,2}:\d{2}$/.test(timeStr) ? validTime : undefined,
      type: type || 'Workout',
      duration,
      bodyWeight,
      supplements,
      notes,
      exercises,
    });
  });

  return { workouts, errors };
};

const formatTagForText = (tag: string): string => {
  switch (tag) {
    case 'warmup': return 'R';
    case 'approx': return '?';
    case 'rir_2_3': case 'green': return 'RIR2';
    case 'rir_1': return 'RIR1';
    case 'till_failure': case 'red0': return 'RIR0';
    case 'failure': case 'redNeg': return '&&';
    case 'cheating': return 'ch';
    case 'weight_up': return '⬆️';
    default: return '';
  }
};

export const formatWorkoutToImportText = (workout: {
  date?: string;
  startTime?: string;
  timeLabel?: string;
  duration?: string;
  type?: string;
  bodyWeight?: string;
  supplements?: string[];
  notes?: string;
  exercises?: Array<{
    name?: string;
    isCircuit?: boolean;
    isBonus?: boolean;
    dropped?: boolean;
    handle?: string;
    notes?: string;
    sets?: Array<{
      weight?: string;
      reps?: string;
      tags?: string[];
      rirColor?: string;
      comment?: string;
    }>;
  }>;
}): string => {
  const lines: string[] = ['==='];
  const parsedDate = workout.date ? new Date(workout.date) : null;
  if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
    lines.push(`DATE: ${parsedDate.toISOString().split('T')[0]}`);
  }
  const effectiveTime = workout.startTime || workout.timeLabel;
  if (effectiveTime) lines.push(`TIME: ${effectiveTime}`);
  if (workout.duration) lines.push(`DURATION: ${workout.duration}`);
  if (workout.type) lines.push(`TYPE: ${workout.type}`);
  if (workout.bodyWeight) lines.push(`BODYWEIGHT: ${workout.bodyWeight}`);
  if (Array.isArray(workout.supplements) && workout.supplements.length > 0) {
    lines.push(`SUPPLEMENTS: ${workout.supplements.join(', ')}`);
  }
  if (workout.notes) lines.push(`NOTES: ${workout.notes}`);
  lines.push('EXERCISES:');

  (workout.exercises || []).forEach((ex) => {
    const prefixFlags = [
      ex.isCircuit ? '[SS]' : '',
      ex.isBonus ? '[BONUS]' : '',
      ex.dropped ? '[DROP]' : '',
      ex.handle ? `[GRIP: ${ex.handle}]` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const nameStr = prefixFlags ? `${ex.name || 'Exercise'} ${prefixFlags}` : (ex.name || 'Exercise');

    let lastWeight = '0';
    const setsFormatted = (ex.sets || []).map((s) => {
      const rawW = (s.weight || '').trim();
      const effectiveW = rawW !== '' ? rawW : lastWeight;
      if (rawW !== '') lastWeight = rawW;
      const repsStr = (s.reps || '0').trim();
      const rawTags = s.tags || (s.rirColor ? [s.rirColor] : []);
      const nonArrowTags = rawTags
        .filter((tg) => tg !== 'weight_up')
        .map(formatTagForText)
        .filter(Boolean);
      const hasUp = rawTags.includes('weight_up');
      const tagPart = nonArrowTags.length > 0 ? ` [${nonArrowTags.join(', ')}]` : '';
      const upPart = hasUp ? ' ⬆️' : '';
      const commentPart = s.comment && s.comment.trim() ? ` {${s.comment.trim()}}` : '';
      return `${effectiveW}x${repsStr}${tagPart}${upPart}${commentPart}`;
    });

    const notePart = ex.notes && ex.notes.trim() ? ` | ${ex.notes.trim()}` : '';
    lines.push(`- ${nameStr} | ${setsFormatted.join(', ')}${notePart}`);
  });

  lines.push('===');
  return lines.join('\n');
};

export const AI_IMPORT_PROMPT = `Преобразуй мои записи о тренировках в строгий текстовый формат для импорта в GymTracker.
Выведи ТОЛЬКО готовый текст без пояснений и без markdown-блоков кода.

ПРАВИЛА ФОРМАТИРОВАНИЯ:
1. Каждая тренировка отделяется строкой из трёх знаков равенства: ===
2. Обязательные и опциональные поля заголовка (каждое с новой строки):
   DATE: YYYY-MM-DD (обязательно, например 2025-11-20)
   TIME: HH:MM (если известно время начала, 24ч формат, например 18:30; если неизвестно — пропусти строку)
   DURATION: число минут (если известно, только цифры, например 75; если нет — пропусти)
   TYPE: название/тип тренировки (например: Грудь и Трицепс, Ноги, Full Body, Cardio)
   BODYWEIGHT: вес тела числом в кг (если указан, например 82.5; если нет — пропусти)
   SUPPLEMENTS: добавки через запятую (если указаны; если нет — пропусти)
   NOTES: общая заметка к тренировке одной строкой (если есть; если нет — пропусти)
   EXERCISES:
3. После строки EXERCISES: каждое упражнение пишется с новой строки, начинаясь с "- " по шаблону:
   - Название упражнения | весxповторы [тег], весxповторы [тег] | заметка к упражнению (опционально)
4. Правила записи подходов (через запятую):
   - Формат подхода: ВЕСxПОВТОРЫ (латинская x, вес с точкой, для упражнений со своим весом пиши 0x12).
   - Тег ощущения/RIR пишется в квадратных скобках после подхода (можно несколько через запятую):
     [R] — разминка
     [?] — примерно / не точно
     [RIR3] или [RIR2] — запас 2–3 повторения
     [RIR1] — запас 1 повторение
     [RIR0] или [&] — тяжело / последний тяжёлый подход
     [&&] — до отказа / через силу (форсированные повторы)
     [ch] — с читингом
     ⬆️ (в конце подхода или [⬆️]) — поднять вес на следующей тренировке
   - Если у подхода есть комментарий, добавь его в фигурных скобках: 80x10 [RIR1] {левое плечо?}
   - Если упражнение в суперсете, добавь [SS] к названию: - Разводка [SS] | ...
   - Если упражнение бонусное (пресс, шея, вис, доп. работа), добавь [BONUS]: - Пресс [BONUS] | ...
   - Если указана рукоять/хват, добавь [GRIP: название]: - Тяга верхнего блока [GRIP: Wide Lat Bar] | ...
   - Если упражнение не доделано/брошено, добавь [DROP] к названию.

ПРИМЕР:
===
DATE: 2025-10-14
TIME: 19:00
DURATION: 70
TYPE: Chest & Triceps
BODYWEIGHT: 81.5
NOTES: Great pump, shoulder felt solid
EXERCISES:
- Bench Press | 60x12 [R], 80x10 [RIR2], 85x8 [RIR1], 85x7 [RIR0] ⬆️ | Pause at bottom
- Жим гантелей под углом | 30x10 [RIR2], 30x9 [RIR1]
- Брусья | 0x15 [RIR1], 10x10 [RIR0]
===

Вот мои исходные записи о тренировках:
[ВСТАВЬ СЮДА СВОИ ЗАПИСИ]`;
