"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/primitives";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-6">
      <h1 className="text-lg font-semibold">Algo deu errado ao carregar esta tela</h1>
      <p className="text-sm text-muted">
        Seus dados estão seguros. Verifique a conexão e tente de novo. Se persistir, confira se as migrações do banco foram aplicadas.
      </p>
      <Button onClick={reset}>Tentar novamente</Button>
    </div>
  );
}
