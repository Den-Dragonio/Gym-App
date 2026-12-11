import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signOut as firebaseSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser,
  updateEmail,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth';
import { collection, doc, query, where, getDocs, limit, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { createUserDocument, getUserDocument, updateUserProfile, deleteAllUserData } from '../firebase/db';
import type { HandleOption, WheelExerciseConfig, WheelGroupConfig } from '../utils/wheelConfig';

export interface AppUser {
  uid: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  title?: string;
  showEmail?: boolean;
  bio?: string;
  avatarUrl?: string;
  avatarPosition?: number;
  supplements?: string[];
  workoutNames?: string[];
  daysPlan?: string[];
  gender?: string;
  weight?: string;
  height?: string;
  benchPress?: string;
  squat?: string;
  deadlift?: string;
  startYear?: string;
  createdAt?: string;
  gyms?: any[];
  theme?: 'light' | 'dark' | 'system';
  accent?: 'blue' | 'green' | 'purple' | 'orange' | 'pink' | 'cyan' | 'red';
  measurementSystem?: 'metric' | 'imperial';
  language?: 'en' | 'ru' | 'uk' | 'fr' | 'nl' | 'de';
  dateFormat?:
    | 'dd.mm.yyyy'
    | 'dd/mm/yyyy'
    | 'mm/dd/yyyy'
    | 'mm.dd.yyyy'
    | 'dd.mm.yy'
    | 'dd/mm/yy'
    | 'mm/dd/yy'
    | 'mm.dd.yy';
  exerciseNames?: string[];
  trainingSystem?: string;
  wheelGroups?: WheelGroupConfig[];
  exerciseCatalog?: WheelExerciseConfig[];
  handles?: HandleOption[];
  enableHandleStep?: boolean;
}

interface AuthContextType {
  currentUser: AppUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  login: (username: string, pass: string) => Promise<void>;
  register: (username: string, pass: string) => Promise<void>;
  changeUsername: (newUsername: string, currentPassword?: string) => Promise<void>;
  checkUsernameAvailable: (username: string) => Promise<boolean>;
  updateCurrentUserProfile: (updates: Partial<AppUser>) => void;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PROXY_DOMAIN = '@gym-tracker.local';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (user) {
        const profileData = await getUserDocument(user.uid);
        setCurrentUser({
          uid: user.uid,
          username: user.email?.split('@')[0] || 'Unknown',
          ...profileData
        } as AppUser);

        unsubscribeProfile = onSnapshot(doc(db, 'users', user.uid), (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setCurrentUser((prev) => ({
              ...(prev || {}),
              uid: user.uid,
              username: user.email?.split('@')[0] || prev?.username || 'Unknown',
              ...data,
            } as AppUser));
          }
        });
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return () => {
      if (unsubscribeProfile) unsubscribeProfile();
      unsubscribeAuth();
    };
  }, []);

  const logout = async () => {
    await firebaseSignOut(auth);
  };

  const login = async (username: string, pass: string) => {
    const proxyEmail = `${username.toLowerCase()}${PROXY_DOMAIN}`;
    await signInWithEmailAndPassword(auth, proxyEmail, pass);
  };

  const register = async (username: string, pass: string) => {
    const cleanUsername = username.toLowerCase();
    const proxyEmail = `${cleanUsername}${PROXY_DOMAIN}`;
    const userCredential = await createUserWithEmailAndPassword(auth, proxyEmail, pass);
    
    await createUserDocument(userCredential.user.uid, {
      username: cleanUsername,
      email: '',
      showEmail: false,
      bio: '',
      avatarUrl: '',
      firstName: '',
      lastName: '',
      title: '',
      weight: '',
      height: '',
      startYear: new Date().getFullYear().toString(),
      gender: 'Male',
      benchPress: '0',
      squat: '0',
      deadlift: '0',
      gyms: [],
      daysPlan: ['Monday', 'Wednesday', 'Friday'],
      supplements: ['Magnesium', 'Collagen', 'Vitamin B'],
      workoutNames: ['Split', 'Full Body', 'Cardio'],
      language: 'en',
      enableHandleStep: false,
    });
  };

  const checkUsernameAvailable = async (username: string): Promise<boolean> => {
    const clean = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(clean)) return false;
    if (clean === currentUser?.username) return false;
    const q = query(
      collection(db, 'users'),
      where('username', '==', clean),
      limit(1)
    );
    const snap = await getDocs(q);
    return snap.empty || snap.docs.every((d) => d.id === auth.currentUser?.uid);
  };

  const changeUsername = async (newUsername: string, currentPassword?: string) => {
    if (!auth.currentUser) throw new Error('NOT_AUTHENTICATED');
    const clean = newUsername.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(clean)) {
      throw new Error('INVALID_USERNAME');
    }
    if (clean === currentUser?.username) {
      throw new Error('SAME_USERNAME');
    }

    const available = await checkUsernameAvailable(clean);
    if (!available) {
      throw new Error('USERNAME_TAKEN');
    }

    if (!currentPassword || !currentPassword.trim()) {
      throw new Error('REAUTH_REQUIRED');
    }

    if (auth.currentUser.email) {
      try {
        const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, cred);
      } catch (error: any) {
        if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
          throw new Error('WRONG_PASSWORD');
        }
        throw error;
      }
    }

    const nextProxyEmail = `${clean}${PROXY_DOMAIN}`;
    try {
      await updateEmail(auth.currentUser, nextProxyEmail);
    } catch (error: any) {
      if (error.code === 'auth/requires-recent-login') {
        throw new Error('REAUTH_REQUIRED');
      }
      if (error.code === 'auth/email-already-in-use') {
        throw new Error('USERNAME_TAKEN');
      }
      if (error.code === 'auth/operation-not-allowed') {
        throw new Error('EMAIL_UPDATE_DISABLED');
      }
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        throw new Error('WRONG_PASSWORD');
      }
      throw error;
    }

    await updateUserProfile(auth.currentUser.uid, { username: clean });
    setCurrentUser((prev) => (prev ? { ...prev, username: clean } : null));
  };

  const deleteAccount = async () => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;
      
      try {
          // 1. Delete Firestore Data
          await deleteAllUserData(uid);
          // 2. Delete Auth User
          await deleteUser(auth.currentUser);
      } catch (error: any) {
          console.error("Deletion failed", error);
          if (error.code === 'auth/requires-recent-login') {
              throw new Error("REAUTH_REQUIRED");
          }
          throw error;
      }
  };

  const updateCurrentUserProfile = (updates: Partial<AppUser>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...updates } : null));
  };

  return (
    <AuthContext.Provider value={{ currentUser, loading, logout, login, register, changeUsername, checkUsernameAvailable, updateCurrentUserProfile, deleteAccount }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
