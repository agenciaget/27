import { NavTabs } from "@/components/ui/nav-tabs";

export default function HealthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NavTabs
        items={[
          { href: "/saude", label: "Resumo", exact: true },
          { href: "/saude/alimentacao", label: "Diário alimentar" },
          { href: "/saude/historico", label: "Histórico" },
          { href: "/saude/alimentos", label: "Alimentos" },
        ]}
      />
      {children}
    </>
  );
}
