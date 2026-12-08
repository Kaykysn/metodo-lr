"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Eye, Printer } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, Button, ButtonLink, DemoBadge, EmptyState, ErrorNote, Field, InfoNote, Loading, Panel, formatDateBR, inputClass } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { approve, estimateMinutes, latest, practitionerView, proposeNewVersion, publish, published } from "@/lib/domain/plans";
import { can, ROLE_LABEL } from "@/lib/domain/roles";
import { DEMO_ACTORS } from "@/lib/data/seed";
import { ItemSummary, weeklySetsByMuscle } from "@/components/training/format";
import type { PlanVersion, TrainingPlan } from "@/lib/domain/types";
import { canPerform, hasFeature } from "@/lib/subscription/entitlements";
import { useCreateBlock } from "@/components/subscription/PlanNotices";
import { itemName, useCatalogHydration } from "@/lib/catalog/bridge";
import { AREA_LABEL, PILATES_MODALITIES, canUseArea, type Area } from "@/lib/domain/professional-areas";
import { loadProgression } from "@/lib/domain/load-progression";

const STATUS: Record<PlanVersion["status"], { label: string; tone: "caution" | "accent" | "success" | "neutral" }> = {
  draft: { label: "Rascunho", tone: "caution" },
  approved: { label: "Aprovado", tone: "accent" },
  published: { label: "Liberado para o aluno", tone: "success" },
  superseded: { label: "Substituído", tone: "neutral" },
};

