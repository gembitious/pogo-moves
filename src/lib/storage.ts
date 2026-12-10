// localStorage that never throws. Browsers that block site data make every access a
// SecurityError, and a full quota makes writes throw; the saved value is only a
// convenience (the URL carries the shareable state), so those cases degrade to
// "nothing saved" instead of breaking the handler that touched storage.
export function getStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

// Stores the value, or removes the key when it is null.
export function setStored(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* storage unavailable — nothing to persist */
  }
}
