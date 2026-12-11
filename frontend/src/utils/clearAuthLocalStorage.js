const REJECTION_DISMISSAL_PREFIX = "vibeu.accountDeletion.rejectionDismissed.";

export default function clearAuthLocalStorage() {
  const persistentEntries = [];

  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(REJECTION_DISMISSAL_PREFIX)) {
        persistentEntries.push([key, window.localStorage.getItem(key)]);
      }
    }
    window.localStorage.clear();
    persistentEntries.forEach(([key, value]) => {
      if (value !== null) window.localStorage.setItem(key, value);
    });
  } catch {
    // Auth state is still cleared by the caller's auth store if storage is unavailable.
  }
}
