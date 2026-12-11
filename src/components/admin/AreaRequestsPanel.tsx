"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, RefreshCw, XCircle } from "lucide-react";
import { DemoRepository, type AdminAreaOverview, type AdminAreaRequest } from "@/lib/data/repository";
import { SupabaseRepository } from "@/lib/data/supabase-repository";
import { DEMO_ACTORS } from "@/lib/data/seed";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Actor } from "@/lib/domain/types";
import { AREA_LABEL, COUNCIL_LABEL, PROFESSION_LABEL, STATUS_LABEL, approvalBlocker, approvalsUnderRule, correctionBlocker, ruleChangeProblem, ruleOffReason, type AreaRule, type AreaStatus } from "@/lib/domain/professional-areas";

const TZ = "America/Sao_Paulo";
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "";

const TONE: Record<AreaStatus, string> = {
  pendente: "border-status-caution-border bg-status-caution-bg text-status-caution-fg",
  aprovado: "border-status-success-border bg-status-success-bg text-status-success-fg",
  recusado: "border-status-danger-border bg-status-danger-bg text-status-danger-fg",
};

const FILTERS: { id: AreaStatus | "all"; label: string }[] = [
  { id: "pendente", label: "Pendentes" },
  { id: "aprovado", label: "Aprovados" },
  { id: "recusado", label: "Recusados" },
  { id: "all", label: "Todos" },
];

const ACTION_LABEL = {
  enviado: "Enviado",
  reenviado: "Reenviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  correcao_enviada: "Correção enviada",
  correcao_aprovada: "Correção aprovada",
  correcao_recusada: "Correção recusada",
  regra_desativada: "Revogado: regra desativada",
} as const;

const waiting = (r: AdminAreaRequest) => r.status === "pendente" || !!r.correction;

const btn = "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50";

export default function AreaRequestsPanel() {
  const real = isSupabaseConfigured;
  const repo = useMemo(() => {
    const db = real ? getSupabaseBrowserClient() : null;
    return db ? new SupabaseRepository(db) : new DemoRepository();
  }, [real]);
  const [actor, setActor] = useState<Actor | null>(real ? null : DEMO_ACTORS.find((a) => a.role === "admin") ?? null);
  const [data, setData] = useState<AdminAreaOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AreaStatus | "all">("pendente");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!real) return;
    const client = getSupabaseBrowserClient();
    void client?.auth.getUser().then(({ data: u }) => u.user && setActor({ id: u.user.id, name: "Administração", role: "admin" }));
  }, [real]);

  const reload = useCallback(async () => {
    if (!actor) return;
    try {
      setData(await repo.adminListAreaRequests(actor));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar os pedidos de área.");
    }
  }, [repo, actor]);
  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "A ação não foi concluída.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const matches = (r: AdminAreaRequest, f: AreaStatus | "all") => f === "all" || (f === "pendente" ? waiting(r) : r.status === f);
  const items = (data?.items ?? []).filter((r) => matches(r, filter));
  const count = (s: AreaStatus) => (data?.items ?? []).filter((r) => matches(r, s)).length;

  return (
    <section aria-labelledby="areas-title" className="space-y-4 rounded-2xl border border-theme-border bg-theme-primary p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="areas-title" className="text-lg font-bold text-theme-text">Áreas profissionais</h2>
          <p className="text-sm text-theme-muted">Cada área é decidida em separado. O registro informado não aprova nada sozinho.</p>
        </div>
        <button type="button" onClick={() => void reload()} className={`${btn} border-theme-border text-theme-text`}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Atualizar
        </button>
      </div>

      <div role="group" aria-label="Filtrar pedidos de área" className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`min-h-[36px] rounded-full border px-3 text-xs font-bold ${filter === f.id ? "border-theme-teal bg-theme-teal/10 text-theme-text" : "border-theme-border text-theme-muted"}`}>
            {f.label}
            {f.id !== "all" && data ? ` (${count(f.id)})` : ""}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-xl border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">{error}</p>}
      {!data && !error && <p className="text-sm text-theme-muted">Carregando…</p>}
      {data && items.length === 0 && <p className="text-sm text-theme-muted">Nenhum pedido neste filtro.</p>}

      <ul className="space-y-3">
        {items.map((r) => (
          <RequestCard
            key={r.id}
            r={r}
            rules={data!.rules}
            events={data!.events.filter((e) => e.requestId === r.id)}
            self={actor?.id ?? null}
            busy={busy}
            onDecide={(decision, reason) => run(r.id, () => repo.adminDecideAreaRequest(actor!, r.id, decision, reason))}
            onDecideCorrection={(decision, reason) => run(r.id, () => repo.adminDecideAreaCorrection(actor!, r.id, decision, reason))}
          />
        ))}
      </ul>

      {data && <RulesList rules={data.rules} requests={data.items} busy={busy} onSave={(rule) => run(rule.id, () => repo.adminSetAreaRule(actor!, rule))} />}
    </section>
  );
}

