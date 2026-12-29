"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import Logo from "@/components/brand/Logo";
import ThemeSelector from "@/components/appearance/ThemeSelector";
import { useData } from "@/components/providers/DataProvider";
import SessionGate from "@/components/providers/SessionGate";

const NAV = [
  { label: "Treino", href: "/aluno" },
  { label: "Agenda", href: "/aluno/agenda" },
  { label: "Mensalidades", href: "/aluno/mensalidades" },
];

export default function AlunoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/aluno";
  const { mode, signOut } = useData();
  return (
    <div className="min-h-screen">
      <header className="lr-app-header border-b border-theme-border bg-theme-primary print:hidden">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/aluno" aria-label="Leandro Rangel: meu treino" className="text-theme-text"><Logo variant="horizontal" size={30} frame="accent" /></Link>
          <div className="flex items-center gap-1">
            <ThemeSelector compact />
            {mode === "supabase" && (
              <button type="button" onClick={signOut} className="inline-flex min-h-[44px] items-center gap-2 rounded-control px-3 text-sm font-semibold text-theme-text hover:bg-theme-secondary">
                <LogOut className="h-4 w-4" aria-hidden="true" /> Sair
              </button>
            )}
          </div>
        </div>
        {mode === "supabase" && (
          <nav aria-label="Área do aluno" className="mx-auto flex max-w-5xl px-2">
            {NAV.map((n) => {
              const active = pathname === n.href;
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center border-b-2 px-3 text-sm font-semibold ${active ? "border-theme-teal text-theme-text" : "border-transparent text-theme-muted hover:text-theme-text"}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>
      <SessionGate>{children}</SessionGate>
    </div>
  );
}
