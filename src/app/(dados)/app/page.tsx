"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Dumbbell, Users } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { ButtonLink, DemoBadge, EmptyState, ErrorNote, InfoNote, Loading, Panel, formatDateBR, Badge } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { latest, published } from "@/lib/domain/plans";
import { can } from "@/lib/domain/roles";
import { AREA_LABEL, AREA_PATH } from "@/lib/domain/professional-areas";

export default function OverviewPage() {
  const { repo, actor, revision, mode, areas } = useData();
  const myAreas = useAsync(async () => (actor.role === "teacher" || actor.role === "physiotherapist" ? repo.getMyAreas(actor) : null), [repo, actor, revision]);
  const data = useAsync(async () => {
    const [trainees, assessments, plans] = await Promise.all([repo.listTrainees(actor), repo.listAssessments(actor), repo.listPlans(actor)]);
    return { trainees, assessments, plans };
  }, [repo, actor, revision]);
  const router = useRouter();
  useEffect(() => {
    if (actor.role === "practitioner") router.replace("/aluno");
  }, [actor.role, router]);

  if (actor.role === "practitioner") {
    return (
      <EmptyState title="Esta é a área do professor" action={<ButtonLink href="/aluno">Ir para o meu treino</ButtonLink>}>
        Como aluno, você vê só o treino que o professor liberou e anota o que fez.
      </EmptyState>
    );
  }
  if (actor.role === "admin") {
    return (
      <EmptyState title="Administração não acessa dados de saúde" action={<ButtonLink href="/admin" variant="secondary">Abrir gestão de acessos</ButtonLink>}>
        A administração cuida dos pedidos e dos prazos de acesso. As fichas dos alunos ficam só com os profissionais responsáveis.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Visão geral"
        description="O que precisa da sua atenção hoje."
        badge={mode === "demo" ? <DemoBadge /> : undefined}
        actions={can(actor.role, "assessment.write") && <ButtonLink href="/app/avaliacoes/nova">Nova avaliação</ButtonLink>}
      />
      {areas && !areas.unclassified && areas.areas.length === 0 && (
        <InfoNote tone="caution">
          {myAreas.data?.requests.some((r) => r.status === "pendente")
            ? "Seu pedido de área está em análise. Enquanto isso, alunos, avaliações e treinos ficam fechados."
            : myAreas.data?.requests.some((r) => r.status === "recusado")
              ? "Seu pedido de área foi recusado. Veja o motivo, corrija e envie de novo."
              : "Para começar, peça a liberação de Pilates, Musculação ou das duas."}{" "}
          <Link href="/app/areas" className="font-semibold underline">Abrir Áreas profissionais</Link>
        </InfoNote>
      )}
      {areas && areas.areas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {areas.areas.map((a) => <ButtonLink key={a} href={AREA_PATH[a]} variant="secondary" size="sm">Painel de {AREA_LABEL[a]}</ButtonLink>)}
          {myAreas.data?.requests.some((r) => r.status === "pendente") && <Badge tone="caution">Há pedido de área em análise</Badge>}
        </div>
      )}
      {data.status === "loading" && <Loading />}
      {data.status === "error" && <ErrorNote>Não foi possível carregar seus dados: {data.error}</ErrorNote>}
      {data.status === "ready" && data.data && (
        <>
          <dl className="grid gap-px overflow-hidden rounded-panel border border-theme-border bg-theme-border sm:grid-cols-3">
            {[
              { icon: Users, label: "Alunos sob sua responsabilidade", value: data.data.trainees.length, href: "/app/alunos" },
              { icon: ClipboardList, label: "Avaliações em rascunho", value: data.data.assessments.filter((a) => a.status === "draft").length, href: "/app/avaliacoes" },
              { icon: Dumbbell, label: "Treinos aguardando aprovação", value: data.data.plans.filter((p) => latest(p).status === "draft").length, href: "/app/treinos" },
            ].map(({ icon: Icon, label, value, href }) => (
              <Link key={label} href={href} className="group bg-theme-primary p-5 hover:bg-theme-secondary/60">
                <dt className="flex items-center gap-2 text-sm text-theme-muted">
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                </dt>
                <dd className="tabular mt-1 text-3xl font-bold">{value}</dd>
              </Link>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel className="p-5">
              <h2 className="mb-3 text-lg font-bold">Avaliações recentes</h2>
              {data.data.assessments.length === 0 ? (
                <EmptyState title="Nenhuma avaliação ainda" action={<ButtonLink href="/app/avaliacoes/nova">Começar a primeira</ButtonLink>} />
              ) : (
                <ul className="divide-y divide-theme-border">
                  {data.data.assessments.slice(0, 5).map((a) => {
                    const t = data.data!.trainees.find((x) => x.id === a.traineeId);
                    return (
                      <li key={a.id}>
                        <Link href={`/app/avaliacoes/${a.id}`} className="flex min-h-[52px] items-center justify-between gap-3 py-2 hover:text-theme-teal">
                          <span>
                            <span className="font-semibold">{t?.displayName ?? "Aluno"}</span>{" "}
                            <span className="text-sm text-theme-muted">{t?.code} · {formatDateBR(a.date)}</span>
                          </span>
                          <Badge tone={a.status === "completed" ? "success" : "neutral"}>{a.status === "completed" ? "Concluída" : "Rascunho"}</Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
            <Panel className="p-5">
              <h2 className="mb-3 text-lg font-bold">Treinos</h2>
              {data.data.plans.length === 0 ? (
                <EmptyState title="Nenhum treino criado">Crie um rascunho a partir da revisão de uma avaliação.</EmptyState>
              ) : (
                <ul className="divide-y divide-theme-border">
                  {data.data.plans.map((p) => {
                    const t = data.data!.trainees.find((x) => x.id === p.traineeId);
                    const l = latest(p);
                    return (
                      <li key={p.id}>
                        <Link href={`/app/treinos/${p.id}`} className="flex min-h-[52px] items-center justify-between gap-3 py-2 hover:text-theme-teal">
                          <span>
                            <span className="font-semibold">{p.title}</span> <span className="text-sm text-theme-muted">{t?.code}</span>
                          </span>
                          <span className="flex gap-1.5">
                            {published(p) && <Badge tone="success">Liberado para o aluno (v{published(p)!.number})</Badge>}
                            {l.status === "draft" && <Badge tone="caution">Rascunho v{l.number}</Badge>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
