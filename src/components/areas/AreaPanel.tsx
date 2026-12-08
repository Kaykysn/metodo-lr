"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Lock, Plus, Trash2 } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, Button, ButtonLink, EmptyState, ErrorNote, InfoNote, Loading, Panel, formatDateBR, inputClass } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { EXERCISES, type ExerciseCard } from "@/lib/domain/exercise-library";
import {
  AREA_LABEL,
  AREA_PATH,
  MUSCLE_GROUPS,
  PILATES_MODALITIES,
  PILATES_MODALITY_LABEL,
  muscleGroupsOf,
  pilatesModalitiesOf,
  type Area,
  type PilatesModality,
} from "@/lib/domain/professional-areas";
import { latest, published } from "@/lib/domain/plans";
import type { AreaTemplate } from "@/lib/data/repository";

const COPY: Record<Area, { title: string; description: string; plans: string; newPlan: string; empty: string }> = {
  pilates: {
    title: "Pilates",
    description: "Sessões de Pilates dos seus alunos, modelos por modalidade (solo e aparelhos) e o repertório de exercícios.",
    plans: "Sessões de Pilates",
    newPlan: "Nova sessão de Pilates",
    empty: "Nenhuma sessão de Pilates ainda. Crie uma a partir da avaliação do aluno.",
  },
  musculacao: {
    title: "Musculação",
    description: "Fichas de musculação com séries, repetições, carga e descanso, modelos e a biblioteca por grupo muscular e equipamento.",
    plans: "Fichas de musculação",
    newPlan: "Nova ficha de musculação",
    empty: "Nenhuma ficha de musculação ainda. Crie uma a partir da avaliação do aluno.",
  },
};

export function AreaSwitch({ current }: { current: Area }) {
  const { areas } = useData();
  if (!areas || areas.areas.length < 2) return null;
  return (
    <nav aria-label="Trocar de área" className="inline-flex rounded-control border border-theme-border bg-theme-primary p-1">
      {areas.areas.map((a) => (
        <Link
          key={a}
          href={AREA_PATH[a]}
          aria-current={a === current ? "page" : undefined}
          className={`inline-flex min-h-[40px] items-center rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold ${a === current ? "bg-theme-teal-subtle text-theme-text" : "text-theme-muted hover:text-theme-text"}`}
        >
          {AREA_LABEL[a]}
        </Link>
      ))}
    </nav>
  );
}