function CorrectionBlock({ r, rules, own, working, onDecide }: {
  r: AdminAreaRequest;
  rules: AreaRule[];
  own: boolean;
  working: boolean;
  onDecide: (d: "aprovado" | "recusado", reason: string) => Promise<boolean>;
}) {
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const c = r.correction;
  if (!c) return null;
  const blocker = correctionBlocker(rules, r);
  return (
    <div className="space-y-2 rounded-lg border border-status-caution-border bg-status-caution-bg/60 p-3 text-sm">
      <p className="font-semibold text-theme-text">Correção em análise{r.correctionSubmittedAt ? `, enviada em ${when(r.correctionSubmittedAt)}` : ""}</p>
      <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        <div><dt className="inline text-theme-muted">Profissão: </dt><dd className="inline text-theme-text">{PROFESSION_LABEL[c.profession]}</dd></div>
        <div><dt className="inline text-theme-muted">Registro novo: </dt><dd className="inline text-theme-text">{c.council ? `${COUNCIL_LABEL[c.council]} ${c.registryNumber}/${c.registryUf}` : "não informado"}</dd></div>
      </dl>
      <p className="text-theme-muted">A área continua aprovada com o registro anterior até você decidir.{c.council ? ` Confira o novo número na consulta pública do ${c.council} da UF ${c.registryUf}.` : ""}</p>
      {blocker && <p className="rounded-lg border border-status-caution-border bg-status-caution-bg p-2 text-status-caution-fg">{blocker}</p>}
      {!own && !refusing && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!!blocker || working} onClick={() => void onDecide("aprovado", "")} className={`${btn} border-status-success-border bg-status-success-bg text-status-success-fg`}>
            <Check className="h-4 w-4" aria-hidden /> Aprovar correção
          </button>
          <button type="button" disabled={working} onClick={() => setRefusing(true)} className={`${btn} border-status-danger-border text-status-danger-fg`}>
            <XCircle className="h-4 w-4" aria-hidden /> Recusar correção
          </button>
        </div>
      )}
      {refusing && (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onDecide("recusado", reason)) {
              setRefusing(false);
              setReason("");
            }
          }}
        >
          <label htmlFor={`why-c-${r.id}`} className="block text-xs font-bold text-theme-text">Motivo (o profissional vê este texto; a área continua aprovada)</label>
          <textarea id={`why-c-${r.id}`} required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full min-h-[72px] rounded-xl border border-theme-boundary/80 bg-theme-primary px-3 py-2 text-sm" placeholder="ex.: O novo número não aparece na consulta do conselho." />
          <div className="flex gap-2">
            <button type="submit" disabled={working || reason.trim().length < 5} className={`${btn} border-status-danger-border bg-status-danger-bg text-status-danger-fg`}>Confirmar</button>
            <button type="button" onClick={() => setRefusing(false)} className={`${btn} border-theme-border text-theme-text`}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}

