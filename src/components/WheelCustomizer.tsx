import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GripVertical,
  Plus,
  Trash2,
  RotateCcw,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Disc,
} from 'lucide-react';
import {
  WheelGroupConfig,
  WheelIconId,
  WHEEL_ICON_OPTIONS,
  cloneDefaultWheelGroups,
  getWheelOptionLabel,
  renderWheelIcon,
  resolveWheelGroups,
} from '../utils/wheelConfig';
import { updateUserProfile } from '../firebase/db';
import { useAuth } from '../contexts/AuthContext';
import './WheelCustomizer.css';

const reorderList = <T,>(list: T[], fromIdx: number, toIdx: number): T[] => {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
};

export const WheelCustomizer: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { currentUser, updateCurrentUserProfile } = useAuth();
  const isRu = i18n.language === 'ru';

  const [groups, setGroups] = useState<WheelGroupConfig[]>(() =>
    resolveWheelGroups(currentUser?.wheelGroups)
  );
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [iconPickerTarget, setIconPickerTarget] = useState<
    | { kind: 'group'; groupId: string }
    | { kind: 'exercise'; groupId: string; exId: string }
    | { kind: 'newGroup' }
    | null
  >(null);

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupIcon, setNewGroupIcon] = useState<WheelIconId>('dumbbell');
  const [newExerciseInputs, setNewExerciseInputs] = useState<Record<string, string>>({});

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Live pointer drag state for groups & exercises (works on mouse & touch)
  const dragGroupIdxRef = useRef<number | null>(null);
  const [draggingGroupId, setDraggingGroupId] = useState<string | null>(null);

  const dragExRef = useRef<{ groupId: string; idx: number } | null>(null);
  const [draggingExKey, setDraggingExKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirty) {
      setGroups(resolveWheelGroups(currentUser?.wheelGroups));
    }
  }, [currentUser?.wheelGroups, isDirty]);

  const markUpdated = (updater: (prev: WheelGroupConfig[]) => WheelGroupConfig[]) => {
    setGroups((prev) => updater(prev));
    setIsDirty(true);
    setFeedback(null);
  };

  // --- Group pointer drag handlers ---
  const handleGroupPointerDown = (idx: number, groupId: string, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    dragGroupIdxRef.current = idx;
    setDraggingGroupId(groupId);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  };

  const handleGroupPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const activeIdx = dragGroupIdxRef.current;
    if (activeIdx === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const targetCard = el?.closest('[data-wc-group-index]') as HTMLElement | null;
    if (!targetCard) return;
    const targetIdx = Number(targetCard.dataset.wcGroupIndex);
    if (!Number.isNaN(targetIdx) && targetIdx !== activeIdx) {
      dragGroupIdxRef.current = targetIdx;
      markUpdated((prev) => reorderList(prev, activeIdx, targetIdx));
    }
  };

  const handleGroupPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragGroupIdxRef.current = null;
    setDraggingGroupId(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  // --- Exercise pointer drag handlers ---
  const handleExPointerDown = (
    groupId: string,
    idx: number,
    exId: string,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    dragExRef.current = { groupId, idx };
    setDraggingExKey(`${groupId}:${exId}`);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleExPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const active = dragExRef.current;
    if (!active) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const targetRow = el?.closest('[data-wc-ex-index]') as HTMLElement | null;
    if (!targetRow || targetRow.dataset.wcExGroup !== active.groupId) return;
    const targetIdx = Number(targetRow.dataset.wcExIndex);
    if (!Number.isNaN(targetIdx) && targetIdx !== active.idx) {
      const prevIdx = active.idx;
      dragExRef.current = { groupId: active.groupId, idx: targetIdx };
      markUpdated((prev) =>
        prev.map((g) =>
          g.id === active.groupId
            ? { ...g, exercises: reorderList(g.exercises, prevIdx, targetIdx) }
            : g
        )
      );
    }
  };

  const handleExPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragExRef.current = null;
    setDraggingExKey(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  // --- CRUD actions ---
  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    const id = `custom_grp_${Date.now().toString(36)}`;
    const newGroup: WheelGroupConfig = {
      id,
      label: trimmed,
      icon: newGroupIcon,
      exercises: [],
    };
    markUpdated((prev) => [...prev, newGroup]);
    setNewGroupName('');
    setNewGroupIcon('dumbbell');
    setExpandedGroupId(id);
  };

  const handleDeleteGroup = (groupId: string) => {
    if (groups.length <= 1) return;
    markUpdated((prev) => prev.filter((g) => g.id !== groupId));
    if (expandedGroupId === groupId) setExpandedGroupId(null);
  };

  const handleRenameGroup = (groupId: string, val: string) => {
    markUpdated((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, label: val } : g))
    );
  };

  const handleMoveGroup = (idx: number, delta: -1 | 1) => {
    markUpdated((prev) => reorderList(prev, idx, idx + delta));
  };

  const handleAddExercise = (groupId: string) => {
    const raw = (newExerciseInputs[groupId] || '').trim();
    if (!raw) return;
    const exId = `custom_ex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    markUpdated((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              exercises: [
                ...g.exercises,
                { id: exId, label: raw, icon: 'dumbbell' },
              ],
            }
          : g
      )
    );
    setNewExerciseInputs((prev) => ({ ...prev, [groupId]: '' }));
  };

  const handleRenameExercise = (groupId: string, exId: string, val: string) => {
    markUpdated((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              exercises: g.exercises.map((ex) =>
                ex.id === exId ? { ...ex, label: val } : ex
              ),
            }
          : g
      )
    );
  };

  const handleDeleteExercise = (groupId: string, exId: string) => {
    markUpdated((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, exercises: g.exercises.filter((ex) => ex.id !== exId) }
          : g
      )
    );
  };

  const handleMoveExercise = (groupId: string, idx: number, delta: -1 | 1) => {
    markUpdated((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, exercises: reorderList(g.exercises, idx, idx + delta) }
          : g
      )
    );
  };

  const handleSelectIcon = (icon: WheelIconId) => {
    if (!iconPickerTarget) return;
    if (iconPickerTarget.kind === 'newGroup') {
      setNewGroupIcon(icon);
    } else if (iconPickerTarget.kind === 'group') {
      markUpdated((prev) =>
        prev.map((g) => (g.id === iconPickerTarget.groupId ? { ...g, icon } : g))
      );
    } else if (iconPickerTarget.kind === 'exercise') {
      markUpdated((prev) =>
        prev.map((g) =>
          g.id === iconPickerTarget.groupId
            ? {
                ...g,
                exercises: g.exercises.map((ex) =>
                  ex.id === iconPickerTarget.exId ? { ...ex, icon } : ex
                ),
              }
            : g
        )
      );
    }
    setIconPickerTarget(null);
  };

  const handleResetDefaults = () => {
    markUpdated(() => cloneDefaultWheelGroups());
    setExpandedGroupId(null);
  };

  const handleSave = async () => {
    if (!currentUser?.uid || isSaving) return;
    setIsSaving(true);
    setFeedback(null);
    const cleaned = groups
      .filter((g) => getWheelOptionLabel(g, isRu).trim() !== '')
      .map((g) => ({
        ...g,
        exercises: g.exercises.filter((ex) => getWheelOptionLabel(ex, isRu).trim() !== ''),
      }));
    const finalGroups = cleaned.length > 0 ? cleaned : cloneDefaultWheelGroups();

    try {
      await updateUserProfile(currentUser.uid, { wheelGroups: finalGroups });
      updateCurrentUserProfile({ wheelGroups: finalGroups });
      setGroups(finalGroups);
      setIsDirty(false);
      setFeedback({ type: 'success', text: t('wheel_saved', 'Кружок сохранён!') });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('Failed to save wheel config:', err);
      setFeedback({ type: 'error', text: t('profile_save_error', 'Не удалось сохранить изменения.') });
    } finally {
      setIsSaving(false);
    }
  };

  const totalExercises = groups.reduce((acc, g) => acc + g.exercises.length, 0);

  return (
    <div className="card glass wc-card">
      <div className="wc-header">
        <div>
          <h3 className="wc-title">
            <Disc size={20} color="var(--color-primary)" />
            {t('wheel_customization_title', 'Кастомизация кружка')}
          </h3>
          <p className="wc-subtitle">
            {t(
              'wheel_customization_desc',
              'Перетаскивайте блоки мышкой или пальцем за ⋮⋮, добавляйте свои группы и упражнения.'
            )}{' '}
            <span className="wc-count-pill">
              {groups.length} {t('wheel_groups_short', 'гр.')} · {totalExercises}{' '}
              {t('excs_short', 'упр.')}
            </span>
          </p>
        </div>

        <div className="wc-header-actions">
          <button
            type="button"
            className="btn-secondary minimal wc-reset-btn"
            onClick={handleResetDefaults}
            title={t('reset_defaults', 'Сбросить по умолчанию')}
          >
            <RotateCcw size={15} />
            {t('reset_short', 'Сброс')}
          </button>
          <button
            type="button"
            className={`btn-primary wc-save-btn ${isDirty ? 'is-dirty' : ''}`}
            onClick={handleSave}
            disabled={isSaving}
          >
            <Check size={16} />
            {isSaving ? '...' : t('save_wheel', 'Сохранить кружок')}
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`wc-feedback ${feedback.type}`}>{feedback.text}</div>
      )}

      {/* Icon Picker Popover Strip */}
      {iconPickerTarget && (
        <div className="wc-icon-picker-bar">
          <span className="wc-icon-picker-label">
            {t('pick_icon', 'Выберите иконку:')}
          </span>
          <div className="wc-icon-grid">
            {WHEEL_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="wc-icon-choice"
                title={isRu ? opt.labelRu : opt.labelEn}
                onClick={() => handleSelectIcon(opt.id)}
              >
                {renderWheelIcon(opt.id, 16)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="wc-icon-close"
            onClick={() => setIconPickerTarget(null)}
          >
            ×
          </button>
        </div>
      )}

      {/* Draggable Group Blocks */}
      <div className="wc-groups-list">
        {groups.map((group, idx) => {
          const isExpanded = expandedGroupId === group.id;
          const displayName = getWheelOptionLabel(group, isRu);
          const isDragging = draggingGroupId === group.id;

          return (
            <div
              key={group.id}
              data-wc-group-index={idx}
              className={`wc-group-block ${isDragging ? 'is-dragging' : ''} ${
                isExpanded ? 'is-expanded' : ''
              }`}
            >
              <div className="wc-group-row">
                <button
                  type="button"
                  className="wc-drag-handle"
                  title={t('drag_to_reorder', 'Перетащите для сортировки')}
                  onPointerDown={(e) => handleGroupPointerDown(idx, group.id, e)}
                  onPointerMove={handleGroupPointerMove}
                  onPointerUp={handleGroupPointerUp}
                  onPointerCancel={handleGroupPointerUp}
                >
                  <GripVertical size={17} />
                </button>

                <button
                  type="button"
                  className="wc-icon-btn"
                  title={t('change_icon', 'Сменить иконку')}
                  onClick={() =>
                    setIconPickerTarget({ kind: 'group', groupId: group.id })
                  }
                >
                  {renderWheelIcon(group.icon, 16)}
                </button>

                <input
                  type="text"
                  className="wc-name-input"
                  value={displayName}
                  placeholder={t('group_name_placeholder', 'Название группы...')}
                  onChange={(e) => handleRenameGroup(group.id, e.target.value)}
                />

                <div className="wc-move-arrows">
                  <button
                    type="button"
                    className="wc-mini-icon-btn"
                    disabled={idx === 0}
                    onClick={() => handleMoveGroup(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="wc-mini-icon-btn"
                    disabled={idx === groups.length - 1}
                    onClick={() => handleMoveGroup(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>

                <button
                  type="button"
                  className="wc-expand-btn"
                  onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                >
                  <span>
                    {group.exercises.length} {t('excs_short', 'упр.')}
                  </span>
                  {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                <button
                  type="button"
                  className="wc-delete-btn"
                  disabled={groups.length <= 1}
                  title={
                    groups.length <= 1
                      ? t('keep_one_group', 'Должна остаться хотя бы 1 группа')
                      : t('delete', 'Удалить')
                  }
                  onClick={() => handleDeleteGroup(group.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>

              {isExpanded && (
                <div className="wc-exercises-panel">
                  {group.exercises.length === 0 ? (
                    <div className="wc-empty-ex">
                      {t('no_exercises_in_group', 'Упражнений пока нет — добавьте ниже или вводите вручную.')}
                    </div>
                  ) : (
                    <div className="wc-exercises-list">
                      {group.exercises.map((ex, exIdx) => {
                        const exDisplay = getWheelOptionLabel(ex, isRu);
                        const isExDragging = draggingExKey === `${group.id}:${ex.id}`;
                        return (
                          <div
                            key={ex.id}
                            data-wc-ex-index={exIdx}
                            data-wc-ex-group={group.id}
                            className={`wc-ex-row ${isExDragging ? 'is-dragging' : ''}`}
                          >
                            <button
                              type="button"
                              className="wc-drag-handle small"
                              onPointerDown={(e) => handleExPointerDown(group.id, exIdx, ex.id, e)}
                              onPointerMove={handleExPointerMove}
                              onPointerUp={handleExPointerUp}
                              onPointerCancel={handleExPointerUp}
                            >
                              <GripVertical size={14} />
                            </button>

                            <button
                              type="button"
                              className="wc-icon-btn small"
                              onClick={() =>
                                setIconPickerTarget({
                                  kind: 'exercise',
                                  groupId: group.id,
                                  exId: ex.id,
                                })
                              }
                            >
                              {renderWheelIcon(ex.icon, 13)}
                            </button>

                            <input
                              type="text"
                              className="wc-ex-input"
                              value={exDisplay}
                              placeholder={t('exercise_name', 'Название упражнения...')}
                              onChange={(e) =>
                                handleRenameExercise(group.id, ex.id, e.target.value)
                              }
                            />

                            <div className="wc-move-arrows">
                              <button
                                type="button"
                                className="wc-mini-icon-btn"
                                disabled={exIdx === 0}
                                onClick={() => handleMoveExercise(group.id, exIdx, -1)}
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                className="wc-mini-icon-btn"
                                disabled={exIdx === group.exercises.length - 1}
                                onClick={() => handleMoveExercise(group.id, exIdx, 1)}
                              >
                                <ArrowDown size={12} />
                              </button>
                            </div>

                            <button
                              type="button"
                              className="wc-delete-btn small"
                              onClick={() => handleDeleteExercise(group.id, ex.id)}
                              title={t('delete', 'Удалить')}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="wc-add-ex-row">
                    <input
                      type="text"
                      className="input-field minimal wc-add-ex-input"
                      placeholder={t('add_wheel_exercise_placeholder', 'Новое упражнение в блок...')}
                      value={newExerciseInputs[group.id] || ''}
                      onChange={(e) =>
                        setNewExerciseInputs((prev) => ({
                          ...prev,
                          [group.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExercise(group.id);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-primary wc-add-ex-btn"
                      onClick={() => handleAddExercise(group.id)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Create New Group Block */}
      <form className="wc-add-group-form" onSubmit={handleAddGroup}>
        <button
          type="button"
          className="wc-icon-btn"
          title={t('change_icon', 'Сменить иконку')}
          onClick={() => setIconPickerTarget({ kind: 'newGroup' })}
        >
          {renderWheelIcon(newGroupIcon, 16)}
        </button>
        <input
          type="text"
          className="input-field wc-new-group-input"
          placeholder={t('new_wheel_group_placeholder', 'Новый блок кружка (например: Растяжка)...')}
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
        />
        <button type="submit" className="btn-primary wc-create-group-btn" disabled={!newGroupName.trim()}>
          <Plus size={16} />
          {t('create_block', 'Создать блок')}
        </button>
      </form>
    </div>
  );
};
