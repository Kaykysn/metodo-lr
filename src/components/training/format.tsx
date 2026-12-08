import React from "react";
import type { Dose, Effort, PrescribedExercise, Resistance, TrainingSession } from "@/lib/domain/types";
import { EXERCISE_BY_ID } from "@/lib/domain/exercise-library";
import { itemName } from "@/lib/catalog/bridge";

export function doseText(d: Dose) {
  if (d.kind === "reps") return `${d.sets} × ${d.repsMin === d.repsMax ? d.repsMin : `${d.repsMin}–${d.repsMax}`} repetições`;
  if (d.kind === "time") return `${d.sets} × ${d.seconds} s`;
  return `${d.sets} × ${d.meters} m`;
}

export function resistanceText(r: Resistance) {
  switch (r.kind) {
    case "external_kg":
      return r.kg === null ? "carga a definir" : `${r.kg.toLocaleString("pt-BR")} kg`;
    case "bodyweight":
      return "peso corporal";
    case "band":
      return `elástico ${r.color || "(cor a definir)"}${r.note ? ` — ${r.note}` : ""}`;
    case "pilates_springs":
      return `${r.apparatus || "aparelho"}: molas ${r.springs || "a definir"}${r.setup ? `, ${r.setup}` : ""}`;
    case "machine_setting":
      return `ajuste: ${r.setting}`;
  }
}

export function effortText(e: Effort) {
  if (e.scale === "rpe") return e.target === null ? "" : `esforço percebido ${e.target}/10`;
  if (e.scale === "rir") return e.target === null ? "" : `${e.target} repetições em reserva`;
  return "";
}

export function weeklySetsByMuscle(sessions: TrainingSession[], timesPerWeek: Record<string, number>) {
  const m = new Map<string, [string, number]>();
  for (const s of sessions) {
    const f = timesPerWeek[s.id] ?? 1;
    for (const it of s.items) {
      const ex = EXERCISE_BY_ID.get(it.exerciseId);
      if (!ex) continue;
      const seen = new Set<string>();
      for (const raw of ex.primaryMuscles) {
        const mu = raw.trim();
        const key = mu.toLocaleLowerCase("pt-BR");
        if (!mu || seen.has(key)) continue;
        seen.add(key);
        const label = mu.charAt(0).toLocaleUpperCase("pt-BR") + mu.slice(1);
        m.set(key, [m.get(key)?.[0] ?? label, (m.get(key)?.[1] ?? 0) + it.dose.sets * f]);
      }
    }
  }
  return Array.from(m.values()).sort((a, b) => b[1] - a[1]);
}

export function ItemSummary({ item, showPrivate = false }: { item: PrescribedExercise; showPrivate?: boolean }) {
  const effort = effortText(item.effort);
  return (
    <div className="space-y-1">
      <p className="font-semibold">{itemName(item)}</p>
      <p className="tabular text-[15px]">
        {doseText(item.dose)} · {resistanceText(item.resistance)}
        {effort && ` · ${effort}`}
        {item.restSeconds !== null && ` · descanso ${item.restSeconds} s`}
      </p>
      {item.cues && <p className="text-sm text-theme-muted">{item.cues}</p>}
      {item.rangeNote && <p className="text-sm text-theme-muted">Amplitude: {item.rangeNote}</p>}
      {item.adaptation && <p className="text-sm text-theme-muted">Adaptação: {item.adaptation}</p>}
      {showPrivate && item.progression && <p className="text-sm text-theme-muted">Progressão: {item.progression}</p>}
      {showPrivate && item.privateNote && <p className="text-sm italic text-theme-muted">Nota privada: {item.privateNote}</p>}
    </div>
  );
}
