"use client";

import React, { useState } from "react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Button, EmptyState, ErrorNote, Field, InfoNote, Loading, Panel, inputClass } from "@/components/ui/primitives";
import { NumberInput } from "@/components/assessment/flow/controls";
import { doseText, effortText, resistanceText } from "@/components/training/format";
import { itemName } from "@/lib/catalog/bridge";
import { practitionerView } from "@/lib/domain/plans";
import { AREA_LABEL } from "@/lib/domain/professional-areas";
import type { ScheduleOccurrence, StudentExerciseFeedback } from "@/lib/data/repository";
import type { PlanVersion, PrescribedExercise, TrainingSession } from "@/lib/domain/types";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="fb-title">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-panel border border-theme-border bg-theme-primary p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="fb-title" className="text-lg font-bold">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>Fechar</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LessonFeedbackView({ occurrence, onClose }: { occurrence: ScheduleOccurrence; onClose: () => void }) {
  const { repo, actor } = useData();
  const data = useAsync(() => repo.listStudentExerciseFeedback(actor, occurrence.id), [repo, actor, occurrence.id]);
  const list = data.data ?? [];
  return (
    <Dialog title="Feedback da aula" onClose={onClose}>
      {data.status === "loading" ? (
        <Loading />
      ) : data.status === "error" ? (
        <ErrorNote>{data.error}</ErrorNote>
      ) : list.length === 0 ? (
        <EmptyState title="Sem feedback nesta aula">O aluno registra o feedback pela agenda dele, depois da aula.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.map((f) => (
            <li key={f.id}>
              <Panel className="space-y-1 p-4 text-[15px]">
                <p className="font-semibold">{f.exerciseName}</p>
                <p className="text-theme-muted">Prescrito: {doseText(f.prescribedDose)} · {resistanceText(f.prescribedResistance)}</p>
                {f.performedResistance?.kind === "external_kg" && f.performedResistance.kg !== null && <p>Carga feita: {resistanceText(f.performedResistance)}</p>}
                {f.performedEffort && effortText(f.performedEffort) && <p>Esforço: {effortText(f.performedEffort)}</p>}
                {f.discomfortLevel !== null && <p>Desconforto: {f.discomfortLevel}/10{f.discomfortNote ? `. ${f.discomfortNote}` : ""}</p>}
                {f.discomfortLevel === null && f.discomfortNote && <p>Desconforto: {f.discomfortNote}</p>}
                {f.studentReport && <p className="whitespace-pre-line">Relato: {f.studentReport}</p>}
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

export function LessonFeedbackForm({ occurrence, onClose }: { occurrence: ScheduleOccurrence; onClose: () => void }) {
  const { repo, actor } = useData();
  const data = useAsync(async () => {
    const [plans, feedback] = await Promise.all([repo.listPlans(actor, occurrence.traineeId), repo.listStudentExerciseFeedback(actor, occurrence.id)]);
    const options = plans.flatMap((p) => {
      const version = practitionerView(p, actor);
      return version ? version.sessions.map((session) => ({ version, session, label: `${p.area ? AREA_LABEL[p.area] : p.title}, sessão ${session.name}` })) : [];
    });
    return { options, feedback };
  }, [repo, actor, occurrence.id, occurrence.traineeId]);
  const [chosen, setChosen] = useState("");
  const [saved, setSaved] = useState<Record<string, StudentExerciseFeedback>>({});

  const options = data.data?.options ?? [];
  const feedback = data.data?.feedback ?? [];
  const current = options.find((o) => o.session.id === chosen) ?? options.find((o) => feedback.some((f) => f.sessionId === o.session.id)) ?? options[0];

  return (
    <Dialog title="Como foi a aula?" onClose={onClose}>
      {data.status === "loading" ? (
        <Loading />
      ) : data.status === "error" ? (
        <ErrorNote>{data.error}</ErrorNote>
      ) : !current ? (
        <EmptyState title="Ainda não há treino disponível">Seu professor precisa liberar um treino para você registrar o feedback.</EmptyState>
      ) : (
        <div className="space-y-4">
          <Field label="Treino feito nesta aula" htmlFor="fb-session">
            <select id="fb-session" className={inputClass} value={current.session.id} onChange={(e) => setChosen(e.target.value)}>
              {options.map((o) => <option key={o.session.id} value={o.session.id}>{o.label}</option>)}
            </select>
          </Field>
          {current.session.items.map((it) => (
            <ExerciseForm
              key={it.id}
              item={it}
              occurrence={occurrence}
              version={current.version}
              session={current.session}
              existing={saved[it.id] ?? feedback.find((f) => f.prescribedId === it.id)}
              onSaved={(f) => setSaved((s) => ({ ...s, [it.id]: f }))}
            />
          ))}
        </div>
      )}
    </Dialog>
  );
}

function ExerciseForm({ item, occurrence, version, session, existing, onSaved }: {
  item: PrescribedExercise;
  occurrence: ScheduleOccurrence;
  version: PlanVersion;
  session: TrainingSession;
  existing?: StudentExerciseFeedback;
  onSaved: (f: StudentExerciseFeedback) => void;
}) {
  const { repo, actor } = useData();
  const usesKg = item.resistance.kind === "external_kg";
  const [kg, setKg] = useState<number | null>(existing?.performedResistance?.kind === "external_kg" ? existing.performedResistance.kg : item.resistance.kind === "external_kg" ? item.resistance.kg : null);
  const [rpe, setRpe] = useState<number | null>(existing?.performedEffort?.scale === "rpe" ? existing.performedEffort.target : null);
  const [level, setLevel] = useState<number | null>(existing?.discomfortLevel ?? null);
  const [where, setWhere] = useState(existing?.discomfortNote ?? "");
  const [report, setReport] = useState(existing?.studentReport ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const range = (v: number | null) => v === null || (v >= 0 && v <= 10);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!range(rpe) || !range(level)) return setMsg({ ok: false, text: "Esforço e desconforto vão de 0 a 10." });
    setSaving(true);
    setMsg(null);
    try {
      const f = await repo.upsertStudentExerciseFeedback(actor, {
        occurrenceId: occurrence.id, planVersionId: version.id, traineeId: occurrence.traineeId, sessionId: session.id,
        prescribedId: item.id, exerciseName: itemName(item), prescribedDose: item.dose, prescribedResistance: item.resistance, prescribedEffort: item.effort,
        performedResistance: usesKg ? { kind: "external_kg", kg } : undefined,
        performedEffort: rpe === null ? undefined : { scale: "rpe", target: rpe },
        discomfortLevel: level ?? undefined, discomfortNote: where.trim() || undefined, studentReport: report.trim() || undefined,
      });
      onSaved(f);
      setMsg({ ok: true, text: "Feedback salvo. Seu professor já pode ver." });
    } catch {
      setMsg({ ok: false, text: "Não foi possível salvar o feedback. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Panel className="space-y-3 p-4">
        <div>
          <p className="font-semibold">{itemName(item)}</p>
          <p className="text-sm text-theme-muted">{doseText(item.dose)} · {resistanceText(item.resistance)}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {usesKg && <Field label="Carga feita (kg)" htmlFor={`fb-kg-${item.id}`}><NumberInput id={`fb-kg-${item.id}`} min={0} max={1000} step={0.5} value={kg} onChange={setKg} /></Field>}
          <Field label="Esforço (0–10)" htmlFor={`fb-rpe-${item.id}`}><NumberInput id={`fb-rpe-${item.id}`} min={0} max={10} value={rpe} onChange={setRpe} /></Field>
          <Field label="Desconforto (0–10)" htmlFor={`fb-dis-${item.id}`}><NumberInput id={`fb-dis-${item.id}`} min={0} max={10} value={level} onChange={setLevel} /></Field>
        </div>
        <Field label="Onde sentiu desconforto (opcional)" htmlFor={`fb-where-${item.id}`}>
          <input id={`fb-where-${item.id}`} className={inputClass} maxLength={500} value={where} onChange={(e) => setWhere(e.target.value)} />
        </Field>
        <Field label="Como foi (opcional)" htmlFor={`fb-rep-${item.id}`}>
          <textarea id={`fb-rep-${item.id}`} className={inputClass} rows={2} maxLength={4000} value={report} onChange={(e) => setReport(e.target.value)} />
        </Field>
        {msg && (msg.ok ? <InfoNote>{msg.text}</InfoNote> : <ErrorNote>{msg.text}</ErrorNote>)}
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Salvando…" : existing ? "Atualizar" : "Salvar"}</Button>
      </Panel>
    </form>
  );
}
