import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { needsCode } from "@/lib/auth/mfa";
import { homeFor } from "@/lib/auth/home";

const go = (origin: string, path: string) => NextResponse.redirect(new URL(path, origin));

export async function GET(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);
  if (!isSupabaseConfigured) return go(origin, "/login?erro=indisponivel");
  if (searchParams.get("error")) return go(origin, "/login?erro=provedor");
  const code = searchParams.get("code");
  if (!code || code.length > 512) return go(origin, "/login?erro=codigo");

  try {
    const supabase = await createRouteClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return go(origin, "/login?erro=sessao");
    const { data } = await supabase.auth.getUser();
    if (!data.user) return go(origin, "/login?erro=sessao");
    const { data: lv } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (lv && needsCode(lv.currentLevel, lv.nextLevel)) return go(origin, "/login?etapa=codigo");
    const { data: profile } = await supabase.from("profiles").select("status, activated_at, role").eq("id", data.user.id).maybeSingle();
    const status = (profile as { status?: string } | null)?.status;
    const activated = !!(profile as { activated_at?: string | null } | null)?.activated_at;
    if (!status || status === "pending" || !activated) return go(origin, "/aguardando-aprovacao");
    if (status === "active") return go(origin, homeFor((profile as { role?: string } | null)?.role));
    return go(origin, "/conta/acesso");
  } catch {
    return go(origin, "/login?erro=interno");
  }
}
