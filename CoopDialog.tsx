import { useState } from "react";
import { Check, Copy, Crown, Swords, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { UseCoop } from "@/hooks/use-coop-room";

interface CoopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coop: UseCoop;
  playerName: string;
  playerClass: string | null;
  classLabel: (cls: string) => string;
  lvl: number;
}

/**
 * Janela da sala: criar / entrar / sair e ver quem está lá.
 * A batalha NÃO acontece aqui: todos jogam no mesmo mapa (ver CoopHud).
 */
export default function CoopDialog({
  open, onOpenChange, coop, playerName, playerClass, classLabel, lvl,
}: CoopDialogProps) {
  const [codeInput, setCodeInput] = useState("");
  const [copied, setCopied] = useState(false);
  const { room, status, isOwner } = coop;

  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* sem permissão de área de transferência: o código continua visível na tela */
    }
  };

  const startVote = (kind: "comum" | "chefao") => {
    coop.startVote(kind);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) coop.setError(""); onOpenChange(o); }}>
      <DialogContent className="bg-card border-primary/30 sm:max-w-md max-h-[92svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-primary text-xl font-bold font-mono tracking-wider flex items-center gap-2">
            <Swords className="w-5 h-5 text-emerald-400" />
            MODO CO-OP
          </DialogTitle>
          <DialogDescription className="font-mono text-muted-foreground text-xs tracking-widest">
            {room ? `SALA ${room.code} · ${room.players.length}/${room.max} JOGADORES` : "até 4 jogadores no mesmo mapa"}
          </DialogDescription>
        </DialogHeader>

        {!room && status === "idle" && (
          <div className="space-y-4 py-1">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-center">
              <p className="text-sm font-bold font-mono text-foreground">{playerName || "Sem nome"}</p>
              <p className="text-xs font-mono text-muted-foreground">
                {playerClass ? classLabel(playerClass) : "Escolha uma classe primeiro"} · Nv {lvl}
              </p>
            </div>

            <Button
              onClick={coop.create}
              disabled={!playerClass || !playerName}
              className="w-full h-12 font-bold tracking-widest bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Crown className="w-4 h-4 mr-2" />
              CRIAR SALA (VOCÊ É O DONO)
            </Button>

            <div className="flex items-center gap-3 text-[10px] font-mono text-muted-foreground tracking-widest">
              <div className="h-px flex-1 bg-white/10" />
              OU ENTRE COMO JOGADOR
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="flex gap-2">
              <Input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                placeholder="CÓDIGO"
                maxLength={6}
                autoCapitalize="characters"
                className="h-11 text-center font-mono text-lg tracking-[0.4em] uppercase"
              />
              <Button
                onClick={() => coop.join(codeInput)}
                disabled={!playerClass || !playerName || codeInput.length < 4}
                className="h-11 px-5 font-bold tracking-widest bg-cyan-600 hover:bg-cyan-500 text-white"
              >
                ENTRAR
              </Button>
            </div>

            {coop.error && <p className="text-xs font-mono text-red-400 text-center">{coop.error}</p>}

            <p className="text-[11px] font-mono text-muted-foreground text-center leading-relaxed">
              Quem cria a sala é o <b>dono</b>; quem entra com o código é <b>jogador</b>. Todos andam no
              mesmo mapa e se veem. O dono abre votações para começar batalhas comuns ou de chefão — o
              monstro aparece ali mesmo. Sua vida no co-op é separada da vida do jogo normal.
            </p>
          </div>
        )}

        {status === "connecting" && !room && (
          <div className="py-10 flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground font-mono text-sm tracking-widest">CONECTANDO...</p>
          </div>
        )}

        {room && (
          <div className="space-y-3 py-1">
            {status === "connecting" && (
              <p className="text-center text-xs font-mono text-amber-300 animate-pulse">RECONECTANDO À SALA...</p>
            )}
            <div className="flex flex-col items-center gap-2">
              <p className="text-[10px] font-mono text-muted-foreground tracking-widest">CÓDIGO DA SALA</p>
              <p className="text-4xl font-black font-mono tracking-[0.3em] text-emerald-400 pl-[0.3em]">{room.code}</p>
              <Button variant="outline" size="sm" onClick={copyCode} className="font-mono text-xs tracking-widest">
                {copied ? <Check className="w-3.5 h-3.5 mr-2" /> : <Copy className="w-3.5 h-3.5 mr-2" />}
                {copied ? "COPIADO!" : "COPIAR CÓDIGO"}
              </Button>
            </div>

            <div className="space-y-1.5">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-bold font-mono text-foreground">
                      {p.id === room.ownerId && <Crown className="w-3.5 h-3.5 shrink-0 text-yellow-300" />}
                      <span className="truncate">{p.name}</span>
                      {p.id === room.youId && <span className="text-[10px] text-cyan-300">(você)</span>}
                    </p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {classLabel(p.playerClass)} · Nv {p.lvl} · {p.id === room.ownerId ? "DONO" : "JOGADOR"}
                      {!p.online ? " · OFFLINE" : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-[11px] font-mono text-green-400">{p.hp}/{p.hpMax}</p>
                </div>
              ))}
            </div>

            <p className="text-[11px] font-mono text-muted-foreground text-center leading-relaxed">
              {isOwner
                ? "Você é o DONO: abra votações para iniciar batalhas. Feche esta janela para jogar no mapa."
                : "Você é JOGADOR: quando o dono abrir uma votação, vote SIM ou NÃO. Feche esta janela para jogar no mapa."}
            </p>

            {isOwner && room.phase === "explore" && !room.vote && (
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => startVote("comum")} className="h-11 font-bold tracking-widest bg-red-700 hover:bg-red-600 text-white">
                  <Swords className="w-4 h-4 mr-2" />
                  BATALHA
                </Button>
                <Button onClick={() => startVote("chefao")} className="h-11 font-bold tracking-widest bg-purple-700 hover:bg-purple-600 text-white">
                  👹 CHEFÃO
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => onOpenChange(false)} className="h-10 font-bold tracking-widest bg-cyan-600 hover:bg-cyan-500 text-white">
                <Users className="w-4 h-4 mr-2" />
                VOLTAR AO MAPA
              </Button>
              <Button variant="outline" onClick={() => { coop.leave(); }} className="h-10 text-xs font-mono tracking-widest">
                Sair da Sala
              </Button>
            </div>
          </div>
        )}

        {status === "left" && !room && (
          <div className="py-8 flex flex-col items-center gap-4">
            <p className="text-sm font-mono text-muted-foreground text-center">
              A conexão com a sala não voltou a tempo.
            </p>
            <Button onClick={coop.leave} className="font-bold tracking-widest bg-cyan-600 hover:bg-cyan-500 text-white">
              VOLTAR
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
