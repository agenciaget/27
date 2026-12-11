import { NavTabs } from "@/components/ui/nav-tabs";

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NavTabs
        items={[
          { href: "/financas", label: "Visão geral", exact: true },
          { href: "/financas/lancamentos", label: "Lançamentos" },
          { href: "/financas/contas", label: "Contas e cartões" },
          { href: "/financas/categorias", label: "Orçamento" },
          { href: "/financas/recorrencias", label: "Recorrências" },
          { href: "/financas/relatorios", label: "Relatórios" },
          { href: "/financas/patrimonio", label: "Patrimônio" },
          { href: "/financas/metas", label: "Metas" },
        ]}
      />
      {children}
    </>
  );
}
