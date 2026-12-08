"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import AppearanceBar from "@/components/appearance/AppearanceBar";
import Captcha, { type CaptchaHandle } from "@/components/auth/Captcha";
import { CAPTCHA, CAPTCHA_MESSAGES } from "@/lib/auth/captcha";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { callPublicFunction, FunctionError } from "@/lib/supabase/functions";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { AREAS, AREA_LABEL, PROFESSION_LABEL, UFS, areaRequestProblem, councilFor, normalizeRegistry, type Area, type Profession } from "@/lib/domain/professional-areas";

const inputClass =
  "w-full px-3.5 py-2.5 rounded-xl bg-theme-primary border border-theme-boundary/80 text-sm text-theme-text focus:outline-hidden focus:border-theme-teal focus:ring-2 focus:ring-theme-teal/25";

export default function SolicitarAcessoPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState<Profession | "">("");
  const [areas, setAreas] = useState<Area[]>([]);
  const [registry, setRegistry] = useState("");
  const [uf, setUf] = useState("");
  const council = profession ? councilFor(profession) : null;
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ kind: "sent" | "demo" | "error"; text: string } | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captcha = useRef<CaptchaHandle>(null);
  const inFlight = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    const name = fullName.trim().replace(/\s+/g, " ");
    const mail = email.trim();
    if (name.length < 2) return setResult({ kind: "error", text: "Informe seu nome." });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return setResult({ kind: "error", text: "Informe um e-mail válido." });
    let profile: Record<string, unknown> | undefined;
    if (profession) {
      if (!areas.length) return setResult({ kind: "error", text: "Escolha Pilates, Musculação ou as duas." });
      const why = areaRequestProblem({ area: areas[0], profession, council, registryNumber: registry, registryUf: uf, note: "" });
      if (why) return setResult({ kind: "error", text: why });
      profile = { profession, areas, council, registry_number: council ? normalizeRegistry(registry) : "", registry_uf: council ? uf : "" };
    }
    if (!isSupabaseConfigured) {
      return setResult({ kind: "demo", text: "Esta versão do site não está ligada ao servidor, então o pedido não foi enviado. Use a demonstração para conhecer a plataforma." });
    }
    if (!CAPTCHA) return setResult({ kind: "error", text: "A verificação de segurança não está disponível agora. Tente de novo mais tarde." });
    if (!captchaToken) return setResult({ kind: "error", text: CAPTCHA_MESSAGES.pending });
    inFlight.current = true;
    setSending(true);
    setResult(null);
    try {
      await callPublicFunction("access-request", "", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email: mail, captchaToken, ...(profile ? { profile } : {}) }),
      });
      setResult({ kind: "sent", text: "Pedido recebido. Os próximos passos chegam no seu e-mail." });
    } catch (err) {
      const status = err instanceof FunctionError ? err.status : 0;
      setResult({
        kind: "error",
        text: err instanceof FunctionError && status >= 400 && status < 500 ? err.message : "Não conseguimos enviar o pedido agora. Tente de novo daqui a pouco.",
      });
      captcha.current?.reset();
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const sent = result?.kind === "sent";

  return (
    <div className="relative min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <AppearanceBar />
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link href="/" className="inline-flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-brand-500 flex items-center justify-center font-black text-ink-950 text-lg shadow-xs">LR</div>
          <span className="text-xl font-bold tracking-tight text-theme-text">Leandro Rangel</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-theme-text">Solicitar acesso</h1>
        <p className="mt-2 text-sm text-theme-muted max-w-sm mx-auto">Para profissionais e estudantes de Educação Física. Cada pedido é analisado pela equipe.</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-theme-primary py-8 px-6 sm:px-10 rounded-2xl border border-theme-border shadow-card space-y-6">
          <div className="p-4 bg-theme-secondary/70 border border-theme-border rounded-xl text-[13px] text-theme-muted space-y-1.5">
            <p className="flex items-center gap-2 font-bold text-theme-text">
              <Clock className="w-4 h-4 text-theme-teal" aria-hidden /> Como funciona
            </p>
            <ul className="list-disc list-inside space-y-0.5">
              <li>Você envia nome, e-mail e, se quiser, sua profissão e registro.</li>
              <li>Pilates e Musculação são liberados um a um, depois de conferir o registro.</li>
              <li>Quando o pedido for aprovado, você recebe um convite para criar a senha.</li>
              <li>Os 30 dias de teste começam no primeiro acesso.</li>
            </ul>
          </div>

          {sent ? (
            <p role="status" className="flex items-start gap-2.5 rounded-xl border border-status-success-border bg-status-success-bg p-4 text-sm text-status-success-fg">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> {result.text}
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="nome" className="block text-xs font-bold text-theme-text mb-1">Nome</label>
                <input id="nome" type="text" autoComplete="name" required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Seu nome completo" className={inputClass} />
              </div>
              <div>
                <label htmlFor="email" className="block text-xs font-bold text-theme-text mb-1">E-mail</label>
                <input id="email" type="email" autoComplete="email" inputMode="email" required maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" className={inputClass} />
              </div>
              <fieldset className="space-y-3 rounded-xl border border-theme-border p-4">
                <legend className="px-1 text-xs font-bold text-theme-text">Profissão e área (opcional)</legend>
                <div>
                  <label htmlFor="prof" className="block text-xs font-bold text-theme-text mb-1">Profissão</label>
                  <select id="prof" value={profession} onChange={(e) => { setProfession(e.target.value as Profession | ""); setRegistry(""); }} className={inputClass}>
                    <option value="">Prefiro informar depois</option>
                    {(Object.keys(PROFESSION_LABEL) as Profession[]).map((p) => <option key={p} value={p}>{PROFESSION_LABEL[p]}</option>)}
                  </select>
                </div>
                {profession && (
                  <>
                    <div role="group" aria-label="Áreas pedidas" className="flex flex-wrap gap-2">
                      {AREAS.map((a) => (
                        <label key={a} className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${areas.includes(a) ? "border-theme-teal bg-theme-teal/10" : "border-theme-boundary/80"}`}>
                          <input type="checkbox" className="h-4 w-4" checked={areas.includes(a)} onChange={(e) => setAreas((x) => (e.target.checked ? [...x, a] : x.filter((y) => y !== a)))} />
                          {AREA_LABEL[a]}
                        </label>
                      ))}
                    </div>
                    {council ? (
                      <div className="grid grid-cols-[1fr_88px] gap-2">
                        <div>
                          <label htmlFor="reg" className="block text-xs font-bold text-theme-text mb-1">Número no {council}</label>
                          <input id="reg" inputMode="text" autoComplete="off" maxLength={12} value={registry} onChange={(e) => setRegistry(e.target.value)} placeholder="ex.: 012345-G" className={inputClass} />
                        </div>
                        <div>
                          <label htmlFor="uf" className="block text-xs font-bold text-theme-text mb-1">UF</label>
                          <select id="uf" value={uf} onChange={(e) => setUf(e.target.value)} className={inputClass}>
                            <option value="">—</option>
                            {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[12px] text-theme-muted">Sem conselho para esta profissão, a equipe não consegue liberar a área. Você pode pedir de novo depois, pela conta.</p>
                    )}
                    <p className="text-[12px] text-theme-muted">O registro sozinho não libera a área: a equipe confere antes.</p>
                  </>
                )}
              </fieldset>
              <Captcha ref={captcha} onToken={setCaptchaToken} onUnavailable={() => setResult({ kind: "error", text: "A verificação de segurança não carregou. Recarregue a página e tente de novo." })} />
              <button type="submit" disabled={sending} aria-busy={sending} className="w-full py-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-text font-bold text-sm shadow-elevated transition-all flex items-center justify-center gap-2 disabled:opacity-70">
                <span>{sending ? "Enviando…" : "Solicitar acesso"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {result && (
                <p role={result.kind === "error" ? "alert" : "status"} className={`rounded-control border p-3 text-sm ${result.kind === "demo" ? "border-status-caution-border bg-status-caution-bg text-status-caution-fg" : "border-status-danger-border bg-status-danger-bg text-status-danger-fg"}`}>
                  {result.text} {result.kind === "demo" && <Link href="/app" className="font-semibold underline">Abrir demonstração</Link>}
                </p>
              )}
              <p className="text-[12px] leading-relaxed text-theme-muted">
                Ao enviar, você concorda com os <Link href="/termos" target="_blank" className="font-semibold text-theme-text underline">Termos de Uso</Link> e a{" "}
                <Link href="/privacidade" target="_blank" className="font-semibold text-theme-text underline">Política de Privacidade</Link>.
              </p>
            </form>
          )}

          <div className="pt-4 border-t border-theme-border text-center text-sm text-theme-muted">
            Já ativou sua conta?{" "}
            <Link href="/login" className="font-bold text-theme-text hover:underline">Entrar</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
