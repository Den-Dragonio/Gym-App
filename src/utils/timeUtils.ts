export const formatHHMM = (d: Date): string => {
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const parseHHMM = (str?: string): { hh: number; mm: number } | null => {
  if (!str || !/^\d{1,2}:\d{2}$/.test(str.trim())) return null;
  const [hStr, mStr] = str.trim().split(':');
  const hh = parseInt(hStr, 10);
  const mm = parseInt(mStr, 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return { hh, mm };
};

export const addMinutesToHHMM = (hhmm: string, minutes: number): string => {
  const parsed = parseHHMM(hhmm);
  if (!parsed || Number.isNaN(minutes) || minutes < 0) return '';
  const total = (parsed.hh * 60 + parsed.mm + Math.round(minutes)) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const diffMinutesHHMM = (start: string, end: string): number | null => {
  const s = parseHHMM(start);
  const e = parseHHMM(end);
  if (!s || !e) return null;
  let diff = e.hh * 60 + e.mm - (s.hh * 60 + s.mm);
  if (diff < 0) diff += 24 * 60;
  return diff;
};

export const resolveWorkoutTimes = (workout: {
  date?: string;
  startTime?: string;
  endTime?: string;
  duration?: string;
}): { startTime: string; endTime: string } => {
  let startTime = workout.startTime?.trim() || '';
  if (!startTime && workout.date) {
    const d = new Date(workout.date);
    if (!Number.isNaN(d.getTime())) {
      const hhmm = formatHHMM(d);
      // Treat 00:00 and 12:00 only as fallback if not explicitly provided? Wait: if date has real non-midnight/non-12:00 time, show it!
      if (hhmm && hhmm !== '00:00' && hhmm !== '12:00') {
        startTime = hhmm;
      }
    }
  }

  let endTime = workout.endTime?.trim() || '';
  const dur = parseInt(workout.duration || '', 10);
  if (!endTime && startTime && !Number.isNaN(dur) && dur > 0) {
    endTime = addMinutesToHHMM(startTime, dur);
  }

  return { startTime, endTime };
};
