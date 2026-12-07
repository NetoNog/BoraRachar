import Link from "next/link";

export default function EventNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-8 text-center">
      <div>
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-brand-soft text-3xl">🤷</div>
        <h1 className="text-lg font-bold">Racha não encontrado</h1>
        <p className="mt-1 text-sm text-muted">Ele pode ter sido cancelado pelo organizador.</p>
        <Link href="/" className="mt-5 inline-flex h-12 items-center rounded-full bg-brand px-6 font-semibold text-white">
          Ver rachas da cidade
        </Link>
      </div>
    </main>
  );
}
