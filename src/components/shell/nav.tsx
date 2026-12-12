"use client";

import {
  BookOpen,
  CalendarCheck,
  Dumbbell,
  HeartPulse,
  Home,
  Menu,
  Repeat,
  Settings,
  Timer,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/components/ui/primitives";
import { QuickAdd } from "./quick-add";

export const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/hoje", label: "Hoje", icon: Home },
  { href: "/planejar", label: "Planejar", icon: CalendarCheck },
  { href: "/habitos", label: "Hábitos", icon: Repeat },
  { href: "/saude", label: "Saúde", icon: HeartPulse },
  { href: "/treinos", label: "Treinos", icon: Dumbbell },
  { href: "/financas", label: "Finanças", icon: Wallet },
  { href: "/foco", label: "Foco", icon: Timer },
  { href: "/revisoes", label: "Revisões", icon: BookOpen },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

function isActive(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-3 py-5 md:flex">
      <Link href="/hoje" className="mb-6 flex items-center gap-2.5 px-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-accent-fg">L</span>
        <span className="font-semibold tracking-tight">Life OS</span>
      </Link>
      <div className="mb-4 px-1">
        <QuickAdd variant="sidebar" />
      </div>
      <nav className="flex flex-col gap-0.5" aria-label="Principal">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch
            className={cn(
              "flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
              isActive(path, href) ? "bg-surface-2 font-medium text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <Icon size={18} strokeWidth={isActive(path, href) ? 2.2 : 1.8} />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

const BOTTOM = ["/hoje", "/planejar", "/financas"];

export function BottomBar() {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const items = NAV.filter((n) => BOTTOM.includes(n.href));
  const moreActive = !BOTTOM.some((b) => isActive(path, b));
  const tab = (href: string, label: string, Icon: LucideIcon) => (
    <Link
      key={href}
      href={href}
      prefetch
      className={cn("flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px]", isActive(path, href) ? "text-fg" : "text-faint")}
    >
      <Icon size={22} strokeWidth={isActive(path, href) ? 2.2 : 1.7} />
      {label}
    </Link>
  );
  return (
    <>
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden"
        aria-label="Principal"
      >
        <div className="flex h-16 items-stretch">
          {tab(items[0].href, items[0].label, items[0].icon)}
          {tab(items[1].href, items[1].label, items[1].icon)}
          <div className="flex flex-1 items-center justify-center">
            <QuickAdd variant="fab" />
          </div>
          {tab(items[2].href, items[2].label, items[2].icon)}
          <button
            type="button"
            onClick={() => setMore(true)}
            className={cn("flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px]", moreActive ? "text-fg" : "text-faint")}
          >
            <Menu size={22} strokeWidth={1.7} />
            Mais
          </button>
        </div>
      </nav>
      <Dialog title="Navegar" open={more} onOpenChange={setMore}>
        <div className="grid grid-cols-3 gap-2">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMore(false)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-2xl border border-line px-2 py-4 text-sm",
                isActive(path, href) ? "bg-surface-2 font-medium" : "",
              )}
            >
              <Icon size={22} strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </div>
      </Dialog>
    </>
  );
}
