export type ImportRirTag =
  | 'warmup'
  | 'approx'
  | 'rir_2_3'
  | 'rir_1'
  | 'till_failure'
  | 'failure'
  | 'cheating';

export interface ImportedSet {
  id: string;
  weight: string;
  reps: string;
  tags: ImportRirTag[];
}

export interface ImportedExercise {
  id: string;
  name: string;
  isCircuit: boolean;
  dropped?: boolean;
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
  if (token === '~' || token === 'approx' || token === 'примерно') return 'approx';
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
    const bracketMatch = token.match(/\[([^\]]*)\]/);
    const cleanMain = token.replace(/\[[^\]]*\]/g, '').trim();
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

    parsedSets.push({
      id: `imp-${workoutIdx}-${exIdx}-${sIdx}-${Date.now()}`,
      weight,
      reps,
      tags,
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
        const dropped = /\[(drop|dropped)\]/i.test(namePartRaw);
        const exName = namePartRaw.replace(/\[(ss|circuit|drop|dropped)\]/gi, '').trim();

        if (!exName) {
          errors.push(`Тренировка #${wIdx + 1}: пустое название упражнения в строке "${line}"`);
          continue;
        }

        const sets = parseSetsPart(setsPart, wIdx, exercises.length, errors);
        exercises.push({
          id: `imp-ex-${wIdx}-${exercises.length}-${Date.now()}`,
          name: exName,
          isCircuit,
          dropped,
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
     [~] — примерно / не точно
     [RIR3] или [RIR2] — запас 2–3 повторения
     [RIR1] — запас 1 повторение
     [RIR0] — до отказа
     [&&] — за отказ / форсированные повторы
     [ch] — с читингом
   - Если упражнение в суперсете, добавь [SS] к названию: - Разводка [SS] | ...
   - Если упражнение не доделано/брошено, добавь [DROP] к названию.

ПРИМЕР:
===
DATE: 2025-10-14
TIME: 19:00
DURATION: 70
TYPE: Грудь и Трицепс
BODYWEIGHT: 81.5
NOTES: Отличный памп, плечо не беспокоило
EXERCISES:
- Жим лёжа | 60x12 [R], 80x10 [RIR2], 85x8 [RIR1], 85x7 [RIR0] | Пауза внизу
- Жим гантелей под углом | 30x10 [RIR2], 30x9 [RIR1]
- Брусья | 0x15 [RIR1], 10x10 [RIR0]
===

Вот мои исходные записи о тренировках:
[ВСТАВЬ СЮДА СВОИ ЗАПИСИ]`;
