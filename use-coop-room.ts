import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Conexão com a sala co-op (mundo compartilhado). Vive no Home, então continua ligada
 * mesmo com a janela do co-op fechada: todos jogam no mesmo mapa.
 */

export interface CoopStats {
  name: string;
  playerClass: string;
  lvl: number;
  bonusDamage: number;
  defense: number;
  hpMax: number;
  evolved: boolean;
}

export interface CoopPlayerView {
  id: string;
  name: string;
  playerClass: string;
  lvl: number;
  hp: number;
  hpMax: number;
  helpCd: number;
  acted: boolean;
  online: boolean;
  x: number;
  z: number;
  ry: number;
}

export interface CoopEnemyView {
  kind: "slime" | "lobo" | "morcego" | "esqueleto" | "fantasma" | "zumbi";
  name: string;
  bodyColor: string;
  accentColor: string;
  hp: number;
  hpMax: number;
  x: number;
  z: number;
  boss: boolean;
  range: number;
}

export interface CoopVoteView {
  id: number;
  kind: "comum" | "chefao";
  byName: string;
  yes: string[];
  no: string[];
  msLeft: number;
  need: number;
  online: number;
}

export interface CoopFx {
  id: number;
  k: "hit" | "heal" | "miss" | "down";
  t: string; // id do alvo ou "enemy"
  a?: string;
  v?: number;
  at: number;
}

export interface CoopReward {
  id: string;
  coins: number;
  xp: number;
  enemyName: string;
  boss?: boolean;
}

export interface CoopRoomState {
  code: string;
  token?: string;
  phase: "explore" | "battle";
  wins: number;
  youId: string;
  ownerId: string;
  max: number;
  players: CoopPlayerView[];
  enemy: CoopEnemyView | null;
  enemyActing: boolean;
  roundMs: number | null;
  canAct: boolean;
  vote: CoopVoteView | null;
}

export interface RemotePos {
  x: number;
  z: number;
  ry: number;
  mv: boolean;
  t: number;
}

// Comando do painel admin enviado pelo dono (Gabriel) para outro jogador
export interface AdminCmd {
  k: string;
  [key: string]: unknown;
}

export type CoopStatus = "idle" | "connecting" | "in" | "left";

// Quantas vezes tentamos voltar para a mesma sala depois de uma queda (~2,5 min no total)
const MAX_RETRIES = 20;

