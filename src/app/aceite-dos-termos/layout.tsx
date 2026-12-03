import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aceite dos termos",
  description: "Aceite dos Termos de Uso e da Política de Privacidade da plataforma.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
