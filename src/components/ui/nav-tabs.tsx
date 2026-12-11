"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./primitives";

/** Abas de seção baseadas na rota atual. `exact` marca itens que só ficam ativos na rota exata. */
export function NavTabs({ items }: { items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  const active = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((it) => path === it.href || (!it.exact && path.startsWith(it.href + "/")))?.href;
  return (
    <nav className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Seções">
      <div className="flex w-max gap-1 rounded-xl bg-surface-2 p-1">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition-colors",
              it.href === active ? "bg-surface font-medium text-fg shadow-sm" : "text-muted hover:text-fg",
            )}
          >
            {it.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
