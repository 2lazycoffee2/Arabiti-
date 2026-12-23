/** Accès à localStorage qui ne jette jamais (navigation privée, quota…). */
export const safeGetItem = (key: string, defaultVal: string | null = null) => {
  try {
    return localStorage.getItem(key) ?? defaultVal;
  } catch {
    return defaultVal;
  }
};

export const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* quota dépassé ou stockage interdit : on continue sans sauvegarder */
  }
};

export const safeRemoveItem = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* idem */
  }
};

/** Lit une valeur JSON, en retombant sur `fallback` si elle est illisible. */
export const safeGetJSON = <T>(key: string, fallback: T): T => {
  const raw = safeGetItem(key);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
};

export const safeSetJSON = (key: string, value: unknown) => {
  try {
    safeSetItem(key, JSON.stringify(value));
  } catch {
    /* valeur non sérialisable : on ignore */
  }
};
