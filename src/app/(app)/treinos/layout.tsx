import { NavTabs } from "@/components/ui/nav-tabs";

export default function TrainingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NavTabs
        items={[
          { href: "/treinos", label: "Treinos", exact: true },
          { href: "/treinos/exercicios", label: "Exercícios" },
          { href: "/treinos/historico", label: "Histórico" },
        ]}
      />
      {children}
    </>
  );
}
