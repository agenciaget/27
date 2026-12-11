import { NavTabs } from "@/components/ui/nav-tabs";

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NavTabs
        items={[
          { href: "/planejar", label: "Tarefas", exact: true },
          { href: "/planejar/calendario", label: "Calendário" },
          { href: "/planejar/objetivos", label: "Objetivos" },
          { href: "/planejar/projetos", label: "Projetos" },
          { href: "/planejar/inbox", label: "Caixa de entrada" },
          { href: "/planejar/compras", label: "Compras e experiências" },
        ]}
      />
      {children}
    </>
  );
}
