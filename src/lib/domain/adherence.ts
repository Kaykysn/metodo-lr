import type { ExecutionLog, PrescribedExercise, TrainingPlan } from "./types";
import { published } from "./plans";

export function monthlyAdherence(plans: TrainingPlan[], logs: ExecutionLog[], month: string): { done: number; planned: number } {
  const active = plans.filter((p) => published(p));
  if (!month) return { done: 0, planned: 0 };
  const planOfVersion = new Map(active.flatMap((p) => p.versions.map((v) => [v.id, p.id] as const)));
  const done = new Set(
    logs.filter((l) => l.completed && l.date.startsWith(month) && planOfVersion.has(l.planVersionId)).map((l) => `${planOfVersion.get(l.planVersionId)}|${l.date}`)
  ).size;
  const [y, mo] = month.split("-").map(Number);
  const first = Date.UTC(y, mo - 1, 1);
  const last = Date.UTC(y, mo, 0);
  const planned = active.reduce((sum, p) => {
    const start = Date.parse(`${p.startDate}T00:00:00Z`);
    const lastDay = start + (p.weeks * 7 - 1) * 864e5;
    const days = Math.max(0, Math.floor((Math.min(lastDay, last) - Math.max(start, first)) / 864e5) + 1);
    return sum + Math.round((days / 7) * p.frequencyPerWeek);
  }, 0);
  return { done, planned };
}

export function prescribedById(plans: TrainingPlan[]): Map<string, PrescribedExercise> {
  return new Map(plans.flatMap((p) => p.versions.flatMap((v) => v.sessions.flatMap((s) => s.items.map((i) => [i.id, i] as const)))));
}
