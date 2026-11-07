import {
  ACCEPTABLE_CONDITIONS,
  COLOR_SWATCH,
  PREFERRED_COLORS,
  PREFERRED_DYNASTIES,
  USUAL_SIZES,
} from '@/constants/profileArchive';
import { getScenes, type SceneItem } from '@/services/tag';
import {
  getProfile,
  updateProfile,
  type MeasurePayload,
  type ProfileData,
  type UserPreferences,
} from '@/services/user';
import { InputNumber, Spin, message } from 'antd';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useAuth } from 'shared';
import styles from './index.less';
import { hasMeasure } from './measure';
import {
  emptyPreferences,
  hasPreferences,
  loadPreferences,
  savePreferencesLocal,
  toggleInList,
  toggleSceneId,
} from './preferences';

const BODY_SHAPES = ['标准型', '梨型', '苹果型', '沙漏型', '纸片人'];

const FIELDS: {
  key: keyof Omit<MeasurePayload, 'bodyShape'>;
  label: string;
  unit: string;
  min: number;
  max: number;
}[] = [
  { key: 'height', label: '身高', unit: 'cm', min: 140, max: 200 },
  { key: 'weight', label: '体重', unit: 'kg', min: 30, max: 200 },
  { key: 'bust', label: '胸围', unit: 'cm', min: 50, max: 150 },
  { key: 'waist', label: '腰围', unit: 'cm', min: 50, max: 150 },
  { key: 'hip', label: '臀围', unit: 'cm', min: 50, max: 150 },
];

const emptyDraft = (): MeasurePayload => ({
  height: null,
  weight: null,
  bust: null,
  waist: null,
  hip: null,
  bodyShape: null,
});

function toDraft(profile?: ProfileData | null): MeasurePayload {
  const draft = emptyDraft();
  if (!profile) return draft;
  FIELDS.forEach(({ key }) => {
    const value = profile[key];
    draft[key] = typeof value === 'number' ? value : null;
  });
  draft.bodyShape = profile.bodyShape || null;
  return draft;
}

function mergePreferences(
  fromApi: UserPreferences | null | undefined,
  userId: string | number | undefined,
): UserPreferences {
  const local = userId != null ? loadPreferences(userId) : emptyPreferences();
  if (fromApi && hasPreferences(fromApi)) return fromApi;
  return local;
}

function ArchiveRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.archiveRow}>
      <span className={styles.archiveKey}>{label}</span>
      <div className={styles.archiveVal}>{children}</div>
    </div>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`${styles.choice} ${active ? styles.choiceOn : ''}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export { hasMeasure } from './measure';

export default function MeasurePanel() {
  const { refreshUser, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<MeasurePayload>(emptyDraft);
  const [prefs, setPrefs] = useState<UserPreferences>(emptyPreferences);
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [updateTime, setUpdateTime] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | number | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getProfile(), getScenes()])
      .then(([profileRes, sceneRes]) => {
        if (!alive) return;
        if (profileRes?.success === false) {
          message.error(profileRes.errorMsg || '量体档案加载失败');
        } else {
          const data = profileRes?.data;
          setDraft(toDraft(data));
          setUpdateTime(data?.updateTime ?? null);
          const uid = data?.userId ?? user?.userId;
          setUserId(uid ?? null);
          setPrefs(mergePreferences(data?.preferences, uid));
        }
        setScenes(sceneRes?.data ?? []);
      })
      .catch(() => {
        if (alive) message.error('量体档案加载失败，请稍后再试');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shapes =
    draft.bodyShape && !BODY_SHAPES.includes(draft.bodyShape)
      ? [...BODY_SHAPES, draft.bodyShape]
      : BODY_SHAPES;

  const recorded = hasMeasure(draft) || hasPreferences(prefs);

  const setNumber = (
    key: keyof Omit<MeasurePayload, 'bodyShape'>,
    value: number | string | null,
  ) => {
    if (value == null || value === '') {
      setDraft((prev) => ({ ...prev, [key]: null }));
      return;
    }
    const parsed = typeof value === 'number' ? value : Number(value);
    setDraft((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? Math.round(parsed) : null,
    }));
  };

  const validate = () => {
    for (const field of FIELDS) {
      const value = draft[field.key];
      if (value == null) continue;
      if (value < field.min || value > field.max) {
        message.warning(
          `${field.label}请填写 ${field.min} 至 ${field.max} 之间的整数`,
        );
        return false;
      }
    }
    if (draft.bodyShape && !BODY_SHAPES.includes(draft.bodyShape)) {
      message.warning('体型不在可选范围内');
      return false;
    }
    return true;
  };

  const persistPreferences = () => {
    const uid = userId ?? user?.userId;
    if (uid == null || uid === '') {
      message.warning('无法识别账号，衣冠取向仅本次有效');
      return false;
    }
    savePreferencesLocal(uid, prefs);
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    let measureSaved = false;
    try {
      const res = await updateProfile({ ...draft, preferences: prefs });
      if (res?.success) {
        measureSaved = true;
        if (res.data) {
          setDraft(toDraft(res.data));
          setUpdateTime(res.data.updateTime ?? null);
          const uid = res.data.userId ?? userId;
          if (uid != null) setUserId(uid);
          if (res.data.preferences) setPrefs(res.data.preferences);
        }
        refreshUser();
      }
    } catch {
      // 身仪 PUT 未上线时仍保存衣冠取向
    }

    const prefOk = persistPreferences();

    if (measureSaved && prefOk) {
      message.success('档案已保存');
    } else if (prefOk && !measureSaved) {
      message.success('衣冠取向已保存；身仪待后端开通 PUT 后再同步云端');
    } else if (measureSaved) {
      message.success('身仪已保存');
    } else {
      message.error('保存失败，请稍后再试');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className={styles.emptyBlock}>
        <Spin />
      </div>
    );
  }

  return (
    <div className={styles.archive}>
      <p className={styles.lead}>
        {recorded
          ? '身仪与衣冠取向已收入档案，供市集筛选与量体裁案参考。'
          : '分「身仪」「衣冠取向」两栏填写，可先存偏好，身仪同步待接口开通。'}
        {updateTime ? ` 身仪更新于 ${updateTime}` : ''}
      </p>

      <h2 className={styles.sectionTitle}>身仪</h2>
      <div className={styles.fieldGrid}>
        {FIELDS.map((field) => (
          <label key={field.key} className={styles.field}>
            <span className={styles.fieldLabel}>
              {field.label}
              <span className={styles.fieldUnit}>{field.unit}</span>
            </span>
            <InputNumber
              className={styles.num}
              min={field.min}
              max={field.max}
              precision={0}
              controls={false}
              placeholder="未填"
              value={draft[field.key] ?? undefined}
              onChange={(value) => setNumber(field.key, value)}
            />
          </label>
        ))}
      </div>

      <div className={styles.archiveSheet}>
        <ArchiveRow label="体型">
          {shapes.map((shape) => (
            <Choice
              key={shape}
              active={draft.bodyShape === shape}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  bodyShape: prev.bodyShape === shape ? null : shape,
                }))
              }
            >
              {shape}
            </Choice>
          ))}
        </ArchiveRow>
      </div>

      <h2 className={styles.sectionTitle}>衣冠取向</h2>
      <div className={styles.archiveSheet}>
        <ArchiveRow label="惯用衣码">
          {USUAL_SIZES.map((size) => (
            <Choice
              key={size}
              active={prefs.usualSize === size}
              onClick={() =>
                setPrefs((prev) => ({
                  ...prev,
                  usualSize: prev.usualSize === size ? null : size,
                }))
              }
            >
              {size}
            </Choice>
          ))}
        </ArchiveRow>

        <ArchiveRow label="偏爱形制">
          {PREFERRED_DYNASTIES.map((d) => (
            <Choice
              key={d}
              active={prefs.preferredDynasties.includes(d)}
              onClick={() =>
                setPrefs((prev) => ({
                  ...prev,
                  preferredDynasties: toggleInList(prev.preferredDynasties, d),
                }))
              }
            >
              {d}
            </Choice>
          ))}
        </ArchiveRow>

        <ArchiveRow label="好尚色泽">
          {PREFERRED_COLORS.map((c) => (
            <Choice
              key={c}
              active={prefs.preferredColors.includes(c)}
              onClick={() =>
                setPrefs((prev) => ({
                  ...prev,
                  preferredColors: toggleInList(prev.preferredColors, c),
                }))
              }
            >
              <i
                className={styles.swatch}
                style={{ background: COLOR_SWATCH[c] }}
              />
              {c}
            </Choice>
          ))}
        </ArchiveRow>

        <ArchiveRow label="常赴场景">
          {scenes.length > 0 ? (
            scenes.map((s) => (
              <Choice
                key={s.id}
                active={prefs.preferredSceneIds.includes(s.id)}
                onClick={() =>
                  setPrefs((prev) => ({
                    ...prev,
                    preferredSceneIds: toggleSceneId(
                      prev.preferredSceneIds,
                      s.id,
                    ),
                  }))
                }
              >
                {s.name}
              </Choice>
            ))
          ) : (
            <span className={styles.groupHint}>场景标签暂不可用</span>
          )}
        </ArchiveRow>

        <ArchiveRow label="接受成色">
          {ACCEPTABLE_CONDITIONS.map(({ value, label }) => (
            <Choice
              key={value}
              active={prefs.minConditionStatus === value}
              onClick={() =>
                setPrefs((prev) => ({
                  ...prev,
                  minConditionStatus:
                    prev.minConditionStatus === value ? null : value,
                }))
              }
            >
              {label}
            </Choice>
          ))}
        </ArchiveRow>
      </div>

      <button
        type="button"
        className={styles.saveBtn}
        disabled={saving}
        onClick={handleSave}
      >
        {saving ? '保存中…' : '保存档案'}
      </button>
    </div>
  );
}
