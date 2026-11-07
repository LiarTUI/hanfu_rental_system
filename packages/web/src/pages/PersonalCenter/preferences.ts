import type { UserPreferences } from '@/services/user';

const STORAGE_PREFIX = 'huajin_user_pref_';

export const emptyPreferences = (): UserPreferences => ({
  usualSize: null,
  preferredDynasties: [],
  preferredColors: [],
  preferredSceneIds: [],
  minConditionStatus: null,
});

export function storageKey(userId: string | number) {
  return `${STORAGE_PREFIX}${userId}`;
}

export function loadPreferences(
  userId: string | number | undefined | null,
): UserPreferences {
  if (userId == null || userId === '') return emptyPreferences();
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return emptyPreferences();
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      usualSize: parsed.usualSize ?? null,
      preferredDynasties: Array.isArray(parsed.preferredDynasties)
        ? parsed.preferredDynasties.filter(Boolean)
        : [],
      preferredColors: Array.isArray(parsed.preferredColors)
        ? parsed.preferredColors.filter(Boolean)
        : [],
      preferredSceneIds: Array.isArray(parsed.preferredSceneIds)
        ? parsed.preferredSceneIds.filter(
            (id): id is number => typeof id === 'number',
          )
        : [],
      minConditionStatus:
        parsed.minConditionStatus === 1 ||
        parsed.minConditionStatus === 2 ||
        parsed.minConditionStatus === 3
          ? parsed.minConditionStatus
          : null,
    };
  } catch {
    return emptyPreferences();
  }
}

export function savePreferencesLocal(
  userId: string | number,
  prefs: UserPreferences,
) {
  localStorage.setItem(storageKey(userId), JSON.stringify(prefs));
  window.dispatchEvent(new CustomEvent('huajin:profile-saved'));
}

export function hasPreferences(prefs: UserPreferences) {
  return (
    !!prefs.usualSize ||
    prefs.preferredDynasties.length > 0 ||
    prefs.preferredColors.length > 0 ||
    prefs.preferredSceneIds.length > 0 ||
    prefs.minConditionStatus != null
  );
}

export function toggleInList(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function toggleSceneId(list: number[], id: number) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
