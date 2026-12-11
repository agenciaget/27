"use client";

import { CloudOff, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { flushQueue, onQueueChange, pendingCount } from "@/lib/offline/queue";
import { registerAllSenders } from "@/lib/offline/senders";

/** Indicador discreto: offline / N pendentes. Sincroniza ao voltar a conexão. */
export function SyncStatus() {
  const router = useRouter();
  const online = useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
  const [pending, setPending] = useState(0);

  useEffect(() => {
    registerAllSenders();
    const refresh = () => pendingCount().then(setPending);
    const flush = async () => {
      const r = await flushQueue();
      if (r.sent) {
        toast.success(`${r.sent} registro(s) sincronizado(s)`);
        router.refresh();
      }
      if (r.dropped) toast.error(`${r.dropped} registro(s) não puderam ser sincronizados`);
      refresh();
    };
    const goOnline = () => void flush();
    void flush();
    window.addEventListener("online", goOnline);
    const off = onQueueChange(refresh);
    const interval = setInterval(flush, 60_000);
    return () => {
      window.removeEventListener("online", goOnline);
      off();
      clearInterval(interval);
    };
  }, [router]);

  if (online && pending === 0) return null;
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-1 text-xs font-medium text-warn" role="status">
      {online ? <RefreshCw size={12} className="animate-spin" /> : <CloudOff size={12} />}
      {online ? `${pending} pendente(s)` : pending ? `Offline · ${pending} pendente(s)` : "Offline"}
    </div>
  );
}
