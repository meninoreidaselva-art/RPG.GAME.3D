import { useState } from "react";
import { Download, MoreVertical, PlusSquare, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePwaInstall } from "@/hooks/use-pwa-install";

function isAppleMobile() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export default function PwaInstallButton({ compact = false }: { compact?: boolean }) {
  const { canInstall, hasNativePrompt, install } = usePwaInstall();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  if (!canInstall) return null;

  const handleInstall = async () => {
    const installed = await install();
    if (!installed) setIsHelpOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        onClick={handleInstall}
        className={compact
          ? "h-8 rounded-lg border border-cyan-300/40 bg-cyan-500 px-2.5 font-mono text-[9px] font-bold tracking-wider text-slate-950 shadow-[0_3px_0_rgb(8,145,178)] transition-all hover:bg-cyan-300 active:translate-y-0.5 active:shadow-[0_0px_0_rgb(8,145,178)]"
          : "h-11 rounded-xl border border-cyan-300/40 bg-cyan-500 px-4 font-mono text-xs font-bold tracking-widest text-slate-950 shadow-[0_4px_0_rgb(8,145,178)] transition-all hover:bg-cyan-300 active:translate-y-1 active:shadow-[0_0px_0_rgb(8,145,178)]"}
      >
        <Download className={compact ? "mr-1.5 h-3 w-3" : "mr-2 h-4 w-4"} />
        {compact ? "INSTALAR" : hasNativePrompt ? "BAIXAR APP" : "COMO INSTALAR"}
      </Button>

      <Dialog open={isHelpOpen} onOpenChange={setIsHelpOpen}>
        <DialogContent className="border-cyan-400/30 bg-zinc-950 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-mono">
              <Smartphone className="h-5 w-5 text-cyan-400" />
              Instalar Uma Aventura Onde o Sol Não Alcança
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Adicione o jogo à tela inicial para abrir como um app, sem a
              barra do navegador.
            </DialogDescription>
          </DialogHeader>

          {isAppleMobile() ? (
            <ol className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-3">
                <MoreVertical className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                Toque no botão de compartilhar do Safari.
              </li>
              <li className="flex items-start gap-3">
                <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                Escolha <strong className="text-white">Adicionar à Tela de Início</strong>.
              </li>
            </ol>
          ) : (
            <p className="text-sm leading-relaxed text-slate-300">
              Abra o menu do navegador e escolha{" "}
              <strong className="text-white">Instalar Uma Aventura Onde o Sol Não Alcança</strong> ou{" "}
              <strong className="text-white">Adicionar à tela inicial</strong>.
              Depois, o jogo aparecerá como um app no seu dispositivo.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}