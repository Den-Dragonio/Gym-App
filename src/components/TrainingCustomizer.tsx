import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calendar,
  Check,
  Disc,
  Dumbbell,
  ExternalLink,
  GripHorizontal,
  GripVertical,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { WheelThumb } from './WheelThumb';
import {
  HandleOption,
  MAX_WHEEL_GROUPS,
  MAX_WHEEL_SLOTS,
  WheelExerciseConfig,
  WheelGroupConfig,
  findDefaultExercise,
  findDefaultGroup,
  getLocalizedExerciseName,
  getLocalizedGroupName,
  inferExerciseMedia,
  inferHandleImage,
  resolveEditableGroups,
  resolveExerciseCatalog,
  resolveHandles,
  validateEnglishFitnessName,
} from '../utils/wheelConfig';
import { updateUserProfile } from '../firebase/db';
import { LOOKSMAX_APP_URL } from '../firebase/sharedEcosystem';
import { useAuth } from '../contexts/AuthContext';
import './TrainingCustomizer.css';

const SPLIT_PRESETS = [
  {
    id: 'ppl',
    labelRu: 'Push / Pull / Legs (PPL)',
    labelEn: 'Push / Pull / Legs (PPL)',
    days: ['Monday', 'Wednesday', 'Friday', 'Saturday'],
    types: ['Push Day', 'Pull Day', 'Legs Day'],
  },
  {
    id: 'ul',
    labelRu: 'Upper / Lower',
    labelEn: 'Upper / Lower',
    days: ['Monday', 'Tuesday', 'Thursday', 'Friday'],
    types: ['Upper Body', 'Lower Body'],
  },
  {
    id: 'fb',
    labelRu: 'Full Body (3x)',
    labelEn: 'Full Body (3x)',
    days: ['Monday', 'Wednesday', 'Friday'],
    types: ['Full Body'],
  },
  {
    id: 'bro',
    labelRu: 'Сплит по группам (5x)',
    labelEn: 'Body-part Split (5x)',
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    types: ['Chest & Triceps', 'Back & Biceps', 'Legs', 'Shoulders', 'Arms'],
  },
];

const WEEKDAYS = [
  { full: 'Monday', shortKey: 'mon_short', fallbackRu: 'Пн', fallbackEn: 'Mon' },
  { full: 'Tuesday', shortKey: 'tue_short', fallbackRu: 'Вт', fallbackEn: 'Tue' },
  { full: 'Wednesday', shortKey: 'wed_short', fallbackRu: 'Ср', fallbackEn: 'Wed' },
  { full: 'Thursday', shortKey: 'thu_short', fallbackRu: 'Чт', fallbackEn: 'Thu' },
  { full: 'Friday', shortKey: 'fri_short', fallbackRu: 'Пт', fallbackEn: 'Fri' },
  { full: 'Saturday', shortKey: 'sat_short', fallbackRu: 'Сб', fallbackEn: 'Sat' },
  { full: 'Sunday', shortKey: 'sun_short', fallbackRu: 'Вс', fallbackEn: 'Sun' },
];

const GROUP_PALETTE = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899'];

const DEFAULT_DAYS = ['Monday', 'Wednesday', 'Friday'];
const DEFAULT_WORKOUT_TYPES = ['Split', 'Full Body', 'Cardio', 'Chest & Triceps', 'Back & Biceps', 'Leg Day'];
const DEFAULT_SUPPS = ['Magnesium', 'Collagen', 'Vitamin B', 'Vitamin C', 'BCAA', 'Whey Protein'];

type CustomizerTab = 'wheel' | 'schedule' | 'handles';

interface ToastItem {
  id: string;
  message: string;
}

type DragPayload =
  | { source: 'inventory'; exerciseId: string }
  | { source: 'slot'; groupId: string; fromIndex: number }
  | { source: 'group'; fromIndex: number };

const stripUndefinedExercise = (ex: WheelExerciseConfig): WheelExerciseConfig => ({
  id: ex.id,
  name: ex.name,
  ...(ex.nameRu ? { nameRu: ex.nameRu } : {}),
  ...(ex.groups && ex.groups.length > 0 ? { groups: [...ex.groups] } : {}),
  ...(ex.icon ? { icon: ex.icon } : {}),
  ...(ex.imageUrl ? { imageUrl: ex.imageUrl } : {}),
});

const stripUndefinedGroup = (g: WheelGroupConfig): WheelGroupConfig => ({
  id: g.id,
  name: g.name,
  ...(g.nameRu ? { nameRu: g.nameRu } : {}),
  color: g.color,
  ...(g.icon ? { icon: g.icon } : {}),
  ...(g.imageUrl ? { imageUrl: g.imageUrl } : {}),
  ...(g.isCore ? { isCore: true } : {}),
  ...(g.isCardio ? { isCardio: true } : {}),
  exercises: (g.exercises || []).slice(0, MAX_WHEEL_SLOTS).map(stripUndefinedExercise),
});

