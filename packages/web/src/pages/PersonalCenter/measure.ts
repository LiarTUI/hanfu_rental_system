import type { ProfileData } from '@/services/user';
import { hasPreferences, loadPreferences } from './preferences';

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

export function getProfileMenuNote(
  user: Partial<
    Pick<
      ProfileData,
      'userId' | 'height' | 'weight' | 'bust' | 'waist' | 'hip' | 'bodyShape'
    >
  > | null,
): string {
  if (hasMeasure(user)) return '已建档';
  const uid = user?.userId;
  if (uid != null && uid !== '' && hasPreferences(loadPreferences(uid))) {
    return '已建档';
  }
  return '待填写';
}
