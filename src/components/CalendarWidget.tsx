import React, { useMemo, useState } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays,
  subDays,
  setYear,
  getYear,
  isAfter
} from 'date-fns';
import { enUS, ru, uk, fr, nl, de } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Dumbbell, Heart } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { useTranslation } from 'react-i18next';
import './CalendarWidget.css';

export interface CompletedDay {
  date: string; // 'YYYY-MM-DD'
  type: string;
  groupLabel?: string;
}

interface CalendarWidgetProps {
  onDateSelect: (date: Date) => void;
  completedDays?: CompletedDay[];
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({ onDateSelect, completedDays = [] }) => {
  const { language } = useSettings();
  const { t } = useTranslation();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'year'>('month');

  const localeMap = { en: enUS, ru: ru, uk: uk, ua: uk, fr: fr, nl: nl, de: de };
  const currentLocale = localeMap[language as keyof typeof localeMap] || enUS;
  const isCyrillic = language === 'ru' || language === 'uk';
  const dayUnit = isCyrillic ? 'д' : 'd';
  const weekUnit = isCyrillic ? 'н' : 'w';

  const completedDateSet = useMemo(
    () => new Set(completedDays.map((d) => d.date)),
    [completedDays]
  );

  const getCellStreaks = (day: Date) => {
    const key = format(day, 'yyyy-MM-dd');
    if (!completedDateSet.has(key)) return { dailyRun: 0, weeklyRun: 0 };

    let dailyRun = 1;
    let cursor = subDays(day, 1);
    while (dailyRun < 1000 && completedDateSet.has(format(cursor, 'yyyy-MM-dd'))) {
      dailyRun++;
      cursor = subDays(cursor, 1);
    }

    let weeklyRun = 1;
    let weekCursor = subDays(day, 7);
    while (weeklyRun < 300 && completedDateSet.has(format(weekCursor, 'yyyy-MM-dd'))) {
      weeklyRun++;
      weekCursor = subDays(weekCursor, 7);
    }

    return { dailyRun, weeklyRun };
  };

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
    setView('month');
  };

  const handleDateClick = (day: Date) => {
    setSelectedDate(day);
    onDateSelect(day);
  };

  const handleMonthClick = () => {
    setView('year');
  };

  const selectYear = (year: number) => {
    setCurrentDate(setYear(currentDate, year));
    setView('month');
  };

  const renderHeader = () => {
    const today = new Date();
    const isTodayVisible = isSameMonth(currentDate, today) && isSameDay(selectedDate, today);
    const isViewingFuture = isAfter(startOfMonth(currentDate), endOfMonth(today));

    return (
      <div className="calendar-header">
        <button onClick={prevMonth} className="icon-btn" aria-label="Previous month">
          <ChevronLeft size={20}/>
        </button>
        <div className="calendar-month-year" onClick={handleMonthClick}>
          <span>{format(currentDate, 'LLLL yyyy', { locale: currentLocale })}</span>
        </div>
        <div className="calendar-header-right">
          <button
            type="button"
            onClick={goToToday}
            className={`icon-btn calendar-today-jump ${isTodayVisible ? 'is-current' : ''}`}
            title={t('back_to_today', 'Вернуться на сегодняшнюю дату')}
            aria-label={t('back_to_today', 'Вернуться на сегодняшнюю дату')}
          >
            {isViewingFuture ? <ChevronsLeft size={19} /> : <ChevronsRight size={19} />}
          </button>
          <button onClick={nextMonth} className="icon-btn" aria-label="Next month">
            <ChevronRight size={20}/>
          </button>
        </div>
      </div>
    );
  };