export default function AreaPanel({ area }: { area: Area }) {
  const { areas, repo, actor, revision, bump } = useData();
  const c = COPY[area];
  const allowed = !!areas?.areas.includes(area);
  const data = useAsync(
    async () => (allowed ? Promise.all([repo.listPlans(actor), repo.listTrainees(actor), repo.listTemplates(actor, area)]) : null),
    [repo, actor, revision, allowed, area]
  );
  const [err, setErr] = useState<string | null>(null);

  if (!areas) return <Loading />;
  if (!allowed) {
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title={c.title} />
        <Panel className="space-y-3 p-6">
          <p className="flex items-center gap-2 text-lg font-bold"><Lock className="h-5 w-5" aria-hidden /> Área não liberada para a sua conta</p>
          <p className="text-[15px] text-theme-muted">O painel de {AREA_LABEL[area]} abre depois que a equipe aprova o seu pedido para esta área.</p>
          <ButtonLink href="/app/areas" variant="secondary">Ver ou pedir áreas profissionais</ButtonLink>
        </Panel>
      </div>
    );
  }

  const [plans, trainees, templates] = data.data ?? [[], [], []];
  const mine = plans.filter((p) => p.area === area);
  const name = (id: string) => trainees.find((t) => t.id === id)?.displayName ?? "Aluno";

  const removeTemplate = async (id: string) => {
    setErr(null);
    try {
      await repo.deleteTemplate(actor, id);
      bump();
    } catch (x) {
      setErr((x as Error).message);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={c.title}
        description={c.description}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AreaSwitch current={area} />
            <ButtonLink href={`/app/treinos/novo?area=${area}`}><Plus className="h-4 w-4" aria-hidden /> {c.newPlan}</ButtonLink>
          </div>
        }
      />
      {data.status === "loading" && !data.data && <Loading />}
      {data.status === "error" && <ErrorNote>{data.error}</ErrorNote>}
      {err && <ErrorNote>{err}</ErrorNote>}

      <section aria-labelledby="planos-area" className="space-y-3">
        <h2 id="planos-area" className="text-xl font-bold">{c.plans}</h2>
        {mine.length === 0 ? (
          <EmptyState title={c.empty} />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {mine.map((p) => {
              const v = published(p) ?? latest(p);
              return (
                <li key={p.id}>
                  <Link href={`/app/treinos/${p.id}`} className="block rounded-panel border border-theme-border bg-theme-primary p-4 hover:border-theme-teal">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="font-semibold">{p.title}</strong>
                      <Badge tone={published(p) ? "success" : "caution"}>{published(p) ? "Liberado para o aluno" : "Rascunho"}</Badge>
                    </span>
                    <span className="mt-1 block text-sm text-theme-muted">
                      {name(p.traineeId)} · {v.sessions.length} {v.sessions.length === 1 ? "sessão" : "sessões"} · início em {formatDateBR(p.startDate)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {area === "musculacao" && mine.length > 0 && (
          <p className="text-sm text-theme-muted">A progressão de carga de cada exercício aparece na ficha e em <Link href="/app/evolucao" className="font-semibold text-theme-text underline">Evolução</Link>.</p>
        )}
      </section>

      <section aria-labelledby="modelos-area" className="space-y-3">
        <h2 id="modelos-area" className="text-xl font-bold">Modelos</h2>
        <p className="text-[15px] text-theme-muted">
          Salve uma {area === "pilates" ? "sessão" : "ficha"} como modelo na página do treino. O modelo vira o ponto de partida de um treino novo, sempre revisado para cada aluno.
        </p>
        {templates.length === 0 ? (
          <EmptyState title="Nenhum modelo salvo ainda." />
        ) : (
          <TemplateGroups area={area} templates={templates} onRemove={removeTemplate} />
        )}
      </section>

      <Library area={area} />
    </div>
  );
}

function TemplateGroups({ area, templates, onRemove }: { area: Area; templates: AreaTemplate[]; onRemove: (id: string) => void }) {
  const groups = new Map<string, AreaTemplate[]>();
  for (const t of templates) {
    const k = t.modality || "sem modalidade";
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const label = (k: string) =>
    area === "pilates" ? PILATES_MODALITY_LABEL[k as PilatesModality] ?? "Sem modalidade" : MUSCLE_GROUPS.find((g) => g.id === k)?.label ?? (k === "sem modalidade" ? "Sem grupo definido" : k);
  return (
    <div className="space-y-4">
      {Array.from(groups.entries()).map(([k, list]) => (
        <div key={k}>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-theme-muted">{label(k)}</h3>
          <ul className="grid gap-3 md:grid-cols-2">
            {list.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 rounded-panel border border-theme-border bg-theme-primary p-4">
                <span>
                  <strong className="block font-semibold">{t.title}</strong>
                  <span className="text-sm text-theme-muted">
                    {t.sessions.length} {t.sessions.length === 1 ? "sessão" : "sessões"} · {t.sessions.reduce((n, s) => n + s.items.length, 0)} exercícios
                  </span>
                  {t.description && <span className="mt-1 block text-sm">{t.description}</span>}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-2">
                  <ButtonLink href={`/app/treinos/novo?area=${area}&modelo=${t.id}`} size="sm" variant="secondary">Usar</ButtonLink>
                  <Button type="button" size="sm" variant="ghost" onClick={() => onRemove(t.id)} aria-label={`Apagar o modelo ${t.title}`}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const STRENGTH = ["musculação", "peso corporal", "elástico"];

function Library({ area }: { area: Area }) {
  const pool = useMemo(() => EXERCISES.filter((e) => (area === "pilates" ? e.modality === "pilates" : STRENGTH.includes(e.modality))), [area]);
  const [group, setGroup] = useState<string>("");
  const [equipment, setEquipment] = useState("");
  const groupsOf = (e: ExerciseCard): string[] => (area === "pilates" ? pilatesModalitiesOf(e.equipment) : muscleGroupsOf(e.primaryMuscles));
  const options =
    area === "pilates"
      ? PILATES_MODALITIES.map((m) => ({ id: m.id as string, label: m.label, hint: m.hint }))
      : MUSCLE_GROUPS.map((g) => ({ id: g.id as string, label: g.label, hint: "" }));
  const counts = new Map(options.map((o) => [o.id, pool.filter((e) => groupsOf(e).includes(o.id)).length]));
  const equipments = useMemo(() => Array.from(new Set(pool.flatMap((e) => e.equipment))).sort((a, b) => a.localeCompare(b, "pt-BR")), [pool]);
  const list = pool.filter((e) => (!group || groupsOf(e).includes(group)) && (!equipment || e.equipment.includes(equipment)));

  return (
    <section aria-labelledby="biblioteca-area" className="space-y-3">
      <h2 id="biblioteca-area" className="text-xl font-bold">Biblioteca de {AREA_LABEL[area]}</h2>
      <p className="text-[15px] text-theme-muted">
        {area === "pilates" ? "Exercícios por modalidade. Um exercício pode aparecer em mais de uma (ex.: no solo e no Reformer)." : "Exercícios por grupo muscular e equipamento."} As fichas completas ficam na{" "}
        <Link href="/app/exercicios" className="font-semibold text-theme-text underline">Biblioteca de exercícios</Link>.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={area === "pilates" ? "Modalidade" : "Grupo muscular"}>
        <button type="button" onClick={() => setGroup("")} aria-pressed={!group} className={chip(!group)}>Todos ({pool.length})</button>
        {options.filter((o) => counts.get(o.id)).map((o) => (
          <button key={o.id} type="button" onClick={() => setGroup(o.id)} aria-pressed={group === o.id} title={o.hint || undefined} className={chip(group === o.id)}>
            {o.label} ({counts.get(o.id)})
          </button>
        ))}
      </div>
      {area === "musculacao" && (
        <div className="max-w-xs">
          <label htmlFor="equip" className="mb-1 block text-sm font-semibold">Equipamento</label>
          <select id="equip" className={inputClass} value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            <option value="">Todos</option>
            {equipments.map((q) => <option key={q} value={q}>{q}</option>)}
          </select>
        </div>
      )}
      {list.length === 0 ? (
        <InfoNote>Nenhum exercício com esse filtro.</InfoNote>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <li key={e.id}>
              <Link href={`/app/exercicios?ficha=${e.id}`} className="block h-full rounded-panel border border-theme-border bg-theme-primary p-3 hover:border-theme-teal">
                <strong className="block text-[15px] font-semibold">{e.name}</strong>
                <span className="mt-0.5 block text-sm text-theme-muted">{e.objective}</span>
                <span className="mt-1 block text-[13px] text-theme-muted">
                  {(area === "pilates" ? pilatesModalitiesOf(e.equipment).map((m) => PILATES_MODALITY_LABEL[m]) : e.equipment).join(" · ") || "Sem equipamento"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-theme-muted">As fichas da biblioteca estão em revisão profissional. Cadastro não é indicação: a escolha é sua, para cada aluno.</p>
    </section>
  );
}

function chip(on: boolean) {
  return `min-h-[40px] rounded-full border px-3 text-sm font-semibold ${on ? "border-theme-teal bg-theme-teal-subtle text-theme-text" : "border-theme-border text-theme-muted hover:text-theme-text"}`;
}
