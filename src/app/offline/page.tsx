export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold">Você está sem conexão</h1>
      <p className="mt-2 text-muted">
        Registros de água, hábitos e séries de treino feitos sem internet ficam guardados neste aparelho e são
        sincronizados quando a conexão voltar.
      </p>
      <a href="/hoje" className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 font-medium text-accent-fg">
        Tentar novamente
      </a>
    </main>
  );
}
