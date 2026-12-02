import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aguardando aprovação",
  description: "Sua conta está em análise ou aguardando a ativação pelo convite.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
