"use client";

import React, { Suspense, useMemo, useState } from "react";
import PosturalEvolution from "@/components/posture/PosturalEvolution";
import { useSearchParams } from "next/navigation";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { DemoBadge, EmptyState, ErrorNote, Field, InfoNote, Loading, Panel, formatDateBR, inputClass } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bars, Ratio, TimeLine, type Point } from "@/components/charts/Charts";
import { aggregateMonthlyVolume, formatKgPtBR, type ExerciseSetRecord } from "@/lib/volume";
import { EXERCISE_BY_ID } from "@/lib/domain/exercise-library";
import { itemName } from "@/lib/catalog/bridge";
import { published } from "@/lib/domain/plans";
import { regionLabel } from "@/components/assessment/AnatomyMap";
import { FeatureGate } from "@/components/subscription/PlanNotices";
import { hasFeature } from "@/lib/subscription/entitlements";
import { compositionHistory, compositionSeries } from "@/lib/domain/body-composition";

export default function EvolucaoPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Evolucao />
    </Suspense>
  );
}

function Evolucao() {
  const { repo, actor, revision, mode, commercial } = useData();
  const dashboardOn = hasFeature(commercial.access, "consolidated_dashboard");
  const params = useSearchParams();
  const trainees = useAsync(() => repo.listTrainees(actor), [repo, actor, revision]);
  const [traineeId, setTraineeId] = useState(params.get("aluno") ?? "");
  const tid = traineeId || trainees.data?.[0]?.id || "";
  const selectedTrainee = trainees.data?.find((t) => t.id === tid) ?? null;

  const data = useAsync(async () => {
    if (!tid) return null;
    const [assessments, plans, logs] = await Promise.all([repo.listAssessments(actor, tid), repo.listPlans(actor, tid), repo.listLogs(actor, tid)]);
    return { assessments, plans, logs };
  }, [repo, actor, tid, revision]);

  const months = useMemo(() => Array.from(new Set((data.data?.logs ?? []).map((l) => l.date.slice(0, 7)))).sort(), [data.data]);
  const [month, setMonth] = useState("");
  const m = month || months[months.length - 1] || "";
  const [exercise, setExercise] = useState("");

  if (trainees.status === "loading") return <Loading />;
  if (trainees.status === "error") return <ErrorNote>{trainees.error}</ErrorNote>;
  if (!trainees.data?.length) return <EmptyState title="Nenhum aluno para acompanhar">Cadastre um aluno e libere um treino para ver a evolução.</EmptyState>;

  const d = data.data;
  const painPoints: Point[] = [];
  d?.assessments.forEach((a) => a.blocks.complaint.symptoms.forEach((s) => s.intensity !== null && painPoints.push({ date: a.date, value: s.intensity, context: `Avaliação v${a.version} — ${regionLabel(s.regionId)}` })));
  const bySessionDay = new Map<string, number>();
  d?.logs.forEach((l) => l.symptomIntensity !== null && bySessionDay.set(l.date, Math.max(bySessionDay.get(l.date) ?? 0, l.symptomIntensity)));
  bySessionDay.forEach((v, date) => painPoints.push({ date, value: v, context: "Maior valor relatado na sessão" }));
  painPoints.sort((a, b) => a.date.localeCompare(b.date));

  const tests = new Map<string, Point[]>();
  d?.assessments.forEach((a) => a.blocks.functional.tests.forEach((t) => t.value !== null && t.name && tests.set(`${t.name}|${t.unit}`, [...(tests.get(`${t.name}|${t.unit}`) ?? []), { date: t.date, value: t.value, context: `Avaliação v${a.version}` }])));

  const composition = compositionSeries(d?.assessments ?? []);
  const compHistory = compositionHistory(d?.assessments ?? []);

  const records: ExerciseSetRecord[] = (d?.logs ?? []).map((l) => ({
    id: l.id, assessmentId: "", exerciseName: EXERCISE_BY_ID.get(l.prescribedId)?.name ?? l.prescribedId, date: l.date,
    setNumber: l.setNumber, reps: l.reps ?? 0, loadKg: l.loadKg ?? 0, isCompleted: l.completed, modality: l.modality,
  }));
  const vol = m ? aggregateMonthlyVolume(records, m) : null;

  const plan = d?.plans.find((p) => published(p));
  const doneDays = new Set((d?.logs ?? []).filter((l) => l.completed && l.date.startsWith(m)).map((l) => l.date)).size;
  let planned = 0;
  if (plan && m) {
    const [y, mo] = m.split("-").map(Number);
    const first = new Date(Date.UTC(y, mo - 1, 1));
    const last = new Date(Date.UTC(y, mo, 0));
    const start = new Date(`${plan.startDate}T00:00:00Z`);
    const end = new Date(start.getTime() + plan.weeks * 7 * 864e5);
    const from = start > first ? start : first;
    const to = end < last ? end : last;
    const days = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 864e5) + 1);
    planned = Math.round((days / 7) * plan.frequencyPerWeek);
  }

  const kgExercises = Array.from(new Set((d?.logs ?? []).filter((l) => l.loadKg !== null).map((l) => l.prescribedId)));
  const pv = plan ? published(plan) : undefined;
  const exName = (pid: string) => {
    const item = pv?.sessions.flatMap((s) => s.items).find((i) => i.id === pid);
    return item ? itemName(item) : pid;
  };
  const ex = exercise || kgExercises[0] || "";
  const loadPoints: Point[] = [];
  if (ex) {
    const perDay = new Map<string, number>();
    (d?.logs ?? []).filter((l) => l.prescribedId === ex && l.completed && l.loadKg !== null).forEach((l) => perDay.set(l.date, Math.max(perDay.get(l.date) ?? 0, l.loadKg!)));
    perDay.forEach((v, date) => loadPoints.push({ date, value: v, context: "Maior carga concluída no dia" }));
    loadPoints.sort((a, b) => a.date.localeCompare(b.date));
  }
  const maxKg = Math.max(10, ...loadPoints.map((p) => p.value));

  return (
    <div className="space-y-6">
      <PageHeader title="Evolução" description="Sintomas, função, carga e adesão em gráficos separados, cada um com sua unidade." badge={mode === "demo" ? <DemoBadge /> : undefined} />
      <Panel className="grid gap-3 p-4 sm:grid-cols-3">
        <Field label="Aluno" htmlFor="ev-aluno">
          <select id="ev-aluno" className={inputClass} value={tid} onChange={(e) => { setTraineeId(e.target.value); setMonth(""); setExercise(""); }}>
            {trainees.data.map((t) => <option key={t.id} value={t.id}>{t.displayName} ({t.code})</option>)}
          </select>
        </Field>
        <Field label="Mês (volume e adesão)" htmlFor="ev-mes">
          <select id="ev-mes" className={inputClass} value={m} onChange={(e) => setMonth(e.target.value)} disabled={!months.length || !dashboardOn}>
            {!months.length && <option value="">Sem execuções registradas</option>}
            {months.map((x) => <option key={x} value={x}>{new Date(`${x}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}</option>)}
          </select>
        </Field>
        <Field label="Exercício (carga)" htmlFor="ev-ex">
          <select id="ev-ex" className={inputClass} value={ex} onChange={(e) => setExercise(e.target.value)} disabled={!kgExercises.length}>
            {!kgExercises.length && <option value="">Sem exercícios com carga em kg</option>}
            {kgExercises.map((x) => <option key={x} value={x}>{exName(x)}</option>)}
          </select>
        </Field>
      </Panel>

      {data.status === "loading" && <Loading />}
      {data.status === "error" && <ErrorNote>{data.error}</ErrorNote>}
      {d && (
        <div id="evolucao-graficos" className="grid scroll-mt-20 gap-6 lg:grid-cols-2">
          <Panel className="p-5"><TimeLine label="Intensidade dos sintomas relatados (0–10)" points={painPoints} yMin={0} yMax={10} unit="/10" /></Panel>
          <FeatureGate feature="consolidated_dashboard">
          <Panel className="p-5">
            <h2 className="mb-3 font-semibold">Sessões concluídas no mês</h2>
            {plan ? <Ratio done={doneDays} total={planned} label="sessões concluídas das previstas pelo treino disponível" /> : <p className="text-theme-muted">Nenhum treino liberado ainda, então não há sessões previstas para comparar.</p>}
            <p className="mt-3 text-sm text-theme-muted">Sessões previstas: vezes por semana do treino × semanas do mês em que o treino vale. Conta como sessão feita o dia com pelo menos uma série marcada.</p>
          </Panel>
          </FeatureGate>
          {dashboardOn && (
          <Panel className="p-5 lg:col-span-2">
            {vol ? (
              <>
                <Bars
                  label={`Volume de carga por semana. Total do mês: ${formatKgPtBR(vol.totalVolumeKg)} kg`}
                  unit="kg"
                  bars={vol.weeks.map((w) => ({ label: `Sem. ${w.weekIndex}`, sub: `${w.startDate.slice(8)}–${w.endDate.slice(8)}${w.isPartial ? " parcial" : ""}`, value: w.completedSetsCount === 0 ? null : w.volumeKg, note: w.hasNonWeightActivities ? "inclui séries sem carga externa (não somam kg)" : "" }))}
                />
                <p className="mt-3 text-sm text-theme-muted">Volume é repetições feitas × carga em kg, somando cada série feita uma vez. Séries planejadas que não foram feitas ficam de fora. Em exercício de um lado só, cada lado anotado conta como uma série. Peso do corpo, elástico, mola e exercício por tempo não entram em kg. É o volume total, sem separar por músculo. Mais volume não quer dizer, por si só, evolução melhor.</p>
              </>
            ) : (
              <p className="text-theme-muted">Sem execuções registradas para calcular volume.</p>
            )}
          </Panel>
          )}
          <Panel className="p-5"><TimeLine label={`Carga — ${ex ? exName(ex) : "exercício"}`} points={loadPoints} yMin={0} yMax={Math.ceil(maxKg / 5) * 5} unit="kg" color="rgb(var(--chart-bar))" /></Panel>
          <Panel className="space-y-6 p-5">
            {tests.size === 0 ? (
              <p className="text-theme-muted">Nenhum teste funcional registrado nas avaliações.</p>
            ) : (
              Array.from(tests.entries()).map(([k, pts]) => {
                const [name, unit] = k.split("|");
                const max = Math.max(...pts.map((p) => p.value));
                return <TimeLine key={k} label={`${name} (${unit})`} points={pts.sort((a, b) => a.date.localeCompare(b.date))} yMin={0} yMax={Math.ceil(max * 1.25) || 1} unit={unit} color="rgb(var(--chart-bar))" height={180} />;
              })
            )}
          </Panel>
          <Panel className="space-y-6 p-5 lg:col-span-2">
            <h2 className="font-semibold">Composição corporal</h2>
            {composition.length === 0 ? (
              <p className="text-theme-muted">Nenhuma composição corporal registrada nas avaliações.</p>
            ) : (
              <>
                <p className="text-sm text-theme-muted">Cada gráfico junta só medições do mesmo método e do mesmo aparelho, e separa o valor do aparelho do valor calculado pelo site. Se o aparelho muda, começa outro gráfico. Medidas sem nenhum valor não aparecem.</p>
                <div className="grid gap-6 lg:grid-cols-2">
                  {composition.map((s) => {
                    const { yMin, yMax } = niceRange(s.points.map((p) => p.value));
                    const caveats = s.points.filter((p) => p.caveats?.length);
                    return (
                      <div key={s.key} className="space-y-2">
                        <TimeLine label={`${s.label} (${s.unit}) — ${s.instrument}`} points={s.points} yMin={yMin} yMax={yMax} unit={s.unit} color="rgb(var(--chart-bar))" height={180} />
                        <p className="text-sm text-theme-muted">Origem: {s.sourceLabel}.</p>
                        {caveats.length > 0 && (
                          <ul className="space-y-1 rounded-control border border-status-caution-border bg-status-caution-bg p-2 text-sm text-status-caution-fg">
                            {caveats.map((p) => <li key={p.date + p.context}>{formatDateBR(p.date)}: {p.caveats!.join(" ")} Compare com cautela.</li>)}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <h3 className="font-semibold">Histórico das medições</h3>
                  <ol className="space-y-3">
                    {[...compHistory].reverse().map((h) => (
                      <li key={`${h.date}-${h.version}`} className="rounded-control border border-theme-border p-3 text-sm">
                        <p className="font-semibold text-[15px]">{formatDateBR(h.date)}{h.time && ` às ${h.time}`} · Avaliação v{h.version}</p>
                        <p className="text-theme-muted">{h.instrument} · {h.setup}</p>
                        <p className="text-theme-muted">Responsável: {h.responsible} · Origem dos valores: {h.sources.join("; ")}</p>
                        {h.changes.length > 0 && <p className="mt-1 text-status-caution-fg">Limita a comparação com a medição anterior: {h.changes.join(" ")}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}
          </Panel>
          <div className="lg:col-span-2"><InfoNote>Datas no horário de Brasília. A semana vai de segunda a domingo, e semanas incompletas vêm marcadas. O gráfico não inventa valores entre uma medição e outra.</InfoNote></div>
        </div>
      )}
      {selectedTrainee && <PosturalEvolution key={selectedTrainee.id} trainee={selectedTrainee} />}
    </div>
  );
}

function niceRange(values: number[]) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pad = Math.max((max - min) * 0.25, Math.abs(max) * 0.05, 1);
  const raw = (max + pad - Math.max(0, min - pad)) / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw)!;
  const yMin = Math.max(0, Math.floor((min - pad) / step) * step);
  const yMax = Math.max(yMin + 5 * step, Math.ceil((max + pad) / step) * step);
  return { yMin, yMax: yMin + Math.ceil((yMax - yMin) / (5 * step)) * 5 * step };
}
