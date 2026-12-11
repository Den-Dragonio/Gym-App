import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { syncFitnessCompanionSummary } from '../firebase/sharedEcosystem';
import { useAuth } from './AuthContext';

export interface WorkoutSetRecord {
  id?: string;
  weight?: string;
  reps?: string;
  tags?: string[];
}

export interface WorkoutExerciseRecord {
  id?: string;
  name?: string;
  isCircuit?: boolean;
  dropped?: boolean;
  notes?: string;
  sets?: WorkoutSetRecord[];
  children?: WorkoutExerciseRecord[];
}

export interface WorkoutRecord {
  id: string;
  userId?: string;
  date: string;
  type?: string;
  duration?: string;
  bodyWeight?: string;
  supplements?: string[];
  notes?: string;
  exercises?: WorkoutExerciseRecord[];
}

interface WorkoutsContextType {
  workouts: WorkoutRecord[];
  loading: boolean;
  refreshWorkouts: () => Promise<void>;
}

const WorkoutsContext = createContext<WorkoutsContextType | undefined>(undefined);

export const WorkoutsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshWorkouts = useCallback(async () => {
    if (!currentUser?.uid) {
      setWorkouts([]);
      return;
    }
    setLoading(true);
    try {
      const q = query(collection(db, 'workouts'), where('userId', '==', currentUser.uid));
      const snap = await getDocs(q);
      const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as WorkoutRecord[];
      fetched.sort((a, b) => {
        const ta = new Date(a.date).getTime();
        const tb = new Date(b.date).getTime();
        return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
      });
      setWorkouts(fetched);
      void syncFitnessCompanionSummary(currentUser.uid, fetched, currentUser.weight);
    } catch (err) {
      console.error('Failed to fetch workouts:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    refreshWorkouts();
  }, [refreshWorkouts]);

  useEffect(() => {
    const handleSaved = () => {
      refreshWorkouts();
    };
    window.addEventListener('workout-saved', handleSaved);
    return () => window.removeEventListener('workout-saved', handleSaved);
  }, [refreshWorkouts]);

  return (
    <WorkoutsContext.Provider value={{ workouts, loading, refreshWorkouts }}>
      {children}
    </WorkoutsContext.Provider>
  );
};

export const useWorkouts = () => {
  const ctx = useContext(WorkoutsContext);
  if (!ctx) {
    throw new Error('useWorkouts must be used within a WorkoutsProvider');
  }
  return ctx;
};
