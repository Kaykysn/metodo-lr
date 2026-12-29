"use client";

import React, { useState } from "react";
import { useData } from "@/components/providers/DataProvider";
import { Badge, Button, ButtonLink, ErrorNote, Field, Panel, formatCurrency, inputClass } from "@/components/ui/primitives";
import type { TeacherPlan, Trainee } from "@/lib/domain/types";

export default function TraineePlanPanel({ trainee, plans, canWrite }: { trainee: Trainee; plans: TeacherPlan[]; canWrite: boolean }) {
  const { repo, actor, bump } = useData();
  const current = plans.find((p) => p.id === trainee.teacherPlanId) ?? null;
  const options = plans.filter((p) => p.isActive || p.id === current?.id);
  const [editing, setEditing] = useState(false);
  const [planId, setPlanId] = useState("");
  const [day, setDay] = useState(10);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const open = () => {
    setPlanId(current?.id ?? "");
    setDay(trainee.paymentDueDay ?? 10);
    setErr(null);
    setEditing(true);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await repo.setTraineePlan(actor, trainee.id, { teacherPlanId: planId || null, paymentDueDay: planId ? day : null });
      setEditing(false);
      bump();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Plano do aluno</h2>
        {canWrite && !editing && options.length > 0 && <Button variant="secondary" onClick={open}>{current ? "Trocar plano" : "Escolher plano"}</Button>}
        {canWrite && options.length === 0 && <ButtonLink href="/app/planos" variant="secondary">Criar um plano</ButtonLink>}
      </div>
      {editing ? (
        <form onSubmit={submit} className="mt-4 grid gap-4 md:grid-cols-2" noValidate>
          <Field label="Plano" htmlFor="tp-plano">
            <select id="tp-plano" className={inputClass} value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">Sem plano</option>
              {options.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatCurrency(p.monthlyValueCents)}, {p.weeklyFrequency}x por semana)</option>)}
            </select>
          </Field>
          <Field label="Dia do vencimento" htmlFor="tp-dia">
            <select id="tp-dia" className={inputClass} value={day} disabled={!planId} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
          {err && <ErrorNote className="md:col-span-2">{err}</ErrorNote>}
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </form>
      ) : current ? (
        <p className="mt-2">
          <span className="font-medium">{current.name}</span> {!current.isActive && <Badge tone="caution">Plano desativado</Badge>}
          <span className="block text-sm text-theme-muted">{formatCurrency(current.monthlyValueCents)} por mês · {current.weeklyFrequency}x por semana · vence no dia {trainee.paymentDueDay ?? 10}</span>
        </p>
      ) : (
        <p className="mt-2 text-theme-muted">Sem plano. O aluno precisa de um plano para ter horário fixo e mensalidade.</p>
      )}
    </Panel>
  );
}
