# Shared Ecosystem Schema (GymTracker + Looksmax Companion)

Both apps share one Firebase project (`gym-app-9e72b`) and the same Firebase Authentication user accounts (`uid`), while keeping their UI and core data collections independent.

## 1. Shared Firebase Project
Use the exact Firebase config from `src/firebase/config.ts` (same `apiKey`, `authDomain`, `projectId: "gym-app-9e72b"`).
Users sign in once with the same credentials in either app (or a Python companion bot via `firebase-admin`).

## 2. Shared Cross-App Sync Docs
Path: `users/{uid}/companionSync/{docId}` (defined in `src/firebase/sharedEcosystem.ts`).

### `users/{uid}/companionSync/fitness` (written automatically by GymTracker)
Updated whenever workouts load/save/delete:
```json
{
  "schemaVersion": 1,
  "userId": "<uid>",
  "workedOutToday": true,
  "lastWorkoutDate": "2026-12-11T19:20:00.000Z",
  "lastWorkoutType": "Upper Body",
  "lastWorkoutDurationMin": 75,
  "workoutsLast7Days": 4,
  "workoutsLast30Days": 15,
  "totalWorkouts": 82,
  "bodyWeight": "77.5",
  "recentFocus": ["posture_back", "shoulders", "neck", "core"],
  "updatedAt": "2026-12-11T20:55:00.000Z"
}
```
Looksmax App can read this single document to auto-tick daily physical training, neck/posture work, and weight metrics without downloading all workouts.

### `users/{uid}/companionSync/looksmax` (written by Looksmax App)
```json
{
  "schemaVersion": 1,
  "userId": "<uid>",
  "routineCompletedToday": true,
  "completionRatePercent": 85,
  "currentStreakDays": 12,
  "activeFocusTags": ["skincare", "posture", "hydration"],
  "updatedAt": "2026-12-11T21:00:00.000Z"
}
```

## 3. Companion Looksmax Collections (Already Secured in `firestore.rules`)
- `looksmax_routines/{routineId}` — daily routines / soft-max & appeal-max checklist items (`userId`, `title`, `category`, `timeOfDay`, `reminderTime`, `enabled`, `createdAt`)
- `looksmax_logs/{logId}` — daily check-in history (`userId`, `date` `YYYY-MM-DD`, `completedRoutineIds`, `waterLiters`, `sleepHours`, `appealScore`, `notes`, `gymSyncedDone`, `updatedAt`)
- `looksmax_goals/{goalId}` — improvement plans & milestones (`userId`, `category`: `softmax | appealmax | physique`, `title`, `targetDate`, `status`, `notes`, `createdAt`)
