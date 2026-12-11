import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-sm text-muted">O item pode ter sido arquivado ou o endereço está incorreto.</p>
      <Link href="/hoje" className="text-sm font-medium text-accent">
        Voltar para Hoje
      </Link>
    </main>
  );
}
