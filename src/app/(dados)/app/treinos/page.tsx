"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, ButtonLink, DemoBadge, EmptyState, ErrorNote, Loading, formatDateBR } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { latest, published } from "@/lib/domain/plans";
import { can } from "@/lib/domain/roles";
import { AREAS, AREA_LABEL, type Area } from "@/lib/domain/professional-areas";

type AreaFilter = "todas" | Area | "sem";

export default function TreinosPage() {
  const { repo, actor, revision, mode } = useData();
  const data = useAsync(async () => {
    const [plans, trainees] = await Promise.all([repo.listPlans(actor), repo.listTrainees(actor)]);
    return { plans, trainees };
  }, [repo, actor, revision]);
  const [filter, setFilter] = useState<AreaFilter>("todas");
  const plans = data.data?.plans ?? [];
  const present: AreaFilter[] = [...AREAS.filter((a) => plans.some((p) => p.area === a)), ...(plans.some((p) => !p.area) ? ["sem" as const] : [])];
  const shown = filter === "todas" ? plans : plans.filter((p) => (filter === "sem" ? !p.area : p.area === filter));
  const filterLabel = (f: AreaFilter) => (f === "todas" ? "Todas" : f === "sem" ? "Sem classificação" : AREA_LABEL[f]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Treinos"
        description="Rascunhos, versões aprovadas e o que está disponível para cada aluno."
        badge={mode === "demo" ? <DemoBadge /> : undefined}
        actions={can(actor.role, "plan.draft") && <ButtonLink href="/app/treinos/novo">Novo treino</ButtonLink>}
      />
      {data.status === "loading" && <Loading />}
      {data.status === "error" && <ErrorNote>{data.error}</ErrorNote>}
      {data.status === "ready" && present.length > 1 && (
        <div role="group" aria-label="Filtrar por área" className="flex flex-wrap gap-1.5">
          {(["todas", ...present] as AreaFilter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`min-h-[36px] rounded-full border px-3 text-sm font-semibold ${filter === f ? "border-theme-teal bg-theme-teal/10 text-theme-text" : "border-theme-border text-theme-muted hover:text-theme-text"}`}>
              {filterLabel(f)}
            </button>
          ))}
        </div>
      )}
      {data.status === "ready" &&
        (shown.length === 0 ? (
          <EmptyState title="Nenhum treino ainda">O caminho recomendado é concluir uma avaliação e criar o rascunho na revisão.</EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((p) => {
              const t = data.data!.trainees.find((x) => x.id === p.traineeId);
              const l = latest(p);
              const pub = published(p);
              return (
                <li key={p.id}>
                  <Link href={`/app/treinos/${p.id}`} className="block rounded-panel border border-theme-border bg-theme-primary p-5 transition-colors hover:border-theme-teal/60">
                    <p className="text-sm text-theme-muted">{t?.displayName} · {t?.code}</p>
                    <p className="mt-0.5 text-lg font-semibold">{p.title}</p>
                    <p className="tabular mt-1 text-sm text-theme-muted">
                      Início {formatDateBR(p.startDate)} · {p.weeks} semanas · {p.frequencyPerWeek}x/semana
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {p.area && <Badge tone="accent">{AREA_LABEL[p.area]}</Badge>}
                      {pub ? <Badge tone="success">Liberado para o aluno: v{pub.number}</Badge> : <Badge>Ainda não liberado para o aluno</Badge>}
                      {l.status === "draft" && <Badge tone="caution">Rascunho v{l.number}{l.manualDraft ? " (manual)" : ""}</Badge>}
                      {l.status === "approved" && <Badge tone="accent">Aprovado v{l.number}, falta liberar</Badge>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
