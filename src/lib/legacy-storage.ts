/**
 * localStorage keys written by the mock-era zustand stores. Each key is added
 * here in the same change that replaces its feature with real API data, so
 * stale mock data (e.g. "Mandy Chen") never resurfaces. Keys of features that
 * are still mock-backed must NOT be listed yet.
 */
export const MIGRATED_LEGACY_KEYS = [
  "bookkeeper-settings",
  "bookkeeper-apply-draft",
  "bookkeeper-applications",
  "bookkeeper-profile",
] as const;

/** Removes migrated legacy keys. Safe to call repeatedly; never throws. */
export function clearMigratedLegacyStorage(
  storage: Pick<Storage, "removeItem"> | undefined = typeof localStorage ===
  "undefined"
    ? undefined
    : localStorage,
) {
  if (!storage) return;
  for (const key of MIGRATED_LEGACY_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      /* Storage can be blocked; nothing to clean in that case. */
    }
  }
}
