"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import {
  EFFECTS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  readEffectsPreference,
  saveEffectsPreference,
} from "@/lib/appearance";
import { PERF_EVENT, isLiteNow } from "@/lib/perf";

interface EffectsContextType {
  effectsEnabled: boolean;
  prefersReducedMotion: boolean;
  effectsActive: boolean;
  videoAllowed: boolean;
  setEffectsEnabled: (enabled: boolean) => void;
  toggleEffects: () => void;
}

const EffectsContext = createContext<EffectsContextType>({
  effectsEnabled: true,
  prefersReducedMotion: false,
  effectsActive: false,
  videoAllowed: false,
  setEffectsEnabled: () => {},
  toggleEffects: () => {},
});

export function useVisualEffects() {
  return useContext(EffectsContext);
}

export function AppearanceProvider({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  const defaultTheme = usePathname() === "/" ? "dark" : "system";
  const [effectsEnabled, setEffectsEnabledState] = useState<boolean>(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [slowNet, setSlowNet] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = readEffectsPreference();
    setEffectsEnabledState(saved ?? !isLiteNow());
    setSlowNet(document.documentElement.classList.contains("slow-net"));
    setMounted(true);

    const onPerf = () => {
      if (readEffectsPreference() === null) setEffectsEnabledState(false);
    };
    window.addEventListener(PERF_EVENT, onPerf);

    const onStorage = (e: StorageEvent) => {
      if (e.key === EFFECTS_STORAGE_KEY) setEffectsEnabledState(e.newValue !== "false");
    };
    window.addEventListener("storage", onStorage);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onMotion = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onMotion);

    return () => {
      window.removeEventListener(PERF_EVENT, onPerf);
      window.removeEventListener("storage", onStorage);
      mq.removeEventListener("change", onMotion);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle("lite", !effectsEnabled);
  }, [effectsEnabled, mounted]);

  const setEffectsEnabled = useCallback((enabled: boolean) => {
    setEffectsEnabledState(enabled);
    saveEffectsPreference(enabled);
    if (enabled) setSlowNet(false);
  }, []);

  const toggleEffects = useCallback(() => {
    setEffectsEnabledState((prev) => {
      saveEffectsPreference(!prev);
      if (!prev) setSlowNet(false);
      return !prev;
    });
  }, []);

  const value = useMemo<EffectsContextType>(
    () => ({
      effectsEnabled,
      prefersReducedMotion,
      effectsActive: mounted && effectsEnabled && !prefersReducedMotion,
      videoAllowed: mounted && effectsEnabled && !slowNet,
      setEffectsEnabled,
      toggleEffects,
    }),
    [effectsEnabled, prefersReducedMotion, mounted, slowNet, setEffectsEnabled, toggleEffects]
  );

  return (
    <NextThemesProvider
      attribute="class"
      key={defaultTheme}
      defaultTheme={defaultTheme}
      enableSystem
      disableTransitionOnChange
      storageKey={THEME_STORAGE_KEY}
      nonce={nonce}
    >
      <EffectsContext.Provider value={value}>{children}</EffectsContext.Provider>
    </NextThemesProvider>
  );
}
