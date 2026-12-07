export default function Loading() {
  return (
    <div className="animate-pulse px-5 pt-[calc(env(safe-area-inset-top)+16px)]" aria-busy="true" aria-label="Carregando">
      <div className="h-10 w-40 rounded-xl bg-surface-2" />
      <div className="mt-5 h-12 rounded-2xl bg-surface-2" />
      <div className="mt-6 flex gap-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="size-16 rounded-full bg-surface-2" />
        ))}
      </div>
      <div className="mt-8 flex gap-4 overflow-hidden">
        <div className="h-64 w-[270px] shrink-0 rounded-4xl bg-surface-2" />
        <div className="h-64 w-[270px] shrink-0 rounded-4xl bg-surface-2" />
      </div>
      <div className="mt-6 space-y-3">
        <div className="h-24 rounded-3xl bg-surface-2" />
        <div className="h-24 rounded-3xl bg-surface-2" />
      </div>
    </div>
  );
}
