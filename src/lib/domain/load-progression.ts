import type { ExecutionLog, TrainingPlan } from "./types";
import { latest } from "./plans";

export interface LoadPoint {
  date: string;
  maxKg: number;
  sets: number;
}

export interface LoadTrack {
  prescribedId: string;
  exerciseId: string;
  sessionName: string;
  prescribedKg: number | null;
  points: LoadPoint[];
  changeKg: number | null;
}

export function loadProgression(plan: TrainingPlan, logs: ExecutionLog[]): LoadTrack[] {
  const versionIds = new Set(plan.versions.map((v) => v.id));
  const mine = logs.filter((l) => versionIds.has(l.planVersionId) && l.completed && l.loadKg !== null && Number.isFinite(l.loadKg));
  const tracks: LoadTrack[] = [];
  for (const s of latest(plan).sessions) {
    for (const it of s.items) {
      if (it.resistance.kind !== "external_kg") continue;
      const perDay = new Map<string, LoadPoint>();
      for (const l of mine) {
        if (l.prescribedId !== it.id) continue;
        const day = l.date.slice(0, 10);
        const p = perDay.get(day) ?? { date: day, maxKg: l.loadKg!, sets: 0 };
        p.maxKg = Math.max(p.maxKg, l.loadKg!);
        p.sets += 1;
        perDay.set(day, p);
      }
      const points = [...perDay.values()].sort((a, b) => a.date.localeCompare(b.date));
      tracks.push({
        prescribedId: it.id,
        exerciseId: it.exerciseId,
        sessionName: s.name,
        prescribedKg: it.resistance.kg,
        points,
        changeKg: points.length >= 2 ? Math.round((points[points.length - 1].maxKg - points[0].maxKg) * 10) / 10 : null,
      });
    }
  }
  return tracks;
}
