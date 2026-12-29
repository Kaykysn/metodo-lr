"use client";

import React, { useState } from "react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Button, ErrorNote, Field, Loading, formatDateBR, inputClass } from "@/components/ui/primitives";
import type { ScheduleOccurrence } from "@/lib/data/repository";
import { WEEKDAYS, localParts, replacementSlots } from "@/lib/domain/schedule";

export default function ReplaceLesson({ occurrence, onClose, onSaved }: { occurrence: ScheduleOccurrence; onClose: () => void; onSaved: (message: string) => void }) {
  const { repo, actor } = useData();
  const slots = useAsync(async () => {
    const all = await repo.listTeacherAvailability(actor);
    return replacementSlots(all.filter((a) => a.isActive && a.ownerId === occurrence.ownerId), occurrence.weekStart);
  }, [repo, actor, occurrence.id]);
  const [slotId, setSlotId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const was = localParts(new Date(occurrence.scheduledAt).getTime());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotId) return setErr("Escolha um horário.");
    setSaving(true);
    setErr(null);
    try {
      const r = await repo.rescheduleOccurrence(actor, occurrence.id, slotId, undefined, true);
      onSaved(r.message);
    } catch (x) {
      setErr((x as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="rep-title">
      <form onSubmit={submit} className="w-full max-w-md rounded-panel border border-theme-border bg-theme-primary p-6" noValidate>
        <h2 id="rep-title" className="mb-2 text-lg font-bold">Repor aula</h2>
        <p className="mb-4 text-sm text-theme-muted">Aula cancelada: {formatDateBR(was.date)} às {was.time}. A reposição precisa ser na mesma semana.</p>
        {slots.status === "loading" ? <Loading /> : slots.status === "error" ? <ErrorNote>{slots.error}</ErrorNote> : slots.data!.length === 0 ? (
          <p className="text-sm text-theme-muted">Não há mais horários do professor nesta semana.</p>
        ) : (
          <Field label="Novo horário" htmlFor="rep-slot">
            <select id="rep-slot" className={inputClass} value={slotId} onChange={(e) => setSlotId(e.target.value)}>
              <option value="">Selecione</option>
              {slots.data!.map((s) => <option key={s.id} value={s.id}>{WEEKDAYS[s.weekday]}, {formatDateBR(s.date)} às {s.startTime}{s.gymName ? ` · ${s.gymName}` : ""}</option>)}
            </select>
          </Field>
        )}
        {err && <ErrorNote>{err}</ErrorNote>}
        <div className="mt-4 flex gap-2">
          <Button type="submit" disabled={saving || !slots.data?.length} className="flex-1">{saving ? "Marcando…" : "Marcar reposição"}</Button>
          <Button variant="ghost" onClick={onClose} className="flex-1">Voltar</Button>
        </div>
      </form>
    </div>
  );
}
