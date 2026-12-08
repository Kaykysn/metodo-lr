"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, ButtonLink, Loading, Panel } from "@/components/ui/primitives";
import { formatSaoPauloDate } from "@/lib/access-policy";
import { ROLE_LABEL } from "@/lib/domain/roles";
import { FEATURE_LABEL, PLANS, formatPrice, getPlan } from "@/lib/subscription/catalog";
import { PHASE_LABEL, isProfessionalRole, trialNotice, type AdminStatus } from "@/lib/subscription/entitlements";
import { traineeUsage, usageMessage } from "@/lib/subscription/limits";
import { BILLING_ENABLED, BILLING_UNAVAILABLE_MESSAGE, withdrawalNeedsRetry, type WithdrawalStatus } from "@/lib/subscription/billing";
import { cancelRenewal, requestWithdrawal, withdrawalStatus, type WithdrawalResult } from "@/lib/subscription/checkout";
import type { CommercialAccess, SubscriptionRecord } from "@/lib/subscription/entitlements";

const ADMIN_LABEL: Record<AdminStatus, string> = {
  pending: "Pedido em análise",
  active: "Aprovado",
  paused: "Pausado pela administração",
  revoked: "Encerrado pela administração",
};

export default function ContaAcessoPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header />
      <main id="conteudo" className="mx-auto w-full max-w-[860px] flex-1 px-4 py-10 sm:px-6 lg:py-14">
        <h1 className="text-3xl font-bold tracking-tight">Plano e acesso</h1>
        <p className="mt-2 text-[15px] text-theme-muted">Datas no horário de Brasília (America/São Paulo).</p>
        <div className="mt-8">
          <Conteudo />
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
      <dt className="text-[15px] text-theme-muted">{label}</dt>
      <dd className="text-[15px]">{children}</dd>
    </div>
  );
}