export const TrainingCustomizer: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { currentUser, updateCurrentUserProfile } = useAuth();
  const lang = i18n.language || 'en';
  const isRu = lang === 'ru';

  const [activeTab, setActiveTab] = useState<CustomizerTab>('wheel');

  const [wheelGroups, setWheelGroups] = useState<WheelGroupConfig[]>(() =>
    resolveEditableGroups(currentUser?.wheelGroups, currentUser?.exerciseCatalog)
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    () =>
      resolveEditableGroups(currentUser?.wheelGroups, currentUser?.exerciseCatalog)[0]?.id ||
      'chest'
  );
  const [catalog, setCatalog] = useState<WheelExerciseConfig[]>(() =>
    resolveExerciseCatalog(currentUser?.exerciseCatalog, currentUser?.wheelGroups)
  );
  const [handles, setHandles] = useState<HandleOption[]>(() =>
    resolveHandles(currentUser?.handles)
  );
  const [enableHandleStep, setEnableHandleStep] = useState<boolean>(
    Boolean(currentUser?.enableHandleStep)
  );

  // Schedule tab state
  const [daysPlan, setDaysPlan] = useState<string[]>(
    currentUser?.daysPlan && currentUser.daysPlan.length > 0 ? currentUser.daysPlan : DEFAULT_DAYS
  );
  const [trainingSystem, setTrainingSystem] = useState<string>(currentUser?.trainingSystem || '');
  const [workoutNames, setWorkoutNames] = useState<string[]>(
    currentUser?.workoutNames && currentUser.workoutNames.length > 0
      ? currentUser.workoutNames
      : DEFAULT_WORKOUT_TYPES
  );
  const [supplements, setSupplements] = useState<string[]>(
    currentUser?.supplements && currentUser.supplements.length > 0
      ? currentUser.supplements
      : DEFAULT_SUPPS
  );

  // Forms / UI helpers
  const [newGroupName, setNewGroupName] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [invFilterMode, setInvFilterMode] = useState<'compatible' | 'all'>('compatible');
  const [newInvExName, setNewInvExName] = useState('');
  const [newInvExGroups, setNewInvExGroups] = useState<string[]>(['chest']);
  const [newHandleName, setNewHandleName] = useState('');
  const [newWorkoutType, setNewWorkoutType] = useState('');
  const [newSupp, setNewSupp] = useState('');

  // Drag state (HTML5 + Pointer/Touch unified)
  const dragPayloadRef = useRef<DragPayload | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [dragOverGroupIdx, setDragOverGroupIdx] = useState<number | null>(null);
  const [pointerDrag, setPointerDrag] = useState<{
    payload: DragPayload;
    label: string;
    imageUrl?: string;
    x: number;
    y: number;
  } | null>(null);
  const pointerDragRef = useRef<DragPayload | null>(null);

  // Save & Toasts
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const resolvedGroups = resolveEditableGroups(
      currentUser?.wheelGroups,
      currentUser?.exerciseCatalog
    );
    setWheelGroups(resolvedGroups);
    setCatalog(resolveExerciseCatalog(currentUser?.exerciseCatalog, resolvedGroups));
    setHandles(resolveHandles(currentUser?.handles));
    setEnableHandleStep(Boolean(currentUser?.enableHandleStep));
    if (resolvedGroups.length > 0 && !resolvedGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(resolvedGroups[0].id);
    }
    if (currentUser?.daysPlan) setDaysPlan(currentUser.daysPlan);
    if (currentUser?.trainingSystem !== undefined) setTrainingSystem(currentUser.trainingSystem);
    if (currentUser?.workoutNames) setWorkoutNames(currentUser.workoutNames);
    if (currentUser?.supplements) setSupplements(currentUser.supplements);
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid]);

  useEffect(() => {
    setNewInvExGroups([selectedGroupId]);
  }, [selectedGroupId]);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  const pushToast = (message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message }]);
    toastTimersRef.current[id] = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      delete toastTimersRef.current[id];
    }, 20000);
  };

  const dismissToast = (id: string) => {
    if (toastTimersRef.current[id]) {
      clearTimeout(toastTimersRef.current[id]);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const validateNameOrToast = (raw: string): string | null => {
    const res = validateEnglishFitnessName(raw);
    if (!res.valid) {
      if (res.errorType === 'too_short' || res.errorType === 'empty') {
        pushToast(t('err_name_too_short', 'Name must be at least 2 characters long.'));
      } else if (res.errorType === 'too_long') {
        pushToast(t('err_name_too_long', 'Name cannot exceed 32 characters.'));
      } else {
        pushToast(
          t(
            'err_english_only',
            'Only English letters (A–Z), spaces, and hyphens (-) are allowed. No digits, underscores, or symbols.'
          )
        );
      }
      return null;
    }
    return res.normalized;
  };

  const markDirty = () => {
    setDirty(true);
    setSaveSuccessMsg('');
  };

  const selectedGroupIdx = useMemo(
    () => wheelGroups.findIndex((g) => g.id === selectedGroupId),
    [wheelGroups, selectedGroupId]
  );

  const selectedGroup = useMemo(
    () => (selectedGroupIdx >= 0 ? wheelGroups[selectedGroupIdx] : wheelGroups[0] || null),
    [wheelGroups, selectedGroupIdx]
  );

  const isSelectedOffWheel = (selectedGroupIdx >= 0 ? selectedGroupIdx : 0) >= MAX_WHEEL_GROUPS;

  const isPointerDragging = Boolean(pointerDrag);

  useEffect(() => {
    if (!isPointerDragging) return;

    const handleMove = (e: PointerEvent) => {
      e.preventDefault();
      setPointerDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
      const payload = pointerDragRef.current;
      if (!payload) return;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (payload.source === 'group') {
        const gTarget = el?.closest('[data-tc-group-idx]') as HTMLElement | null;
        setDragOverGroupIdx(gTarget ? Number(gTarget.dataset.tcGroupIdx) : null);
      } else {
        const scrollBox = el?.closest('.tc-slots-col, .tc-inventory-col') as HTMLElement | null;
        if (scrollBox) {
          const rect = scrollBox.getBoundingClientRect();
          if (e.clientY - rect.top < 36) scrollBox.scrollTop -= 10;
          else if (rect.bottom - e.clientY < 36) scrollBox.scrollTop += 10;
        }
        const sTarget = el?.closest('[data-tc-slot-idx]') as HTMLElement | null;
        setDragOverSlot(sTarget ? Number(sTarget.dataset.tcSlotIdx) : null);
      }
    };

    const handleUp = (e: PointerEvent) => {
      const payload = pointerDragRef.current;
      pointerDragRef.current = null;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      if (payload) {
        if (payload.source === 'group') {
          const gTarget = el?.closest('[data-tc-group-idx]') as HTMLElement | null;
          if (gTarget) {
            handleMoveGroup(payload.fromIndex, Number(gTarget.dataset.tcGroupIdx));
          }
        } else if (selectedGroup) {
          const sTarget = el?.closest('[data-tc-slot-idx]') as HTMLElement | null;
          if (sTarget) {
            const slotIdx = Number(sTarget.dataset.tcSlotIdx);
            if (payload.source === 'slot' && payload.groupId === selectedGroup.id) {
              handleReorderSlot(selectedGroup.id, payload.fromIndex, slotIdx);
            } else if (payload.source === 'inventory') {
              const invEx = catalog.find((c) => c.id === payload.exerciseId);
              if (invEx) placeExerciseInGroup(selectedGroup.id, invEx, slotIdx);
            }
          }
        }
      }
      setPointerDrag(null);
      setDragOverSlot(null);
      setDragOverGroupIdx(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPointerDragging, selectedGroup, catalog, wheelGroups]);

  // ── Wheel Group Handlers ────────────────────────────────────
  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = validateNameOrToast(newGroupName);
    if (!clean) return;

    const duplicate = wheelGroups.some(
      (g) => g.name.toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      pushToast(t('err_duplicate_group', 'Group "{{name}}" already exists.', { name: clean }));
      return;
    }

    const defGroup = findDefaultGroup(clean);
    let created: WheelGroupConfig;
    if (defGroup) {
      created = {
        ...defGroup,
        exercises: defGroup.exercises.slice(0, MAX_WHEEL_SLOTS).map((ex) => ({ ...ex })),
      };
      // Also make sure its default exercises are back in catalog
      setCatalog((prev) => resolveExerciseCatalog([...prev, ...defGroup.exercises], wheelGroups));
    } else {
      const id = clean.toLowerCase().replace(/[^a-z]+/g, '_');
      created = {
        id: `${id}_${Date.now().toString(36)}`,
        name: clean,
        color: GROUP_PALETTE[wheelGroups.length % GROUP_PALETTE.length],
        icon: 'dumbbell',
        exercises: [],
      };
    }

    setWheelGroups((prev) => [...prev, created]);
    setSelectedGroupId(created.id);
    setNewGroupName('');
    markDirty();
  };

  const handleDeleteGroup = (groupId: string) => {
    if (wheelGroups.length <= 1) {
      pushToast(t('keep_one_group', 'At least 1 group must remain'));
      return;
    }
    const next = wheelGroups.filter((g) => g.id !== groupId);
    setWheelGroups(next);
    if (selectedGroupId === groupId && next[0]) {
      setSelectedGroupId(next[0].id);
    }
    markDirty();
  };

  const handleMoveGroup = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= wheelGroups.length ||
      toIdx >= wheelGroups.length
    ) {
      return;
    }
    setWheelGroups((prev) => {
      const copy = [...prev];
      [copy[fromIdx], copy[toIdx]] = [copy[toIdx], copy[fromIdx]];
      return copy;
    });
    markDirty();
  };

  // ── 7-Slot Wheel Exercise Operations ────────────────────────
  const placeExerciseInGroup = (
    groupId: string,
    ex: WheelExerciseConfig,
    targetSlotIdx?: number
  ) => {
    const group = wheelGroups.find((g) => g.id === groupId);
    if (!group) return;

    const allowedGroups = ex.groups || [];
    if (allowedGroups.length > 0 && !allowedGroups.includes(group.id)) {
      const allowedNames = allowedGroups
        .map((gid) => {
          const matchedG = wheelGroups.find((wg) => wg.id === gid) || findDefaultGroup(gid);
          return matchedG ? getLocalizedGroupName(matchedG, lang) : gid;
        })
        .join(', ');
      pushToast(
        t('err_group_mismatch', '"{{exercise}}" belongs to {{allowed}} and cannot be placed into "{{target}}".', {
          exercise: getLocalizedExerciseName(ex, lang),
          allowed: allowedNames,
          target: getLocalizedGroupName(group, lang),
        })
      );
      return;
    }

    const alreadyInGroup = group.exercises.some(
      (item) => item.id === ex.id || item.name.toLowerCase() === ex.name.toLowerCase()
    );
    if (alreadyInGroup) {
      pushToast(
        t('err_duplicate_exercise_slot', '"{{name}}" is already placed in this group wheel.', {
          name: getLocalizedExerciseName(ex, lang),
        })
      );
      return;
    }

    const canSwapTarget =
      typeof targetSlotIdx === 'number' &&
      targetSlotIdx >= 0 &&
      targetSlotIdx < group.exercises.length &&
      group.exercises.length >= MAX_WHEEL_SLOTS;

    if (group.exercises.length >= MAX_WHEEL_SLOTS && !canSwapTarget) {
      pushToast(
        t(
          'err_wheel_full',
          'Wheel is limited to 7 exercises per group. Remove one first to swap.'
        )
      );
      return;
    }

    setWheelGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const copy = [...g.exercises];
        if (
          typeof targetSlotIdx === 'number' &&
          targetSlotIdx >= 0 &&
          targetSlotIdx < copy.length &&
          copy.length >= MAX_WHEEL_SLOTS
        ) {
          copy[targetSlotIdx] = { ...ex };
          return { ...g, exercises: copy };
        }
        const insertAt =
          typeof targetSlotIdx === 'number'
            ? Math.min(Math.max(0, targetSlotIdx), copy.length)
            : copy.length;
        copy.splice(insertAt, 0, { ...ex });
        return { ...g, exercises: copy.slice(0, MAX_WHEEL_SLOTS) };
      })
    );
    markDirty();
  };

  const handleReorderSlot = (groupId: string, fromIdx: number, toIdx: number) => {
    const group = wheelGroups.find((g) => g.id === groupId);
    if (!group) return;
    if (fromIdx < 0 || fromIdx >= group.exercises.length || toIdx < 0 || toIdx >= MAX_WHEEL_SLOTS) {
      return;
    }

    setWheelGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const copy = [...g.exercises];
        if (toIdx < copy.length) {
          if (fromIdx === toIdx) return g;
          [copy[fromIdx], copy[toIdx]] = [copy[toIdx], copy[fromIdx]];
        } else {
          const boundedTo = copy.length - 1;
          if (fromIdx === boundedTo) return g;
          const [moved] = copy.splice(fromIdx, 1);
          copy.splice(boundedTo, 0, moved);
        }
        return { ...g, exercises: copy };
      })
    );
    markDirty();
  };

  const handleRemoveFromSlot = (groupId: string, exId: string) => {
    setWheelGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, exercises: g.exercises.filter((e) => e.id !== exId) }
          : g
      )
    );
    markDirty();
  };

  // ── Inventory Catalog Operations ────────────────────────────
  const handleAddInventoryExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = validateNameOrToast(newInvExName);
    if (!clean) return;

    if (newInvExGroups.length === 0) {
      pushToast(t('assign_groups_label', 'Select at least one muscle group.'));
      return;
    }

    const dup = catalog.some((item) => item.name.toLowerCase() === clean.toLowerCase());
    if (dup) {
      pushToast(
        t('err_duplicate_exercise_catalog', 'Exercise "{{name}}" already exists in the inventory.', {
          name: clean,
        })
      );
      return;
    }

    const defEx = findDefaultExercise(clean);
    let created: WheelExerciseConfig;
    if (defEx) {
      created = {
        ...defEx,
        groups: Array.from(new Set([...(defEx.groups || []), ...newInvExGroups])),
      };
    } else {
      const media = inferExerciseMedia(clean, 'dumbbell');
      created = {
        id: `custom_${clean.toLowerCase().replace(/[^a-z]+/g, '_')}_${Date.now().toString(36)}`,
        name: clean,
        groups: [...newInvExGroups],
        icon: media.icon,
        ...(media.imageUrl ? { imageUrl: media.imageUrl } : {}),
      };
    }

    setCatalog((prev) => [created, ...prev]);
    setNewInvExName('');
    markDirty();
  };

  const handleDeleteInventoryExercise = (exId: string) => {
    setCatalog((prev) => prev.filter((item) => item.id !== exId));
    // Also vacate from any wheel slot using it
    setWheelGroups((prev) =>
      prev.map((g) => ({
        ...g,
        exercises: g.exercises.filter((item) => item.id !== exId),
      }))
    );
    markDirty();
  };

  const toggleNewInvGroup = (gid: string) => {
    setNewInvExGroups((prev) =>
      prev.includes(gid) ? (prev.length > 1 ? prev.filter((id) => id !== gid) : prev) : [...prev, gid]
    );
  };

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return catalog.filter((ex) => {
      if (invFilterMode === 'compatible' && selectedGroup) {
        if (!(ex.groups || []).includes(selectedGroup.id)) return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        (ex.nameRu && ex.nameRu.toLowerCase().includes(q))
      );
    });
  }, [catalog, invFilterMode, selectedGroup, invSearch]);

  const handleResetDefaults = () => {
    const defGroups = resolveEditableGroups(null, null);
    setWheelGroups(defGroups);
    setCatalog(resolveExerciseCatalog(null, defGroups));
    setSelectedGroupId(defGroups[0]?.id || 'chest');
    markDirty();
  };

  // ── Handles Tab Operations ──────────────────────────────────
  const handleAddHandle = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = validateNameOrToast(newHandleName);
    if (!clean) return;

    if (handles.some((h) => h.name.toLowerCase() === clean.toLowerCase())) {
      pushToast(t('err_duplicate_handle', 'Handle "{{name}}" already exists.', { name: clean }));
      return;
    }

    const newHandle: HandleOption = {
      id: `handle_${clean.toLowerCase().replace(/[^a-z]+/g, '_')}_${Date.now().toString(36)}`,
      name: clean,
      imageUrl: inferHandleImage(clean),
    };
    setHandles((prev) => [...prev, newHandle]);
    setNewHandleName('');
    markDirty();
  };

  const handleDeleteHandle = (id: string) => {
    setHandles((prev) => prev.filter((h) => h.id !== id));
    markDirty();
  };

  // ── Schedule Tab Operations ─────────────────────────────────
  const toggleDay = (dayFull: string) => {
    setDaysPlan((prev) =>
      prev.includes(dayFull) ? prev.filter((d) => d !== dayFull) : [...prev, dayFull]
    );
    markDirty();
  };

  const applySplitPreset = (preset: (typeof SPLIT_PRESETS)[number]) => {
    setTrainingSystem(isRu ? preset.labelRu : preset.labelEn);
    setDaysPlan(preset.days);
    setWorkoutNames((prev) => Array.from(new Set([...preset.types, ...prev])));
    markDirty();
  };

  const handleAddWorkoutType = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newWorkoutType.trim();
    if (!clean) return;
    if (!workoutNames.includes(clean)) {
      setWorkoutNames([...workoutNames, clean]);
      markDirty();
    }
    setNewWorkoutType('');
  };

  const handleAddSupp = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSupp.trim();
    if (!clean) return;
    if (!supplements.includes(clean)) {
      setSupplements([...supplements, clean]);
      markDirty();
    }
    setNewSupp('');
  };

  // ── Save Everything ─────────────────────────────────────────
  const handleSave = async () => {
    if (!currentUser?.uid) return;
    setIsSaving(true);
    setSaveSuccessMsg('');
    try {
      const sanitizedGroups = wheelGroups.map(stripUndefinedGroup);
      const sanitizedCatalog = catalog.map(stripUndefinedExercise);
      const sanitizedHandles = handles.map((h) => ({
        id: h.id,
        name: h.name,
        ...(h.nameRu ? { nameRu: h.nameRu } : {}),
        ...(h.imageUrl ? { imageUrl: h.imageUrl } : {}),
      }));
      const syncedExerciseNames = Array.from(
        new Set(sanitizedCatalog.map((ex) => getLocalizedExerciseName(ex, lang)))
      );

      const updates = {
        wheelGroups: sanitizedGroups,
        exerciseCatalog: sanitizedCatalog,
        handles: sanitizedHandles,
        enableHandleStep,
        daysPlan,
        trainingSystem: trainingSystem.trim(),
        workoutNames,
        supplements,
        exerciseNames: syncedExerciseNames,
      };

      await updateUserProfile(currentUser.uid, updates);
      updateCurrentUserProfile(updates);
      setDirty(false);
      setSaveSuccessMsg(t('training_saved', 'Training & wheel settings saved!'));
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch (err) {
      console.error('Failed to save training customizer:', err);
      pushToast(t('save_error', 'Failed to save changes.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="tc-card card glass">
      {/* Header */}
      <div className="tc-header">
        <div>
          <h3 className="tc-title">
            <Sparkles size={19} color="var(--color-primary)" />
            {t('training_studio_title', 'Training & Quick Wheel Studio')}
          </h3>
          <p className="tc-subtitle">
            {t(
              'training_studio_desc',
              'Drag exercises from your inventory into up to 7 wheel slots per muscle group, customize your split, and manage grips.'
            )}
          </p>
        </div>

        <button
          type="button"
          className={`btn-primary tc-save-btn ${dirty ? 'is-dirty' : ''}`}
          onClick={handleSave}
          disabled={isSaving}
        >
          <Check size={16} />
          {isSaving ? t('saving', 'Saving...') : t('save_changes', 'Save Changes')}
        </button>
      </div>

      {/* Tabs */}
      <div className="tc-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'wheel'}
          className={`tc-tab ${activeTab === 'wheel' ? 'active' : ''}`}
          onClick={() => setActiveTab('wheel')}
        >
          <Disc size={15} />
          <span>{t('tab_wheel', 'Wheel')} & {t('tab_exercises', 'Exercises')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'schedule'}
          className={`tc-tab ${activeTab === 'schedule' ? 'active' : ''}`}
          onClick={() => setActiveTab('schedule')}
        >
          <Calendar size={15} />
          <span>{t('tab_schedule', 'Days & Split')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'handles'}
          className={`tc-tab ${activeTab === 'handles' ? 'active' : ''}`}
          onClick={() => setActiveTab('handles')}
        >
          <GripHorizontal size={15} />
          <span>{t('tab_handles', 'Handles & Grips')}</span>
        </button>
      </div>

      {saveSuccessMsg && <div className="tc-feedback success">{saveSuccessMsg}</div>}

      {/* Animated Tab Panel */}
      <div key={activeTab} className="tc-tab-panel">
        {/* TAB 1: WHEEL GROUPS + 7 SLOTS + EXERCISE INVENTORY */}
        {activeTab === 'wheel' && (
          <div className="tc-wheel-workspace">
            {/* Group Selector & Reorder Strip */}
            <div className="tc-groups-bar">
              <div className="tc-col-head">
                <span className="tc-col-title">
                  <Layers size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                  {t('muscle_groups_blocks', 'Muscle Groups')} ({Math.min(wheelGroups.length, MAX_WHEEL_GROUPS)}/{MAX_WHEEL_GROUPS})
                </span>
                <button
                  type="button"
                  className="tc-reset-link"
                  onClick={handleResetDefaults}
                  title={t('reset_defaults', 'Reset to defaults')}
                >
                  <RotateCcw size={13} /> {t('reset_short', 'Reset')}
                </button>
              </div>

              <div className="tc-group-pills-row">
                {wheelGroups.map((group, gIdx) => {
                  const isActive = selectedGroup?.id === group.id;
                  const isOffWheel = gIdx >= MAX_WHEEL_GROUPS;
                  return (
                    <div
                      key={group.id}
                      data-tc-group-idx={gIdx}
                      draggable
                      onDragStart={(e) => {
                        if (pointerDragRef.current) {
                          e.preventDefault();
                          return;
                        }
                        dragPayloadRef.current = { source: 'group', fromIndex: gIdx };
                      }}
                      onDragOver={(e) => {
                        if (dragPayloadRef.current?.source === 'group') {
                          e.preventDefault();
                          setDragOverGroupIdx(gIdx);
                        }
                      }}
                      onDragLeave={() => setDragOverGroupIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverGroupIdx(null);
                        if (dragPayloadRef.current?.source === 'group') {
                          handleMoveGroup(dragPayloadRef.current.fromIndex, gIdx);
                        }
                        dragPayloadRef.current = null;
                      }}
                      className={`tc-group-chip ${isActive ? 'active' : ''} ${
                        isOffWheel ? 'is-off-wheel' : ''
                      } ${dragOverGroupIdx === gIdx ? 'drag-over' : ''}`}
                      style={{
                        ['--grp-color' as string]: group.color,
                      }}
                      onClick={() => setSelectedGroupId(group.id)}
                    >
                      <span
                        className="tc-group-drag-grip tc-touch-grip"
                        title={t('drag_to_reorder', 'Drag')}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const payload: DragPayload = { source: 'group', fromIndex: gIdx };
                          pointerDragRef.current = payload;
                          setPointerDrag({
                            payload,
                            label: getLocalizedGroupName(group, lang),
                            imageUrl: group.imageUrl,
                            x: e.clientX,
                            y: e.clientY,
                          });
                        }}
                      >
                        <GripVertical size={15} />
                      </span>
                      <WheelThumb
                        src={group.imageUrl}
                        fallbackIcon={group.icon}
                        alt={group.name}
                        size={30}
                      />
                      <span className="tc-group-chip-name">
                        {getLocalizedGroupName(group, lang)}
                      </span>
                      <span className="tc-group-slot-count">
                        {group.exercises.length}/{MAX_WHEEL_SLOTS}
                      </span>
                      <button
                        type="button"
                        className="tc-group-del-btn"
                        title={t('delete', 'Delete')}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteGroup(group.id);
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <form className="tc-inline-add tc-add-group-form" onSubmit={handleAddGroup}>
                <input
                  type="text"
                  className="input-field minimal tc-inline-input"
                  placeholder={t('new_wheel_group_placeholder', 'New group (English only, e.g. Mobility)...')}
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-primary tc-inline-btn"
                  disabled={!newGroupName.trim()}
                >
                  <Plus size={15} /> {t('create_block', 'Create')}
                </button>
              </form>
            </div>

            {/* Dual Column: Left = Fixed 7 Wheel Slots, Right = Exercise Inventory */}
            <div className="tc-wheel-studio">
              {/* LEFT: FIXED 7 SLOTS FOR SELECTED GROUP */}
              <div className="tc-slots-col">
                <div className="tc-col-head">
                  <span className="tc-col-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    {selectedGroup && (
                      <WheelThumb
                        src={selectedGroup.imageUrl}
                        fallbackIcon={selectedGroup.icon}
                        alt={selectedGroup.name}
                        size={34}
                      />
                    )}
                    <span>
                      {selectedGroup ? getLocalizedGroupName(selectedGroup, lang) : ''} ·{' '}
                      {t('wheel_slots_title', 'Wheel Slots')}
                    </span>
                  </span>
                </div>

                <div className="tc-slots-list">
                  {Array.from({ length: MAX_WHEEL_SLOTS }, (_, slotIdx) => {
                    const ex = selectedGroup?.exercises[slotIdx] || null;
                    const isOver = dragOverSlot === slotIdx;

                    return (
                      <div
                        key={`slot-${selectedGroup?.id}-${slotIdx}`}
                        data-tc-slot-idx={slotIdx}
                        className={`tc-slot-box ${ex ? 'filled' : 'empty'} ${
                          isSelectedOffWheel ? 'is-off-wheel' : ''
                        } ${isOver ? 'drag-over' : ''}`}
                        draggable={Boolean(ex)}
                        onDragStart={(e) => {
                          if (pointerDragRef.current) {
                            e.preventDefault();
                            return;
                          }
                          if (ex && selectedGroup) {
                            dragPayloadRef.current = {
                              source: 'slot',
                              groupId: selectedGroup.id,
                              fromIndex: slotIdx,
                            };
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverSlot(slotIdx);
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          const payload = dragPayloadRef.current;
                          dragPayloadRef.current = null;
                          if (!payload || !selectedGroup) return;

                          if (payload.source === 'slot' && payload.groupId === selectedGroup.id) {
                            handleReorderSlot(selectedGroup.id, payload.fromIndex, slotIdx);
                          } else if (payload.source === 'inventory') {
                            const invEx = catalog.find((c) => c.id === payload.exerciseId);
                            if (invEx) {
                              placeExerciseInGroup(selectedGroup.id, invEx, slotIdx);
                            }
                          }
                        }}
                      >
                        <span className="tc-slot-num">{slotIdx + 1}</span>
                        {ex ? (
                          <>
                            <span
                              className="tc-drag-grip tc-touch-grip"
                              title={t('drag_to_reorder', 'Drag')}
                              onPointerDown={(e) => {
                                if (!selectedGroup) return;
                                e.preventDefault();
                                e.stopPropagation();
                                const payload: DragPayload = {
                                  source: 'slot',
                                  groupId: selectedGroup.id,
                                  fromIndex: slotIdx,
                                };
                                pointerDragRef.current = payload;
                                setPointerDrag({
                                  payload,
                                  label: getLocalizedExerciseName(ex, lang),
                                  imageUrl: ex.imageUrl,
                                  x: e.clientX,
                                  y: e.clientY,
                                });
                              }}
                            >
                              <GripVertical size={18} />
                            </span>
                            <WheelThumb
                              src={ex.imageUrl}
                              fallbackIcon={ex.icon}
                              alt={ex.name}
                              size={50}
                            />
                            <div className="tc-slot-info">
                              <span className="tc-slot-name">
                                {getLocalizedExerciseName(ex, lang)}
                              </span>
                              {(ex.groups || []).length > 1 && (
                                <span className="tc-hybrid-pill">
                                  {t('hybrid_badge', 'Hybrid')}
                                </span>
                              )}
                            </div>
                            <div className="tc-slot-actions">
                              <button
                                type="button"
                                className="tc-slot-btn danger"
                                title={t('delete', 'Remove from slot')}
                                onClick={() =>
                                  selectedGroup && handleRemoveFromSlot(selectedGroup.id, ex.id)
                                }
                              >
                                <X size={15} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="tc-empty-slot-label">
                            {t('empty_slot_hint', 'Empty slot — drag an exercise here')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: EXERCISE INVENTORY (>7 PER GROUP, COMPATIBILITY & HYBRID TAGS) */}
              <div className="tc-inventory-col">
                <div className="tc-col-head">
                  <span className="tc-col-title">
                    <Dumbbell size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />
                    {t('exercise_inventory_title', 'Exercise Inventory')} ({filteredInventory.length})
                  </span>
                  <div className="tc-filter-toggle">
                    <button
                      type="button"
                      className={`tc-filter-pill ${invFilterMode === 'compatible' ? 'active' : ''}`}
                      onClick={() => setInvFilterMode('compatible')}
                    >
                      {selectedGroup ? getLocalizedGroupName(selectedGroup, lang) : ''}
                    </button>
                    <button
                      type="button"
                      className={`tc-filter-pill ${invFilterMode === 'all' ? 'active' : ''}`}
                      onClick={() => setInvFilterMode('all')}
                    >
                      {t('show_all_exercises', 'All')}
                    </button>
                  </div>
                </div>

                <div className="tc-search-wrap">
                  <Search size={14} color="var(--color-text-tertiary)" />
                  <input
                    type="text"
                    className="tc-search-input"
                    placeholder={t('search_name', 'Search exercises...')}
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                  />
                </div>

                <div className="tc-inventory-list">
                  {filteredInventory.map((ex) => {
                    const isPlaced = Boolean(
                      selectedGroup?.exercises.some(
                        (s) => s.id === ex.id || s.name.toLowerCase() === ex.name.toLowerCase()
                      )
                    );
                    const allowed = ex.groups || [];
                    const isHybrid = allowed.length > 1;
                    const isCompatible = selectedGroup ? allowed.includes(selectedGroup.id) : true;

                    return (
                      <div
                        key={ex.id}
                        draggable
                        onDragStart={(e) => {
                          if (pointerDragRef.current) {
                            e.preventDefault();
                            return;
                          }
                          dragPayloadRef.current = { source: 'inventory', exerciseId: ex.id };
                        }}
                        className={`tc-inv-card ${isPlaced ? 'placed' : ''} ${
                          !isCompatible ? 'incompatible' : ''
                        }`}
                      >
                        <span
                          className="tc-drag-grip tc-touch-grip"
                          title={t('drag_to_reorder', 'Drag')}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const payload: DragPayload = { source: 'inventory', exerciseId: ex.id };
                            pointerDragRef.current = payload;
                            setPointerDrag({
                              payload,
                              label: getLocalizedExerciseName(ex, lang),
                              imageUrl: ex.imageUrl,
                              x: e.clientX,
                              y: e.clientY,
                            });
                          }}
                        >
                          <GripVertical size={18} />
                        </span>
                        <WheelThumb
                          src={ex.imageUrl}
                          fallbackIcon={ex.icon}
                          alt={ex.name}
                          size={48}
                        />
                        <div className="tc-inv-info">
                          <div className="tc-inv-name-row">
                            <span className="tc-inv-name">
                              {getLocalizedExerciseName(ex, lang)}
                            </span>
                          </div>
                          <div className="tc-inv-badges">
                            {allowed.map((gid) => {
                              const gObj = wheelGroups.find((g) => g.id === gid) || findDefaultGroup(gid);
                              return (
                                <span
                                  key={gid}
                                  className="tc-inv-grp-tag"
                                  style={{
                                    borderColor: gObj?.color || 'var(--color-border)',
                                    color: gObj?.color || 'var(--color-text-secondary)',
                                  }}
                                >
                                  {gObj ? getLocalizedGroupName(gObj, lang) : gid}
                                </span>
                              );
                            })}
                            {isHybrid && (
                              <span className="tc-hybrid-pill">{t('hybrid_badge', 'Hybrid')}</span>
                            )}
                          </div>
                        </div>

                        <div className="tc-inv-actions">
                          <button
                            type="button"
                            className={`tc-inv-add-btn ${isPlaced ? 'done' : ''}`}
                            title={t('add_exercise', 'Add to Wheel')}
                            onClick={() =>
                              selectedGroup && placeExerciseInGroup(selectedGroup.id, ex)
                            }
                          >
                            {isPlaced ? <Check size={14} /> : <Plus size={14} />}
                          </button>
                          <button
                            type="button"
                            className="tc-slot-btn danger"
                            title={t('delete', 'Delete')}
                            onClick={() => handleDeleteInventoryExercise(ex.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add New Exercise to Inventory */}
                <form className="tc-create-ex-form" onSubmit={handleAddInventoryExercise}>
                  <div className="tc-col-title" style={{ fontSize: '0.8rem' }}>
                    {t('create_custom_exercise', 'Add Exercise to Inventory')}
                  </div>
                  <div className="tc-inline-add">
                    <input
                      type="text"
                      className="input-field minimal tc-inline-input"
                      placeholder={t('new_exercise', 'English name (letters, spaces, -)...')}
                      value={newInvExName}
                      onChange={(e) => setNewInvExName(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="btn-primary tc-inline-btn"
                      disabled={!newInvExName.trim()}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <div className="tc-group-assign-row">
                    <span className="tc-hint" style={{ margin: 0 }}>
                      {t('assign_groups_label', 'Allowed muscle groups:')}
                    </span>
                    <div className="tc-preset-pills">
                      {wheelGroups.map((g) => {
                        const active = newInvExGroups.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            className={`tc-preset-pill mini ${active ? 'active' : ''}`}
                            onClick={() => toggleNewInvGroup(g.id)}
                          >
                            {getLocalizedGroupName(g, lang)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRAINING SYSTEM & DAYS */}
        {activeTab === 'schedule' && (
          <div className="tc-schedule-pane">
            <div className="tc-block">
              <label className="tc-block-label">
                {t('training_system_label', 'Training System / Split')}
              </label>
              <div className="tc-preset-pills">
                {SPLIT_PRESETS.map((preset) => {
                  const label = isRu ? preset.labelRu : preset.labelEn;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`tc-preset-pill ${trainingSystem === label ? 'active' : ''}`}
                      onClick={() => applySplitPreset(preset)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                className="input-field minimal"
                style={{ marginTop: '0.55rem' }}
                placeholder={t('training_system_placeholder', 'E.g. Push / Pull / Legs or 3x per week...')}
                value={trainingSystem}
                onChange={(e) => {
                  setTrainingSystem(e.target.value);
                  markDirty();
                }}
              />
            </div>

            <div className="tc-block">
              <label className="tc-block-label">
                {t('planned_training_days', 'Training Days (used for Plan Streak)')}
              </label>
              <div className="tc-days-grid">
                {WEEKDAYS.map((day) => {
                  const active = daysPlan.includes(day.full);
                  return (
                    <button
                      key={day.full}
                      type="button"
                      className={`tc-day-pill ${active ? 'active' : ''}`}
                      onClick={() => toggleDay(day.full)}
                    >
                      {t(day.shortKey, isRu ? day.fallbackRu : day.fallbackEn)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="tc-split-two">
              <div className="tc-block">
                <label className="tc-block-label">{t('workout_names_label', 'Workout Types')}</label>
                <div className="tc-chips-wrap">
                  {workoutNames.map((name) => (
                    <span key={name} className="tc-chip">
                      {name}
                      <button
                        type="button"
                        onClick={() => {
                          setWorkoutNames(workoutNames.filter((n) => n !== name));
                          markDirty();
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <form className="tc-inline-add" onSubmit={handleAddWorkoutType}>
                  <input
                    type="text"
                    className="input-field minimal tc-inline-input"
                    placeholder={t('new_workout_name_placeholder', 'Add workout type...')}
                    value={newWorkoutType}
                    onChange={(e) => setNewWorkoutType(e.target.value)}
                  />
                  <button type="submit" className="btn-primary tc-inline-btn" disabled={!newWorkoutType.trim()}>
                    <Plus size={15} />
                  </button>
                </form>
              </div>

              <div className="tc-block">
                <label className="tc-block-label">{t('supplements_label', 'Supplements')}</label>
                <div className="tc-chips-wrap">
                  {supplements.map((supp) => (
                    <span key={supp} className="tc-chip">
                      {supp}
                      <button
                        type="button"
                        onClick={() => {
                          setSupplements(supplements.filter((s) => s !== supp));
                          markDirty();
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <form className="tc-inline-add" onSubmit={handleAddSupp}>
                  <input
                    type="text"
                    className="input-field minimal tc-inline-input"
                    placeholder={t('new_supplement_placeholder', 'Add supplement...')}
                    value={newSupp}
                    onChange={(e) => setNewSupp(e.target.value)}
                  />
                  <button type="submit" className="btn-primary tc-inline-btn" disabled={!newSupp.trim()}>
                    <Plus size={15} />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: HANDLES & GRIPS */}
        {activeTab === 'handles' && (
          <div className="tc-handles-pane">
            <div className="tc-toggle-row">
              <div>
                <div className="tc-block-label">{t('enable_handle_step', 'Ask for handle / grip in Quick Wheel')}</div>
                <p className="tc-hint" style={{ margin: '0.2rem 0 0' }}>
                  {t(
                    'enable_handle_step_desc',
                    'Adds a quick grip selection step after picking an exercise.'
                  )}
                </p>
              </div>
              <label className="tc-switch">
                <input
                  type="checkbox"
                  checked={enableHandleStep}
                  onChange={(e) => {
                    setEnableHandleStep(e.target.checked);
                    markDirty();
                  }}
                />
                <span className="tc-slider" />
              </label>
            </div>

            <div className="tc-block">
              <div className="tc-col-head">
                <span className="tc-block-label">{t('handles_title', 'Handles & Attachments')}</span>
              </div>
              <p className="tc-hint" style={{ margin: 0 }}>
                {t(
                  'handles_desc',
                  'Customize the cable & bar attachments you use and choose whether the quick wheel asks for a grip.'
                )}
              </p>

              <div className="tc-handles-list">
                {handles.map((h) => (
                  <div key={h.id} className="tc-handle-row">
                    <WheelThumb
                      src={h.imageUrl}
                      fallbackIcon="repeat"
                      alt={h.name}
                      size={48}
                    />
                    <div className="tc-inv-info">
                      <div className="tc-inv-name-row">
                        <span className="tc-inv-name">
                          {getLocalizedExerciseName({ name: h.name, nameRu: h.nameRu }, lang)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tc-slot-btn danger"
                      title={t('delete', 'Delete')}
                      onClick={() => handleDeleteHandle(h.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <form className="tc-inline-add" onSubmit={handleAddHandle} style={{ marginTop: '0.65rem', maxWidth: '420px' }}>
                <input
                  type="text"
                  className="input-field minimal tc-inline-input"
                  placeholder={t('add_handle_placeholder', 'New handle (e.g. Wide Bar, Rope)...')}
                  value={newHandleName}
                  onChange={(e) => setNewHandleName(e.target.value)}
                />
                <button type="submit" className="btn-primary tc-inline-btn" disabled={!newHandleName.trim()}>
                  <Plus size={15} /> {t('add_handle_btn', 'Add Handle')}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Companion App Switcher (Shared Firebase Auth / Sync) */}
      <div className="tc-companion-row">
        <div className="tc-companion-info">
          <div className="tc-companion-title">
            {isRu ? 'Looksmax (Уход и внешность)' : 'Looksmax (Self-Care & Routine)'}
          </div>
          <p className="tc-companion-sub">
            {isRu
              ? 'Быстрый переход к трекеру ухода и привычек с общим аккаунтом.'
              : 'Quick access to your self-care & habits tracker sharing this account.'}
          </p>
        </div>
        <a
          href={LOOKSMAX_APP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="tc-companion-link"
        >
          <span>{isRu ? 'Открыть Looksmax' : 'Open Looksmax'}</span>
          <ExternalLink size={15} strokeWidth={1.75} aria-hidden="true" />
        </a>
      </div>

      {/* Touch/Pointer Drag Floating Preview */}
      {pointerDrag && (
        <div
          className="tc-drag-ghost"
          style={{
            left: pointerDrag.x,
            top: pointerDrag.y,
          }}
        >
          <WheelThumb
            src={pointerDrag.imageUrl}
            fallbackIcon="dumbbell"
            alt={pointerDrag.label}
            size={34}
          />
          <span>{pointerDrag.label}</span>
        </div>
      )}

      {/* Explanatory Validation Toast Stack (20s auto-dismiss + close button) */}
      {toasts.length > 0 && (
        <div className="tc-toast-stack" role="region" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className="tc-error-toast" role="alert">
              <AlertCircle size={17} color="#ef4444" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span className="tc-error-toast-msg">{toast.message}</span>
              <button
                type="button"
                className="tc-error-toast-close"
                onClick={() => dismissToast(toast.id)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
