"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, Button, ErrorNote, Field, InfoNote, Loading, Panel, inputClass } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  AREAS,
  AREA_LABEL,
  AREA_PATH,
  COUNCIL_LABEL,
  PROFESSION_LABEL,
  STATUS_LABEL,
  UFS,
  areaRequestProblem,
  councilFor,
  ruleFor,
  type Area,
  type AreaEvent,
  type AreaRequest,
  type Profession,
} from "@/lib/domain/professional-areas";

const EVENT_LABEL: Record<AreaEvent["action"], string> = {
  enviado: "Pedido enviado",
  reenviado: "Dados corrigidos e reenviados",
  aprovado: "Aprovado pela equipe",
  recusado: "Recusado pela equipe",
  correcao_enviada: "Correção do registro enviada",
  correcao_aprovada: "Correção aprovada pela equipe",
  correcao_recusada: "Correção recusada pela equipe",
  regra_desativada: "Área encerrada: a regra que permitia a aprovação foi desativada",
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "";

function StatusBadge({ r }: { r?: AreaRequest }) {
  if (!r) return <Badge>Não pedida</Badge>;
  if (r.status === "aprovado") return <Badge tone="success">{STATUS_LABEL.aprovado}</Badge>;
  if (r.status === "recusado") return <Badge tone="danger">{STATUS_LABEL.recusado}</Badge>;
  return <Badge tone="caution">{STATUS_LABEL.pendente}</Badge>;
}

export default function AreasPage() {
  const { repo, actor, revision, bump } = useData();
  const allowed = actor.role === "teacher" || actor.role === "physiotherapist";
  const data = useAsync(() => (allowed ? repo.getMyAreas(actor) : Promise.resolve(null)), [repo, actor, revision, allowed]);
  const byArea = useMemo(() => new Map((data.data?.requests ?? []).map((r) => [r.area, r])), [data.data]);
  const last = data.data?.requests[0];

  const [form, setForm] = useState({ areas: [] as Area[], profession: "" as Profession | "", registryNumber: "", registryUf: "", note: "" });
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!last) return;
    setForm((f) => (f.profession ? f : { ...f, profession: last.profession, registryNumber: last.registryNumber ?? "", registryUf: last.registryUf ?? "" }));
  }, [last]);

  if (!allowed) {
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title="Áreas profissionais" />
        <InfoNote>Áreas profissionais valem para contas de profissionais. {actor.role === "pe_student" ? "Como estudante, você trabalha nos casos didáticos com a supervisão do seu professor." : ""}</InfoNote>
      </div>
    );
  }

  const council = form.profession ? councilFor(form.profession) : null;
  const rules = data.data?.rules ?? [];
  const noRule = form.profession
    ? form.areas.filter((a) => {
        const r = ruleFor(rules, a, form.profession as Profession, council);
        return !r || !r.active;
      })
    : [];

  const toggle = (a: Area) => setForm((f) => ({ ...f, areas: f.areas.includes(a) ? f.areas.filter((x) => x !== a) : [...f.areas, a] }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setOk(null);
    if (!form.areas.length) return setErr("Marque pelo menos uma área.");
    if (!form.profession) return setErr("Informe a profissão.");
    const inputs = form.areas.map((area) => ({ area, profession: form.profession as Profession, council, registryNumber: form.registryNumber, registryUf: form.registryUf, note: form.note }));
    const why = inputs.map(areaRequestProblem).find(Boolean);
    if (why) return setErr(why);
    setSending(true);
    try {
      const sent: AreaRequest[] = [];
      for (const i of inputs) sent.push(await repo.submitAreaRequest(actor, i));
      const names = (list: AreaRequest[]) => list.map((r) => AREA_LABEL[r.area]).join(" e ");
      const corrections = sent.filter((r) => r.status === "aprovado" && r.correction);
      const others = sent.filter((r) => !(r.status === "aprovado" && r.correction));
      setOk(
        [
          others.length ? `Pedido enviado para ${names(others)}. A equipe confere o registro e responde aqui.` : "",
          corrections.length ? `Correção enviada para ${names(corrections)}. O painel continua aberto com o registro aprovado enquanto a equipe confere o novo.` : "",
        ].filter(Boolean).join(" "),
      );
      setForm((f) => ({ ...f, areas: [], note: "" }));
      bump();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Áreas profissionais"
        description="Sua profissão e o registro no conselho ficam separados da área em que você atua. Cada área passa pela revisão da equipe, e o painel dela abre depois da aprovação."
      />
      {data.status === "loading" && !data.data && <Loading />}
      {data.status === "error" && <ErrorNote>{data.error}</ErrorNote>}

      {data.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {AREAS.map((a) => {
              const r = byArea.get(a);
              return (
                <Panel key={a} className="space-y-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">{AREA_LABEL[a]}</h2>
                    <StatusBadge r={r} />
                  </div>
                  {!r && <p className="text-[15px] text-theme-muted">Você ainda não pediu esta área.</p>}
                  {r && (
                    <dl className="space-y-1 text-[15px]">
                      <div><dt className="inline text-theme-muted">Profissão: </dt><dd className="inline">{PROFESSION_LABEL[r.profession]}</dd></div>
                      {r.council && <div><dt className="inline text-theme-muted">Registro: </dt><dd className="inline tabular">{r.council} {r.registryNumber}/{r.registryUf}</dd></div>}
                      <div><dt className="inline text-theme-muted">Enviado em: </dt><dd className="inline">{when(r.submittedAt)}</dd></div>
                      {r.decidedAt && <div><dt className="inline text-theme-muted">Decidido em: </dt><dd className="inline">{when(r.decidedAt)}</dd></div>}
                    </dl>
                  )}
                  {r?.status === "recusado" && r.decisionReason && (
                    <p className="flex gap-2 rounded-control border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden /> <span><strong>Motivo:</strong> {r.decisionReason} Corrija os dados abaixo e envie de novo.</span>
                    </p>
                  )}
                  {r?.status === "pendente" && (
                    <p className="flex gap-2 text-sm text-theme-muted"><Clock className="h-4 w-4 shrink-0" aria-hidden /> A equipe está conferindo o registro. Você pode corrigir os dados enquanto isso.</p>
                  )}
                  {r?.status === "aprovado" && r.correction && (
                    <p className="flex gap-2 rounded-control border border-status-caution-border bg-status-caution-bg p-3 text-sm text-status-caution-fg">
                      <Clock className="h-4 w-4 shrink-0" aria-hidden />
                      <span>
                        <strong>Correção em análise</strong>
                        {r.correction.council ? `: ${r.correction.council} ${r.correction.registryNumber}/${r.correction.registryUf}` : `: ${PROFESSION_LABEL[r.correction.profession]}, sem registro em conselho`}
                        {r.correctionSubmittedAt ? `, enviada em ${when(r.correctionSubmittedAt)}` : ""}. O painel continua aberto com o registro aprovado até a equipe decidir.
                      </span>
                    </p>
                  )}
                  {r?.status === "aprovado" && !r.correction && r.correctionRefusal && (
                    <p className="flex gap-2 rounded-control border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden /> <span><strong>Correção recusada:</strong> {r.correctionRefusal} O registro aprovado continua valendo.</span>
                    </p>
                  )}
                  {r?.status === "aprovado" && (
                    <Link href={AREA_PATH[a]} className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-theme-text underline underline-offset-2">
                      <CheckCircle2 className="h-4 w-4 text-status-success-fg" aria-hidden /> Abrir o painel de {AREA_LABEL[a]}
                    </Link>
                  )}
                </Panel>
              );
            })}
          </div>

          <Panel className="p-5">
            <h2 className="text-lg font-bold">Pedir uma área ou corrigir os dados</h2>
            <p className="mt-1 text-[15px] text-theme-muted">
              Se você mudar o registro de uma área já aprovada, o painel dela continua aberto com o registro aprovado enquanto a equipe confere o novo.
            </p>
            <form className="mt-5 grid gap-5 sm:grid-cols-2" onSubmit={submit} noValidate>
              <fieldset className="sm:col-span-2">
                <legend className="mb-2 text-sm font-semibold">Áreas <span className="text-status-danger-fg">*</span></legend>
                <div className="flex flex-wrap gap-3">
                  {AREAS.map((a) => (
                    <label key={a} className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-theme-border px-3">
                      <input type="checkbox" checked={form.areas.includes(a)} onChange={() => toggle(a)} className="h-4 w-4" />
                      {AREA_LABEL[a]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Profissão" htmlFor="profissao" required>
                <select id="profissao" className={inputClass} value={form.profession} onChange={(e) => setForm({ ...form, profession: e.target.value as Profession })}>
                  <option value="">Escolha…</option>
                  {(Object.keys(PROFESSION_LABEL) as Profession[]).map((p) => <option key={p} value={p}>{PROFESSION_LABEL[p]}</option>)}
                </select>
              </Field>
              <Field label="Conselho" htmlFor="conselho" hint={council ? COUNCIL_LABEL[council] : "Escolha a profissão primeiro."}>
                <input id="conselho" className={inputClass} value={council ?? (form.profession === "outra" ? "Sem conselho previsto" : "")} readOnly aria-readonly="true" />
              </Field>
              {council && (
                <>
                  <Field label="Número do registro" htmlFor="numero" required hint="Só os números e, se houver, a letra da categoria (ex.: 012345-G).">
                    <input id="numero" className={inputClass} inputMode="text" autoComplete="off" maxLength={12} value={form.registryNumber} onChange={(e) => setForm({ ...form, registryNumber: e.target.value })} />
                  </Field>
                  <Field label="UF do registro" htmlFor="uf" required>
                    <select id="uf" className={inputClass} value={form.registryUf} onChange={(e) => setForm({ ...form, registryUf: e.target.value })}>
                      <option value="">Escolha…</option>
                      {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </Field>
                </>
              )}
              <div className="sm:col-span-2">
                <Field label="Observação para a equipe (opcional)" htmlFor="obs">
                  <textarea id="obs" rows={3} maxLength={1000} className={`${inputClass} py-2`} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </Field>
              </div>
              <div className="space-y-3 sm:col-span-2">
                {noRule.length > 0 && (
                  <InfoNote tone="caution">
                    Hoje não há regra ativa para aprovar {noRule.map((a) => AREA_LABEL[a]).join(" e ")} com {PROFESSION_LABEL[form.profession as Profession]}. O pedido fica registrado, mas só pode ser aprovado quando a equipe confirmar a regra em fonte oficial.
                  </InfoNote>
                )}
                <InfoNote>Informar a profissão e o registro não libera o acesso sozinho. A equipe confere os dados antes de aprovar.</InfoNote>
                {err && <ErrorNote>{err}</ErrorNote>}
                {ok && <p role="status" className="rounded-control border border-status-success-border bg-status-success-bg p-3 text-sm text-status-success-fg">{ok}</p>}
                <Button type="submit" disabled={sending} aria-busy={sending}>{sending ? "Enviando…" : "Enviar para análise"}</Button>
              </div>
            </form>
          </Panel>

          {data.data.events.length > 0 && (
            <Panel className="p-5">
              <h2 className="text-lg font-bold">Histórico</h2>
              <ol className="mt-3 divide-y divide-theme-border">
                {[...data.data.events].reverse().map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[15px]">
                    <span>
                      <strong className="font-semibold">{AREA_LABEL[e.area]}</strong>: {EVENT_LABEL[e.action]}
                      {e.reason ? <span className="text-theme-muted">. Motivo: {e.reason}</span> : null}
                    </span>
                    <span className="text-sm text-theme-muted">{when(e.createdAt)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-sm text-theme-muted">Datas no horário de Brasília.</p>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
