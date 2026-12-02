import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso da plataforma Método LR: contas e acesso, período de teste, planos e pagamento, dados dos alunos e responsabilidades.",
  alternates: { canonical: "/termos" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