function RequestCard({ r, rules, events, self, busy, onDecide, onDecideCorrection }: {
  r: AdminAreaRequest;
  rules: AreaRule[];
  events: AdminAreaOverview["events"];
  self: string | null;
  busy: string | null;
  onDecide: (d: "aprovado" | "recusado", reason: string) => Promise<boolean>;
  onDecideCorrection: (d: "aprovado" | "recusado", reason: string) => Promise<boolean>;
}) {
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const blocker = approvalBlocker(rules, r);
  const own = self !== null && r.userId === self;
  const working = busy === r.id;
  return (
    <li className="space-y-3 rounded-xl border border-theme-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-theme-text">{r.fullName}</p>
          <p className="break-all text-sm text-theme-muted">{r.email}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full border border-theme-border px-2.5 py-0.5 text-xs font-bold text-theme-text">{AREA_LABEL[r.area]}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-theme-muted">Profissão: </dt><dd className="inline text-theme-text">{PROFESSION_LABEL[r.profession]}</dd></div>
        <div><dt className="inline text-theme-muted">Registro: </dt><dd className="inline text-theme-text">{r.council ? `${COUNCIL_LABEL[r.council]} ${r.registryNumber}/${r.registryUf}` : "não informado"}</dd></div>
        <div><dt className="inline text-theme-muted">Enviado: </dt><dd className="inline text-theme-text">{when(r.submittedAt)}{r.submissionCount > 1 ? ` (${r.submissionCount}º envio)` : ""}</dd></div>
        {r.decidedAt && <div><dt className="inline text-theme-muted">Decidido: </dt><dd className="inline text-theme-text">{when(r.decidedAt)}{r.decidedBy === self ? " por você" : " pela administração"}</dd></div>}
      </dl>
      {r.note && <p className="rounded-lg bg-theme-secondary/60 p-2 text-sm text-theme-text">Observação: {r.note}</p>}
      {r.status === "recusado" && r.decisionReason && <p className="text-sm text-status-danger-fg">Motivo da recusa: {r.decisionReason}</p>}
      {r.status === "pendente" && r.council && (
        <p className="text-sm text-theme-muted">Confira o registro na consulta pública do {r.council} da UF {r.registryUf} antes de decidir.</p>
      )}
      {r.status !== "aprovado" && blocker && <p className="rounded-lg border border-status-caution-border bg-status-caution-bg p-2 text-sm text-status-caution-fg">{blocker}</p>}
      {r.status === "aprovado" && <CorrectionBlock r={r} rules={rules} own={own} working={working} onDecide={onDecideCorrection} />}
      {r.status === "aprovado" && !r.correction && r.correctionRefusal && <p className="text-sm text-theme-muted">Última correção recusada: {r.correctionRefusal}</p>}
      {own && <p className="text-sm text-theme-muted">Este pedido é seu: outra pessoa da administração precisa decidir.</p>}

      {!own && (
        <div className="flex flex-wrap gap-2">
          {r.status !== "aprovado" && (
            <button type="button" disabled={!!blocker || working} onClick={() => void onDecide("aprovado", "")} className={`${btn} border-status-success-border bg-status-success-bg text-status-success-fg`}>
              <Check className="h-4 w-4" aria-hidden /> Aprovar {AREA_LABEL[r.area]}
            </button>
          )}
          {!refusing && (
            <button type="button" disabled={working} onClick={() => setRefusing(true)} className={`${btn} border-status-danger-border text-status-danger-fg`}>
              <XCircle className="h-4 w-4" aria-hidden /> {r.status === "aprovado" ? "Revogar" : "Recusar"}
            </button>
          )}
        </div>
      )}
      {refusing && (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onDecide("recusado", reason)) {
              setRefusing(false);
              setReason("");
            }
          }}
        >
          <label htmlFor={`why-${r.id}`} className="block text-xs font-bold text-theme-text">Motivo (o profissional vê este texto)</label>
          <textarea id={`why-${r.id}`} required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full min-h-[72px] rounded-xl border border-theme-boundary/80 bg-theme-primary px-3 py-2 text-sm" placeholder="ex.: Não encontramos este número na consulta do CREF da UF informada." />
          <div className="flex gap-2">
            <button type="submit" disabled={working || reason.trim().length < 5} className={`${btn} border-status-danger-border bg-status-danger-bg text-status-danger-fg`}>Confirmar</button>
            <button type="button" onClick={() => setRefusing(false)} className={`${btn} border-theme-border text-theme-text`}>Cancelar</button>
          </div>
        </form>
      )}
      {events.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-theme-text">Histórico ({events.length})</summary>
          <ol className="mt-2 space-y-1 border-l border-theme-border pl-3 text-theme-muted">
            {[...events].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((e) => (
              <li key={e.id}>{when(e.createdAt)}: {ACTION_LABEL[e.action]}{e.reason ? `. ${e.reason}` : ""}</li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

function RulesList({ rules, requests, busy, onSave }: { rules: AreaRule[]; requests: AdminAreaRequest[]; busy: string | null; onSave: (r: AreaRule) => Promise<boolean> }) {
  return (
    <details className="rounded-xl border border-theme-border p-4">
      <summary className="cursor-pointer font-bold text-theme-text">Regras de elegibilidade ({rules.filter((r) => r.active).length} ativas de {rules.length})</summary>
      <p className="mt-2 text-sm text-theme-muted">Uma regra só pode ser ativada com a base legal, o link da fonte oficial e a data em que foi conferida. Sem regra ativa, ninguém é aprovado naquela combinação. Desativar uma regra revoga as aprovações dadas com ela; reativar não as devolve.</p>
      <ul className="mt-3 space-y-3">
        {rules.map((r) => <RuleRow key={r.id} rule={r} approved={approvalsUnderRule(requests, r.id)} busy={busy === r.id} onSave={onSave} />)}
      </ul>
    </details>
  );
}

function RuleRow({ rule, approved, busy, onSave }: { rule: AreaRule; approved: AdminAreaRequest[]; busy: boolean; onSave: (r: AreaRule) => Promise<boolean> }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(rule);
  useEffect(() => setForm(rule), [rule]);
  const field = "w-full rounded-xl border border-theme-boundary/80 bg-theme-primary px-3 py-2 text-sm";
  const revoking = rule.active && !form.active && approved.length > 0;
  const problem = ruleChangeProblem(rule, form, approved.length);
  return (
    <li className="space-y-2 rounded-lg border border-theme-border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-theme-text">{AREA_LABEL[rule.area]} · {PROFESSION_LABEL[rule.profession]} ({rule.council})</p>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${rule.active ? TONE.aprovado : TONE.pendente}`}>{rule.active ? "Ativa" : "Desativada"}</span>
      </div>
      {rule.legalBasis && <p className="text-theme-muted">Base: {rule.legalBasis}</p>}
      {rule.sourceUrl && (
        <a href={rule.sourceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all font-semibold text-theme-teal underline">
          Fonte oficial <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
      {rule.verifiedOn && <p className="text-theme-muted">Conferida em {rule.verifiedOn.split("-").reverse().join("/")}</p>}
      {rule.note && <p className="text-theme-muted">{rule.note}</p>}
      {rule.active && <p className="text-theme-muted">{approved.length === 1 ? "1 profissional aprovado" : `${approved.length} profissionais aprovados`} com esta regra.</p>}
      {!editing ? (
        <button type="button" onClick={() => setEditing(true)} className={`${btn} border-theme-border text-theme-text`}>Editar regra</button>
      ) : (
        <form
          className="grid gap-2 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onSave(form)) setEditing(false);
          }}
        >
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Regra ativa
          </label>
          <label className="sm:col-span-2">
            <span className="block text-xs font-bold">Base legal</span>
            <input className={field} maxLength={300} value={form.legalBasis} onChange={(e) => setForm({ ...form, legalBasis: e.target.value })} />
          </label>
          <label>
            <span className="block text-xs font-bold">Link oficial (https)</span>
            <input className={field} type="url" maxLength={500} value={form.sourceUrl ?? ""} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value || null })} />
          </label>
          <label>
            <span className="block text-xs font-bold">Conferida em</span>
            <input className={field} type="date" value={form.verifiedOn ?? ""} onChange={(e) => setForm({ ...form, verifiedOn: e.target.value || null })} />
          </label>
          <label className="sm:col-span-2">
            <span className="block text-xs font-bold">{revoking ? "Observação (vira o motivo que os profissionais veem)" : "Observação"}</span>
            <textarea className={`${field} min-h-[56px]`} maxLength={1000} required={revoking} minLength={revoking ? 5 : undefined} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          {revoking && (
            <div role="alert" className="space-y-1 rounded-xl border border-status-danger-border bg-status-danger-bg p-3 text-status-danger-fg sm:col-span-2">
              <p className="font-semibold">
                Desativar esta regra encerra a área de {approved.length === 1 ? "1 profissional" : `${approved.length} profissionais`}: {approved.map((r) => r.fullName).join(", ")}.
              </p>
              <p>Eles perdem o acesso a {AREA_LABEL[rule.area]} na hora e veem o motivo: “{ruleOffReason(rule, form.note.trim() || "…")}”. Reativar a regra depois não devolve as aprovações: cada um precisa reenviar o pedido.</p>
            </div>
          )}
          {problem && <p className="text-status-danger-fg sm:col-span-2">{problem}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy || !!problem} className={`${btn} ${revoking ? "border-status-danger-border bg-status-danger-bg text-status-danger-fg" : "border-theme-teal bg-theme-teal/10 text-theme-text"}`}>
              {revoking ? `Desativar e revogar ${approved.length === 1 ? "1 aprovação" : `${approved.length} aprovações`}` : "Salvar regra"}
            </button>
            <button type="button" onClick={() => { setForm(rule); setEditing(false); }} className={`${btn} border-theme-border text-theme-text`}>Cancelar</button>
          </div>
        </form>
      )}
    </li>
  );
}