function Conteudo() {
  const { mode, session, actor, commercial, repo, revision, signOut, reloadSession } = useData();
  const live = BILLING_ENABLED && mode === "supabase";
  const a = commercial.access;
  const who = mode === "demo" ? actor : session.status === "active" || session.status === "blocked" ? session.actor ?? null : null;
  const isPro = !!who && isProfessionalRole(who.role) && (mode === "demo" || session.status === "active");
  const trainees = useAsync(() => (isPro ? repo.listTrainees(actor) : Promise.resolve([])), [repo, actor, revision, isPro]);

  if (mode === "supabase" && session.status === "loading") return <Loading label="Verificando sua conta…" />;
  if (mode === "supabase" && (session.status === "signed_out" || session.status === "error")) {
    return (
      <Panel className="space-y-4 p-6">
        <p className="text-[15px]">{session.status === "error" ? `Não foi possível ler sua conta: ${session.message}` : "Entre para ver as datas do seu acesso e o plano escolhido."}</p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/login">Entrar</ButtonLink>
          <ButtonLink href="/planos" variant="secondary">Ver planos</ButtonLink>
        </div>
      </Panel>
    );
  }
  if (mode === "supabase" && session.status === "blocked" && !who) {
    return (
      <Panel className="space-y-4 p-6">
        <p className="text-[15px]">
          {session.reason === "unknown_role" ? "Seu perfil tem um papel que esta versão não reconhece. O acesso fica bloqueado até a equipe revisar o cadastro." : "Seu perfil ainda não foi encontrado. Saia e entre de novo; se continuar, fale com a equipe."}
        </p>
        <ButtonLink href="/planos" variant="secondary">Ver planos</ButtonLink>
      </Panel>
    );
  }
  if (!a || !who) return <Loading />;

  const account = commercial.account;
  const name = mode === "demo" ? who.name : account?.fullName || who.name;
  const notice = trialNotice(a, Date.now());
  const usage = traineeUsage(trainees.data ?? [], a.traineeLimit);
  const blockedReason = session.status === "blocked" ? session.reason : null;

  return (
    <div className="space-y-6">
      {commercial.simulated && (
        <p className="rounded-control border border-status-caution-border bg-status-caution-bg p-3 text-[15px] text-status-caution-fg">
          Demonstração: as datas e a situação do plano abaixo são simuladas. Mude a simulação no menu da área do professor.
        </p>
      )}

      <Panel className="p-6">
        <h2 className="text-lg font-bold">Conta</h2>
        <dl className="mt-2 divide-y divide-theme-border">
          <Row label="Nome">{name}</Row>
          {account?.email && <Row label="E-mail">{account.email}</Row>}
          <Row label="Papel">{ROLE_LABEL[who.role] ?? "Não reconhecido"}</Row>
          <Row label="Situação do cadastro">{mode === "demo" ? "Aprovado (demonstração)" : account ? ADMIN_LABEL[account.adminStatus] : "—"}</Row>
        </dl>
      </Panel>

      {a.phase === "not_applicable" ? (
        <Panel className="p-6">
          <h2 className="text-lg font-bold">Plano</h2>
          <p className="mt-2 text-[15px] text-theme-muted">
            {who.role === "practitioner"
              ? "Seu acesso vem do seu professor. Você não precisa contratar plano para ver o treino disponibilizado nem para registrar o que fez."
              : "A administração não depende de plano de assinatura e não recebe acesso a dados de saúde por causa de um plano."}
          </p>
        </Panel>
      ) : (
        <>
          <Panel className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Teste de 30 dias</h2>
              <Badge tone={a.phase === "expired" ? "caution" : a.phase === "blocked" ? "danger" : "accent"}>{PHASE_LABEL[a.phase]}</Badge>
            </div>
            <dl className="mt-2 divide-y divide-theme-border">
              <Row label="Início">{a.trialStartedAt ? formatSaoPauloDate(a.trialStartedAt) : "No primeiro acesso à área interna"}</Row>
              <Row label="Término">{a.trialEndsAt ? formatSaoPauloDate(a.trialEndsAt) : "Definido no primeiro acesso"}</Row>
              {notice && notice.level !== "ended" && <Row label="Faltam">{notice.daysLeft} {notice.daysLeft === 1 ? "dia" : "dias"}</Row>}
            </dl>
            {a.phase === "expired" && (
              <p className="mt-3 text-[15px]">Seus registros continuam guardados e nada foi apagado. Sem um plano pago, a conta fica em consulta: sem novos alunos, avaliações, treinos ou publicações.</p>
            )}
            {blockedReason === "expired" && !live && (
              <p className="mt-3 text-[15px] text-theme-muted">Enquanto a contratação não abre, a área interna segue o controle de acesso atual. Fale com a equipe se precisar de renovação.</p>
            )}
          </Panel>

          <Panel className="p-6">
            <h2 className="text-lg font-bold">Plano</h2>
            <dl className="mt-2 divide-y divide-theme-border">
              <Row label="Plano pago vigente">
                {a.paidPlanId ? (
                  <>
                    {getPlan(a.paidPlanId).name} · {formatPrice(getPlan(a.paidPlanId).priceCents)} por mês
                    {a.paidThrough && <span className="block text-theme-muted">Período pago até {formatSaoPauloDate(a.paidThrough)}{commercial.simulated ? " (simulação)" : ""}</span>}
                  </>
                ) : (
                  <span>{live ? "Nenhum" : "Nenhum. A contratação ainda não está aberta."}</span>
                )}
              </Row>
              <Row label="Escolhido para depois do teste">
                {commercial.intent ? (
                  <>
                    {getPlan(commercial.intent.planId).name}
                    <span className="block text-theme-muted">Só uma escolha: não ativa plano nem autoriza cobrança.</span>
                  </>
                ) : (
                  <span className="text-theme-muted">Nenhum plano escolhido</span>
                )}
              </Row>
              <Row label="Recursos valendo agora">
                {a.phase === "trial" || a.phase === "trial_not_started"
                  ? "Recursos de software do Completo (teste), até 100 alunos ativos"
                  : a.effectivePlanId
                    ? `Plano ${getPlan(a.effectivePlanId).name}`
                    : a.phase === "expired"
                      ? "Consulta dos próprios registros"
                      : "—"}
              </Row>
              {isPro && a.traineeLimit !== null && trainees.status === "ready" && <Row label="Uso">{usageMessage(usage)}</Row>}
              {live && commercial.subscription?.providerSubscriptionId && <Row label="Assinatura">{subscriptionText(commercial.subscription, a)}</Row>}
            </dl>
            {!live && <p className="mt-4 text-[15px] font-semibold">{BILLING_UNAVAILABLE_MESSAGE}</p>}
            {live && <CheckoutReturn sub={commercial.subscription} reload={reloadSession} />}
            {live && renewing(commercial.subscription) && <CancelRenewal paidThrough={a.paidThrough} reload={reloadSession} />}
            {live && commercial.subscription?.providerSubscriptionId && <Withdrawal reload={reloadSession} />}
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/planos">{live && !renewing(commercial.subscription) && !a.paidPlanId ? "Escolher um plano" : "Comparar planos"}</ButtonLink>
              {a.canCreate && <ButtonLink href="/app" variant="secondary">Ir para a área do professor</ButtonLink>}
              {a.phase === "expired" && mode === "demo" && <ButtonLink href="/app" variant="secondary">Consultar registros</ButtonLink>}
              {mode === "supabase" && <ButtonLink href="/conta/seguranca" variant="secondary">Segurança da conta</ButtonLink>}
            </div>
          </Panel>

          <details className="rounded-panel border border-theme-border bg-theme-primary p-5">
            <summary className="cursor-pointer text-[15px] font-semibold">O que muda entre os planos</summary>
            <ul className="mt-3 space-y-1.5 text-[15px]">
              {PLANS.map((p) => (
                <li key={p.id}>
                  <strong>{p.name}</strong> ({formatPrice(p.priceCents)}): até {p.activeTraineeLimit} alunos ativos
                  {p.features.includes("rule_suggestions") ? `, ${FEATURE_LABEL.rule_suggestions.toLowerCase()}` : p.features.includes("plan_reuse") ? ", reaproveitar treinos e comparar avaliações" : ""}.
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      {mode === "supabase" && (
        <button type="button" onClick={signOut} className="min-h-[44px] rounded-control px-4 text-sm font-semibold hover:bg-theme-secondary">
          Sair
        </button>
      )}
      <p className="text-sm text-theme-muted">
        Dúvidas sobre acesso ou cobrança? <Link href="/planos" className="underline">Veja as perguntas frequentes dos planos</Link>.
      </p>
    </div>
  );
}

function renewing(sub: SubscriptionRecord | null): boolean {
  return !!sub?.providerSubscriptionId && !sub.cancelAtPeriodEnd && sub.billingStatus !== "canceled";
}

function subscriptionText(sub: SubscriptionRecord, a: CommercialAccess): string {
  const until = a.paidThrough && Date.parse(a.paidThrough) > Date.now() ? formatSaoPauloDate(a.paidThrough) : null;
  if (sub.cancelAtPeriodEnd || sub.billingStatus === "canceled") {
    return until ? `Renovação cancelada. O plano pago vale até ${until}.` : "Encerrada. Nenhuma nova cobrança será feita.";
  }
  if (sub.billingStatus === "past_due") return "Pagamento pendente: o Asaas tenta cobrar o cartão de novo. O período já pago continua valendo.";
  if (sub.billingStatus === "active") return "Ativa, com renovação mensal no cartão.";
  return a.trialEndsAt && Date.parse(a.trialEndsAt) > Date.now()
    ? `Agendada: a primeira cobrança é no fim do teste (${formatSaoPauloDate(a.trialEndsAt)}).`
    : "Aguardando a confirmação do primeiro pagamento.";
}

function CheckoutReturn({ sub, reload }: { sub: SubscriptionRecord | null; reload: () => Promise<void> }) {
  const [phase, setPhase] = useState<"none" | "waiting" | "done" | "late">("none");
  const linked = !!sub?.providerSubscriptionId;
  const tries = useRef(0);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("assinatura") !== "sucesso") return;
    window.history.replaceState(null, "", window.location.pathname);
    setPhase("waiting");
  }, []);

  useEffect(() => {
    if (phase !== "waiting") return;
    if (linked) {
      setPhase("done");
      return;
    }
    if (tries.current >= 8) {
      setPhase("late");
      return;
    }
    const id = window.setTimeout(() => {
      tries.current += 1;
      void reload();
    }, 4000);
    return () => window.clearTimeout(id);
  }, [phase, linked, sub, reload]);

  if (phase === "none") return null;
  const text =
    phase === "waiting"
      ? "Pagamento enviado. Aguardando a confirmação do Asaas; isso costuma levar alguns segundos."
      : phase === "done"
        ? "Assinatura registrada. A situação acima mostra o que vale agora."
        : "A confirmação ainda não chegou. Ela pode levar alguns minutos: atualize esta página mais tarde. Se o valor foi cobrado e o plano não aparecer, fale com a equipe.";
  return (
    <p role="status" aria-live="polite" className={`mt-4 rounded-control border p-3 text-[15px] ${phase === "late" ? "border-status-caution-border bg-status-caution-bg text-status-caution-fg" : "border-theme-border bg-theme-secondary"}`}>
      {text}
    </p>
  );
}

function CancelRenewal({ paidThrough, reload }: { paidThrough: string | null; reload: () => Promise<void> }) {
  const [state, setState] = useState<{ status: "idle" | "confirm" | "sending" | "error"; message?: string }>({ status: "idle" });
  const valid = !!paidThrough && Date.parse(paidThrough) > Date.now();

  const confirm = async () => {
    setState({ status: "sending" });
    try {
      await cancelRenewal();
      await reload();
    } catch (e) {
      setState({ status: "error", message: (e as Error).message });
    }
  };

  if (state.status === "idle") {
    return (
      <button type="button" onClick={() => setState({ status: "confirm" })} className="mt-4 min-h-[44px] rounded-control border border-theme-boundary/60 px-4 text-sm font-semibold hover:bg-theme-secondary">
        Cancelar renovação
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby="cancelar-titulo" className="mt-4 space-y-3 rounded-control border border-status-caution-border bg-status-caution-bg p-4 text-[15px] text-status-caution-fg">
      <p id="cancelar-titulo" className="font-semibold">Cancelar a renovação mensal?</p>
      <p>
        {valid
          ? `Nenhuma nova cobrança será feita. O plano continua valendo até ${formatSaoPauloDate(paidThrough!)}; depois disso a conta fica em consulta, sem apagar nada.`
          : "A cobrança agendada será cancelada e nada será cobrado. Seus registros continuam guardados."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={confirm} disabled={state.status === "sending"} className="min-h-[44px] rounded-control bg-action px-4 text-sm font-semibold text-action-text hover:bg-action-hover disabled:cursor-wait disabled:opacity-60">
          {state.status === "sending" ? "Cancelando…" : "Confirmar cancelamento"}
        </button>
        <button type="button" onClick={() => setState({ status: "idle" })} disabled={state.status === "sending"} className="min-h-[44px] rounded-control px-4 text-sm font-semibold hover:bg-theme-primary/60">
          Manter assinatura
        </button>
      </div>
      {state.status === "error" && <p role="alert" className="text-status-danger-fg">{state.message}</p>}
    </div>
  );
}

function Withdrawal({ reload }: { reload: () => Promise<void> }) {
  const [info, setInfo] = useState<{ status: "loading" | "ready" | "error"; data?: WithdrawalStatus }>({ status: "loading" });
  const [ui, setUi] = useState<{ status: "idle" | "confirm" | "sending" | "done" | "error"; result?: WithdrawalResult; message?: string }>({ status: "idle" });

  const load = React.useCallback(async () => {
    try {
      setInfo({ status: "ready", data: await withdrawalStatus() });
    } catch {
      setInfo({ status: "error" });
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const send = async () => {
    setUi({ status: "sending" });
    try {
      const result = await requestWithdrawal();
      setUi({ status: "done", result });
    } catch (e) {
      setUi({ status: "error", message: (e as Error).message });
    }
    await Promise.all([reload(), load()]);
  };

  const box = "mt-4 space-y-3 rounded-control border p-4 text-[15px]";
  const caution = `${box} border-status-caution-border bg-status-caution-bg text-status-caution-fg`;
  const neutral = `${box} border-theme-border bg-theme-secondary`;

  if (ui.status === "done" && ui.result) {
    const r = ui.result;
    return (
      <div role="status" aria-live="polite" className={neutral}>
        <p className="font-semibold">Desistência registrada.</p>
        <p>
          {r.refund === "requested"
            ? `O reembolso de ${formatPrice(r.valueCents)} foi pedido à operadora do cartão e aparece na fatura conforme o prazo dela. A renovação foi cancelada e o acesso pago terminou; seus registros continuam guardados, em consulta.`
            : `A renovação foi cancelada, mas o reembolso de ${formatPrice(r.valueCents)} não pôde ser pedido automaticamente agora. A equipe conclui o estorno e avisa por e-mail; até lá, o acesso pago continua.`}
        </p>
        <p className="text-sm">
          Protocolo: <strong className="break-all">{r.protocol}</strong> · {formatSaoPauloDate(r.requestedAt)}.{" "}
          {r.emailed ? "A confirmação foi enviada para o seu e-mail." : "Guarde este protocolo: a confirmação por e-mail não pôde ser enviada agora."}
        </p>
      </div>
    );
  }

  if (info.status === "loading") return null;
  if (info.status === "error" || !info.data) {
    return <p className="mt-4 text-sm text-theme-muted">Não foi possível ver se a desistência com reembolso está disponível. Atualize a página para tentar de novo.</p>;
  }
  const { data } = info;
  const failure = ui.status === "error" && <p role="alert" className="text-status-danger-fg">{ui.message}</p>;

  if (data.last) {
    const w = data.last;
    if (withdrawalNeedsRetry(w.status)) {
      return (
        <div role="group" aria-labelledby="desistencia-titulo" className={caution}>
          <p id="desistencia-titulo" className="font-semibold">Desistência registrada em {formatSaoPauloDate(w.requestedAt)}</p>
          <p>O reembolso de {formatPrice(w.valueCents)} ainda não foi pedido à operadora do cartão. Tente de novo; se não der certo, a equipe conclui o estorno.</p>
          <p className="text-sm">Protocolo: <strong className="break-all">{w.id}</strong></p>
          <button type="button" onClick={send} disabled={ui.status === "sending"} className="min-h-[44px] rounded-control bg-action px-4 text-sm font-semibold text-action-text hover:bg-action-hover disabled:cursor-wait disabled:opacity-60">
            {ui.status === "sending" ? "Pedindo o reembolso…" : "Pedir o reembolso de novo"}
          </button>
          {failure}
        </div>
      );
    }
    return (
      <div className={neutral}>
        <p className="font-semibold">Desistência pedida em {formatSaoPauloDate(w.requestedAt)}</p>
        <p>
          {w.status === "refunded"
            ? `Reembolso de ${formatPrice(w.valueCents)} confirmado${w.refundedAt ? ` em ${formatSaoPauloDate(w.refundedAt)}` : ""}. O acesso pago foi encerrado; seus registros continuam guardados, em consulta.`
            : `Reembolso de ${formatPrice(w.valueCents)} pedido à operadora do cartão; ele aparece na fatura conforme o prazo dela. O acesso pago foi encerrado; seus registros continuam guardados, em consulta.`}
        </p>
        <p className="text-sm">Protocolo: <strong className="break-all">{w.id}</strong></p>
      </div>
    );
  }

  if (!data.eligible || !data.deadline || data.valueCents === null) return null;

  if (ui.status === "idle") {
    return (
      <div className="mt-4">
        <button type="button" onClick={() => setUi({ status: "confirm" })} className="min-h-[44px] rounded-control border border-theme-boundary/60 px-4 text-sm font-semibold hover:bg-theme-secondary">
          Desistir e pedir reembolso
        </button>
        <p className="mt-2 text-sm text-theme-muted">Na primeira contratação, você pode desistir até {formatSaoPauloDate(data.deadline)} e receber de volta {formatPrice(data.valueCents)}.</p>
      </div>
    );
  }
  return (
    <div role="group" aria-labelledby="desistencia-titulo" className={caution}>
      <p id="desistencia-titulo" className="font-semibold">Desistir da assinatura e pedir o reembolso?</p>
      <p>
        O valor de {formatPrice(data.valueCents)} é devolvido no cartão usado no pagamento. A renovação é cancelada e o acesso pago termina agora: a conta volta a ser só de consulta, sem apagar nada.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={send} disabled={ui.status === "sending"} className="min-h-[44px] rounded-control bg-action px-4 text-sm font-semibold text-action-text hover:bg-action-hover disabled:cursor-wait disabled:opacity-60">
          {ui.status === "sending" ? "Enviando o pedido…" : "Confirmar desistência"}
        </button>
        <button type="button" onClick={() => setUi({ status: "idle" })} disabled={ui.status === "sending"} className="min-h-[44px] rounded-control px-4 text-sm font-semibold hover:bg-theme-primary/60">
          Manter assinatura
        </button>
      </div>
      {failure}
    </div>
  );
}
