export type ThemeChoice = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "sr_theme_choice";
export const EFFECTS_STORAGE_KEY = "sr_effects_enabled";

export const MOTION = {
  ease: "cubic-bezier(0.22, 1, 0.36, 1)",
  revealMs: 500,
  stageMs: 220,
  themeSwitchMs: 180,
} as const;

export type AtmosphereIntensity = "landing" | "work" | "calm";

export function atmosphereIntensityFor(pathname: string): AtmosphereIntensity {
  if (pathname === "/" || pathname.startsWith("/demo")) return "landing";
  if (
    pathname.startsWith("/app") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/solicitar-acesso") ||
    pathname.startsWith("/conta") ||
    pathname.startsWith("/aguardando-aprovacao")
  ) {
    return "work";
  }
  return "calm";
}

export function particleCountFor(width: number, intensity: AtmosphereIntensity): number {
  if (intensity === "landing") {
    if (width < 640) return 7;
    if (width < 1024) return 14;
    return 24;
  }
  if (intensity === "work") {
    if (width < 640) return 3;
    if (width < 1024) return 6;
    return 9;
  }
  if (width < 640) return 4;
  if (width < 1024) return 8;
  return 12;
}

export function getSavedEffectsPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = window.localStorage.getItem(EFFECTS_STORAGE_KEY);
    return val === null ? true : val === "true";
  } catch {
    return true;
  }
}

export function readEffectsPreference(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(EFFECTS_STORAGE_KEY);
    return val === null ? null : val === "true";
  } catch {
    return null;
  }
}

export function saveEffectsPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EFFECTS_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
  }
}
