"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useVisualEffects } from "@/components/providers/AppearanceProvider";

export const DEFAULT_BASE_IMAGE = "/media/hero-xray-base-placeholder.svg";
export const DEFAULT_XRAY_IMAGE = "/media/hero-xray-anatomy-placeholder.svg";

export interface HeroXRayProps {
  baseImage?: string;
  xrayImage?: string;
  revealRadius?: number;
  breathingEnabled?: boolean;
  className?: string;
  altBase?: string;
  altXRay?: string;
  aspectRatio?: string;
  showInteractiveHint?: boolean;
}

export default function HeroXRay({
  baseImage = DEFAULT_BASE_IMAGE,
  xrayImage = DEFAULT_XRAY_IMAGE,
  revealRadius = 160,
  breathingEnabled = true,
  className = "",
  altBase = "Postura e superfície corporal do aluno - Método LR",
  altXRay = "Estrutura anatômica profunda e esqueleto revelados por raio-x - Método LR",
  aspectRatio = "4/5",
  showInteractiveHint = true,
}: HeroXRayProps) {
  const { prefersReducedMotion, effectsActive } = useVisualEffects();

  const containerRef = useRef<HTMLDivElement>(null);

  const coordsRef = useRef({
    currentX: 0,
    currentY: 0,
    targetX: 0,
    targetY: 0,
    active: false,
  });

  const rafId = useRef<number | null>(null);
  const isPointerDownRef = useRef(false);

  const [hasInteracted, setHasInteracted] = useState(false);
  const [imagesReady, setImagesReady] = useState(false);

  useEffect(() => {
    let active = true;
    const preload = async () => {
      try {
        const p1 = new Promise<void>((resolve) => {
          const img = new Image();
          img.src = baseImage;
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
        const p2 = new Promise<void>((resolve) => {
          const img = new Image();
          img.src = xrayImage;
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
        await Promise.all([p1, p2]);
        if (active) setImagesReady(true);
      } catch {
        if (active) setImagesReady(true);
      }
    };
    preload();
    return () => {
      active = false;
    };
  }, [baseImage, xrayImage]);

  const updateDomVars = useCallback((x: number, y: number, opacity?: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.style.setProperty("--xray-x", `${x.toFixed(1)}px`);
    el.style.setProperty("--xray-y", `${y.toFixed(1)}px`);
    if (typeof opacity === "number") {
      el.style.setProperty("--xray-opacity", opacity ? "1" : "0");
    }
  }, []);

  const startRaf = useCallback(() => {
    if (rafId.current !== null) return;

    const tick = () => {
      const coords = coordsRef.current;
      const el = containerRef.current;

      if (!el) {
        rafId.current = null;
        return;
      }

      const dx = coords.targetX - coords.currentX;
      const dy = coords.targetY - coords.currentY;

      if (prefersReducedMotion) {
        coords.currentX = coords.targetX;
        coords.currentY = coords.targetY;
        updateDomVars(coords.currentX, coords.currentY);
        rafId.current = null;
        return;
      }

      const factor = 0.22;
      coords.currentX += dx * factor;
      coords.currentY += dy * factor;

      updateDomVars(coords.currentX, coords.currentY);

      const isSettled = Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08;
      if (!coords.active && isSettled) {
        rafId.current = null;
        return;
      }

      if (coords.active && isSettled) {
        rafId.current = null;
        return;
      }

      rafId.current = requestAnimationFrame(tick);
    };

    rafId.current = requestAnimationFrame(tick);
  }, [prefersReducedMotion, updateDomVars]);

  useEffect(() => {
    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  const computeRelativeCoords = useCallback((clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    return { x, y };
  }, []);

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "touch") return;
      const { x, y } = computeRelativeCoords(e.clientX, e.clientY);
      const coords = coordsRef.current;
      coords.currentX = x;
      coords.currentY = y;
      coords.targetX = x;
      coords.targetY = y;
      coords.active = true;

      updateDomVars(x, y, 1);
      startRaf();
      if (!hasInteracted) setHasInteracted(true);
    },
    [computeRelativeCoords, hasInteracted, startRaf, updateDomVars]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const { x, y } = computeRelativeCoords(e.clientX, e.clientY);
      const coords = coordsRef.current;
      coords.targetX = x;
      coords.targetY = y;

      if (coords.active) {
        startRaf();
      }

      if (!hasInteracted) setHasInteracted(true);
    },
    [computeRelativeCoords, hasInteracted, startRaf]
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isPointerDownRef.current && e.pointerType === "touch") return;

      const coords = coordsRef.current;
      coords.active = false;
      const el = containerRef.current;
      if (el) {
        el.style.setProperty("--xray-opacity", "0");
      }
    },
    []
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      isPointerDownRef.current = true;
      const { x, y } = computeRelativeCoords(e.clientX, e.clientY);
      const coords = coordsRef.current;
      coords.currentX = x;
      coords.currentY = y;
      coords.targetX = x;
      coords.targetY = y;
      coords.active = true;

      if (e.pointerType === "touch") {
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
        }
      }

      updateDomVars(x, y, 1);
      startRaf();
      if (!hasInteracted) setHasInteracted(true);
    },
    [computeRelativeCoords, hasInteracted, startRaf, updateDomVars]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      isPointerDownRef.current = false;
      if (e.pointerType === "touch") {
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
        }
        const coords = coordsRef.current;
        coords.active = false;
        const el = containerRef.current;
        if (el) {
          el.style.setProperty("--xray-opacity", "0");
        }
      }
    },
    []
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      isPointerDownRef.current = false;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
      }
      const coords = coordsRef.current;
      coords.active = false;
      const el = containerRef.current;
      if (el) {
        el.style.setProperty("--xray-opacity", "0");
      }
    },
    []
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const step = 30;
      const coords = coordsRef.current;

      let nextX = coords.targetX || rect.width / 2;
      let nextY = coords.targetY || rect.height / 2;

      if (e.key === "ArrowUp") nextY = Math.max(0, nextY - step);
      else if (e.key === "ArrowDown") nextY = Math.min(rect.height, nextY + step);
      else if (e.key === "ArrowLeft") nextX = Math.max(0, nextX - step);
      else if (e.key === "ArrowRight") nextX = Math.min(rect.width, nextX + step);
      else if (e.key === "Escape") {
        coords.active = false;
        el.style.setProperty("--xray-opacity", "0");
        return;
      } else {
        return;
      }

      e.preventDefault();
      coords.targetX = nextX;
      coords.targetY = nextY;
      coords.currentX = nextX;
      coords.currentY = nextY;
      coords.active = true;

      updateDomVars(nextX, nextY, 1);
      if (!hasInteracted) setHasInteracted(true);
    },
    [hasInteracted, updateDomVars]
  );

  const isBreathingActive = breathingEnabled && !prefersReducedMotion && effectsActive;

  return (
    <div className={clsx("relative w-full max-w-[560px] mx-auto select-none", className)}>
      <div className="preview-rim rounded-[24px] p-2 sm:p-2.5 bg-white/5 border border-white/15 shadow-2xl backdrop-blur-md transition-all">
        <div
          ref={containerRef}
          role="region"
          aria-label="Painel de Raio-X Anatômico Interativo do Método LR"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          style={
            {
              "--xray-r": `${revealRadius}px`,
              "--xray-x": "-9999px",
              "--xray-y": "-9999px",
              "--xray-opacity": "0",
              aspectRatio: aspectRatio,
            } as React.CSSProperties
          }
          className={clsx(
            "relative overflow-hidden rounded-[18px] bg-[#011228] cursor-crosshair focus:outline-none focus-visible:ring-2 focus-visible:ring-[#76D7BE] touch-none",
            isBreathingActive && "hero-xray-breathing"
          )}
        >
          {!imagesReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#011228] z-30">
              <div className="flex flex-col items-center gap-2">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-t-[#76D7BE] border-white/10" />
                <span className="text-xs font-medium text-slate-400">Carregando camadas anatômicas...</span>
              </div>
            </div>
          )}

          <div className="absolute inset-0 select-none pointer-events-none z-10">
            <img
              src={baseImage}
              alt={altBase}
              width={800}
              height={1000}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-full w-full object-cover object-center select-none pointer-events-none"
            />
          </div>

          <div
            className="hero-xray-layer absolute inset-0 select-none pointer-events-none z-20"
            aria-hidden="true"
          >
            <img
              src={xrayImage}
              alt={altXRay}
              width={800}
              height={1000}
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover object-center select-none pointer-events-none"
            />
          </div>

          <div
            className="hero-xray-glow absolute inset-0 select-none pointer-events-none z-20"
            aria-hidden="true"
          />

          {showInteractiveHint && (
            <div
              className={clsx(
                "absolute bottom-3 inset-x-0 flex justify-center z-20 pointer-events-none transition-opacity duration-500",
                hasInteracted ? "opacity-0" : "opacity-95"
              )}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#021226]/80 px-3.5 py-1.5 text-[11px] font-semibold text-[#a9bfc4] shadow-lg backdrop-blur-md">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#76D7BE] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#76D7BE]" />
                </span>
                Explore a anatomia. Mova o cursor para revelar.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
