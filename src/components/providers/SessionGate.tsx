"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useData } from "./DataProvider";
import { ButtonLink, EmptyState, ErrorNote, Loading } from "@/components/ui/primitives";
import { BILLING_ENABLED } from "@/lib/subscription/billing";

const BLOCKED: Record<string, { title: string; text: string; href: string; cta: string }> = {
  pending: { title: "Seu acesso ainda está em análise", text: "A equipe avisa quando o pedido for aprovado. Os 30 dias só começam no primeiro acesso depois disso.", href: "/aguardando-aprovacao", cta: "Ver situação do pedido" },
  not_activated: { title: "Falta criar a sua senha", text: "Seu acesso foi aprovado. Abra o convite que mandamos para o seu e-mail e crie a senha para entrar. Se o convite venceu, peça outro à equipe.", href: "/login", cta: "Voltar ao login" },
  paused: { title: "Seu acesso está pausado", text: "Os dias que faltam ficaram parados. Fale com a equipe para voltar.", href: "/conta/acesso", cta: "Ver detalhes do acesso" },
  expired: { title: "Seu período de teste terminou", text: BILLING_ENABLED ? "Nada foi apagado. Seus dados continuam guardados. Assine um plano para voltar a usar a área do professor." : "Nada foi apagado. Seus dados continuam guardados. Em Plano e acesso você vê as datas e os planos. A contratação ainda não abriu.", href: BILLING_ENABLED ? "/planos" : "/conta/acesso", cta: BILLING_ENABLED ? "Escolher um plano" : "Ver plano e acesso" },
  revoked: { title: "Acesso encerrado", text: "A administração encerrou este acesso. Se achar que é engano, fale com a equipe.", href: "/conta/acesso", cta: "Ver detalhes" },
  unknown_role: { title: "Tipo de conta não reconhecido", text: "Não reconhecemos o tipo da sua conta, então o acesso fica bloqueado por segurança. Fale com a equipe para revisar o cadastro.", href: "/conta/acesso", cta: "Ver detalhes" },
  no_profile: { title: "Perfil não encontrado", text: "Sua conta existe, mas o cadastro ainda não terminou de ser criado. Saia e entre de novo. Se continuar, fale com a equipe.", href: "/login", cta: "Voltar ao login" },
};

export default function SessionGate({ children }: { children: React.ReactNode }) {
  const { mode, session, signOut } = useData();
  const router = useRouter();

  useEffect(() => {
    if (mode === "supabase" && session.status === "signed_out") router.replace("/login");
  }, [mode, session.status, router]);

  if (mode === "demo" || session.status === "active") return <>{children}</>;
  if (session.status === "loading" || session.status === "signed_out") return <Loading label="Verificando sua sessão…" />;
  if (session.status === "error") return <ErrorNote>Não foi possível verificar sua sessão: {session.message}</ErrorNote>;

  const b = BLOCKED[session.reason];
  return (
    <EmptyState
      title={b.title}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <ButtonLink href={b.href}>{b.cta}</ButtonLink>
          <button type="button" onClick={signOut} className="min-h-[44px] rounded-control px-4 text-sm font-semibold hover:bg-theme-secondary">
            Sair
          </button>
        </div>
      }
    >
      {b.text}
    </EmptyState>
  );
}
