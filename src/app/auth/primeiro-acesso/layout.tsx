import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Primeiro acesso",
  description: "Crie a senha da sua conta a partir do convite recebido por e-mail.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
