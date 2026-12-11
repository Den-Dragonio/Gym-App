import { useState, useMemo } from 'react';
import { CalendarWidget } from '../components/CalendarWidget';
import { useTranslation } from 'react-i18next';
import { Flame, Target } from 'lucide-react';
import { format } from 'date-fns';
import { WorkoutForm } from '../components/WorkoutForm';
import { WorkoutSummary } from '../components/WorkoutSummary';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { useWorkouts } from '../contexts/WorkoutsContext';
import { deleteWorkout } from '../firebase/db';
import { resolveWorkoutTimes } from '../utils/timeUtils';

const toSafeDate = (val: unknown): Date | null => {
  if (!val) return null;
  const d = new Date(val as string);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const Dashboard = () => {
  const { t } = useTranslation();
  const { formatDate } = useSettings();
  const { currentUser } = useAuth();
  const { workouts: allWorkouts, refreshWorkouts } = useWorkouts();
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState<any>(null);

  const { dailyStreak, planStreak, completedDays } = useMemo(() => {
    let dStreak = 0;
    let pStreak = 0;

    if (allWorkouts.length > 0) {
      const workoutDates = [...new Set(
        allWorkouts
          .map((w) => toSafeDate(w.date))
          .filter((d): d is Date => d !== null)
          .map((d) => d.toISOString().split('T')[0])
      )].sort().reverse();
      
      const today = new Date().toISOString().split('T')[0];
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      
      if (workoutDates.includes(today) || workoutDates.includes(yesterday)) {
         const checkDate = workoutDates.includes(today) ? today : yesterday;
         const dateIndex = workoutDates.indexOf(checkDate);
         
         dStreak = 1;
         for (let i = dateIndex; i < workoutDates.length - 1; i++) {
            const current = new Date(workoutDates[i] as string);
            const prev = new Date(workoutDates[i+1] as string);
            const diff = (current.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
            if (diff === 1) dStreak++;
            else break;
         }
      }

      const daysPlan = Array.isArray(currentUser?.daysPlan) ? currentUser.daysPlan : [];
      if (daysPlan.length > 0 && workoutDates.length > 0) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const currentCheck = new Date();
          const oldestMs = new Date(workoutDates[workoutDates.length - 1]).getTime();
          let missedPlanDay = false;
          let safety = 0;
          while (!missedPlanDay && safety < 1500) {
              safety++;
              const dayName = dayNames[currentCheck.getDay()];
              const dateKey = currentCheck.toISOString().split('T')[0];
              if (daysPlan.includes(dayName)) {
                  if (workoutDates.includes(dateKey)) {
                      pStreak++;
                  } else if (dateKey !== today) {
                      missedPlanDay = true;
                  }
              }
              if (missedPlanDay) break;
              currentCheck.setDate(currentCheck.getDate() - 1);
              if (pStreak > 1000 || Number.isNaN(oldestMs) || currentCheck.getTime() < oldestMs - 86400000) break;
          }
      }
    }

    const isRuLang = (currentUser?.language || localStorage.getItem('language') || 'en') === 'ru';
    const inferCalendarGroupLabel = (w: { type?: string }): string => {
      const rawType = String(w?.type || '').trim();
      const lower = rawType.toLowerCase();
      if (!lower) return isRuLang ? 'Трен.' : 'Gym';
      if (lower.includes('cardio') || lower.includes('кардио') || lower.includes('treadmill') || lower.includes('bike')) {
        return isRuLang ? 'Кардио' : 'Cardio';
      }
      if (lower.includes('upper') || lower.includes('верх')) return isRuLang ? 'Верх' : 'Upper';
      if (lower.includes('lower') || lower.includes('низ')) return isRuLang ? 'Низ' : 'Lower';
      if (lower.includes('push') || lower.includes('жим')) return isRuLang ? 'Жим' : 'Push';
      if (lower.includes('pull') || lower.includes('тяг')) return isRuLang ? 'Тяга' : 'Pull';
      if (lower.includes('leg') || lower.includes('ног')) return isRuLang ? 'Ноги' : 'Legs';
      if (lower.includes('chest') || lower.includes('груд')) return isRuLang ? 'Грудь' : 'Chest';
      if (lower.includes('back') || lower.includes('спин')) return isRuLang ? 'Спина' : 'Back';
      if (lower.includes('shoulder') || lower.includes('плеч')) return isRuLang ? 'Плечи' : 'Shoulders';
      if (lower.includes('arm') || lower.includes('рук') || lower.includes('bicep') || lower.includes('tricep')) {
        return isRuLang ? 'Руки' : 'Arms';
      }
      if (lower.includes('full')) return 'Full';
      if (lower.includes('box') || lower.includes('бокс')) return isRuLang ? 'Бокс' : 'Box';
      if (lower.includes('basket') || lower.includes('баскет')) return isRuLang ? 'Баскет' : 'Bball';
      const firstPart = rawType.split(/[,/&(]/)[0].trim();
      return firstPart.length > 9 ? `${firstPart.slice(0, 8)}…` : firstPart;
    };

    const days = allWorkouts
      .map((w) => {
        const d = toSafeDate(w.date);
        if (!d) return null;
        const rawLower = String(w.type || '').toLowerCase();
        const isCardio = rawLower.includes('cardio') || rawLower.includes('кардио');
        return {
          date: format(d, 'yyyy-MM-dd'),
          type: isCardio ? 'Cardio' : (w.type || 'Other'),
          groupLabel: inferCalendarGroupLabel(w),
        };
      })
      .filter((item): item is { date: string; type: string; groupLabel: string } => item !== null);

    return { dailyStreak: dStreak, planStreak: pStreak, completedDays: days };
  }, [allWorkouts, currentUser?.daysPlan, currentUser?.language]);

  const getWorkoutForDate = (date: Date) => {
      const dStr = date.toDateString();
      return allWorkouts.find((w) => {
        const d = toSafeDate(w.date);
        return d ? d.toDateString() === dStr : false;
      });
  };

  const handleDateClick = (date: Date) => {
      setSelectedDate(date);
      const workout = getWorkoutForDate(date);
      if (workout) {
          setActiveWorkout(workout);
          setIsSummaryOpen(true);
      } else {
          setIsFormOpen(true);
      }
  };

  const handleEdit = (workout: any) => {
      setIsSummaryOpen(false);
      setActiveWorkout(workout);
      setIsFormOpen(true);
  };

  const handleDelete = async (id: string) => {
      if (window.confirm(t('confirm_delete_workout', 'Are you sure you want to delete this workout?'))) {
          await deleteWorkout(id);
          setIsSummaryOpen(false);
          refreshWorkouts();
      }
  };

  const handleFormSuccess = (workout: any) => {
      setActiveWorkout(workout);
      setIsFormOpen(false);
      setIsSummaryOpen(true);
      refreshWorkouts();
  };

  const selectedWorkout = getWorkoutForDate(selectedDate);
  const selectedTimes = selectedWorkout ? resolveWorkoutTimes(selectedWorkout) : { startTime: '', endTime: '' };
  const selectedTimeRange = selectedTimes.startTime && selectedTimes.endTime
    ? `${selectedTimes.startTime} – ${selectedTimes.endTime}`
    : selectedTimes.startTime || selectedTimes.endTime;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '860px', width: '100%', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '1.35rem' }}>{t('dashboard')}</h1>
        
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <div className="card glass" style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Flame color="var(--color-streak-daily)" size={20} />
            <span style={{ fontWeight: 700, fontSize: '1rem' }}>{dailyStreak}</span>
          </div>

          <div className="card glass" style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Target color="var(--color-streak-plan)" size={20} />
            <span style={{ fontWeight: 700, fontSize: '1rem' }}>{planStreak}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem' }}>
        <div className="card glass" style={{ padding: '0.9rem' }}>
          <CalendarWidget 
             onDateSelect={handleDateClick} 
             completedDays={completedDays} 
          />
        </div>

        <div className="card glass" style={{ padding: '1rem 1.25rem' }}>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>
            {t('workouts_for', { date: formatDate(selectedDate.toISOString()) })}
          </h2>
          
          {selectedWorkout ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'var(--color-bg-input)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)' }}>
                  <div>
                      <strong style={{ fontSize: '1.05rem' }}>{selectedWorkout.type}</strong>
                      <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                        {selectedTimeRange ? `${selectedTimeRange} • ` : ''}
                        {selectedWorkout.duration ? `${selectedWorkout.duration} ${t('min_short', 'min')} • ` : ''}
                        {selectedWorkout.exercises?.length || 0} {t('exercises_count', 'exercises')}
                      </div>
                  </div>
                  <button className="btn-primary" onClick={() => { setActiveWorkout(selectedWorkout); setIsSummaryOpen(true); }}>
                      {t('view_details', 'View Details')}
                  </button>
              </div>
          ) : (
              <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                <span>{t('no_workouts_this_day', 'No workouts recorded on this day.')}</span>
                <button className="btn-primary" onClick={() => setIsFormOpen(true)}>
                  {t('add_workout', 'Add Workout')}
                </button>
              </div>
          )}
        </div>
      </div>

      {isFormOpen && (
        <WorkoutForm 
            date={selectedDate} 
            initialData={activeWorkout}
            onClose={() => { setIsFormOpen(false); setActiveWorkout(null); }} 
            onSuccess={handleFormSuccess}
        />
      )}

      {isSummaryOpen && activeWorkout && (
         <WorkoutSummary 
            workout={activeWorkout} 
            onClose={() => { setIsSummaryOpen(false); setActiveWorkout(null); }}
            onEdit={handleEdit}
            onDelete={handleDelete}
         />
      )}
    </div>
  );
};