export function useCoopRoom({
  stats,
  onReward,
  onAdminCmd,
}: {
  stats: CoopStats | null;
  onReward: (reward: CoopReward) => void;
  onAdminCmd?: (cmd: AdminCmd, from: string) => void;
}) {
  const [status, setStatus] = useState<CoopStatus>("idle");
  const [room, setRoom] = useState<CoopRoomState | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [fx, setFx] = useState<CoopFx[]>([]);
  const [teleport, setTeleport] = useState<{ x: number; z: number; seq: number } | null>(null);
  const [lastReward, setLastReward] = useState<(CoopReward & { at: number }) | null>(null);
  // Hora local em que a rodada/votação acaba (o servidor manda "tempo restante")
  const [roundEndsAt, setRoundEndsAt] = useState<number | null>(null);
  const [voteEndsAt, setVoteEndsAt] = useState<number | null>(null);

  // Posições dos outros jogadores: ficam num ref (10x por segundo) para não re-renderizar React
  const remotePos = useRef<Record<string, RemotePos>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRewardIdRef = useRef("");
  const sessionRef = useRef<{ code: string; token: string } | null>(null);
  const retryRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const onRewardRef = useRef(onReward);
  onRewardRef.current = onReward;
  const onAdminCmdRef = useRef(onAdminCmd);
  onAdminCmdRef.current = onAdminCmd;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const phaseRef = useRef<"explore" | "battle">("explore");
  const statusRef = useRef<CoopStatus>("idle");
  statusRef.current = status;

  const addLogs = useCallback((lines: string[]) => {
    const clean = lines.filter(Boolean);
    if (clean.length === 0) return;
    setLogs((prev) => [...prev, ...clean].slice(-30));
  }, []);

  const clearTimers = () => {
    if (retryTimerRef.current) { clearTimeout(retryTimerRef.current); retryTimerRef.current = null; }
    if (connectTimerRef.current) { clearTimeout(connectTimerRef.current); connectTimerRef.current = null; }
    if (pongTimerRef.current) { clearTimeout(pongTimerRef.current); pongTimerRef.current = null; }
  };

  const closeSocket = () => {
    clearTimers();
    if (pingRef.current) {
      clearInterval(pingRef.current);
      pingRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  const send = useCallback((data: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const resetLocal = () => {
    setRoom(null);
    setLogs([]);
    setFx([]);
    setLastReward(null);
    setTeleport(null);
    setRoundEndsAt(null);
    setVoteEndsAt(null);
    remotePos.current = {};
    lastRewardIdRef.current = "";
  };

  // Sai de propósito: avisa o servidor (senão ele guardaria a vaga esperando você voltar)
  const leave = useCallback(() => {
    send({ type: "leave" });
    sessionRef.current = null;
    retryRef.current = 0;
    closeSocket();
    setStatus("idle");
    resetLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);

  const scheduleReconnect = (immediate = false) => {
    if (!sessionRef.current) return;
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    setStatus("connecting");
    const delay = immediate ? 0 : Math.min(1000 * 2 ** retryRef.current, 8000);
    retryRef.current += 1;
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      const sess = sessionRef.current;
      if (!sess) return;
      openSocket(() => ({ type: "resume", code: sess.code, token: sess.token }));
    }, delay);
  };

  const openSocket = (firstMessage: () => object) => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/api/coop`);
    wsRef.current = ws;

    // Se o servidor não responder, não deixa girando para sempre
    if (!sessionRef.current) {
      connectTimerRef.current = setTimeout(() => {
        connectTimerRef.current = null;
        if (wsRef.current === ws && !sessionRef.current) {
          closeSocket();
          setError("O servidor demorou para responder. Tente de novo.");
          setStatus("idle");
        }
      }, 15000);
    }

    ws.onopen = () => {
      ws.send(JSON.stringify(firstMessage()));
      if (pingRef.current) clearInterval(pingRef.current);
      pingRef.current = setInterval(() => send({ type: "ping" }), 20000);
    };

    ws.onmessage = (evt) => {
      if (connectTimerRef.current) { clearTimeout(connectTimerRef.current); connectTimerRef.current = null; }
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(evt.data as string) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = msg["type"];

      if (type === "pong") {
        if (pongTimerRef.current) { clearTimeout(pongTimerRef.current); pongTimerRef.current = null; }
        return;
      }

      if (type === "pos") {
        const list = (msg["p"] as { i: string; x: number; z: number; r: number; m: boolean }[]) ?? [];
        const now = performance.now();
        for (const p of list) remotePos.current[p.i] = { x: p.x, z: p.z, ry: p.r, mv: p.m, t: now };
        return;
      }

      if (type === "teleport") {
        setTeleport({ x: Number(msg["x"]) || 0, z: Number(msg["z"]) || 0, seq: Number(msg["seq"]) || Date.now() });
        return;
      }

      if (type === "state") {
        const s = msg as unknown as CoopRoomState & {
          log: string[];
          fx: Omit<CoopFx, "at">[];
          reward: CoopReward | null;
        };
        if (s.token && s.code) sessionRef.current = { code: s.code, token: s.token };
        retryRef.current = 0;
        phaseRef.current = s.phase;

        // Quem ainda não tem posição conhecida começa onde o servidor diz
        const now = performance.now();
        const ids = new Set(s.players.map((p) => p.id));
        for (const p of s.players) {
          if (p.id !== s.youId && !remotePos.current[p.id]) {
            remotePos.current[p.id] = { x: p.x, z: p.z, ry: p.ry, mv: false, t: now };
          }
        }
        for (const id of Object.keys(remotePos.current)) if (!ids.has(id)) delete remotePos.current[id];

        setRoom(s);
        setStatus("in");
        setRoundEndsAt(s.roundMs != null ? Date.now() + s.roundMs : null);
        setVoteEndsAt(s.vote ? Date.now() + s.vote.msLeft : null);
        addLogs(s.log ?? []);

        if (s.fx && s.fx.length > 0) {
          const stamp = Date.now();
          setFx((prev) => [...prev.filter((f) => stamp - f.at < 1400), ...s.fx.map((f) => ({ ...f, at: stamp }))]);
          setTimeout(() => setFx((prev) => prev.filter((f) => Date.now() - f.at < 1400)), 1500);
        }

        if (s.reward && s.reward.id !== lastRewardIdRef.current) {
          lastRewardIdRef.current = s.reward.id;
          setLastReward({ ...s.reward, at: Date.now() });
          onRewardRef.current(s.reward);
        }
        return;
      }

      if (type === "admin_cmd") {
        const cmd = msg["cmd"];
        if (cmd && typeof cmd === "object") onAdminCmdRef.current?.(cmd as AdminCmd, String(msg["from"] ?? "Admin"));
        return;
      }

      if (type === "notice") {
        addLogs([String(msg["message"] ?? "")]);
        return;
      }

      if (type === "error") {
        sessionRef.current = null;
        closeSocket();
        resetLocal();
        setError(String(msg["message"] ?? "Erro ao conectar."));
        setStatus("idle");
      }
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      if (pingRef.current) {
        clearInterval(pingRef.current);
        pingRef.current = null;
      }
      if (sessionRef.current && retryRef.current < MAX_RETRIES) {
        scheduleReconnect();
        return;
      }
      sessionRef.current = null;
      if (statusRef.current !== "idle") {
        resetLocal();
        setStatus("left");
      }
    };

    ws.onerror = () => {
      // Já estava numa sala: o onclose cuida de reconectar
      if (sessionRef.current) return;
      closeSocket();
      setStatus("idle");
      setError("Não foi possível conectar ao servidor.");
      fetch("/api/coop-status")
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j: { feature?: string }) =>
          setError(`Servidor no ar (${j.feature ?? "ok"}), mas a conexão em tempo real foi bloqueada.`),
        )
        .catch((code: unknown) =>
          setError(
            typeof code === "number"
              ? `Servidor respondeu ${code}: ainda é a versão antiga, sem co-op. Reinicie/republique.`
              : "Servidor fora do ar ou inacessível.",
          ),
        );
    };
  };

  const connect = (first: (s: CoopStats) => object) => {
    const s = statsRef.current;
    if (!s) {
      setError("Escolha uma classe e um nome primeiro.");
      return;
    }
    closeSocket();
    sessionRef.current = null;
    retryRef.current = 0;
    setError("");
    resetLocal();
    setStatus("connecting");
    openSocket(() => first(s));
  };

  const create = () => connect((s) => ({ type: "create", stats: s }));
  const join = (code: string) => {
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length < 4) {
      setError("Digite o código da sala (4 caracteres).");
      return;
    }
    connect((s) => ({ type: "join", code: c, stats: s }));
  };

  // Celular voltou do segundo plano ou a rede voltou
  wakeRef.current = () => {
    if (document.visibilityState !== "visible" || !sessionRef.current) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.CONNECTING) return;
    if (ws && ws.readyState === WebSocket.OPEN) {
      send({ type: "ping" });
      if (pongTimerRef.current) clearTimeout(pongTimerRef.current);
      pongTimerRef.current = setTimeout(() => {
        pongTimerRef.current = null;
        if (wsRef.current !== ws) return;
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
        wsRef.current = null;
        retryRef.current = 0;
        scheduleReconnect(true);
      }, 4000);
      return;
    }
    retryRef.current = 0;
    scheduleReconnect(true);
  };

  useEffect(() => {
    const onWake = () => wakeRef.current();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
    };
  }, []);

  // Subiu de nível / evoluiu: avisa o servidor (ele só aplica fora de batalha)
  const statsKey = stats ? `${stats.lvl}|${stats.hpMax}|${stats.bonusDamage}|${stats.defense}|${stats.evolved}` : "";
  useEffect(() => {
    if (status === "in" && statsRef.current) send({ type: "stats", stats: statsRef.current });
  }, [statsKey, status, send]);

  // Fecha a conexão ao desmontar
  useEffect(() => {
    return () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: "leave" }));
      sessionRef.current = null;
      closeSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me = room?.players.find((p) => p.id === room.youId) ?? null;

  return {
    status,
    inRoom: room !== null && (status === "in" || status === "connecting"),
    room,
    me,
    isOwner: !!room && room.ownerId === room.youId,
    logs,
    error,
    setError,
    fx,
    teleport,
    lastReward,
    roundEndsAt,
    voteEndsAt,
    remotePos,
    battleActive: room?.phase === "battle",
    create,
    join,
    leave,
    attack: () => send({ type: "attack" }),
    support: (target?: string) => send({ type: "support", target }),
    startVote: (kind: "comum" | "chefao") => send({ type: "vote_start", kind }),
    vote: (yes: boolean) => send({ type: "vote", yes }),
    cancelVote: () => send({ type: "vote_cancel" }),
    gotoOwner: () => send({ type: "goto_owner" }),
    summon: () => send({ type: "summon" }),
    adminCmd: (target: string, cmd: AdminCmd) => send({ type: "admin", target, cmd }),
    sendMove: (x: number, z: number, ry: number, mv: boolean) =>
      send({ type: "move", x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, ry: Math.round(ry * 100) / 100, mv }),
  };
}

export type UseCoop = ReturnType<typeof useCoopRoom>;
