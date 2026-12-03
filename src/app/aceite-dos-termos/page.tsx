"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppearanceBar from "@/components/appearance/AppearanceBar";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/auth/mfa";
import { LEGAL } from "@/lib/legal";
import { ArrowRight, FileText, LogOut } from "lucide-react";

function nextPath(): string {
  const raw = new URLSearchParams(window.location.search).get("next");
  if (raw === "/aguardando-aprovacao" || raw === "/conta/acesso") return raw;
  return safeNext(raw) ?? "/aguardando-aprovacao";
}

export default function AceiteDosTermosPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = getSupabaseBrowserClient();
    if (!db) return router.replace("/login");
    void db.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
      else setReady(true);
    });
  }, [router]);

  const accept = async () => {
    const db = getSupabaseBrowserClient();
    if (!db || !checked || sending) return;
    setSending(true);
    setError(null);
    const { error: e } = await db.rpc("accept_terms", { p_version: LEGAL.termsVersion });
    if (e) {
      setSending(false);
      setError(e.code === "22023" ? "Os termos foram atualizados. Recarregue a página para ver a versão nova." : "Não foi possível registrar o aceite agora. Tente de novo em instantes.");
      return;
    }
    window.location.href = nextPath();
  };

  const leave = async () => {
    await getSupabaseBrowserClient()?.auth.signOut();
    router.replace("/");
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <AppearanceBar />
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link href="/" className="inline-flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center font-black text-ink-950 text-lg shadow-xs">LR</div>
          <span className="text-xl font-bold tracking-tight text-theme-text">Leandro Rangel</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-theme-text">Antes de continuar</h1>
        <p className="mt-2 text-sm text-theme-muted max-w-sm mx-auto">Para usar a plataforma, leia e aceite os documentos abaixo.</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-theme-primary py-8 px-6 sm:px-10 rounded-2xl border border-theme-border shadow-card space-y-5">
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/termos" target="_blank" className="inline-flex items-center gap-2 font-semibold text-theme-text underline">
                <FileText className="h-4 w-4" aria-hidden /> Termos de Uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" target="_blank" className="inline-flex items-center gap-2 font-semibold text-theme-text underline">
                <FileText className="h-4 w-4" aria-hidden /> Política de Privacidade
              </Link>
            </li>
          </ul>
          <p className="text-[13px] text-theme-muted">Versão vigente desde {LEGAL.effectiveDate}. O aceite fica registrado na sua conta com a data e a versão.</p>

          <label className="flex items-start gap-3 text-sm text-theme-text">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-current" checked={checked} disabled={!ready} onChange={(e) => setChecked(e.target.checked)} />
            <span>Li e aceito os Termos de Uso e a Política de Privacidade.</span>
          </label>

          {error && <p role="alert" className="rounded-control border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger-fg">{error}</p>}

          <button
            type="button"
            onClick={accept}
            disabled={!ready || !checked || sending}
            aria-busy={sending}
            className="w-full py-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-text font-bold text-sm shadow-elevated transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>{sending ? "Registrando…" : "Aceitar e continuar"}</span>
            <ArrowRight className="w-4 h-4" aria-hidden />
          </button>

          <button type="button" onClick={leave} className="w-full inline-flex items-center justify-center gap-2 text-sm text-theme-muted hover:text-theme-text">
            <LogOut className="h-4 w-4" aria-hidden /> Não aceito: sair
          </button>
        </div>
      </div>
    </div>
  );
}
