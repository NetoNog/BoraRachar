import { WifiOff } from "lucide-react";

export const metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-8 text-center">
      <div>
        <div className="mx-auto mb-6 grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
          <WifiOff className="size-7" />
        </div>
        <h1 className="text-xl font-bold">Você está offline</h1>
        <p className="mt-2 text-sm text-muted">Assim que a conexão voltar, os rachas da sua cidade aparecem aqui.</p>
      </div>
    </main>
  );
}
