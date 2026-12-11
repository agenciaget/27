"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog } from "./dialog";

/** Diálogo que abre automaticamente (atalhos do PWA e links "?add=1"). Ao fechar, limpa a URL. */
export function AutoOpen({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  const path = usePathname();
  return (
    <Dialog
      title={title}
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) router.replace(path, { scroll: false });
      }}
    >
      {children}
    </Dialog>
  );
}
