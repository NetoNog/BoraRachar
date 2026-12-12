"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const noopSubscribe = () => () => {};

function getEnv() {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return standalone ? "standalone" : ios ? "ios" : "browser";
}

/** Android/desktop: native install prompt. iOS: Share → Add to Home Screen instructions. */
export function InstallButton() {
  const env = useSyncExternalStore(noopSubscribe, getEnv, () => "server" as const);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (env === "server" || env === "standalone") return null;

  if (env === "ios") {
    return (
      <div className="flex items-start gap-3 rounded-3xl bg-brand-soft p-4 text-sm">
        <Share className="mt-0.5 size-5 shrink-0 text-brand" />
        <p>
          Para instalar no iPhone, toque em <strong>Compartilhar</strong> e depois em{" "}
          <strong>Adicionar à Tela de Início</strong>. Assim você também recebe lembretes.
        </p>
      </div>
    );
  }

  if (!deferred) return null;
  return (
    <Button
      variant="soft"
      className="w-full"
      onClick={async () => {
        await deferred.prompt();
        await deferred.userChoice;
        setDeferred(null);
      }}
    >
      <Download className="size-4" /> Instalar o Bora Rachar no celular
    </Button>
  );
}
