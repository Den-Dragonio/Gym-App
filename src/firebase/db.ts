import { 
  doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, query, where, getDocs, writeBatch 
} from 'firebase/firestore';
import { db } from './config';

export const createUserDocument = async (uid: string, data: any) => {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    try {
      await setDoc(userRef, {
        createdAt: new Date().toISOString(),
        ...data
      });
    } catch (error) {
      console.error('Error creating user document', error);
    }
  }
};

export const getUserDocument = async (uid: string) => {
  if (!uid) return null;
  try {
    const userRef = doc(db, 'users', uid);
    const snapshot = await getDoc(userRef);
    if (snapshot.exists()) {
      return snapshot.data();
    }
  } catch (error) {
    console.error('Error fetching user', error);
  }
  return null;
};

const stripUndefined = (val: unknown): unknown => {
  if (Array.isArray(val)) {
    return val.map(stripUndefined);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out;
  }
  return val;
};

export const updateUserProfile = async (uid: string, updates: any) => {
  if (!uid) return;
  try {
    const userRef = doc(db, 'users', uid);
    const cleanUpdates = stripUndefined(updates) as Record<string, unknown>;
    await setDoc(userRef, cleanUpdates, { merge: true });
  } catch (error) {
    console.error('Error updating profile', error);
    throw error;
  }
};

export const updateWorkout = async (workoutId: string, updates: any) => {
  if (!workoutId) return;
  try {
    const workoutRef = doc(db, 'workouts', workoutId);
    await updateDoc(workoutRef, updates);
  } catch (error) {
    console.error('Error updating workout', error);
    throw error;
  }
};

export const deleteWorkout = async (workoutId: string) => {
  if (!workoutId) return;
  try {
    const workoutRef = doc(db, 'workouts', workoutId);
    await deleteDoc(workoutRef);
  } catch (error) {
    console.error('Error deleting workout', error);
    throw error;
  }
};

/**
 * Deep delete of all user-related data across collections
 */
export const deleteAllUserData = async (uid: string) => {
    if (!uid) return;
    const batch = writeBatch(db);

    // 1. Workouts
    const workoutsQ = query(collection(db, 'workouts'), where('userId', '==', uid));
    const workoutsSnap = await getDocs(workoutsQ);
    workoutsSnap.forEach(d => batch.delete(d.ref));

    // 2. Friendships
    const friendshipsQ = query(collection(db, 'friendships'), where('users', 'array-contains', uid));
    const friendshipsSnap = await getDocs(friendshipsQ);
    friendshipsSnap.forEach(d => batch.delete(d.ref));

    // 3. Blocks (only where current user is the blocker)
    const blocks1Q = query(collection(db, 'blocks'), where('blockerId', '==', uid));
    const blocks1Snap = await getDocs(blocks1Q);
    blocks1Snap.forEach(d => batch.delete(d.ref));

    // 4. Friend requests & Companion Looksmax collections
    const reqFromSnap = await getDocs(query(collection(db, 'friend_requests'), where('fromId', '==', uid)));
    reqFromSnap.forEach(d => batch.delete(d.ref));
    const reqToSnap = await getDocs(query(collection(db, 'friend_requests'), where('toId', '==', uid)));
    reqToSnap.forEach(d => batch.delete(d.ref));

    for (const colName of ['looksmax_routines', 'looksmax_logs', 'looksmax_goals']) {
      const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid)));
      snap.forEach(d => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'users', uid, 'companionSync', 'fitness'));
    batch.delete(doc(db, 'users', uid, 'companionSync', 'looksmax'));

    // 6. User document itself
    batch.delete(doc(db, 'users', uid));

    await batch.commit();
};
