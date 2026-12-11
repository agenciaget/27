import { Dumbbell, Timer } from "lucide-react";
import Link from "next/link";
import { BottomBar, Sidebar } from "@/components/shell/nav";
import { SeenTracker } from "@/components/shell/seen-tracker";
import { SyncStatus } from "@/components/shell/sync-status";
import { getContext } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, today } = await getContext();
  const [{ data: active }, { data: focus }] = await Promise.all([
    supabase.from("workout_sessions").select("id,name").eq("status", "active").maybeSingle(),
    supabase.from("focus_sessions").select("id,label").eq("status", "active").maybeSingle(),
  ]);

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="pt-safe sticky top-0 z-30 flex min-h-0 flex-col gap-1 empty:hidden">
          {active ? (
            <Link
              href={`/treinos/sessao/${active.id}`}
              className="flex items-center justify-center gap-2 bg-accent px-4 py-2 text-sm font-medium text-accent-fg"
            >
              <Dumbbell size={16} /> Treino em andamento: {active.name} · continuar
            </Link>
          ) : null}
          {focus ? (
            <Link href="/foco" className="flex items-center justify-center gap-2 bg-fg px-4 py-2 text-sm font-medium text-bg">
              <Timer size={16} /> Foco em andamento{focus.label ? `: ${focus.label}` : ""}
            </Link>
          ) : null}
        </div>
        <div className="fixed right-4 top-[calc(env(safe-area-inset-top)+12px)] z-40">
          <SyncStatus />
        </div>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-10">{children}</main>
      </div>
      <BottomBar />
      <SeenTracker lastSeen={profile.last_seen_on ?? null} today={today} />
    </div>
  );
}
