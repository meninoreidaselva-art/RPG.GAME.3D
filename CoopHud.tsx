import { useEffect, useState } from "react";
import { Crown, Heart, MapPin, Megaphone, Skull, Swords, Users, Vote } from "lucide-react";
import type { UseCoop } from "@/hooks/use-coop-room";

/**
 * Painel do co-op SOBRE o mapa (todos jogam no mesmo lugar):
 * jogadores, votação, barra do monstro, botões de ação e avisos de vitória.
 */
export default function CoopHud({
  coop,
  classLabel,
  desktop,
  onOpenRoom,
}: {
  coop: UseCoop;
  classLabel: (cls: string) => string;
  desktop: boolean;
  onOpenRoom: () => void;
}) {
  const { room, me, isOwner } = coop;
  const [now, setNow] = useState(() => Date.now());

  // Relógio para as contagens regressivas (só enquanto há algo contando)
  const counting = !!room && (room.phase === "battle" || !!room.vote || !!coop.lastReward);
  useEffect(() => {
    if (!counting) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [counting]);

  // Atalhos no computador: F ataca, G apoia, V vota sim, N vota não, B batalha, C chefão
  useEffect(() => {
    if (!room || !desktop) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName ?? "")) return;
      if (document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (k === "f" && room.canAct) coop.attack();
      else if (k === "g" && room.canAct) coop.support();
      else if (k === "v" && room.vote) coop.vote(true);
      else if (k === "n" && room.vote) coop.vote(false);
      else if (k === "b" && isOwner && room.phase === "explore" && !room.vote) coop.startVote("comum");
      else if (k === "c" && isOwner && room.phase === "explore" && !room.vote) coop.startVote("chefao");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [room, desktop, isOwner, coop]);

  if (!room || !me) return null;

  const enemy = room.enemy;
  const myDist = enemy && me ? Math.round(Math.hypot(me.x - enemy.x, me.z - enemy.z)) : 0;
  const tooFar = !!enemy && myDist > enemy.range;
  const vote = room.vote;
  const iVotedYes = !!vote && vote.yes.includes(room.youId);
  const iVotedNo = !!vote && vote.no.includes(room.youId);
  const voteSecs = coop.voteEndsAt ? Math.max(0, Math.ceil((coop.voteEndsAt - now) / 1000)) : 0;
  const roundSecs = coop.roundEndsAt ? Math.max(0, Math.ceil((coop.roundEndsAt - now) / 1000)) : 0;
  const reward = coop.lastReward && now - coop.lastReward.at < 4500 ? coop.lastReward : null;
  const lastLogs = coop.logs.slice(-2);
  const key = (k: string) =>
    desktop ? <kbd className="ml-1 rounded bg-white/20 px-1 py-0.5 text-[9px]">{k}</kbd> : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 font-mono">
      {/* Jogadores da sala */}
      <div className="absolute left-2 top-2 flex w-[132px] flex-col gap-1">
        {room.players.map((p) => {
          const pct = p.hpMax > 0 ? Math.max(0, Math.min(100, (p.hp / p.hpMax) * 100)) : 0;
          return (
            <div
              key={p.id}
              className={`rounded-lg border bg-slate-950/80 px-2 py-1 ${
                p.id === room.youId ? "border-cyan-300/50" : "border-white/10"
              } ${p.online ? "" : "opacity-50"}`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold text-white">
                {p.id === room.ownerId && <Crown className="h-3 w-3 shrink-0 text-yellow-300" />}
                <span className="truncate">{p.name}</span>
                {p.hp <= 0 && <Skull className="h-3 w-3 shrink-0 text-red-400" />}
                {room.phase === "battle" && p.acted && p.hp > 0 && <span className="ml-auto text-green-400">✓</span>}
              </div>
              <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-black/60">
                <div
                  className={`h-full transition-all ${p.id === room.youId ? "bg-green-400" : "bg-cyan-400"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-0.5 text-[8px] text-white/50">{classLabel(p.playerClass)} · {p.hp}/{p.hpMax}</p>
            </div>
          );
        })}
      </div>

      {/* Botão da sala */}
      <button
        type="button"
        onClick={onOpenRoom}
        className="pointer-events-auto absolute right-2 top-2 flex items-center gap-1.5 rounded-lg border border-emerald-300/40 bg-slate-950/85 px-2 py-1.5 text-[10px] font-black tracking-widest text-emerald-300"
      >
        <Users className="h-3.5 w-3.5" />
        {room.code} · {room.players.length}/{room.max}
      </button>

      {/* Centro do topo: votação OU barra do monstro */}
      {vote && (
        <div className="pointer-events-auto absolute left-1/2 top-2 w-[min(300px,calc(100%-300px))] min-w-[210px] -translate-x-1/2 rounded-xl border border-yellow-300/40 bg-slate-950/90 p-2.5 text-center shadow-xl">
          <p className="flex items-center justify-center gap-1.5 text-[10px] font-black tracking-widest text-yellow-300">
            <Vote className="h-3.5 w-3.5" />
            VOTAÇÃO · {vote.kind === "chefao" ? "BATALHA DE CHEFÃO" : "BATALHA COMUM"} · {voteSecs}s
          </p>
          <p className="mt-1 text-[10px] text-white/70">
            {vote.yes.length} sim · {vote.no.length} não · precisa de {vote.need}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => coop.vote(true)}
              className={`h-9 rounded-lg text-xs font-black tracking-widest text-white ${iVotedYes ? "bg-emerald-500 ring-2 ring-white" : "bg-emerald-700"}`}
            >
              SIM{key("V")}
            </button>
            <button
              type="button"
              onClick={() => coop.vote(false)}
              className={`h-9 rounded-lg text-xs font-black tracking-widest text-white ${iVotedNo ? "bg-red-500 ring-2 ring-white" : "bg-red-700"}`}
            >
              NÃO{key("N")}
            </button>
          </div>
          {isOwner && (
            <button type="button" onClick={coop.cancelVote} className="mt-1.5 text-[9px] tracking-widest text-white/50 underline">
              cancelar votação
            </button>
          )}
        </div>
      )}

      {!vote && enemy && (
        <div className="absolute left-1/2 top-2 w-[min(300px,calc(100%-300px))] min-w-[200px] -translate-x-1/2 rounded-xl border border-red-300/30 bg-slate-950/85 px-3 py-2 shadow-xl">
          <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-widest">
            <span className="truncate text-red-200">{enemy.boss ? "👹 " : ""}{enemy.name}</span>
            <span className="shrink-0 text-white/60">
              {room.enemyActing ? "ATACANDO" : coop.roundEndsAt ? `${roundSecs}s` : ""}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-red-950">
            <div
              className="h-full rounded-full bg-red-500 transition-all"
              style={{ width: `${enemy.hpMax > 0 ? Math.max(0, (enemy.hp / enemy.hpMax) * 100) : 0}%` }}
            />
          </div>
          <p className="mt-0.5 text-right text-[9px] text-red-200">{enemy.hp}/{enemy.hpMax}</p>
        </div>
      )}

      {/* Vitória */}
      {reward && (
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-2xl border border-yellow-300/50 bg-slate-950/90 px-6 py-3 text-center shadow-2xl">
          <p className="text-xl font-black tracking-widest text-yellow-300">VITÓRIA!</p>
          <p className="mt-1 text-xs text-yellow-100">+${reward.coins} · +{reward.xp} XP</p>
        </div>
      )}

      {/* Últimas mensagens */}
      {lastLogs.length > 0 && (
        <div className="absolute bottom-16 left-1/2 w-[min(340px,calc(100%-330px))] min-w-[180px] -translate-x-1/2 text-center">
          {lastLogs.map((l, i) => (
            <p key={`${i}-${l}`} className="text-[10px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
              {l}
            </p>
          ))}
        </div>
      )}

      {/* Botões de ação */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2">
        {room.phase === "battle" ? (
          me.hp <= 0 ? (
            <div className="rounded-xl border border-red-500/30 bg-red-950/70 px-3 py-2.5 text-[11px] font-bold tracking-widest text-red-300">
              VOCÊ CAIU — peça APOIO
            </div>
          ) : room.enemyActing ? (
            <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2.5 text-[11px] font-bold tracking-widest text-white/70">
              O monstro está atacando...
            </div>
          ) : tooFar ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-slate-950/85 px-3 py-2.5 text-[11px] font-bold tracking-widest text-amber-300">
              <MapPin className="h-3.5 w-3.5" />
              CHEGUE PERTO DO MONSTRO ({myDist}/{enemy?.range} blocos)
            </div>
          ) : me.acted ? (
            <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2.5 text-[11px] font-bold tracking-widest text-white/70">
              Aguardando os outros... {roundSecs}s
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={coop.attack}
                disabled={!room.canAct}
                className="pointer-events-auto flex h-11 items-center rounded-xl bg-red-600 px-4 text-xs font-black tracking-widest text-white shadow-[0_4px_0_rgb(185,28,28)] active:translate-y-1 active:shadow-none disabled:opacity-50"
              >
                <Swords className="mr-1.5 h-4 w-4" />
                ATACAR{key("F")}
              </button>
              <button
                type="button"
                onClick={() => coop.support()}
                disabled={!room.canAct || me.helpCd > 0}
                className="pointer-events-auto flex h-11 items-center rounded-xl bg-emerald-600 px-4 text-xs font-black tracking-widest text-white shadow-[0_4px_0_rgb(4,120,87)] active:translate-y-1 active:shadow-none disabled:opacity-50"
              >
                <Heart className="mr-1.5 h-4 w-4" />
                {me.helpCd > 0 ? `APOIAR (${me.helpCd})` : "APOIAR"}{key("G")}
              </button>
            </>
          )
        ) : isOwner ? (
          !vote && (
            <>
              <button
                type="button"
                onClick={() => coop.startVote("comum")}
                className="pointer-events-auto flex h-11 items-center rounded-xl bg-red-700 px-3 text-[11px] font-black tracking-widest text-white shadow-[0_4px_0_rgb(153,27,27)] active:translate-y-1 active:shadow-none"
              >
                <Swords className="mr-1.5 h-4 w-4" />
                BATALHA{key("B")}
              </button>
              <button
                type="button"
                onClick={() => coop.startVote("chefao")}
                className="pointer-events-auto flex h-11 items-center rounded-xl bg-purple-700 px-3 text-[11px] font-black tracking-widest text-white shadow-[0_4px_0_rgb(88,28,135)] active:translate-y-1 active:shadow-none"
              >
                👹 CHEFÃO{key("C")}
              </button>
              {room.players.length > 1 && (
                <button
                  type="button"
                  onClick={coop.summon}
                  title="Chamar todos para perto de você"
                  className="pointer-events-auto flex h-11 items-center rounded-xl bg-cyan-700 px-3 text-[11px] font-black tracking-widest text-white shadow-[0_4px_0_rgb(14,116,144)] active:translate-y-1 active:shadow-none"
                >
                  <Megaphone className="h-4 w-4" />
                </button>
              )}
            </>
          )
        ) : (
          !vote && (
            <button
              type="button"
              onClick={coop.gotoOwner}
              className="pointer-events-auto flex h-11 items-center rounded-xl bg-cyan-700 px-4 text-[11px] font-black tracking-widest text-white shadow-[0_4px_0_rgb(14,116,144)] active:translate-y-1 active:shadow-none"
            >
              <MapPin className="mr-1.5 h-4 w-4" />
              IR ATÉ O DONO
            </button>
          )
        )}
      </div>
    </div>
  );
}
