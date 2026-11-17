const PREFIX = "lr_rascunho:";

interface Stored<T> {
  base: string;
  value: T;
  at: number;
}

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function fingerprint(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return "";
  }
}

export function readTabDraft<T>(key: string, base: string): T | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (parsed.base !== base) {
      s.removeItem(PREFIX + key);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

export function writeTabDraft<T>(key: string, base: string, value: T) {
  const s = store();
  if (!s) return;
  try {
    s.setItem(PREFIX + key, JSON.stringify({ base, value, at: Date.now() } satisfies Stored<T>));
  } catch {
  }
}

export function clearTabDraft(key: string) {
  try {
    store()?.removeItem(PREFIX + key);
  } catch {
  }
}

export function clearAllTabDrafts() {
  const s = store();
  if (!s) return;
  try {
    for (let i = s.length - 1; i >= 0; i--) {
      const k = s.key(i);
      if (k?.startsWith(PREFIX)) s.removeItem(k);
    }
  } catch {
  }
}
