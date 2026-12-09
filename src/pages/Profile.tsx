import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useWorkouts } from '../contexts/WorkoutsContext';
import { useTranslation } from 'react-i18next';
import { 
    LogOut, User, Flame, Plus, Trash2, CalendarDays, 
    Users, Edit3, MapPin, Globe, CheckCircle, ShieldBan, AlertTriangle, Dumbbell, Weight
} from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { updateUserProfile, getUserDocument } from '../firebase/db';
import { db, auth } from '../firebase/config';
import { collection, query, where, getDocs, onSnapshot, doc, setDoc } from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { ProgressChart } from '../components/ProgressChart';
import { WheelCustomizer } from '../components/WheelCustomizer';
import { calculateTotalTonnage, formatTonnage } from '../utils/workoutStats';

const TITLE_OPTIONS = [
  'Coach',
  'Honored Coach',
  'European Champion',
  'World Champion',
  'Mr. Olympia',
  'Ms. Olympia',
  'National Champion',
  'Gym Legend',
  'Master of Sports',
  'Candidate Master of Sports',
  'Elite Athlete',
  'Fitness Enthusiast',
  'Beginner'
];

const DEFAULT_SUPPLEMENTS = ['Magnesium', 'Collagen', 'Vitamin B', 'Vitamin C', 'BCAA', 'Whey Protein', 'Arginine'];
const DEFAULT_WORKOUT_NAMES = ['Split', 'Full Body', 'Cardio', 'Chest & Triceps', 'Back & Biceps', 'Leg Day', 'Dancing', 'Boxing', 'Basketball', 'Football', 'Tennis', 'Swimming', 'Yoga', 'Pilates'];
const DEFAULT_EXERCISES = ['Bench Press', 'Squat', 'Deadlift', 'Pull-up', 'Push-up', 'Bicep Curl', 'Sprint', 'Leg Press', 'Overhead Press', 'Barbell Row', 'Dumbbell Curl', 'Lat Pulldown', 'Cable Fly', 'Leg Curl', 'Leg Extension', 'Calf Raise'];

interface GymLocation {
  id: string;
  name: string;
  location: string;
  url: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export const Profile = () => {
  const { uid } = useParams<{ uid: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { currentUser, logout, deleteAccount, changeUsername, checkUsernameAvailable, updateCurrentUserProfile } = useAuth();
  const { workouts: ownWorkouts } = useWorkouts();
  const { theme, setTheme, accent, setAccent, system, setSystem, language, setLanguage, dateFormat, setDateFormat, formatDate } = useSettings();

  const isOwner = !uid || uid === currentUser?.uid;
  const targetUid = uid || currentUser?.uid;

  const [loadingProfile, setLoadingProfile] = useState(!!uid && uid !== currentUser?.uid);
  const [visitedUser, setVisitedUser] = useState<any>(null);

  const [friendsCount, setFriendsCount] = useState(0);

  useEffect(() => {
    if (!targetUid) return;
    const q = query(
      collection(db, 'friendships'),
      where('users', 'array-contains', targetUid)
    );
    const unsubscribe = onSnapshot(q, (snapshot: any) => {
      setFriendsCount(snapshot.size);
    });
    return () => unsubscribe();
  }, [targetUid]);

  // Fetch visited profile if not owner
  useEffect(() => {
    const fetchVisited = async () => {
        if (!isOwner && uid) {
            setLoadingProfile(true);
            const data = await getUserDocument(uid);
            if (data) {
                setVisitedUser(data);
            }
            setLoadingProfile(false);
        } else {
            setVisitedUser(null);
            setLoadingProfile(false);
        }
    };
    fetchVisited();
  }, [uid, isOwner]);
  
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    if (!showDeleteModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDeleteModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDeleteModal]);

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');

  // Username/login change state
  const [newUsername, setNewUsername] = useState('');
  const [usernamePassword, setUsernamePassword] = useState('');
  const [needsReauthForLogin, setNeedsReauthForLogin] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'same'>('idle');
  const [usernameMsg, setUsernameMsg] = useState('');
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false);

  const displayUser = isOwner ? currentUser : visitedUser;

