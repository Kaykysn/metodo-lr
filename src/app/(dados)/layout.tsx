import { DataProvider } from "@/components/providers/DataProvider";

export default function DadosLayout({ children }: { children: React.ReactNode }) {
  return <DataProvider>{children}</DataProvider>;
}
