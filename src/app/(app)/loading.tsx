export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Carregando">
      <div className="mb-3 h-7 w-48 rounded-lg bg-surface-2" />
      <div className="mb-8 h-4 w-72 rounded bg-surface-2" />
      <div className="mb-4 h-24 rounded-2xl bg-surface-2" />
      <div className="h-48 rounded-2xl bg-surface-2" />
    </div>
  );
}
