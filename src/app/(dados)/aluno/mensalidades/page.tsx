"use client";

import React, { useState } from "react";
import { Copy } from "lucide-react";
import { useAsync, useData } from "@/components/providers/DataProvider";
import { Badge, Button, EmptyState, ErrorNote, InfoNote, Loading, Panel, formatCurrency, formatDateBR } from "@/components/ui/primitives";
import { PageHeader } from "@/components/ui/PageHeader";
import { PAYMENT_LABEL, PIX_TYPE_LABEL, competenceLabel, missingCents } from "@/lib/domain/money";

export default function AlunoMensalidadesPage() {
  const { repo, actor, revision } = useData();
  const data = useAsync(async () => {
    const [payments, pix] = await Promise.all([repo.listStudentMonthlyPayments(actor), repo.listMyTeacherPix(actor)]);
    return { payments, pix };
  }, [repo, actor, revision]);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopied("Chave copiada.");
    } catch {
      setCopied("Não deu para copiar. Selecione a chave e copie à mão.");
    }
  };

  if (data.status === "loading" && !data.data) return <Loading />;
  if (data.status === "error") return <main className="mx-auto max-w-3xl px-4 py-6"><ErrorNote>{data.error}</ErrorNote></main>;
  const { payments, pix } = data.data!;
  const open = payments.filter((p) => p.status === "pendente" || p.status === "parcial");
  const closed = payments.filter((p) => p.status !== "pendente" && p.status !== "parcial");

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <PageHeader title="Mensalidades" description="O pagamento é feito direto ao seu professor. Ele confirma aqui depois de conferir." />

      {payments.length === 0 && <EmptyState title="Nenhuma mensalidade por enquanto">Quando o seu professor lançar uma mensalidade, ela aparece aqui.</EmptyState>}

      {open.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-2 text-lg font-bold">Em aberto</h2>
          <ul className="divide-y divide-theme-border">
            {open.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{competenceLabel(p.competence)}</p>
                  <p className="text-sm text-theme-muted">Vence em {formatDateBR(p.dueDate)}{p.paidValueCents ? ` · pago ${formatCurrency(p.paidValueCents)} de ${formatCurrency(p.valueCents)}` : ""}</p>
                </div>
                <p className="tabular text-lg font-bold">{formatCurrency(missingCents(p))}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {pix.map((k) => (
        <Panel key={k.traineeId} className="p-5">
          <h2 className="mb-2 text-lg font-bold">Pix do professor</h2>
          <p className="text-sm text-theme-muted">{PIX_TYPE_LABEL[k.pixKeyType] ?? "Chave"} · {k.holderName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <p className="break-all font-mono font-semibold">{k.pixKey}</p>
            <Button variant="secondary" size="sm" onClick={() => copy(k.pixKey)}><Copy className="h-4 w-4" aria-hidden="true" /> Copiar chave</Button>
          </div>
          <p role="status" className="mt-2 text-sm text-theme-muted">{copied}</p>
          <p className="mt-2 text-sm text-theme-muted">Antes de pagar, confira se o nome no seu banco é o mesmo que aparece aqui.</p>
        </Panel>
      ))}
      {open.length > 0 && pix.length === 0 && <InfoNote>Seu professor ainda não cadastrou uma chave Pix. Combine o pagamento direto com ele.</InfoNote>}

      {closed.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-2 text-lg font-bold">Histórico</h2>
          <ul className="divide-y divide-theme-border">
            {closed.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{competenceLabel(p.competence)}</p>
                  <p className="text-sm text-theme-muted">{formatCurrency(p.valueCents)}{p.paidAt ? ` · confirmado em ${formatDateBR(p.paidAt)}` : ""}</p>
                </div>
                <Badge tone={p.status === "pago" ? "success" : "neutral"}>{PAYMENT_LABEL[p.status]}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}
