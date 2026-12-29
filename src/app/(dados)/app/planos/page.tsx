"use client";

import React, { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, Button, ButtonLink, EmptyState, ErrorNote, Field, InfoNote, Loading, Panel, formatCurrency, inputClass } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { canPerform } from "@/lib/subscription/entitlements";
import { parseReais, reaisInput } from "@/lib/domain/money";
import type { TeacherPlan } from "@/lib/domain/types";

const MAX_ACTIVE = 3;

export default function PlanosDosAlunosPage() {
  const { repo, actor, revision, bump, commercial, mode } = useData();
  const data = useAsync(async () => {
    const [plans, trainees] = await Promise.all([repo.listTeacherPlans(actor), repo.listTrainees(actor)]);
    return { plans, trainees };
  }, [repo, actor, revision]);
  const [form, setForm] = useState<TeacherPlan | "novo" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (actor.role !== "teacher" && actor.role !== "physiotherapist") return <EmptyState title="Página do professor">Só professores cadastram planos para os alunos.</EmptyState>;
  if (mode === "demo") return <EmptyState title="Não disponível na demonstração">Os planos dos alunos funcionam com uma conta de professor.</EmptyState>;
  if (data.status === "loading" && !data.data) return <Loading />;
  if (data.status === "error") return <ErrorNote>{data.error}</ErrorNote>;

  const { plans, trainees } = data.data!;
  const canWrite = canPerform(actor.role, commercial.access, "trainee.write");
  const active = plans.filter((p) => p.isActive);
  const inactive = plans.filter((p) => !p.isActive);
  const using = (id: string) => trainees.filter((t) => t.teacherPlanId === id && !t.archivedAt).length;

  const setActive = async (p: TeacherPlan, on: boolean) => {
    const n = using(p.id);
    if (!on && n > 0 && !confirm(`${n === 1 ? "1 aluno usa" : `${n} alunos usam`} este plano. Sem um plano ativo, novas mensalidades deixam de ser geradas para ${n === 1 ? "ele" : "eles"}. Desativar mesmo assim?`)) return;
    setErr(null);
    try {
      await repo.updateTeacherPlan(actor, p.id, { isActive: on });
      bump();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const row = (p: TeacherPlan) => (
    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <p className="font-medium">{p.name} {!p.isActive && <Badge>Desativado</Badge>}</p>
        <p className="text-sm text-theme-muted">{formatCurrency(p.monthlyValueCents)} por mês · {p.weeklyFrequency}x por semana · {using(p.id)} aluno{using(p.id) === 1 ? "" : "s"}</p>
      </div>
      {canWrite && (
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setForm(p)}><Pencil className="h-4 w-4" aria-hidden="true" /> Editar</Button>
          <Button variant="secondary" size="sm" onClick={() => setActive(p, !p.isActive)} disabled={!p.isActive && active.length >= MAX_ACTIVE}>{p.isActive ? "Desativar" : "Reativar"}</Button>
        </div>
      )}
    </li>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planos dos alunos"
        description={`O que você cobra dos seus alunos: valor por mês e aulas por semana. Até ${MAX_ACTIVE} planos ativos.`}
        actions={canWrite && active.length < MAX_ACTIVE ? <Button onClick={() => setForm("novo")}><Plus className="h-4 w-4" aria-hidden="true" /> Novo plano</Button> : undefined}
      />
      {err && <ErrorNote>{err}</ErrorNote>}
      {form && <PlanForm key={form === "novo" ? "novo" : form.id} plan={form === "novo" ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); bump(); }} />}
      {plans.length === 0 ? (
        !form && <EmptyState title="Nenhum plano ainda">Crie o primeiro plano. Depois, abra a ficha do aluno e escolha o plano dele na aba Mensalidades.</EmptyState>
      ) : (
        <>
          <Panel className="p-5">
            <h2 className="mb-2 text-lg font-bold">Ativos</h2>
            {active.length ? <ul className="divide-y divide-theme-border">{active.map(row)}</ul> : <p className="text-theme-muted">Nenhum plano ativo.</p>}
          </Panel>
          {inactive.length > 0 && (
            <Panel className="p-5">
              <h2 className="mb-2 text-lg font-bold">Desativados</h2>
              <ul className="divide-y divide-theme-border">{inactive.map(row)}</ul>
            </Panel>
          )}
          <InfoNote>O plano de cada aluno é escolhido na ficha dele, na aba Mensalidades. <ButtonLink href="/app/alunos" variant="ghost" size="sm">Ver alunos</ButtonLink></InfoNote>
        </>
      )}
    </div>
  );
}

function PlanForm({ plan, onClose, onSaved }: { plan: TeacherPlan | null; onClose: () => void; onSaved: () => void }) {
  const { repo, actor } = useData();
  const [name, setName] = useState(plan?.name ?? "");
  const [value, setValue] = useState(plan ? reaisInput(plan.monthlyValueCents) : "");
  const [freq, setFreq] = useState(plan?.weeklyFrequency ?? 2);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseReais(value);
    if (!name.trim()) return setErr("Dê um nome ao plano.");
    if (!cents) return setErr("Informe o valor em reais, por exemplo 320,00.");
    setErr(null);
    setSaving(true);
    try {
      const input = { name: name.trim(), monthlyValueCents: cents, weeklyFrequency: freq };
      if (plan) await repo.updateTeacherPlan(actor, plan.id, input);
      else await repo.createTeacherPlan(actor, input);
      onSaved();
    } catch (x) {
      setErr((x as Error).message);
      setSaving(false);
    }
  };

  return (
    <Panel className="p-5">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-3" noValidate>
        <h2 className="text-lg font-bold md:col-span-3">{plan ? "Editar plano" : "Novo plano"}</h2>
        <Field label="Nome" htmlFor="pl-nome"><input id="pl-nome" className={inputClass} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: 2x por semana" /></Field>
        <Field label="Valor por mês (R$)" htmlFor="pl-valor" hint={plan ? "Vale para as próximas mensalidades. As já geradas não mudam." : undefined}>
          <input id="pl-valor" className={inputClass} type="text" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="320,00" />
        </Field>
        <Field label="Aulas por semana" htmlFor="pl-freq">
          <select id="pl-freq" className={inputClass} value={freq} onChange={(e) => setFreq(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}x</option>)}
          </select>
        </Field>
        {err && <ErrorNote className="md:col-span-3">{err}</ErrorNote>}
        <div className="flex gap-2 md:col-span-3">
          <Button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar plano"}</Button>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        </div>
      </form>
    </Panel>
  );
}