  // Stats / DB logic
  const [supplements, setSupplements] = useState<string[]>([]);
  const [workoutNames, setWorkoutNames] = useState<string[]>([]);
  const [exerciseNames, setExerciseNames] = useState<string[]>([]);
  const [daysPlan, setDaysPlan] = useState<string[]>([]);
  const [gender, setGender] = useState('Male');
  const [weight, setWeight] = useState('85');
  const [height, setHeight] = useState('182');
  const [bio, setBio] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [title, setTitle] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarPosition, setAvatarPosition] = useState(50);
  const [email, setEmail] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [startYear, setStartYear] = useState('');
  const [benchPress, setBenchPress] = useState('100');
  const [squat, setSquat] = useState('140');
  const [deadlift, setDeadlift] = useState('180');
  const [gyms, setGyms] = useState<GymLocation[]>([]);

  const syncFormFromUser = (userObj: any) => {
      if (!userObj) return;
      setSupplements(userObj.supplements || DEFAULT_SUPPLEMENTS);
      setWorkoutNames(userObj.workoutNames || DEFAULT_WORKOUT_NAMES);
      setExerciseNames(userObj.exerciseNames || DEFAULT_EXERCISES);
      setDaysPlan(userObj.daysPlan || ['Monday', 'Wednesday', 'Friday']);
      setGender(userObj.gender || 'Male');
      setWeight(userObj.weight || '85');
      setHeight(userObj.height || '182');
      setBio(userObj.bio || '');
      setFirstName(userObj.firstName || '');
      setLastName(userObj.lastName || '');
      setTitle(userObj.title || '');
      setAvatarUrl(userObj.avatarUrl || '');
      setAvatarPosition(userObj.avatarPosition || 50);
      setEmail(userObj.email || '');
      setShowEmail(userObj.showEmail || false);
      setStartYear(userObj.startYear || new Date().getFullYear().toString());
      setBenchPress(userObj.benchPress || '0');
      setSquat(userObj.squat || '0');
      setDeadlift(userObj.deadlift || '0');
      setGyms(userObj.gyms || []);
  };

  // Initialize state from profile
  useEffect(() => {
      if (displayUser && !isEditing) {
          syncFormFromUser(displayUser);
      }
  }, [displayUser, isEditing]);

  const handleSaveProfile = async () => {
    if (!currentUser?.uid) return;
    setIsSaving(true);
    setSaveFeedback(null);
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const updates = {
      firstName: trimmedFirst,
      lastName: trimmedLast,
      title: title.trim(),
      startYear,
      bio,
      avatarUrl,
      avatarPosition,
      email,
      showEmail,
      gender,
      weight,
      height,
      benchPress,
      squat,
      deadlift,
      gyms,
      daysPlan,
      supplements,
      workoutNames,
      exerciseNames,
      theme,
      accent,
      measurementSystem: system,
      language,
      dateFormat,
    };
    try {
        await updateUserProfile(currentUser.uid, updates);
        setFirstName(trimmedFirst);
        setLastName(trimmedLast);
        updateCurrentUserProfile(updates);
        setIsEditing(false);
        setSaveFeedback({ type: 'success', text: t('profile_saved', 'Профиль сохранён!') });
        setTimeout(() => setSaveFeedback(null), 3000);
    } catch (e) {
        console.error('Failed to save profile', e);
        setSaveFeedback({ type: 'error', text: t('profile_save_error', 'Не удалось сохранить изменения. Попробуйте ещё раз.') });
    } finally {
        setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
        await deleteAccount();
        navigate('/register');
    } catch (error: any) {
        console.error('Delete account failed', error);
    }
    setShowDeleteModal(false);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    const clean = newUsername.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus('idle');
      return;
    }
    if (clean === currentUser?.username) {
      setUsernameStatus('same');
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(clean)) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const ok = await checkUsernameAvailable(clean);
        setUsernameStatus(ok ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [newUsername, currentUser?.username, checkUsernameAvailable]);

  const handleChangeUsername = async () => {
    if (!newUsername.trim() || isUpdatingUsername) return;
    setUsernameMsg('');
    setIsUpdatingUsername(true);
    try {
      await changeUsername(newUsername, usernamePassword || undefined);
      setUsernameMsg(t('login_updated_success', 'Логин успешно изменён!'));
      setNewUsername('');
      setUsernamePassword('');
      setNeedsReauthForLogin(false);
      setUsernameStatus('idle');
      setTimeout(() => setUsernameMsg(''), 3500);
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg === 'USERNAME_TAKEN') {
        setUsernameStatus('taken');
        setUsernameMsg(t('login_taken_error', 'Этот логин уже занят.'));
      } else if (msg === 'INVALID_USERNAME') {
        setUsernameStatus('invalid');
        setUsernameMsg(t('login_invalid_error', 'От 3 символов: латиница, цифры, . _ -'));
      } else if (msg === 'SAME_USERNAME') {
        setUsernameStatus('same');
        setUsernameMsg(t('login_same_error', 'Это ваш текущий логин.'));
      } else if (msg === 'REAUTH_REQUIRED') {
        setNeedsReauthForLogin(true);
        setUsernameMsg(t('login_reauth_required', 'Введите текущий пароль для подтверждения смены логина.'));
      } else if (msg === 'WRONG_PASSWORD') {
        setUsernameMsg(t('login_wrong_password', 'Неверный текущий пароль.'));
      } else if (msg === 'EMAIL_UPDATE_DISABLED') {
        setUsernameMsg(t('login_update_disabled', 'Смена логина заблокирована настройками Firebase Auth.'));
      } else {
        setUsernameMsg(t('login_update_failed', 'Не удалось изменить логин.'));
      }
    } finally {
      setIsUpdatingUsername(false);
    }
  };

  const handleChangePassword = async () => {
      if (!auth.currentUser || !newPassword) return;
      try {
          await updatePassword(auth.currentUser, newPassword);
          setPasswordMsg(t('password_updated_ok', 'Password updated successfully!'));
          setNewPassword("");
          setTimeout(() => setPasswordMsg(""), 3000);
      } catch (error: any) {
          if (error.code === 'auth/requires-recent-login') {
              setPasswordMsg(t('password_reauth_err', 'Error: Please log out and log back in to change your password.'));
          } else {
              setPasswordMsg(t('password_weak_err', 'Failed to update password. Use at least 6 characters.'));
          }
      }
  };

  const handleBlockUser = async () => {
      if (!currentUser?.uid || !uid) return;
      const docId = `block_${currentUser.uid}_${uid}`;
      await setDoc(doc(db, 'blocks', docId), {
          blockerId: currentUser.uid,
          blockedId: uid,
          timestamp: new Date().toISOString()
      });
      navigate('/social');
  };

  const addSupp = () => {
    if (newSupp && !supplements.includes(newSupp)) {
      setSupplements([...supplements, newSupp]);
      setNewSupp('');
    }
  };

  const addWorkoutName = () => {
    if (newWorkoutName && !workoutNames.includes(newWorkoutName)) {
      setWorkoutNames([...workoutNames, newWorkoutName]);
      setNewWorkoutName('');
    }
  };

  const addExerciseName = () => {
    if (newExerciseName && !exerciseNames.includes(newExerciseName)) {
      setExerciseNames([...exerciseNames, newExerciseName]);
      setNewExerciseName('');
    }
  };

  const addGym = () => {
    if (newGym.name) {
      const g: GymLocation = { 
        ...newGym, 
        id: Math.random().toString(36).substr(2, 9),
        startDate: newGym.startDate || new Date().toISOString().split('T')[0],
        endDate: newGym.isCurrent ? '' : (newGym.endDate || ''),
      };
      setGyms([...gyms, g]);
      setNewGym({ name: '', location: '', url: '', startDate: '', endDate: '', isCurrent: false });
    }
  };

  const removeGym = (id: string) => {
    setGyms(gyms.filter(g => g.id !== id));
  };


  const [newSupp, setNewSupp] = useState('');
  const [newWorkoutName, setNewWorkoutName] = useState('');
  const [newExerciseName, setNewExerciseName] = useState('');
  const [newGym, setNewGym] = useState({ 
    name: '', 
    location: '', 
    url: '', 
    startDate: '', 
    endDate: '', 
    isCurrent: false 
  });

  const [visitedWorkouts, setVisitedWorkouts] = useState<any[]>([]);

  useEffect(() => {
    if (isOwner || !targetUid) {
      setVisitedWorkouts([]);
      return;
    }
    let cancelled = false;
    const fetchVisitedWorkouts = async () => {
      try {
        const q = query(collection(db, 'workouts'), where('userId', '==', targetUid));
        const snapshot = await getDocs(q);
        if (!cancelled) {
          setVisitedWorkouts(snapshot.docs.map((d: any) => d.data()));
        }
      } catch (err) {
        console.error('Failed to fetch visited workouts:', err);
      }
    };
    fetchVisitedWorkouts();
    return () => {
      cancelled = true;
    };
  }, [isOwner, targetUid]);

  const stats = useMemo(() => {
    const source = isOwner ? ownWorkouts : visitedWorkouts;
    const empty = {
      total: 0,
      tonnage: 0,
      first: 'N/A',
      last: 'N/A',
      longest: '0m',
      dailyStreak: 0,
      planStreak: 0,
      chartData: [] as any[],
    };
    if (!Array.isArray(source) || source.length === 0) return empty;

    const toValidDate = (val: unknown): Date | null => {
      if (!val) return null;
      const d = new Date(val as string);
      return Number.isNaN(d.getTime()) ? null : d;
    };

    const workouts = [...source].sort((a, b) => {
      const ta = toValidDate(a.date)?.getTime() || 0;
      const tb = toValidDate(b.date)?.getTime() || 0;
      return ta - tb;
    });

    const firstD = toValidDate(workouts[0]?.date);
    const lastD = toValidDate(workouts[workouts.length - 1]?.date);
    const firstDate = firstD ? formatDate(firstD.toISOString()) : 'N/A';
    const lastDate = lastD ? formatDate(lastD.toISOString()) : 'N/A';
    const maxDuration = Math.max(0, ...workouts.map((w: any) => parseInt(w.duration) || 0));
    const totalTonnage = calculateTotalTonnage(workouts);

    const workoutDates = [...new Set(
      workouts
        .map((w: any) => toValidDate(w.date))
        .filter((d): d is Date => d !== null)
        .map((d) => d.toISOString().split('T')[0])
    )].sort().reverse();

    let dailyStreak = 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    if (workoutDates.includes(today) || workoutDates.includes(yesterday)) {
      const checkDate = workoutDates.includes(today) ? today : yesterday;
      const dateIndex = workoutDates.indexOf(checkDate);
      dailyStreak = 1;
      for (let i = dateIndex; i < workoutDates.length - 1; i++) {
        const current = new Date(workoutDates[i] as string);
        const prev = new Date(workoutDates[i + 1] as string);
        const diff = (current.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
        if (diff === 1) dailyStreak++;
        else break;
      }
    }

    let planStreak = 0;
    if (Array.isArray(daysPlan) && daysPlan.length > 0 && workoutDates.length > 0) {
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const currentCheck = new Date();
      const oldestMs = firstD ? firstD.getTime() : NaN;
      let missedPlanDay = false;
      let safety = 0;
      while (!missedPlanDay && safety < 1500) {
        safety++;
        const dayName = dayNames[currentCheck.getDay()];
        const dateKey = currentCheck.toISOString().split('T')[0];
        if (daysPlan.includes(dayName)) {
          if (workoutDates.includes(dateKey)) {
            planStreak++;
          } else if (dateKey !== today) {
            missedPlanDay = true;
          }
        }
        if (missedPlanDay) break;
        currentCheck.setDate(currentCheck.getDate() - 1);
        if (planStreak > 1000 || Number.isNaN(oldestMs) || currentCheck.getTime() < oldestMs - 86400000) break;
      }
    }

    const chartData = workouts
      .filter((w: any) => toValidDate(w.date) !== null)
      .map((w: any) => {
        let bench = 0, squat = 0, deadlift = 0;
        (Array.isArray(w.exercises) ? w.exercises : []).forEach((ex: any) => {
          const name = (ex?.name || '').toLowerCase();
          const setsArr = Array.isArray(ex?.sets) ? ex.sets : [];
          const maxW = Math.max(0, ...setsArr.map((s: any) => parseFloat(s?.weight) || 0));
          if (name.includes('bench') || name.includes('жим лёжа') || name.includes('жим лежа') || name.includes('жим штанги')) {
            bench = Math.max(bench, maxW);
          }
          if (name.includes('squat') || name.includes('присед')) {
            squat = Math.max(squat, maxW);
          }
          if (name.includes('deadlift') || name.includes('становая')) {
            deadlift = Math.max(deadlift, maxW);
          }
        });
        const bodyW = parseFloat(w.bodyWeight);
        return {
          date: w.date,
          weight: bodyW > 0 ? bodyW : null,
          bench: bench > 0 ? bench : null,
          squat: squat > 0 ? squat : null,
          deadlift: deadlift > 0 ? deadlift : null,
        };
      })
      .filter((p) => p.weight !== null || p.bench !== null || p.squat !== null || p.deadlift !== null);

    return {
      total: workouts.length,
      tonnage: totalTonnage,
      first: firstDate,
      last: lastDate,
      longest: `${maxDuration}m`,
      dailyStreak,
      planStreak,
      chartData,
    };
  }, [isOwner, ownWorkouts, visitedWorkouts, daysPlan, formatDate]);

  const profileTonnage = formatTonnage(stats.tonnage, i18n.language === 'ru', system === 'imperial');

  const experienceYears = new Date().getFullYear() - parseInt(startYear || '0');
  const regDate = displayUser?.createdAt ? formatDate(displayUser.createdAt) : formatDate('2024-01-01');

  if (loadingProfile) return <div style={{ padding: '2rem', textAlign: 'center' }}>{t('loading_profile', 'Loading Profile...')}</div>;
  if (!displayUser && !isOwner) return <div style={{ padding: '2rem', textAlign: 'center' }}>{t('user_not_found', 'User not found.')}</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '800px', margin: '0 auto', paddingBottom: '3rem' }}>
      
      {/* Header Profile Section */}
      <div className="card glass" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative' }}>
         <div style={{ position: 'absolute', top: '1rem', right: '1rem', display: 'flex', gap: '0.5rem' }}>
            {isOwner ? (
                <>
                  {isEditing && (
                    <button className="btn-primary minimal" onClick={handleSaveProfile} disabled={isSaving}>
                      {isSaving ? '...' : t('save_changes', 'Save Changes')}
                    </button>
                  )}
                  <button
                    className="btn-secondary minimal"
                    onClick={() => {
                      if (isEditing) {
                        syncFormFromUser(displayUser);
                        setSaveFeedback(null);
                      }
                      setIsEditing(!isEditing);
                    }}
                  >
                      <Edit3 size={18} /> {isEditing ? t('cancel', 'Cancel') : t('edit_profile', 'Edit')}
                  </button>
                </>
            ) : (
                <button className="btn-secondary minimal" style={{ color: 'var(--color-danger)' }} onClick={handleBlockUser}>
                    <ShieldBan size={18} /> {t('block', 'Block')}
                </button>
            )}
         </div>

         <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" style={{ width: 100, height: 100, borderRadius: '50%', objectFit: 'cover', objectPosition: `center ${avatarPosition}%`, border: '3px solid var(--color-primary)', boxShadow: 'var(--shadow-lg)' }}/>
            ) : (
                <div style={{ width: 100, height: 100, borderRadius: '50%', backgroundColor: 'var(--color-bg-input)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <User size={48} color="var(--color-text-tertiary)" />
                </div>
            )}
            
            <div style={{ flex: 1, minWidth: '200px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.75rem' }}>{firstName} {lastName}</h2>
                    {title && <span className="badge-premium" title={title}>{title.slice(0, 2).toUpperCase()}</span>}
                </div>
                <div style={{ color: 'var(--color-text-secondary)', fontWeight: 600, fontSize: '1rem', marginBottom: '0.75rem' }}>@{displayUser?.username}</div>
                
                <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--color-text-primary)', maxWidth: '500px' }}>
                    {bio}
                </p>
            </div>
         </div>

         <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <CalendarDays size={14}/> {regDate}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Users size={14}/> {t('friends', 'Friends')}: {friendsCount}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--color-streak-daily)', fontWeight: 700 }} title={t('daily_streak_desc', 'Consecutive days with any activity')}>
              <Flame size={14}/> {t('daily_streak', 'Daily')}: {stats.dailyStreak}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--color-streak-plan)', fontWeight: 700 }} title={t('plan_streak_desc', 'Consecutive plan days completed')}>
              <Flame size={14}/> {t('plan_streak', 'Plan')}: {stats.planStreak}
            </span>
          </div>

        </div>

        {/* Total Workouts & Total Tonnage */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          <div className="card glass" style={{ padding: '0.9rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 38, height: 38, borderRadius: '12px', background: 'rgba(59, 130, 246, 0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Dumbbell size={20} color="var(--color-primary)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                {t('total_workouts', 'Всего тренировок')}
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, lineHeight: 1.2 }}>
                {stats.total}
              </div>
            </div>
          </div>

          <div className="card glass" style={{ padding: '0.9rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 38, height: 38, borderRadius: '12px', background: 'rgba(16, 185, 129, 0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Weight size={20} color="var(--color-success)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                {t('total_tonnage', 'Общий тоннаж')}
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {profileTonnage.main}
              </div>
              {profileTonnage.tonsSub && (
                <div style={{ fontSize: '0.7rem', color: 'var(--color-text-tertiary)', fontWeight: 600 }}>
                  ≈ {profileTonnage.tonsSub}
                </div>
              )}
            </div>
          </div>
        </div>

      {saveFeedback && (
        <div
          className="card glass"
          style={{
            padding: '0.75rem 1rem',
            borderColor: saveFeedback.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
            color: saveFeedback.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          {saveFeedback.text}
        </div>
      )}

      {isEditing && isOwner && (
        <div className="card glass" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>{t('edit_profile', 'Edit Profile')}</h3>
            <button className="btn-primary minimal" onClick={handleSaveProfile} disabled={isSaving}>
              {isSaving ? '...' : t('save_changes', 'Save Changes')}
            </button>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <label className="label">{t('first_name', 'First Name')}</label>
              <input type="text" className="input-field" value={firstName} onChange={e => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="label">{t('last_name', 'Last Name')}</label>
              <input type="text" className="input-field" value={lastName} onChange={e => setLastName(e.target.value)} />
            </div>
            <div>
              <label className="label">{t('avatar', 'Avatar')}</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleAvatarUpload} 
                    style={{ display: 'none' }} 
                    id="avatar-upload" 
                    />
                    <label htmlFor="avatar-upload" className="btn-secondary minimal" style={{ cursor: 'pointer', padding: '0.5rem 1rem' }}>
                    {t('choose_file', 'Choose File')}
                    </label>
                </div>
                {avatarUrl && (
                    <div style={{ backgroundColor: 'var(--color-bg-input)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                        <label className="label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem', display: 'block' }}>{t('center_avatar', 'Vertical Alignment')}</label>
                        <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            value={avatarPosition} 
                            onChange={e => setAvatarPosition(parseInt(e.target.value))}
                            style={{ width: '100%', accentColor: 'var(--color-primary)' }}
                        />
                    </div>
                )}
              </div>
            </div>
            <div>
              <label className="label">{t('title', 'Status/Title')}</label>
              <select className="input-field" value={title} onChange={e => setTitle(e.target.value)}>
                <option value="">{t('no_title', 'No Title')}</option>
                {TITLE_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
             <label className="label">{t('bio', 'Bio')}</label>
             <textarea className="input-field" value={bio} onChange={e => setBio(e.target.value)} style={{ minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div>
              <label className="label">{t('email', 'Email')}</label>
              <input type="email" className="input-field" value={email} onChange={e => setEmail(e.target.value)} />
              <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" checked={showEmail} onChange={e => setShowEmail(e.target.checked)} />
                <span style={{ fontSize: '0.8rem' }}>{t('show_email_publicly', 'Show email publicly')}</span>
              </div>
            </div>
            <div>
               <label className="label">{t('theme', 'Theme')}</label>
               <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                 {([
                   { value: 'light', label: `☀️ ${t('theme_light', 'Light')}`, gradient: 'linear-gradient(135deg, #f0f2f5 50%, #ffffff 50%)' },
                   { value: 'dark', label: `🌙 ${t('theme_dark', 'Dark')}`, gradient: 'linear-gradient(135deg, #0f172a 50%, #1e293b 50%)' },
                   { value: 'system', label: `🖥 ${t('theme_system', 'Auto')}`, gradient: 'linear-gradient(135deg, #f0f2f5 25%, #ffffff 25%, #ffffff 50%, #0f172a 50%, #0f172a 75%, #1e293b 75%)' }
                 ] as const).map(opt => (
                   <button
                     key={opt.value}
                     onClick={() => setTheme(opt.value as any)}
                     style={{
                       display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                       padding: '0.5rem', borderRadius: 'var(--radius-md)',
                       border: theme === opt.value ? '2px solid var(--color-primary)' : '2px solid var(--color-border)',
                       background: 'transparent', cursor: 'pointer', transition: 'all 0.2s'
                     }}
                   >
                     <div style={{ width: 48, height: 32, borderRadius: 'var(--radius-sm)', background: opt.gradient, border: '1px solid var(--color-border)' }} />
                     <span style={{ fontSize: '0.7rem', fontWeight: theme === opt.value ? 700 : 400 }}>{opt.label}</span>
                   </button>
                 ))}
               </div>
            </div>

            <div>
               <label className="label">{t('accent', 'Accent Color')}</label>
               <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                 {([
                   { value: 'blue', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#3b82f6', label: '💎' },
                   { value: 'green', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#10b981', label: '🌿' },
                   { value: 'purple', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#8b5cf6', label: '🔮' },
                   { value: 'orange', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#f97316', label: '🔥' },
                   { value: 'pink', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#ec4899', label: '🌸' },
                   { value: 'cyan', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#06b6d4', label: '🧊' },
                   { value: 'red', lightBg: '#f0f2f5', darkBg: '#0f172a', accent: '#ef4444', label: '❤️' },
                 ] as const).map(opt => (
                   <button
                     key={opt.value}
                     onClick={() => setAccent(opt.value as any)}
                     style={{
                       display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem',
                       padding: '0.4rem', borderRadius: 'var(--radius-md)',
                       border: accent === opt.value ? `2px solid ${opt.accent}` : '2px solid var(--color-border)',
                       background: accent === opt.value ? `${opt.accent}11` : 'transparent',
                       cursor: 'pointer', transition: 'all 0.2s',
                       transform: accent === opt.value ? 'scale(1.05)' : 'scale(1)'
                     }}
                   >
                     <div style={{ width: 44, height: 28, borderRadius: 'var(--radius-sm)', overflow: 'hidden', display: 'flex', border: '1px solid rgba(0,0,0,0.1)' }}>
                       <div style={{ flex: 1, background: opt.lightBg }} />
                       <div style={{ width: 10, background: opt.accent }} />
                       <div style={{ flex: 1, background: opt.darkBg }} />
                     </div>
                     <span style={{ fontSize: '0.65rem', fontWeight: accent === opt.value ? 700 : 400, textTransform: 'capitalize' }}>{opt.label} {opt.value}</span>
                   </button>
                 ))}
               </div>
            </div>

            <div>
               <label className="label">{t('language', 'Language')}</label>
               <select className="input-field" value={language} onChange={e => setLanguage(e.target.value as any)}>
                  <option value="ru">{t('lang_ru', 'Русский')}</option>
                  <option value="en">{t('lang_en', 'English')}</option>
                  <option value="uk">{t('lang_uk', 'Українська')} ({t('soon_tag', 'Скоро')})</option>
                  <option value="fr">{t('lang_fr', 'Français')} ({t('soon_tag', 'Скоро')})</option>
                  <option value="nl">{t('lang_nl', 'Nederlands')} ({t('soon_tag', 'Скоро')})</option>
                  <option value="de">{t('lang_de', 'Deutsch')} ({t('soon_tag', 'Скоро')})</option>
               </select>
            </div>

            <div>
               <label className="label">{t('date_format', 'Date Format')}</label>
               <select className="input-field" value={dateFormat} onChange={e => setDateFormat(e.target.value as any)}>
                  <option value="dd.mm.yyyy">DD.MM.YYYY (07.12.2026)</option>
                  <option value="dd/mm/yyyy">DD/MM/YYYY (07/12/2026)</option>
                  <option value="mm/dd/yyyy">MM/DD/YYYY (12/07/2026)</option>
                  <option value="mm.dd.yyyy">MM.DD.YYYY (12.07.2026)</option>
                  <option value="dd.mm.yy">DD.MM.YY (07.12.26)</option>
                  <option value="dd/mm/yy">DD/MM/YY (07/12/26)</option>
                  <option value="mm/dd/yy">MM/DD/YY (12/07/26)</option>
                  <option value="mm.dd.yy">MM.DD.YY (12.07.26)</option>
               </select>
            </div>

            <div>
               <label className="label">{t('system', 'Units')}</label>
               <select className="input-field" value={system} onChange={e => setSystem(e.target.value as any)}>
                  <option value="metric">{t('metric', 'Metric (kg)')}</option>
                  <option value="imperial">{t('imperial', 'Imperial (lbs)')}</option>
               </select>
            </div>
          </div>

          <button className="btn-primary" onClick={handleSaveProfile} disabled={isSaving}>
            {isSaving ? '...' : t('save_changes', 'Save Changes')}
          </button>

          {/* Change Login (Username) */}
          <div style={{ padding: '1.5rem', border: '1px solid var(--color-border)', marginTop: '1.25rem', borderRadius: 'var(--radius-md)' }}>
              <h3 style={{ margin: '0 0 0.35rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
                  {t('change_login', 'Сменить логин')}
              </h3>
              <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {t('current_login', 'Текущий логин')}: <strong>@{displayUser?.username}</strong>
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                      type="text"
                      className="input-field"
                      style={{ flex: '1 1 180px' }}
                      placeholder={t('new_login_placeholder', 'Новый логин (a-z, 0-9, _)')}
                      value={newUsername}
                      onChange={e => {
                        setNewUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                        setUsernameMsg('');
                      }}
                  />
                  <button
                      type="button"
                      className="btn-secondary"
                      disabled={isUpdatingUsername || usernameStatus === 'taken' || usernameStatus === 'invalid' || usernameStatus === 'same' || !newUsername.trim()}
                      onClick={handleChangeUsername}
                  >
                      {isUpdatingUsername ? '...' : t('save_login', 'Сменить')}
                  </button>
              </div>

              {needsReauthForLogin && (
                <div style={{ marginTop: '0.65rem' }}>
                  <input
                    type="password"
                    className="input-field"
                    placeholder={t('current_password_placeholder', 'Текущий пароль для подтверждения...')}
                    value={usernamePassword}
                    onChange={e => setUsernamePassword(e.target.value)}
                  />
                </div>
              )}

              {usernameStatus === 'checking' && (
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: '0.45rem' }}>
                  {t('checking_availability', 'Проверка доступности...')}
                </p>
              )}
              {usernameStatus === 'available' && (
                <p style={{ fontSize: '0.8rem', color: 'var(--color-success)', fontWeight: 600, marginTop: '0.45rem' }}>
                  ✓ {t('login_available', 'Логин свободен')}
                </p>
              )}
              {usernameStatus === 'taken' && (
                <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)', fontWeight: 600, marginTop: '0.45rem' }}>
                  ✕ {t('login_taken_error', 'Этот логин уже занят.')}
                </p>
              )}
              {usernameStatus === 'invalid' && (
                <p style={{ fontSize: '0.8rem', color: 'var(--color-warning)', marginTop: '0.45rem' }}>
                  {t('login_invalid_error', 'От 3 символов: латиница, цифры, . _ -')}
                </p>
              )}
              {usernameStatus === 'same' && (
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: '0.45rem' }}>
                  {t('login_same_error', 'Это ваш текущий логин.')}
                </p>
              )}
              {usernameMsg && (
                <p style={{ fontSize: '0.85rem', color: usernameMsg.includes('успешно') || usernameMsg.includes('success') ? 'var(--color-success)' : 'var(--color-danger)', marginTop: '0.45rem', fontWeight: 600 }}>
                  {usernameMsg}
                </p>
              )}
          </div>

          {/* Security Settings */}
          <div style={{ padding: '1.5rem', border: '1px solid var(--color-border)', marginTop: '1rem', borderRadius: 'var(--radius-md)' }}>
              <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
                  {t('update_password', 'Update Password')}
              </h3>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input 
                      type="password" 
                      className="input-field" 
                      style={{ flex: '1 1 180px' }}
                      placeholder={t('new_password_placeholder', 'New password...')}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                  />
                  <button className="btn-secondary" onClick={handleChangePassword}>
                      {t('update_btn', 'Update')}
                  </button>
              </div>
              {passwordMsg && <p style={{ fontSize: '0.85rem', color: passwordMsg.includes('Error') || passwordMsg.includes('Failed') ? 'var(--color-danger)' : 'var(--color-success)', marginTop: '0.5rem' }}>{passwordMsg}</p>}
          </div>

          {/* Danger Zone */}
          <div style={{ padding: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)', marginTop: '2rem', borderRadius: 'var(--radius-md)', backgroundColor: 'rgba(239, 68, 68, 0.05)' }}>
              <h3 style={{ margin: '0 0 1rem 0', color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
                  <AlertTriangle size={18} /> {t('danger_zone', 'Danger Zone')}
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
                  {t('delete_account_desc', "Once you delete your account, there is no going back. Please be certain.")}
              </p>
              <button 
                  className="btn-secondary" 
                  style={{ backgroundColor: 'var(--color-danger)', color: 'white', borderColor: 'var(--color-danger)', fontSize: '0.875rem' }}
                  onClick={() => setShowDeleteModal(true)}
              >
                  {t('delete_account', 'Delete My Account')}
              </button>
          </div>

          {/* Delete Account Modal */}
          {showDeleteModal && (
            <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
              <div className="card glass" style={{ padding: '2rem', maxWidth: '400px', textAlign: 'center' }}>
                <AlertTriangle size={40} color="var(--color-danger)" style={{ marginBottom: '1rem' }} />
                <h3 style={{ color: 'var(--color-danger)', marginBottom: '0.5rem' }}>{t('delete_account_confirm_title', 'Delete Account?')}</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
                  {t('delete_account_confirm1', 'This will PERMANENTLY delete your account. All your workout history and social data will be lost forever. This cannot be undone.')}
                </p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                  <button className="btn-secondary" onClick={() => setShowDeleteModal(false)}>{t('cancel', 'Cancel')}</button>
                  <button className="btn-secondary" style={{ backgroundColor: 'var(--color-danger)', color: 'white', borderColor: 'var(--color-danger)' }} onClick={handleDeleteAccount}>
                    {t('delete_confirm', 'Yes, Delete')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats and Analytics */}
      <div className="card glass" style={{ padding: '1.5rem' }}>
          <h3 style={{ margin: '0 0 1rem 0' }}>{t('progress_analytics', 'Analytics & Progress')}</h3>
          <div style={{ height: '350px' }}>
              <ProgressChart data={stats.chartData} />
          </div>
      </div>

      {/* Secondary Stats Group */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
        <div className="card glass" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Globe size={20} color="var(--color-primary)" /> {t('body_stats', 'Physical Stats')}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('weight', 'Weight')}</label>
                {isEditing && isOwner ? <input type="number" className="input-field minimal" value={weight} onChange={e=>setWeight(e.target.value)} /> : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{weight} {system === 'imperial' ? 'lbs' : (i18n.language === 'ru' ? 'кг' : 'kg')}</div>}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('height', 'Height')}</label>
                {isEditing && isOwner ? <input type="number" className="input-field minimal" value={height} onChange={e=>setHeight(e.target.value)} /> : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{height} {system === 'imperial' ? 'in' : (i18n.language === 'ru' ? 'см' : 'cm')}</div>}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('gender', 'Gender')}</label>
                {isEditing && isOwner ? (
                    <select className="input-field minimal" value={gender} onChange={e=>setGender(e.target.value)}>
                        <option value="Male">{t('male', 'Male')}</option>
                        <option value="Female">{t('female', 'Female')}</option>
                        <option value="Other">{t('other', 'Other')}</option>
                    </select>
                ) : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{t(gender.toLowerCase(), gender)}</div>}
              </div>
            </div>
        </div>

        <div className="card glass" style={{ padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CheckCircle size={20} color="var(--color-success)" /> {t('personal_bests', 'Records')}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('bench_press', 'Bench')}</label>
                {isEditing && isOwner ? <input type="number" className="input-field minimal" value={benchPress} onChange={e=>setBenchPress(e.target.value)} /> : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{benchPress}</div>}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('squat', 'Squat')}</label>
                {isEditing && isOwner ? <input type="number" className="input-field minimal" value={squat} onChange={e=>setSquat(e.target.value)} /> : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{squat}</div>}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{t('deadlift', 'Deadlift')}</label>
                {isEditing && isOwner ? <input type="number" className="input-field minimal" value={deadlift} onChange={e=>setDeadlift(e.target.value)} /> : <div style={{fontWeight: 600, fontSize: '0.875rem'}}>{deadlift}</div>}
              </div>
            </div>
            
            <div style={{ background: 'var(--color-bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
              <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem'}}>
                 <span style={{color: 'var(--color-text-secondary)'}}>{t('experience', 'Experience')}:</span> 
                 {isEditing && isOwner ? (
                    <input type="number" className="input-field minimal" value={startYear} onChange={e=>setStartYear(e.target.value)} style={{width: '60px'}} />
                 ) : (
                    <strong>{experienceYears > 0 ? `${experienceYears} ${t('years_label', 'years')}` : t('less_than_year', '< 1 year')}</strong>
                 )}
              </div>
              <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem'}}>
                  <span style={{color: 'var(--color-text-secondary)'}}>{t('longest_workout', 'Longest Workout')}:</span> 
                  <strong>{stats.longest}</strong>
               </div>
               <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem'}}>
                  <span style={{color: 'var(--color-text-secondary)'}}>{t('first_workout', 'First Workout')}:</span> 
                  <strong>{stats.first}</strong>
               </div>
               <div style={{display: 'flex', justifyContent: 'space-between'}}>
                  <span style={{color: 'var(--color-text-secondary)'}}>{t('last_workout', 'Last Workout')}:</span> 
                  <strong>{stats.last}</strong>
               </div>
               <div style={{display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', borderTop: '1px solid var(--color-border)', paddingTop: '0.25rem'}}>
                  <span style={{color: 'var(--color-text-secondary)'}}>{t('total_workouts', 'Total Sessions')}:</span> 
                  <strong>{stats.total}</strong>
               </div>
               <div style={{display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem'}}>
                  <span style={{color: 'var(--color-text-secondary)'}}>{t('total_tonnage', 'Total Tonnage')}:</span> 
                  <strong>
                    {profileTonnage.main}
                    {profileTonnage.tonsSub ? ` (${profileTonnage.tonsSub})` : ''}
                  </strong>
               </div>
             </div>
        </div>
      </div>

      {/* Gym Locations Section */}
      <div className="card glass" style={{ padding: '1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MapPin color="var(--color-primary)" size={20} /> {t('my_gyms', 'My Gyms')}
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          {gyms.length === 0 && <p style={{ color: 'var(--color-text-tertiary)', fontSize: '0.875rem' }}>{t('no_gyms_yet', 'No physical gyms visited yet.')}</p>}
          {[...gyms].sort((a,b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()).map(gym => (
            <div key={gym.id} style={{ flex: '1 1 200px', backgroundColor: 'var(--color-bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)', position: 'relative' }}>
              {isOwner && isEditing && (
                  <button style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', color: 'var(--color-danger)' }} onClick={() => removeGym(gym.id)}>
                      <Trash2 size={14} />
                  </button>
              )}
              <h4 style={{ margin: '0 0 0.25rem 0' }}>{gym.name}</h4>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.7rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                  {formatDate(gym.startDate)} — {gym.isCurrent ? t('present', 'Present') : (gym.endDate ? formatDate(gym.endDate) : '...')}
              </p>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{gym.location}</p>
              {gym.url && <a href={gym.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>{t('visit_website', 'Visit Website')}</a>}
            </div>
          ))}
          {isEditing && isOwner && (
              <div style={{ flex: '1 1 250px', backgroundColor: 'var(--color-bg-card)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '2px dashed var(--color-border)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <h4 style={{margin: 0, fontSize: '0.875rem'}}>{t('add_gym', 'Add New Gym')}</h4>
                  <input type="text" className="input-field minimal" placeholder={t('gym_name', 'Gym Name')} value={newGym.name} onChange={e => setNewGym({...newGym, name: e.target.value})} />
                  <input type="text" className="input-field minimal" placeholder={t('gym_address', 'Address / City')} value={newGym.location} onChange={e => setNewGym({...newGym, location: e.target.value})} />
                  <input type="text" className="input-field minimal" placeholder={t('gym_website', 'Website URL')} value={newGym.url} onChange={e => setNewGym({...newGym, url: e.target.value})} />
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>{t('start_date', 'Start Date')}</label>
                          <input type="date" className="input-field minimal" value={newGym.startDate} onChange={e => setNewGym({...newGym, startDate: e.target.value})} />
                      </div>
                      {!newGym.isCurrent && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                              <label style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>{t('end_date', 'End Date')}</label>
                              <input type="date" className="input-field minimal" value={newGym.endDate} onChange={e => setNewGym({...newGym, endDate: e.target.value})} />
                          </div>
                      )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                      <input type="checkbox" id="currGym" checked={newGym.isCurrent} onChange={e => setNewGym({...newGym, isCurrent: e.target.checked})} />
                      <label htmlFor="currGym" style={{ fontSize: '0.75rem', cursor: 'pointer' }}>{t('training_here_now', 'Currently training here')}</label>
                  </div>

                  <button className="btn-secondary" style={{alignSelf: 'flex-start', marginTop: '0.5rem'}} onClick={addGym}><Plus size={16}/> {t('add_experience', 'Add Experience')}</button>
              </div>
          )}
        </div>
      </div>

      {/* Plan Settings */}
      {(isOwner || (daysPlan.length > 0)) && (
      <div className="card glass" style={{ padding: '1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Flame color="var(--color-streak-plan)" size={20} /> {isOwner ? t('my_workout_plan', 'My Workout Plan') : t('plan_label', 'Plan')}
        </h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
          {isOwner ? t('plan_desc_owner', 'Select the days you plan to workout. Hitting these days will build your Plan Streak!') : t('plan_desc_visitor', 'The days this athlete plans to train.')}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {[
            { full: 'Monday', shortKey: 'mon_short' },
            { full: 'Tuesday', shortKey: 'tue_short' },
            { full: 'Wednesday', shortKey: 'wed_short' },
            { full: 'Thursday', shortKey: 'thu_short' },
            { full: 'Friday', shortKey: 'fri_short' },
            { full: 'Saturday', shortKey: 'sat_short' },
            { full: 'Sunday', shortKey: 'sun_short' },
          ].map(({ full: day, shortKey }) => (
            <div 
              key={day}
              className={`btn-secondary ${daysPlan.includes(day) ? 'active' : ''}`}
              style={{
                  ...daysPlan.includes(day) ? { backgroundColor: 'var(--color-primary)', color: 'white', borderColor: 'var(--color-primary)' } : { opacity: 0.5 },
                  cursor: isOwner && isEditing ? 'pointer' : 'default'
              }}
              onClick={() => isOwner && isEditing && setDaysPlan(daysPlan.includes(day) ? daysPlan.filter(d => d !== day) : [...daysPlan, day])}
            >
              {t(shortKey, day.slice(0, 3))}
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Dedicated Wheel Customization Section */}
      {isOwner && <WheelCustomizer />}

      {/* Custom lists managers */}
      {isEditing && isOwner && (
      <div className="card glass" style={{ padding: '1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem 0' }}>{t('manage_templates', 'Manage Auto-complete Templates')}</h3>
        
        <label style={{ display: 'block', margin: '1rem 0 0.5rem', fontWeight: 600 }}>{t('workout_names_label', 'Workout Names')}</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          {workoutNames.map(name => (
            <span key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--color-bg-input)', padding: '0.25rem 0.75rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)', fontSize: '0.875rem' }}>
              {name} 
              <button 
                style={{ color: 'var(--color-danger)' }} 
                onClick={() => setWorkoutNames(workoutNames.filter(n => n !== name))}
              >
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input 
            type="text" 
            className="input-field" 
            placeholder={t('new_workout_name_placeholder', 'New Workout Name...')}
            value={newWorkoutName}
            onChange={e => setNewWorkoutName(e.target.value)}
          />
          <button className="btn-primary" onClick={addWorkoutName}><Plus size={16}/></button>
        </div>

        <label style={{ display: 'block', margin: '2rem 0 0.5rem', fontWeight: 600 }}>{t('supplements_label', 'Supplements')}</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          {supplements.map(supp => (
            <span key={supp} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--color-bg-input)', padding: '0.25rem 0.75rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)', fontSize: '0.875rem' }}>
              {supp} 
              <button 
                style={{ color: 'var(--color-danger)' }} 
                onClick={() => setSupplements(supplements.filter(s => s !== supp))}
              >
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input 
            type="text" 
            className="input-field" 
            placeholder={t('new_supplement_placeholder', 'New Supplement...')}
            value={newSupp}
            onChange={e => setNewSupp(e.target.value)}
          />
          <button className="btn-primary" onClick={addSupp}><Plus size={16}/></button>
        </div>

        <label style={{ display: 'block', margin: '2rem 0 0.5rem', fontWeight: 600 }}>{t('exercises_label', 'Exercises')}</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          {exerciseNames.map(ex => (
            <span key={ex} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--color-bg-input)', padding: '0.25rem 0.75rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)', fontSize: '0.875rem' }}>
              {ex} 
              <button 
                style={{ color: 'var(--color-danger)' }} 
                onClick={() => setExerciseNames(exerciseNames.filter(e => e !== ex))}
              >
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input 
            type="text" 
            className="input-field" 
            placeholder={t('new_exercise_placeholder', 'New Exercise...')}
            value={newExerciseName}
            onChange={e => setNewExerciseName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addExerciseName()}
          />
          <button className="btn-primary" onClick={addExerciseName}><Plus size={16}/></button>
        </div>

      </div>
      )}

      {isOwner && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.25rem' }}>
          <button
            className="btn-secondary"
            onClick={logout}
            style={{
              width: '100%',
              padding: '0.85rem 1.25rem',
              borderRadius: 'var(--radius-lg)',
              color: 'var(--color-danger)',
              borderColor: 'rgba(239, 68, 68, 0.28)',
              background: 'rgba(239, 68, 68, 0.06)',
              fontWeight: 700,
              fontSize: '0.95rem',
              justifyContent: 'center',
            }}
          >
            <LogOut size={18} /> {t('logout', 'Logout')}
          </button>
        </div>
      )}

    </div>
  );
};