  const renderDays = () => {
    const dateFormat = 'cccccc';
    const days = [];
    const startDate = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday start
    for (let i = 0; i < 7; i++) {
      days.push(
        <div className="calendar-day-name" key={i}>
          {format(addDays(startDate, i), dateFormat, { locale: currentLocale })}
        </div>
      );
    }
    return <div className="calendar-days-row">{days}</div>;
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const rows = [];
    let days = [];
    let day = startDate;
    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const cloneDay = day;
        const dateString = format(day, 'yyyy-MM-dd');
        const completedRecord = completedDays.find(d => d.date === dateString);

        let typeIcon = null;
        let typeClass = '';
        if (completedRecord) {
           if (completedRecord.type === 'Cardio') {
             typeIcon = <Heart size={11} />;
             typeClass = 'type-cardio';
           } else {
             typeIcon = <Dumbbell size={11} />;
             typeClass = 'type-strength';
           }
        }

        const { dailyRun, weeklyRun } = completedRecord
          ? getCellStreaks(day)
          : { dailyRun: 0, weeklyRun: 0 };
        const hasDailyBadge = dailyRun >= 2;
        const hasWeeklyBadge = weeklyRun >= 2;
        const hasStreakBadge = hasDailyBadge || hasWeeklyBadge;

        const tooltipParts: string[] = [];
        if (completedRecord?.type) {
          tooltipParts.push(completedRecord.type);
        }
        if (hasDailyBadge) {
          tooltipParts.push(
            t('calendar_daily_streak_tip', {
              count: dailyRun,
              defaultValue: `${dailyRun} дн. подряд без пропусков`,
            })
          );
        }
        if (hasWeeklyBadge) {
          tooltipParts.push(
            t('calendar_weekly_streak_tip', {
              count: weeklyRun,
              defaultValue: `${weeklyRun} нед. подряд в этот день`,
            })
          );
        }

        days.push(
          <div
            className={`calendar-cell ${
              !isSameMonth(day, monthStart)
                ? 'disabled'
                : isSameDay(day, selectedDate)
                ? 'selected'
                : ''
            } ${isSameDay(day, new Date()) ? 'today' : ''} ${completedRecord ? 'completed ' + typeClass : ''} ${hasStreakBadge ? 'has-streak' : ''}`}
            key={day.toString()}
            onClick={() => handleDateClick(cloneDay)}
            title={tooltipParts.length > 0 ? tooltipParts.join(' • ') : undefined}
          >
            <span className="number">{format(day, 'd')}</span>
            {completedRecord && <div className="fire-indicator">{typeIcon}</div>}
            {completedRecord?.groupLabel && (
              <span className="cell-group-label">{completedRecord.groupLabel}</span>
            )}
            {hasStreakBadge && (
              <div className="cell-streak-badges">
                {hasDailyBadge && (
                  <span className="cell-streak-badge daily">{dailyRun}{dayUnit}</span>
                )}
                {hasWeeklyBadge && (
                  <span className="cell-streak-badge weekly">{weeklyRun}{weekUnit}</span>
                )}
              </div>
            )}
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="calendar-row" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return <div className="calendar-grid">{rows}</div>;
  };

  const renderYearSelector = () => {
    const currentYear = getYear(currentDate);
    const years = [];
    for (let i = currentYear - 5; i <= currentYear + 5; i++) {
      years.push(
        <button 
          key={i} 
          className={`year-btn ${currentYear === i ? 'active' : ''}`}
          onClick={() => selectYear(i)}
        >
          {i}
        </button>
      );
    }
    return (
      <div className="year-selector">
        <div className="year-grid">{years}</div>
        <button className="btn-secondary" onClick={() => setView('month')}>{t('cancel', 'Cancel')}</button>
      </div>
    );
  }

  return (
    <div className="calendar">
      {view === 'month' ? (
        <>
          {renderHeader()}
          {renderDays()}
          {renderCells()}
          <div className="calendar-streak-legend">
            <span className="calendar-legend-item">
              <span className="cell-streak-badge daily">2{dayUnit}</span>
              <span>{t('calendar_legend_daily', 'подряд каждый день')}</span>
            </span>
            <span className="calendar-legend-item">
              <span className="cell-streak-badge weekly">2{weekUnit}</span>
              <span>{t('calendar_legend_weekly', 'совпадает с прошлой неделей')}</span>
            </span>
          </div>
        </>
      ) : (
        renderYearSelector()
      )}
    </div>
  );
};
