import {
  getProfile,
  updateProfile,
  type MeasurePayload,
  type ProfileData,
} from '@/services/user';
import { InputNumber, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import { useAuth } from 'shared';
import styles from './index.less';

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

export function hasMeasure(
  profile?: {
    height?: number | null;
    weight?: number | null;
    bust?: number | null;
    waist?: number | null;
    hip?: number | null;
    bodyShape?: string | null;
  } | null,
) {
  if (!profile) return false;
  return (
    profile.height != null ||
    profile.weight != null ||
    profile.bust != null ||
    profile.waist != null ||
    profile.hip != null ||
    !!profile.bodyShape
  );
}

export default function MeasurePanel() {
  const { refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<MeasurePayload>(emptyDraft);
  const [updateTime, setUpdateTime] = useState<string | null>(null);
  const [recorded, setRecorded] = useState(false);

  useEffect(() => {
    let alive = true;
    getProfile()
      .then((res) => {
        if (!alive) return;
        if (res?.success === false) {
          message.error(res.errorMsg || '量体档案加载失败');
          return;
        }
        setDraft(toDraft(res?.data));
        setUpdateTime(res?.data?.updateTime ?? null);
        setRecorded(hasMeasure(res?.data));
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
  }, []);

  const shapes =
    draft.bodyShape && !BODY_SHAPES.includes(draft.bodyShape)
      ? [...BODY_SHAPES, draft.bodyShape]
      : BODY_SHAPES;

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

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const res = await updateProfile(draft);
      if (res?.success) {
        message.success('量体档案已保存');
        if (res.data) {
          setDraft(toDraft(res.data));
          setUpdateTime(res.data.updateTime ?? null);
          setRecorded(hasMeasure(res.data));
        } else {
          setRecorded(hasMeasure(draft));
        }
        refreshUser();
      } else {
        message.error(res?.errorMsg || '保存失败');
      }
    } catch {
      message.error('档案保存接口尚未就绪，请待后端开通后再试');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.emptyBlock}>
        <Spin />
      </div>
    );
  }

  return (
    <>
      <p className={styles.lead}>
        {recorded
          ? '尺寸已收入档案。身高与体型留给之后的衣衫匹配使用，三围先记在这里。'
          : '尚未建档。先记下身高与体型，之后匹配衣衫时会用到。'}
        {updateTime ? ` 更新于 ${updateTime}` : ''}
      </p>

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

      <p className={styles.fieldLabel}>体型</p>
      <div className={styles.shapes}>
        {shapes.map((shape) => (
          <button
            key={shape}
            type="button"
            className={`${styles.shape} ${
              draft.bodyShape === shape ? styles.shapeOn : ''
            }`}
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                bodyShape: prev.bodyShape === shape ? null : shape,
              }))
            }
          >
            {shape}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={styles.saveBtn}
        disabled={saving}
        onClick={handleSave}
      >
        {saving ? '保存中…' : '保存档案'}
      </button>
    </>
  );
}
