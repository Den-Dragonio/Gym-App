import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format, startOfYear, endOfYear, eachDayOfInterval, getDay } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import './ActivityHeatmap.css';

interface HeatmapWorkoutItem {
  date?: unknown;
  duration?: string | number;
  type?: string;
}

interface ActivityHeatmapProps {
  workouts: HeatmapWorkoutItem[];
}

interface DayEntry {
  dateStr: string;
  count: number;
  totalMinutes: number;
  types: string[];
  level: 0 | 1 | 2 | 3 | 4;
}

const toSafeDate = (raw: unknown): Date | null => {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === 'object' && raw !== null && 'seconds' in raw && typeof (raw as { seconds: unknown }).seconds === 'number') {
    const d = new Date((raw as { seconds: number }).seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? null : d;
};

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ workouts }) => {
  const { t, i18n } = useTranslation();
  const { formatDate } = useSettings();
  const isRu = i18n.language === 'ru';

  const { dayMap, years } = useMemo(() => {
    const map = new Map<string, { count: number; totalMinutes: number; types: string[] }>();
    const yearSet = new Set<number>([new Date().getFullYear()]);

    (workouts || []).forEach((w) => {
      const d = toSafeDate(w.date);
      if (!d) return;
      yearSet.add(d.getFullYear());
      const key = format(d, 'yyyy-MM-dd');
      const prev = map.get(key) || { count: 0, totalMinutes: 0, types: [] };
      const dur = parseInt(String(w.duration || '0'), 10) || 45;
      const wType = (w.type || '').trim();
      map.set(key, {
        count: prev.count + 1,
        totalMinutes: prev.totalMinutes + dur,
        types: wType && !prev.types.includes(wType) ? [...prev.types, wType] : prev.types,
      });
    });

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    return { dayMap: map, years: sortedYears };
  }, [workouts]);

  const [selectedYear, setSelectedYear] = useState<number>(() => years[years.length - 1] || new Date().getFullYear());
  const [hoveredDay, setHoveredDay] = useState<DayEntry | null>(null);

  const effectiveYear = years.includes(selectedYear) ? selectedYear : years[years.length - 1];

  const { weeks, monthLabels, yearWorkoutsCount, activeDaysCount, longestStreak } = useMemo(() => {
    const yStart = startOfYear(new Date(effectiveYear, 0, 1));
    const yEnd = endOfYear(new Date(effectiveYear, 0, 1));
    const days = eachDayOfInterval({ start: yStart, end: yEnd });

    // Monday = 0 ... Sunday = 6
    const startWeekday = (getDay(yStart) + 6) % 7;
    const gridCells: (DayEntry | null)[] = Array.from({ length: startWeekday }, () => null);

    let workoutsTotal = 0;
    let activeTotal = 0;
    let curStreak = 0;
    let bestStreak = 0;

    days.forEach((d) => {
      const dateStr = format(d, 'yyyy-MM-dd');
      const entry = dayMap.get(dateStr);
      const count = entry?.count || 0;
      const totalMinutes = entry?.totalMinutes || 0;

      if (count > 0) {
        workoutsTotal += count;
        activeTotal += 1;
        curStreak += 1;
        if (curStreak > bestStreak) bestStreak = curStreak;
      } else {
        curStreak = 0;
      }

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (count >= 2 || totalMinutes >= 100) level = 4;
      else if (totalMinutes >= 75) level = 3;
      else if (totalMinutes >= 50) level = 2;
      else if (count >= 1) level = 1;

      gridCells.push({
        dateStr,
        count,
        totalMinutes,
        types: entry?.types || [],
        level,
      });
    });

    while (gridCells.length % 7 !== 0) {
      gridCells.push(null);
    }

    const columns: (DayEntry | null)[][] = [];
    for (let i = 0; i < gridCells.length; i += 7) {
      columns.push(gridCells.slice(i, i + 7));
    }

    const monthShortEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthShortRu = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    const mLabels: { colIdx: number; label: string }[] = [];
    let lastMonth = -1;

    columns.forEach((col, colIdx) => {
      const firstReal = col.find((c) => c !== null);
      if (!firstReal) return;
      const monthNum = parseInt(firstReal.dateStr.slice(5, 7), 10) - 1;
      if (monthNum !== lastMonth) {
        lastMonth = monthNum;
        mLabels.push({
          colIdx,
          label: isRu ? monthShortRu[monthNum] : monthShortEn[monthNum],
        });
      }
    });

    return {
      weeks: columns,
      monthLabels: mLabels,
      yearWorkoutsCount: workoutsTotal,
      activeDaysCount: activeTotal,
      longestStreak: bestStreak,
    };
  }, [effectiveYear, dayMap, isRu]);

  return (
    <div className="ah-card card glass">
      <div className="ah-header">
        <div>
          <h3 className="ah-title">
            <CalendarDays size={18} color="var(--color-primary)" />
            {t('activity_heatmap_title', 'Activity Calendar')}
          </h3>
          <div className="ah-stats-row">
            <span>{t('activity_total_in_year', '{{count}} workouts in {{year}}', { count: yearWorkoutsCount, year: effectiveYear })}</span>
            <span>·</span>
            <span>{t('activity_active_days', 'Active days')}: <strong>{activeDaysCount}</strong></span>
            <span>·</span>
            <span>{t('activity_longest_streak', 'Longest streak')}: <strong>{longestStreak}d</strong></span>
          </div>
        </div>

        <div className="ah-year-pills">
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              className={`ah-year-pill ${yr === effectiveYear ? 'active' : ''}`}
              onClick={() => setSelectedYear(yr)}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      <div className="ah-grid-wrap" onMouseLeave={() => setHoveredDay(null)}>
        <div className="ah-grid-outer">
          {/* Weekday labels column */}
          <div className="ah-weekdays">
            <span>{t('mon_short', isRu ? 'Пн' : 'Mon')}</span>
            <span>{t('wed_short', isRu ? 'Ср' : 'Wed')}</span>
            <span>{t('fri_short', isRu ? 'Пт' : 'Fri')}</span>
          </div>

          <div
            className="ah-weeks-area"
            style={{ ['--weeks-count' as string]: weeks.length }}
          >
            {/* Month labels row */}
            <div className="ah-months-row">
              {monthLabels.map((m) => (
                <span
                  key={`${m.colIdx}-${m.label}`}
                  className="ah-month-label"
                  style={{ gridColumnStart: m.colIdx + 1 }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            {/* Weeks columns x 7 rows responsive without horizontal scroll */}
            <div className="ah-weeks-grid">
              {weeks.map((col, colIdx) => (
                <div key={`w-${colIdx}`} className="ah-week-col">
                  {col.map((cell, rowIdx) =>
                    cell ? (
                      <button
                        key={cell.dateStr}
                        type="button"
                        className={`ah-cell lvl-${cell.level} ${hoveredDay?.dateStr === cell.dateStr ? 'focused' : ''}`}
                        onMouseEnter={() => setHoveredDay(cell)}
                        onClick={() => setHoveredDay(cell)}
                        title={`${formatDate(cell.dateStr)}: ${
                          cell.count > 0
                            ? `${cell.count} — ${cell.types.join(', ') || 'Workout'}`
                            : t('activity_no_workout', 'Rest day')
                        }`}
                        aria-label={`${cell.dateStr}: ${cell.count}`}
                      />
                    ) : (
                      <span key={`empty-${colIdx}-${rowIdx}`} className="ah-cell-spacer" />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="ah-footer">
        <div className="ah-hover-info">
          {hoveredDay ? (
            <>
              <strong>{formatDate(hoveredDay.dateStr)}</strong>:{' '}
              {hoveredDay.count > 0 ? (
                <>
                  {t('activity_workouts_count', '{{count}} workout(s)', { count: hoveredDay.count })}
                  {hoveredDay.types.length > 0 ? ` — ${hoveredDay.types.join(', ')}` : ''}
                </>
              ) : (
                t('activity_no_workout', 'Rest day')
              )}
            </>
          ) : (
            <span style={{ opacity: 0.7 }}>
              {t('activity_total_in_year', '{{count}} workouts in {{year}}', {
                count: yearWorkoutsCount,
                year: effectiveYear,
              })}
            </span>
          )}
        </div>

        <div className="ah-legend">
          <span>{t('activity_less', 'Less')}</span>
          <span className="ah-cell lvl-0 static" />
          <span className="ah-cell lvl-1 static" />
          <span className="ah-cell lvl-2 static" />
          <span className="ah-cell lvl-3 static" />
          <span className="ah-cell lvl-4 static" />
          <span>{t('activity_more', 'More')}</span>
        </div>
      </div>
    </div>
  );
};