function VersionView({ v, plan, studentView }: { v: PlanVersion; plan: TrainingPlan; studentView: boolean }) {
  useCatalogHydration(v.sessions.flatMap((s) => s.items.map((i) => i.exerciseId)));
  const perWeek = Math.max(1, Math.round(plan.frequencyPerWeek / Math.max(1, v.sessions.length)));
  const weekly = weeklySetsByMuscle(v.sessions, Object.fromEntries(v.sessions.map((s) => [s.id, perWeek])));
  return (
    <div className="space-y-6">
      {v.sessions.map((s) => {
        const est = estimateMinutes(s);
        return (
          <section key={s.id} className="break-inside-avoid">
            <h3 className="mb-2 text-lg font-bold">
              Sessão {s.name}
              {s.modality && <span className="ml-2 align-middle text-sm font-medium text-theme-muted">· {PILATES_MODALITIES.find((m) => m.id === s.modality)?.label ?? s.modality}</span>}
            </h3>
            {s.notes && <p className="mb-2 whitespace-pre-line text-[15px] text-theme-muted">{s.notes}</p>}
            {s.items.length === 0 ? (
              <p className="text-theme-muted">Sessão vazia.</p>
            ) : (
              <ol className="divide-y divide-theme-border rounded-panel border border-theme-border">
                {s.items.map((it, i) => (
                  <li key={it.id} className="flex gap-3 p-4">
                    <span className="tabular w-6 font-bold text-theme-muted">{i + 1}</span>
                    <ItemSummary item={it} showPrivate={!studentView} />
                  </li>
                ))}
              </ol>
            )}
            {s.items.length > 0 && <p className="mt-2 text-sm text-theme-muted"><span className="tabular font-semibold text-theme-text">≈ {est.minutes} min</span> · {est.basis}</p>}
          </section>
        );
      })}
      {!studentView && weekly.length > 0 && (
        <section className="break-inside-avoid">
          <h3 className="mb-1 text-lg font-bold">Resumo semanal de séries</h3>
          <p className="mb-2 text-sm text-theme-muted">
            Conta feita com {plan.frequencyPerWeek} treinos por semana. {v.sessions.length === 1 ? "Como o plano tem 1 sessão, ela é feita" : `Como o plano tem ${v.sessions.length} sessões, cada uma é feita`} {perWeek === 1 ? "1 vez" : `${perWeek} vezes`} por semana. Cada série vale para todos os músculos principais do exercício. Os secundários não entram na conta.
          </p>
          <table className="w-full max-w-md text-left text-[15px]">
            <caption className="sr-only">Séries semanais por grupo muscular</caption>
            <thead className="text-sm text-theme-muted"><tr><th scope="col" className="py-1">Músculo principal</th><th scope="col" className="py-1 text-right">Séries/semana</th></tr></thead>
            <tbody className="divide-y divide-theme-border">
              {weekly.map(([m, n]) => <tr key={m}><td className="py-1.5">{m}</td><td className="tabular py-1.5 text-right">{n}</td></tr>)}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

export default function TreinoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { repo, actor, revision, bump, commercial, areas } = useData();
  const createBlock = useCreateBlock();
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const data = useAsync(async () => {
    const plan = await repo.getPlan(actor, id);
    if (!plan) return null;
    const [trainee, logs] = await Promise.all([
      repo.getTrainee(actor, plan.traineeId),
      plan.area === "musculacao" ? repo.listLogs(actor, plan.traineeId).catch(() => []) : Promise.resolve([]),
    ]);
    return { plan, trainee, logs };
  }, [repo, actor, id, revision]);

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNote>{data.error}</ErrorNote>;
  if (!data.data) return <EmptyState title="Treino não encontrado" action={<ButtonLink href="/app/treinos" variant="secondary">Voltar</ButtonLink>}>Confira o endereço ou volte à lista.</EmptyState>;

  const { plan, trainee, logs } = data.data;
  const l = latest(plan);
  const pub = published(plan);
  const act = async (fn: (p: TrainingPlan) => TrainingPlan) => {
    setErr(null);
    try {
      await repo.savePlan(actor, fn(plan));
      bump();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const archived = !!trainee?.archivedAt;
  const may = (a: Parameters<typeof can>[1]) => !archived && canPerform(actor.role, commercial.access, a);
  const studentPreview = practitionerView(plan, { id: "preview", name: "Prévia", role: "practitioner", traineeId: plan.traineeId });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Link href={`/app/alunos/${plan.traineeId}`} className="hover:underline">{trainee?.displayName} · {trainee?.code}</Link>
            {plan.isDemo && <DemoBadge />}
            <Badge tone={plan.area ? "accent" : "neutral"}>{plan.area ? AREA_LABEL[plan.area] : "Sem classificação"}</Badge>
          </span>
        }
        title={plan.title}
        description={`Início ${formatDateBR(plan.startDate)} · ${plan.weeks} semanas · ${plan.frequencyPerWeek} sessões por semana`}
        actions={
          <>
            {l.status === "draft" && can(actor.role, "plan.draft") && <ButtonLink href={`/app/treinos/${plan.id}/editar`}>Editar rascunho</ButtonLink>}
            {l.status === "draft" && may("plan.approve") && <Button variant="secondary" onClick={() => act((p) => approve(p, actor))}>Aprovar versão {l.number}</Button>}
            {l.status === "approved" && may("plan.publish") && <Button onClick={() => act((p) => publish(p, actor))}>Liberar para o aluno</Button>}
            {l.status !== "draft" && may("plan.draft") && <Button variant="secondary" onClick={() => act((p) => proposeNewVersion(p, actor, "Nova versão a partir da anterior"))}>Criar nova versão</Button>}
            {may("plan.draft") && plan.ownerId === actor.id && hasFeature(commercial.access, "plan_reuse") && (
              <ButtonLink variant="ghost" href={`/app/treinos/novo?origem=${plan.id}`}>Reaproveitar como novo rascunho</ButtonLink>
            )}
            <Button variant="ghost" onClick={() => setPreview((v) => !v)} aria-pressed={preview}><Eye className="h-4 w-4" aria-hidden="true" /> {preview ? "Ver como professor" : "Ver como o aluno vê"}</Button>
            <Button variant="ghost" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Imprimir</Button>
          </>
        }
      />
      {err && <ErrorNote>{err}</ErrorNote>}
      {createBlock && can(actor.role, "plan.draft") && <InfoNote tone="caution">{createBlock} O aluno continua vendo o treino que já foi liberado.</InfoNote>}
      {archived && <InfoNote>Aluno arquivado: o histórico fica para consulta. Reative o aluno para criar versões.</InfoNote>}
      {actor.role === "pe_student" && l.status === "draft" && <InfoNote>Como estudante, você prepara o rascunho. Quem aprova e libera para o aluno é o professor responsável.</InfoNote>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Panel className="p-5 sm:p-6">
          {preview ? (
            <>
              <h2 className="mb-1 text-lg font-bold">Como o aluno verá</h2>
              {studentPreview ? (
                <>
                  <p className="mb-4 text-sm text-theme-muted">Versão {studentPreview.number}, liberada. O aluno não vê as notas privadas nem o motivo das sugestões.</p>
                  <VersionView v={studentPreview} plan={plan} studentView />
                </>
              ) : (
                <p className="text-theme-muted">O aluno ainda não vê nada: nenhuma versão foi liberada.</p>
              )}
            </>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">Versão {l.number}</h2>
                <Badge tone={STATUS[l.status].tone}>{STATUS[l.status].label}</Badge>
                {l.manualDraft && <Badge>Manual</Badge>}
              </div>
              {pub && pub.id !== l.id && <InfoNote>O aluno continua vendo a versão {pub.number} até esta ser aprovada e liberada.</InfoNote>}
              <div className="mt-4"><VersionView v={l} plan={plan} studentView={false} /></div>
            </>
          )}
        </Panel>

        <aside className="space-y-4 print:hidden">
          {plan.area === "musculacao" && <LoadPanel plan={plan} logs={logs} />}
          {plan.ownerId === actor.id && can(actor.role, "plan.draft") && <AreaTools plan={plan} areas={areas?.areas ?? []} onDone={bump} canSave={canUseArea(areas ?? undefined, plan.area)} />}
          <Panel className="p-4">
            <h2 className="mb-2 font-bold">Histórico de versões</h2>
            <ol className="space-y-3 text-sm">
              {[...plan.versions].reverse().map((v) => {
                const author = DEMO_ACTORS.find((a) => a.id === v.authorId);
                return (
                  <li key={v.id} className="border-l border-theme-border pl-3">
                    <p className="font-semibold">v{v.number} <Badge tone={STATUS[v.status].tone}>{STATUS[v.status].label}</Badge></p>
                    <p className="text-theme-muted">{v.changeNote}</p>
                    <p className="text-theme-muted">Autor: {author ? `${author.name} (${ROLE_LABEL[author.role]})` : v.authorId} · {formatDateBR(v.createdAt)}</p>
                    {v.approvedAt && <p className="text-theme-muted">Aprovada em {formatDateBR(v.approvedAt)}</p>}
                    {v.sourceAssessmentId && <Link className="text-theme-teal underline" href={`/app/avaliacoes/${v.sourceAssessmentId}`}>Avaliação v{v.sourceAssessmentVersion}</Link>}
                    {v.suggestionTrace && <p className="text-theme-muted">Regras: {v.suggestionTrace.ruleIds.join(", ")} ({v.suggestionTrace.ruleVersion})</p>}
                  </li>
                );
              })}
            </ol>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function LoadPanel({ plan, logs }: { plan: TrainingPlan; logs: Parameters<typeof loadProgression>[1] }) {
  const tracks = loadProgression(plan, logs);
  useCatalogHydration(tracks.map((t) => t.exerciseId));
  return (
    <Panel className="p-4">
      <h2 className="mb-1 font-bold">Progressão de carga</h2>
      <p className="mb-3 text-sm text-theme-muted">Maior carga das séries concluídas que o aluno registrou, por dia.</p>
      {tracks.length === 0 ? (
        <p className="text-sm text-theme-muted">Nenhum exercício desta ficha usa carga em kg.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {tracks.map((t) => {
            const last = t.points[t.points.length - 1];
            return (
              <li key={t.prescribedId} className="border-l border-theme-border pl-3">
                <p className="font-semibold">{itemName({ exerciseId: t.exerciseId })} <span className="font-normal text-theme-muted">· sessão {t.sessionName}</span></p>
                <p className="tabular text-theme-muted">
                  Prescrito: {t.prescribedKg === null ? "a definir" : `${t.prescribedKg} kg`}
                  {last ? ` · último registro ${last.maxKg} kg em ${formatDateBR(last.date)}` : " · sem registros"}
                </p>
                {t.changeKg !== null && (
                  <p className="tabular">
                    {t.changeKg > 0 ? `+${t.changeKg} kg` : t.changeKg < 0 ? `${t.changeKg} kg` : "Sem mudança"} desde {formatDateBR(t.points[0].date)} ({t.points.length} dias registrados)
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Link href={`/app/evolucao?aluno=${plan.traineeId}`} className="mt-3 inline-block text-sm font-semibold text-theme-teal underline">Ver gráficos na Evolução</Link>
    </Panel>
  );
}

function AreaTools({ plan, areas, canSave, onDone }: { plan: TrainingPlan; areas: Area[]; canSave: boolean; onDone: () => void }) {
  const { repo, actor } = useData();
  const [target, setTarget] = useState<Area | "">("");
  const [tpl, setTpl] = useState({ title: plan.title, modality: "", description: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      onDone();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const classify = () => target && run(() => repo.savePlan(actor, { ...plan, area: target }), `Treino classificado como ${AREA_LABEL[target]}.`);
  const saveTemplate = () => {
    if (!plan.area) return;
    const sessions = (published(plan) ?? latest(plan)).sessions.map((s) => ({ ...s, items: s.items.map((it) => ({ ...it, privateNote: "", reviewCriteria: "" })) }));
    return run(() => repo.saveTemplate(actor, { area: plan.area!, modality: tpl.modality, title: tpl.title.trim(), description: tpl.description.trim(), sessions }), "Modelo salvo. Ele aparece no painel da área.");
  };
  if (!plan.area && !areas.length) return null;
  return (
    <Panel className="p-4">
      <h2 className="mb-2 font-bold">Área do treino</h2>
      {!plan.area ? (
        <div className="space-y-3 text-sm">
          <p className="text-theme-muted">Este treino é anterior às áreas e está sem classificação. Classifique numa área aprovada para ele aparecer no painel dela.</p>
          <Field label="Classificar como" htmlFor="cls">
            <select id="cls" className={inputClass} value={target} onChange={(e) => setTarget(e.target.value as Area | "")}>
              <option value="">Escolha…</option>
              {areas.map((a) => <option key={a} value={a}>{AREA_LABEL[a]}</option>)}
            </select>
          </Field>
          <Button size="sm" variant="secondary" disabled={!target || busy} onClick={classify}>Classificar</Button>
        </div>
      ) : canSave ? (
        <div className="space-y-3 text-sm">
          <p className="text-theme-muted">Guarde a estrutura deste treino como modelo de {AREA_LABEL[plan.area]}. Notas privadas e critérios do aluno ficam de fora.</p>
          <Field label="Nome do modelo" htmlFor="tpt">
            <input id="tpt" className={inputClass} maxLength={120} value={tpl.title} onChange={(e) => setTpl({ ...tpl, title: e.target.value })} />
          </Field>
          <Field label={plan.area === "pilates" ? "Modalidade" : "Foco (opcional)"} htmlFor="tpm">
            {plan.area === "pilates" ? (
              <select id="tpm" className={inputClass} value={tpl.modality} onChange={(e) => setTpl({ ...tpl, modality: e.target.value })}>
                <option value="">Mista ou não definida</option>
                {PILATES_MODALITIES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            ) : (
              <input id="tpm" className={inputClass} maxLength={40} placeholder="ex.: membros inferiores" value={tpl.modality} onChange={(e) => setTpl({ ...tpl, modality: e.target.value })} />
            )}
          </Field>
          <Field label="Descrição (opcional)" htmlFor="tpd">
            <textarea id="tpd" className={`${inputClass} min-h-[64px] py-2`} maxLength={2000} value={tpl.description} onChange={(e) => setTpl({ ...tpl, description: e.target.value })} />
          </Field>
          <Button size="sm" variant="secondary" disabled={busy || !tpl.title.trim()} onClick={saveTemplate}>Salvar como modelo</Button>
        </div>
      ) : (
        <p className="text-sm text-theme-muted">Sua conta não tem {AREA_LABEL[plan.area]} aprovada no momento.</p>
      )}
      {msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-status-success-fg" : "text-status-danger-fg"}`}>{msg.text}</p>}
    </Panel>
  );
}
