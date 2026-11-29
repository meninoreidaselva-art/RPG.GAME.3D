import { useEffect, useMemo, useRef } from "react";
import type { ClassKey, EnemyKind, BattlePhase, FloatingDamage, MapTheme } from "./Scene3D";
import type { RenderQuality } from "@/lib/graphics";
import type { JoystickVector } from "./VirtualJoystick";

export interface SceneEnemy2D {
  kind: EnemyKind;
  name: string;
  bodyColor: string;
  accentColor: string;
  hp: number;
  hpMax: number;
}

interface Scene2DProps {
  playerClass: ClassKey | null;
  isNight: boolean;
  battlePhase: BattlePhase;
  enemy: SceneEnemy2D | null;
  charPos: number;
  playerShake: number;
  enemyShake: number;
  floatingDamage: FloatingDamage | null;
  mapTheme: MapTheme;
  quality: RenderQuality;
  mobileControls: boolean;
  moveVector: JoystickVector;
  playerScale?: number;
}

// ─── Paleta por tema ──────────────────────────────────────────────────────────
function palette(t: MapTheme, n: boolean) {
  if (t === "nevada") return {
    skyTop: n ? "#040d1c" : "#7bb8d8", skyBot: n ? "#0c1c38" : "#cce8fa",
    mtn1: "#a8ccdf", mtn2: "#7aaabf", ground: n ? "#7498b8" : "#bcd4e8",
    path: n ? "#5a7898" : "#96b4c8", foliage: "#cce8ff", trunk: "#506070",
    snowCap: "#f0f8ff", groundLine: n ? "#6090b0" : "#a8c8de",
  };
  if (t === "meteoro") return {
    skyTop: "#0a0101", skyBot: "#1e0303",
    mtn1: "#3d0a0a", mtn2: "#260606", ground: "#140400", path: "#1e0600",
    foliage: "#110300", trunk: "#0a0200", snowCap: null, groundLine: "#1a0500",
  };
  return {
    skyTop: n ? "#04041a" : "#3888cc", skyBot: n ? "#0a0a28" : "#88c8ec",
    mtn1: n ? "#181636" : "#4a6278", mtn2: n ? "#100e24" : "#384c5e",
    ground: n ? "#0c3018" : "#267a26", path: n ? "#302818" : "#6e5430",
    foliage: n ? "#0a3a1e" : "#1a6828", trunk: n ? "#382010" : "#4e3014",
    snowCap: null, groundLine: n ? "#1a5028" : "#1e6020",
  };
}

// ─── Cores de classe ─────────────────────────────────────────────────────────
const CLS: Record<ClassKey, { body: string; dark: string; head: string; acc: string; weapon: string }> = {
  guerreiro: { body: "#dc2626", dark: "#991b1b", head: "#fcd9a0", acc: "#c0c0d0", weapon: "sword"  },
  mago:      { body: "#7c3aed", dark: "#4c1d95", head: "#f5c8c0", acc: "#fbbf24", weapon: "staff"  },
  arqueiro:  { body: "#15803d", dark: "#14532d", head: "#fcd9a0", acc: "#8b6840", weapon: "bow"    },
  bardo:     { body: "#b45309", dark: "#78350f", head: "#f0c898", acc: "#fde68a", weapon: "lute"   },
  paladino:  { body: "#1d4ed8", dark: "#1e3a8a", head: "#f4d0b0", acc: "#fde68a", weapon: "halberd"},
  assassino: { body: "#1c1917", dark: "#0c0a09", head: "#c8a880", acc: "#a855f7", weapon: "dagger" },
  druida:    { body: "#0d5c4e", dark: "#044038", head: "#c8b080", acc: "#4ade80", weapon: "staff"  },
  sukuna:    { body: "#991b1b", dark: "#4c0519", head: "#f0c4ad", acc: "#fda4af", weapon: "sword"  },
  advogado:  { body: "#7f1d1d", dark: "#0c0a09", head: "#e8c4a6", acc: "#fbbf24", weapon: "book"   },
  tamagoshi: { body: "#ec4899", dark: "#9d174d", head: "#f5d0b0", acc: "#22d3ee", weapon: "egg"    },
  gulosao: { body: "#d97706", dark: "#78350f", head: "#e8bd9a", acc: "#facc15", weapon: "microphone" },
  leonardo_sim: { body: "#f5e7ef", dark: "#a855f7", head: "#f0c4a8", acc: "#27272a", weapon: "thompson" },
  leonardo_nao: { body: "#18181b", dark: "#7f1d1d", head: "#d6b39a", acc: "#ef4444", weapon: "curse" },
  maca_divina: { body: "#facc15", dark: "#a16207", head: "#facc15", acc: "#fde047", weapon: "none" },
};

// ─── CSS Keyframes globais ────────────────────────────────────────────────────
const ANIM_CSS = `
  @keyframes idle-bob {
    0%,100% { transform: translateY(0px); }
    50% { transform: translateY(-4px); }
  }
  @keyframes attack-lunge {
    0%   { transform: translate(0px, 0px) rotate(0deg); }
    35%  { transform: translate(32px, -6px) rotate(8deg); }
    65%  { transform: translate(28px, 0px) rotate(4deg); }
    100% { transform: translate(0px, 0px) rotate(0deg); }
  }
  @keyframes defend-guard { 0%,100% { transform: translateX(0) scale(1); } 35% { transform: translateX(-4px) scale(.94,1.04); } 70% { transform: translateX(-2px) scale(.96,1.02); } }
  @keyframes hit-reel {
    0%   { transform: translate(0px, 0px); filter: brightness(3) saturate(0); }
    30%  { transform: translate(-10px, 3px); filter: brightness(3) saturate(0); }
    100% { transform: translate(0px, 0px); filter: brightness(1) saturate(1); }
  }
  @keyframes enemy-float {
    0%,100% { transform: translateY(0px); }
    50% { transform: translateY(-5px); }
  }
  @keyframes enemy-enter {
    from { transform: translateX(80px); opacity: 0; }
    to   { transform: translateX(0px); opacity: 1; }
  }
  @keyframes enemy-attack-lunge {
    0%   { transform: translateX(0px); }
    40%  { transform: translateX(-38px); }
    100% { transform: translateX(0px); }
  }
  @keyframes enemy-attack-slime { 0%,100% { transform: translate(0,0) scale(1); } 35% { transform: translate(-28px,8px) scale(1.25,.72); } 70% { transform: translate(-22px,-4px) scale(.9,1.12); } }
  @keyframes enemy-attack-wolf { 0%,100% { transform: translate(0,0) rotate(0); } 30% { transform: translate(-34px,-18px) rotate(-12deg); } 65% { transform: translate(-28px,2px) rotate(8deg); } }
  @keyframes enemy-attack-bat { 0%,100% { transform: translate(0,0) rotate(0) scale(1); } 35% { transform: translate(-34px,-24px) rotate(-18deg) scale(1.08); } 70% { transform: translate(-20px,8px) rotate(12deg); } }
  @keyframes enemy-attack-skeleton { 0%,100% { transform: translate(0,0); } 25% { transform: translate(-8px,0); } 55% { transform: translate(-38px,0) rotate(-5deg); } }
  @keyframes enemy-attack-ghost { 0%,100% { transform: translate(0,0); opacity:1; } 35% { transform: translate(-32px,-12px); opacity:.35; } 65% { transform: translate(-24px,0); opacity:.75; } }
  @keyframes enemy-attack-zombie { 0%,100% { transform: translate(0,0) rotate(0); } 30% { transform: translate(-12px,-8px) rotate(-8deg); } 65% { transform: translate(-34px,4px) rotate(10deg); } }
  @keyframes float-up-fade {
    0%   { transform: translateY(0px); opacity: 1; }
    100% { transform: translateY(-38px); opacity: 0; }
  }
  @keyframes tree-sway {
    0%,100% { transform-origin: bottom center; transform: rotate(0deg); }
    50% { transform-origin: bottom center; transform: rotate(1.5deg); }
  }
  @keyframes ghost-drift {
    0%,100% { transform: translate(0,0px) rotate(-2deg); }
    50% { transform: translate(2px,-8px) rotate(2deg); }
  }
  @keyframes wing-flap {
    0%,100% { transform: scaleX(1) scaleY(1); }
    50% { transform: scaleX(0.6) scaleY(1.2); }
  }
  @keyframes slime-squish {
    0%,100% { transform: scaleY(1) scaleX(1); }
    50% { transform: scaleY(0.82) scaleX(1.18); }
  }
  @keyframes snow-fall {
    from { transform: translate(0,-5px); opacity:0.9; }
    to   { transform: translate(-15px,225px); opacity:0; }
  }
  @keyframes meteor-fall {
    from { transform: translate(0,0); opacity:1; }
    to   { transform: translate(-90px,240px); opacity:0; }
  }
  @keyframes glow-pulse {
    0%,100% { opacity:0.4; }
    50% { opacity:0.9; }
  }
  @keyframes skill-burst {
    0%   { transform: scale(0.2); opacity:1; }
    100% { transform: scale(2.5); opacity:0; }
  }
`;

// ─── Armas detalhadas ─────────────────────────────────────────────────────────
function Weapon({ type, acc, dark, attacking }: { type: string; acc: string; dark: string; attacking: boolean }) {
  const sw = attacking ? "rotate(-60deg) translate(2px,-4px)" : "rotate(0deg)";
  if (type === "sword") return (
    <g transform="translate(13,-42)" style={{ transformOrigin: "0 30px", transition: "transform 0.12s ease", transform: sw }}>
      <rect x="-2" y="0" width="5" height="26" rx="2" fill={acc} />
      <rect x="-2" y="0" width="5" height="26" rx="2" fill="rgba(255,255,255,0.25)" />
      <rect x="-8" y="4" width="17" height="4" rx="2" fill={dark} />
      <polygon points="0,0 2.5,0 1.2,-12" fill={acc} />
      <polygon points="0,0 2.5,0 1.2,-12" fill="rgba(255,255,255,0.5)" />
    </g>
  );
  if (type === "halberd") return (
    <g transform="translate(12,-52)">
      <rect x="-1.5" y="0" width="4" height="38" rx="2" fill="#6b5030" />
      <polygon points="-4,-14 3,-14 1.5,4 -2.5,4" fill={acc} />
      <polygon points="-4,-14 0,-20 3,-14" fill="rgba(255,255,255,0.4)" />
      <line x1="-6" y1="-8" x2="-1" y2="-8" stroke={acc} strokeWidth="2" />
    </g>
  );
  if (type === "staff") return (
    <g transform="translate(13,-56)">
      <rect x="-1.5" y="0" width="4" height="44" rx="2" fill="#7a5830" />
      <circle cx="0.5" cy="-4" r="7" fill={acc} opacity={0.9} />
      <circle cx="0.5" cy="-4" r="4" fill="white" opacity={0.5} />
      <circle cx="0.5" cy="-4" r="7" fill={acc} opacity={0.3}
        style={{ animation: "glow-pulse 1.5s ease-in-out infinite" }} />
    </g>
  );
  if (type === "bow") return (
    <g transform="translate(14,-46)">
      <path d="M 0 -18 Q 14 0 0 18" fill="none" stroke="#8b6030" strokeWidth="3" />
      <line x1="0" y1="-18" x2="0" y2="18" stroke={acc} strokeWidth="1.5" strokeDasharray="3,3" />
      {attacking && <line x1="0" y1="-4" x2="22" y2="0" stroke="#e0d090" strokeWidth="1.5" strokeLinecap="round" />}
    </g>
  );
  if (type === "dagger") return (
    <g transform="translate(13,-40)" style={{ transformOrigin: "0 10px", transform: sw }}>
      <rect x="-1.5" y="-14" width="4" height="18" rx="1.5" fill={acc} />
      <rect x="-1.5" y="-14" width="4" height="8" rx="1.5" fill="rgba(255,255,255,0.4)" />
      <rect x="-4" y="-2" width="9" height="3" rx="1.5" fill={dark} />
    </g>
  );
  if (type === "lute") return (
    <g transform="translate(11,-34)">
      <ellipse cx="4" cy="0" rx="7" ry="9" fill={acc} />
      <ellipse cx="4" cy="0" rx="4" ry="5" fill={dark} opacity={0.4} />
      <rect x="3" y="-24" width="3" height="20" rx="1.5" fill="#8b6030" />
      <line x1="0" y1="0" x2="8" y2="0" stroke="#e0d090" strokeWidth="0.8" />
      <line x1="1" y1="-3" x2="7" y2="-3" stroke="#e0d090" strokeWidth="0.8" />
      <line x1="2" y1="3" x2="6" y2="3" stroke="#e0d090" strokeWidth="0.8" />
    </g>
  );
  return null;
}

// ─── Jogador 2D polido ────────────────────────────────────────────────────────
function Player2D({
  cls,
  battlePhase,
  shakeN,
  playerRef,
  scale = 1,
}: {
  cls: ClassKey | null;
  battlePhase: BattlePhase;
  shakeN: number;
  playerRef: React.Ref<SVGGElement>;
  scale?: number;
}) {
  const c = cls ? (CLS[cls] ?? CLS.guerreiro) : { body: "#4b5563", dark: "#1f2937", head: "#d1b896", acc: "#9ca3af", weapon: "sword" };
  const isAttacking = battlePhase === "playerAttack" || battlePhase === "playerSkill";
  const isHit       = shakeN > 0;
  const isSKill     = battlePhase === "playerSkill";
  const isDefending = battlePhase === "playerDefend";

  let anim = "idle-bob 2.4s ease-in-out infinite";
  if (isAttacking) anim = "attack-lunge 0.5s ease-in-out forwards";
  if (isDefending) anim = "defend-guard 0.55s ease-in-out forwards";
  if (isHit && !isAttacking) anim = "hit-reel 0.4s ease-out forwards";

  if (cls === "maca_divina") {
    return (
      <g ref={playerRef} transform="translate(82, 154)">
        <ellipse cx="6" cy="2" rx="20" ry="5" fill="rgba(0,0,0,0.35)" />
        <g transform={`scale(${scale})`}>
          <g style={{ animation: anim }}>
            {isDefending && <circle cx="6" cy="-28" r="32" fill="#60a5fa" fillOpacity="0.12" stroke="#93c5fd" strokeWidth="2.5" strokeDasharray="5 3" />}
            {isSKill && <circle cx="6" cy="-28" r="24" fill="none" stroke="#fde047" strokeWidth="3" opacity={0.8} style={{ animation: "skill-burst 0.5s ease-out forwards" }} />}
            <circle cx="6" cy="-28" r="34" fill="#fde047" opacity="0.18" />
            <ellipse cx="6" cy="-62" rx="13" ry="3" fill="none" stroke="#fde047" strokeWidth="2.5" />
            <g>
              {isAttacking && <animateTransform attributeName="transform" type="rotate" from="0 6 -28" to="720 6 -28" dur="0.5s" fill="freeze" />}
              <path d="M5 -48 Q2 -56 9 -60" stroke="#7c3f00" strokeWidth="4" strokeLinecap="round" fill="none" />
              <path d="M6 -46 C-12 -56 -22 -38 -17 -20 C-14 -6 -4 1 6 0 C16 1 26 -6 29 -20 C34 -38 24 -56 6 -46Z" fill="#eab308" stroke="#a16207" strokeWidth="2.5" />
              <ellipse cx="-3" cy="-33" rx="5" ry="8" fill="#fff7ae" opacity="0.5" />
            </g>
          </g>
        </g>
      </g>
    );
  }

  return (
    <g ref={playerRef} transform="translate(82, 154)">
      {/* sombra */}
      <ellipse cx="6" cy="2" rx="18" ry="5" fill="rgba(0,0,0,0.35)" />

      <g transform={`scale(${scale})`}>
      <g style={{ animation: anim }}>
        {isDefending && <circle cx="6" cy="-28" r="28" fill="#60a5fa" fillOpacity="0.12" stroke="#93c5fd" strokeWidth="2.5" strokeDasharray="5 3" />}
        {/* skill burst ring */}
        {isSKill && (
          <circle cx="6" cy="-30" r="20" fill="none" stroke={c.acc} strokeWidth="3" opacity={0.8}
            style={{ animation: "skill-burst 0.5s ease-out forwards" }} />
        )}

        {/* pernas */}
        <g>
          {/* perna esq */}
          <rect x="-8" y="-16" width="9" height="16" rx="4" fill={c.dark} />
          <rect x="-7" y="0"   width="8" height="5"  rx="3" fill={c.dark} />
          {/* perna dir */}
          <rect x="3"  y="-14" width="9" height="14" rx="4" fill={c.dark} />
          <rect x="4"  y="0"   width="8" height="5"  rx="3" fill={c.dark} />
        </g>

        {/* corpo / armadura */}
        <rect x="-11" y="-40" width="24" height="24" rx="5" fill={c.body} />
        {/* detalhe peito */}
        <rect x="-7"  y="-38" width="16" height="10" rx="3" fill={c.dark} opacity={0.4} />
        {/* cinto */}
        <rect x="-11" y="-18" width="24" height="4" rx="2" fill={c.dark} opacity={0.7} />

        {/* braço esq (atrás) */}
        <rect x="-18" y="-38" width="8" height="18" rx="4" fill={c.dark} />
        {/* braço dir (frente) */}
        <rect x="11"  y="-38" width="8" height="18" rx="4" fill={c.body} />

        {/* arma */}
        <Weapon type={c.weapon} acc={c.acc} dark={c.dark} attacking={isAttacking} />

        {/* pescoço */}
        <rect x="-3" y="-44" width="8" height="6" rx="3" fill={c.head} />

        {/* cabeça */}
        <ellipse cx="2" cy="-52" rx="12" ry="13" fill={c.head} />
        {/* highlight cabeça */}
        <ellipse cx="-1" cy="-57" rx="6" ry="5" fill="rgba(255,255,255,0.22)" />

        {/* capacete / cabelo (por classe) */}
        {(cls === "guerreiro" || cls === "paladino") && (
          <path d="M -11 -54 Q -10 -70 2 -68 Q 14 -66 13 -54" fill={c.acc} opacity={0.85} />
        )}
        {(cls === "mago" || cls === "druida") && (
          <>
            <polygon points="2,-68 -8,-52 12,-52" fill={c.dark} opacity={0.9} />
            <polygon points="2,-70 -5,-54 9,-54" fill={c.body} />
          </>
        )}
        {cls === "assassino" && (
          <path d="M -11 -56 Q -8 -66 2 -65 Q 12 -64 13 -56 L 13 -50 L -11 -50 Z" fill={c.dark} opacity={0.9} />
        )}

        {/* olhos */}
        <circle cx="-3" cy="-52" r="2.5" fill="white" />
        <circle cx=" 7" cy="-52" r="2.5" fill="white" />
        <circle cx="-2" cy="-52" r="1.4" fill="#222" />
        <circle cx=" 8" cy="-52" r="1.4" fill="#222" />
        {/* brilho olho */}
        <circle cx="-1.2" cy="-52.8" r="0.6" fill="white" />
        <circle cx=" 8.8" cy="-52.8" r="0.6" fill="white" />

        {/* boca */}
        {isAttacking
          ? <ellipse cx="2" cy="-45" rx="4" ry="3" fill="#c0806060" />
          : <path d="M -2 -46 Q 2 -44 6 -46" fill="none" stroke="#a0706060" strokeWidth="1.5" />
        }

        {/* armas das classes secretas */}
        {cls === "advogado" && (
          <g>
            <rect x="14" y="-32" width="14" height="18" rx="2" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="1.6" />
            <path d="M 21 -32 L 21 -14" stroke="#fbbf24" strokeWidth="1.2" />
          </g>
        )}
        {cls === "tamagoshi" && (
          <g>
            <ellipse cx="21" cy="-23" rx="8" ry="10" fill="#f472b6" stroke="#fdf2f8" strokeWidth="1.6" />
            <rect x="17" y="-28" width="8" height="6" rx="1" fill="#bbf7d0" />
          </g>
        )}
        {cls === "gulosao" && <g><rect x="18" y="-37" width="5" height="18" rx="2" fill="#d4a017" stroke="#facc15" strokeWidth="1.5"/><ellipse cx="20.5" cy="-39" rx="4" ry="4" fill="#facc15" stroke="#fef08a" strokeWidth="1"/></g>}
        {cls === "leonardo_sim" && <g><path d="M 10 -36 L 20 -32 L 30 -36 L 28 -13 L 12 -13 Z" fill="#fff7fb" stroke="#c084fc" strokeWidth="1.5"/><path d="M 20 -32 L 20 -14" stroke="#a855f7" strokeWidth="2"/><rect x="13" y="-40" width="14" height="3" rx="1.5" fill="#27272a"/><rect x="25" y="-40" width="5" height="2" rx="1" fill="#52525b"/></g>}
        {cls === "leonardo_nao" && <g><path d="M 13 -34 L 20 -43 L 27 -34 L 20 -20 Z" fill="#991b1b" stroke="#ef4444" strokeWidth="1.5"/><path d="M 16 -31 L 24 -31 M 20 -39 L 20 -24" stroke="#fecaca" strokeWidth="1"/></g>}
      </g>
      </g>
    </g>
  );
}

// ─── Inimigos polidos ──────────────────────────────────────────────────────────
function Enemy2D({ enemy, shakeN, battlePhase }: { enemy: SceneEnemy2D; shakeN: number; battlePhase: BattlePhase }) {
  const isHit     = shakeN > 0;
  const isAttacking = battlePhase === "enemyAttack";
  const isEntering  = battlePhase === "entering";

  let anim = "enemy-float 2.8s ease-in-out infinite";
  if (isAttacking) {
    const attackByKind: Record<SceneEnemy2D["kind"], string> = {
      slime: "enemy-attack-slime", lobo: "enemy-attack-wolf", morcego: "enemy-attack-bat",
      esqueleto: "enemy-attack-skeleton", fantasma: "enemy-attack-ghost", zumbi: "enemy-attack-zombie",
    };
    anim = `${attackByKind[enemy.kind]} 0.6s ease-in-out forwards`;
  }
  if (isHit && !isAttacking) anim = "hit-reel 0.4s ease-out forwards";
  if (isEntering)  anim = "enemy-enter 0.6s ease-out forwards";

  return (
    <g transform="translate(290, 154)">
      <ellipse cx="0" cy="2" rx="20" ry="5" fill="rgba(0,0,0,0.35)" />
      <g style={{ animation: anim }}>
        <EnemyShape kind={enemy.kind} bc={enemy.bodyColor} ac={enemy.accentColor} />
      </g>
      {/* HP bar */}
      <g transform="translate(0,-8)">
        <rect x="-32" y={-90} width="64" height="8" rx="4" fill="rgba(0,0,0,0.6)" />
        <rect x="-32" y={-90} width={64 * Math.max(0, enemy.hp / Math.max(1, enemy.hpMax))} height="8" rx="4" fill="#ef4444" />
        <rect x="-32" y={-90} width="64" height="8" rx="4" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" />
      </g>
      <text x="0" y={-100} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fontWeight="bold" fill="white" opacity={0.9}>
        {enemy.name.toUpperCase()}
      </text>
    </g>
  );
}

function EnemyShape({ kind, bc, ac }: { kind: EnemyKind; bc: string; ac: string }) {
  if (kind === "slime") return (
    <g style={{ animation: "slime-squish 1.2s ease-in-out infinite", transformOrigin: "0 0" }}>
      {/* corpo principal */}
      <ellipse cx="0" cy="-22" rx="26" ry="22" fill={bc} />
      {/* brilho */}
      <ellipse cx="-8" cy="-30" rx="8" ry="6" fill="rgba(255,255,255,0.28)" transform="rotate(-20)" />
      {/* núcleo interno */}
      <ellipse cx="0" cy="-18" rx="18" ry="15" fill={ac} opacity={0.25} />
      {/* olhos */}
      <ellipse cx="-9" cy="-26" rx="5" ry="6" fill="white" />
      <ellipse cx=" 9" cy="-26" rx="5" ry="6" fill="white" />
      <circle  cx="-8" cy="-25" r="3" fill="#1a1a1a" />
      <circle  cx=" 10" cy="-25" r="3" fill="#1a1a1a" />
      <circle  cx="-6.5" cy="-26.5" r="1.2" fill="white" />
      <circle  cx="11.5" cy="-26.5" r="1.2" fill="white" />
      {/* boca */}
      <path d="M -7 -14 Q 0 -9 7 -14" fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round" />
      {/* gotejamento */}
      <ellipse cx="14" cy="-4" rx="3" ry="4" fill={bc} opacity={0.5} />
      <ellipse cx="-16" cy="-2" rx="2.5" ry="3.5" fill={bc} opacity={0.4} />
    </g>
  );

  if (kind === "lobo") return (
    <g>
      {/* rabo */}
      <path d="M -20 -24 Q -36 -42 -28 -52" fill="none" stroke={bc} strokeWidth="9" strokeLinecap="round" />
      <path d="M -28 -52 Q -22 -46 -20 -36" fill="none" stroke={ac} strokeWidth="4" strokeLinecap="round" opacity={0.5}/>
      {/* corpo */}
      <ellipse cx="-2" cy="-26" rx="22" ry="16" fill={bc} />
      {/* barriga */}
      <ellipse cx="-2" cy="-22" rx="15" ry="10" fill={ac} opacity={0.5} />
      {/* pescoço */}
      <ellipse cx="14" cy="-36" rx="10" ry="9" fill={bc} />
      {/* cabeça */}
      <ellipse cx="19" cy="-46" rx="14" ry="12" fill={bc} />
      {/* orelhas */}
      <polygon points="9,-56 13,-70 18,-56" fill={bc} />
      <polygon points="10.5,-57 13,-66 17,-57" fill={ac} opacity={0.6} />
      <polygon points="22,-56 25,-70 29,-56" fill={bc} />
      <polygon points="23,-57 25,-66 28,-57" fill={ac} opacity={0.6} />
      {/* focinho */}
      <ellipse cx="30" cy="-42" rx="7" ry="5" fill={ac} opacity={0.7} />
      <ellipse cx="34" cy="-42" rx="3" ry="2.5" fill="#1a0a0a" />
      {/* olho */}
      <ellipse cx="20" cy="-48" rx="4" ry="4.5" fill="#ffd700" />
      <circle  cx="21" cy="-48" r="2.5" fill="#1a1a1a" />
      <circle  cx="20.5" cy="-49" r="1" fill="white" />
      {/* dentes */}
      <polygon points="28,-40 30,-40 29,-46" fill="white" opacity={0.9} />
      {/* patas */}
      <rect x="-20" y="-12" width="9" height="12" rx="4" fill={bc} />
      <rect x="-7"  y="-12" width="9" height="12" rx="4" fill={bc} />
      <rect x="6"   y="-12" width="9" height="12" rx="4" fill={bc} />
    </g>
  );

  if (kind === "morcego") return (
    <g>
      {/* asas */}
      <g style={{ animation: "wing-flap 0.5s ease-in-out infinite", transformOrigin: "-4px -38px" }}>
        <path d="M -4 -38 Q -28 -56 -42 -36 Q -38 -20 -4 -28" fill={bc} opacity={0.9} />
        <path d="M -4 -38 Q -20 -52 -28 -38 Q -24 -26 -4 -30" fill={ac} opacity={0.35} />
      </g>
      <g style={{ animation: "wing-flap 0.5s ease-in-out infinite 0.25s", transformOrigin: "6px -38px" }}>
        <path d="M 6 -38 Q 30 -56 44 -36 Q 40 -20 6 -28" fill={bc} opacity={0.9} />
        <path d="M 6 -38 Q 22 -52 30 -38 Q 26 -26 6 -30" fill={ac} opacity={0.35} />
      </g>
      {/* corpo */}
      <ellipse cx="0" cy="-30" rx="12" ry="16" fill={bc} />
      {/* cabeça */}
      <ellipse cx="0" cy="-52" rx="11" ry="10" fill={bc} />
      {/* orelhas */}
      <polygon points="-9,-60 -6,-76 -2,-60" fill={bc} />
      <polygon points="-8,-61 -6,-72 -3,-61" fill={ac} opacity={0.5} />
      <polygon points=" 9,-60  6,-76  2,-60" fill={bc} />
      <polygon points=" 8,-61  6,-72  3,-61" fill={ac} opacity={0.5} />
      {/* olhos */}
      <ellipse cx="-4" cy="-54" rx="4" ry="4.5" fill="#ff4444" />
      <ellipse cx=" 4" cy="-54" rx="4" ry="4.5" fill="#ff4444" />
      <circle  cx="-3" cy="-54" r="2.2" fill="#1a1a1a" />
      <circle  cx=" 5" cy="-54" r="2.2" fill="#1a1a1a" />
      {/* presas */}
      <rect x="-3" y="-45" width="2.5" height="6" rx="1.5" fill="white" />
      <rect x=" 1" y="-45" width="2.5" height="6" rx="1.5" fill="white" />
      {/* garras */}
      <path d="M -10 -16 L -14 -8 M -6 -14 L -8 -6 M 6 -14 L 8 -6 M 10 -16 L 14 -8" stroke={bc} strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );

  if (kind === "esqueleto") return (
    <g>
      {/* pernas */}
      <rect x="-11" y="-16" width="7" height="16" rx="3" fill={bc} />
      <rect x=" 4"  y="-16" width="7" height="16" rx="3" fill={bc} />
      <rect x="-14" y="0"   width="9" height="4"  rx="2" fill={bc} />
      <rect x=" 5"  y="0"   width="9" height="4"  rx="2" fill={bc} />
      {/* quadril */}
      <rect x="-12" y="-20" width="24" height="6" rx="3" fill={bc} />
      {/* costelas */}
      <rect x="-10" y="-42" width="20" height="22" rx="3" fill={bc} />
      {[-38,-32,-26,-22].map((y,i) => (
        <rect key={i} x="-8" y={y} width="16" height="3" rx="1.5" fill={ac} opacity={0.35} />
      ))}
      {/* espinha */}
      <rect x="-1.5" y="-42" width="3" height="22" rx="1.5" fill={ac} opacity={0.3} />
      {/* braços */}
      <rect x="-20" y="-42" width="6" height="22" rx="3" fill={bc} />
      <rect x=" 14" y="-42" width="6" height="22" rx="3" fill={bc} />
      <rect x="-23" y="-22" width="9" height="4" rx="2" fill={bc} />
      <rect x=" 14" y="-22" width="9" height="4" rx="2" fill={bc} />
      {/* pescoço */}
      <rect x="-2" y="-48" width="4" height="8" rx="2" fill={bc} />
      {/* crânio */}
      <ellipse cx="0" cy="-58" rx="13" ry="12" fill={bc} />
      <ellipse cx="0" cy="-56" rx="11" ry="10" fill={ac} opacity={0.18} />
      {/* olhos vazios */}
      <ellipse cx="-5"  cy="-60" rx="4.5" ry="5" fill="#111" />
      <ellipse cx=" 5"  cy="-60" rx="4.5" ry="5" fill="#111" />
      {/* nariz */}
      <path d="M -2 -54 L 0 -50 L 2 -54" fill="none" stroke="#555" strokeWidth="1.5" />
      {/* dentes */}
      {[-6,-3,0,3].map((x,i) => (
        <rect key={i} x={x} y="-46" width="2.5" height="5" rx="1" fill={bc} />
      ))}
    </g>
  );

  if (kind === "fantasma") return (
    <g style={{ animation: "ghost-drift 3s ease-in-out infinite" }}>
      {/* brilho externo */}
      <ellipse cx="0" cy="-44" rx="22" ry="28" fill={bc} opacity={0.18}
        style={{ animation: "glow-pulse 2s ease-in-out infinite" }} />
      {/* corpo */}
      <path d="M -18,-60 Q -22,-32 -18,-18 Q -12,-8 -6,-14 Q 0,-20 6,-14 Q 12,-8 18,-18 Q 22,-32 18,-60 Q 8,-76 0,-78 Q -8,-76 -18,-60 Z" fill={bc} opacity={0.88} />
      {/* ondas na base */}
      <path d="M -18,-18 Q -12,-8 -6,-14 Q 0,-20 6,-14 Q 12,-8 18,-18" fill={bc} opacity={0.5} />
      {/* olhos */}
      <ellipse cx="-7" cy="-54" rx="5.5" ry="7" fill={ac} />
      <ellipse cx=" 7" cy="-54" rx="5.5" ry="7" fill={ac} />
      <ellipse cx="-6" cy="-53" rx="3" ry="4" fill="#111" />
      <ellipse cx=" 8" cy="-53" rx="3" ry="4" fill="#111" />
      <ellipse cx="-4.5" cy="-55" rx="1.2" ry="1.5" fill="white" opacity={0.7} />
      <ellipse cx=" 9.5" cy="-55" rx="1.2" ry="1.5" fill="white" opacity={0.7} />
      {/* boca */}
      <path d="M -5 -43 Q 0 -38 5 -43" fill="none" stroke={ac} strokeWidth="2" strokeLinecap="round" />
    </g>
  );

  if (kind === "zumbi") return (
    <g>
      {/* pernas tortas */}
      <rect x="-11" y="-16" width="8" height="16" rx="3" fill={bc} transform="rotate(5)" />
      <rect x=" 3"  y="-18" width="8" height="18" rx="3" fill={bc} transform="rotate(-8)" />
      <rect x="-13" y="0"   width="10" height="5" rx="3" fill={bc} />
      <rect x=" 3"  y="-1"  width="10" height="5" rx="3" fill={bc} />
      {/* corpo */}
      <rect x="-12" y="-42" width="24" height="26" rx="5" fill={bc} />
      {/* rasgos no corpo */}
      <path d="M -5 -40 Q -3 -32 -6 -24" fill="none" stroke={ac} strokeWidth="2" opacity={0.7} />
      <path d="M  4 -38 Q  6 -30  3 -22" fill="none" stroke={ac} strokeWidth="2" opacity={0.7} />
      {/* braço levantado */}
      <rect x=" 12" y="-56" width="8" height="24" rx="4" fill={bc} transform="rotate(-20 16 -44)" />
      <rect x=" 18" y="-68" width="8" height="8"  rx="3" fill={bc} />
      {/* garras */}
      <path d="M 18,-64 L 21,-72 M 21,-64 L 24,-70 M 24,-63 L 26,-68" stroke={bc} strokeWidth="3" strokeLinecap="round" />
      {/* braço baixo */}
      <rect x="-20" y="-42" width="8" height="20" rx="4" fill={bc} />
      {/* pescoço */}
      <rect x="-3" y="-48" width="7" height="8" rx="3" fill={bc} />
      {/* cabeça */}
      <ellipse cx="0" cy="-58" rx="13" ry="12" fill={bc} />
      {/* highlight */}
      <ellipse cx="-3" cy="-64" rx="6" ry="4" fill="rgba(255,255,255,0.12)" />
      {/* feridas */}
      <path d="M -6 -62 L -2 -58 M 4 -60 L 8 -56" stroke={ac} strokeWidth="2.5" strokeLinecap="round" opacity={0.8} />
      {/* olhos vermelhos brilhando */}
      <ellipse cx="-4" cy="-60" rx="4" ry="4.5" fill="#cc2222" />
      <ellipse cx=" 5" cy="-60" rx="4" ry="4.5" fill="#cc2222" />
      <circle  cx="-3" cy="-60" r="2.2" fill="#660000" />
      <circle  cx=" 6" cy="-60" r="2.2" fill="#660000" />
      <circle  cx="-2.2" cy="-61" r="0.8" fill="rgba(255,100,100,0.7)" />
      <circle  cx=" 6.8" cy="-61" r="0.8" fill="rgba(255,100,100,0.7)" />
      {/* boca aberta */}
      <path d="M -5 -50 Q 0 -45 5 -50" fill="#440000" />
      <path d="M -5 -50 Q 0 -45 5 -50" fill="none" stroke="#880000" strokeWidth="1.5" />
    </g>
  );

  return null;
}

// ─── Árvore polida ────────────────────────────────────────────────────────────
function Tree2D({ x, h, pal, idx }: { x: number; h: number; pal: ReturnType<typeof palette>; idx: number }) {
  const tw  = h * 0.18;
  const animDelay = `${(idx * 0.4) % 2}s`;
  return (
    <g transform={`translate(${x}, 152)`} style={{ animation: `tree-sway ${2.5 + (idx % 3) * 0.5}s ease-in-out ${animDelay} infinite`, transformOrigin: "0 0" }}>
      {/* sombra da árvore no chão */}
      <ellipse cx="2" cy="2" rx={h * 0.3} ry="4" fill="rgba(0,0,0,0.2)" />
      {/* tronco */}
      <rect x={-tw / 2} y={-h * 0.52} width={tw} height={h * 0.52} rx={tw * 0.4} fill={pal.trunk} />
      {/* detalhe tronco */}
      <rect x={-tw * 0.15} y={-h * 0.42} width={tw * 0.3} height={h * 0.3} rx={tw * 0.15} fill="rgba(0,0,0,0.2)" />
      {/* copa traseira */}
      <polygon
        points={`0,${-(h * 1.26)} ${-h * 0.62},${-h * 0.14} ${h * 0.62},${-h * 0.14}`}
        fill={pal.foliage} opacity={0.75}
      />
      {/* copa mid */}
      <polygon
        points={`0,${-(h * 1.44)} ${-h * 0.48},${-h * 0.36} ${h * 0.48},${-h * 0.36}`}
        fill={pal.foliage}
      />
      {/* copa top */}
      <polygon
        points={`0,${-(h * 1.62)} ${-h * 0.34},${-h * 0.58} ${h * 0.34},${-h * 0.58}`}
        fill={pal.foliage}
      />
      {/* highlight copa */}
      <polygon
        points={`-${h * 0.08},${-(h * 1.6)} ${-h * 0.28},${-h * 0.62} ${h * 0.04},${-h * 0.62}`}
        fill="rgba(255,255,255,0.12)"
      />
      {/* neve (nevada) */}
      {pal.snowCap && (
        <>
          <polygon
            points={`0,${-(h * 1.64)} ${-h * 0.22},${-h * 0.74} ${h * 0.22},${-h * 0.74}`}
            fill={pal.snowCap} opacity={0.88}
          />
          <ellipse cx={h * 0.16} cy={-h * 0.44} rx={h * 0.16} ry={h * 0.07} fill={pal.snowCap} opacity={0.6} />
        </>
      )}
    </g>
  );
}

// ─── Montanhas ────────────────────────────────────────────────────────────────
function Mountains2D({ pal }: { pal: ReturnType<typeof palette> }) {
  const peaks = [
    { x: 28,  h: 86 }, { x: 96,  h: 108 }, { x: 168, h: 76 },
    { x: 232, h: 102 },{ x: 302, h: 118 }, { x: 368, h: 80 }, { x: 420, h: 90 },
  ];
  return (
    <g>
      {peaks.map((p, i) => (
        <g key={i}>
          <polygon
            points={`${p.x - p.h * 0.78},154 ${p.x},${154 - p.h} ${p.x + p.h * 0.78},154`}
            fill={i % 2 === 0 ? pal.mtn1 : pal.mtn2}
          />
          {/* face iluminada */}
          <polygon
            points={`${p.x},${154 - p.h} ${p.x + p.h * 0.78},154 ${p.x + p.h * 0.1},${154 - p.h * 0.5}`}
            fill="rgba(255,255,255,0.07)"
          />
          {/* neve no topo */}
          {pal.snowCap && (
            <polygon
              points={`${p.x},${154 - p.h} ${p.x - p.h * 0.24},${154 - p.h * 0.7} ${p.x + p.h * 0.24},${154 - p.h * 0.7}`}
              fill="#eef6ff" opacity={0.92}
            />
          )}
        </g>
      ))}
    </g>
  );
}

// ─── Partículas de neve ───────────────────────────────────────────────────────
function Snow2D() {
  const flakes = useMemo(() => Array.from({ length: 32 }, (_, i) => ({
    x: (i * 67 + 10) % 420, delay: (i * 0.38) % 4.5,
    dur: 3.2 + (i * 0.21) % 2.5, r: 1.2 + (i % 4) * 0.7, opacity: 0.5 + (i % 3) * 0.15,
  })), []);
  return (
    <g>
      {flakes.map((f, i) => (
        <circle key={i} cx={f.x} cy={-5} r={f.r} fill="white" opacity={f.opacity}
          style={{ animation: `snow-fall ${f.dur}s ${f.delay}s linear infinite` }} />
      ))}
    </g>
  );
}

// ─── Meteoros ─────────────────────────────────────────────────────────────────
function Meteors2D() {
  const meteors = useMemo(() => Array.from({ length: 10 }, (_, i) => ({
    x: 20 + (i * 43) % 380, delay: (i * 0.55) % 3.5, dur: 1.1 + (i * 0.22) % 1.2,
  })), []);
  return (
    <g>
      {meteors.map((m, i) => (
        <g key={i} style={{ animation: `meteor-fall ${m.dur}s ${m.delay}s linear infinite` }}>
          {/* rastro */}
          <line x1={m.x} y1={0} x2={m.x + 22} y2={-30} stroke="#ff6600" strokeWidth={2.5} strokeLinecap="round" opacity={0.5} />
          <line x1={m.x} y1={0} x2={m.x + 14} y2={-18} stroke="#ffaa00" strokeWidth={1.5} strokeLinecap="round" opacity={0.35} />
          {/* núcleo */}
          <circle cx={m.x} cy={0} r={5} fill="#ff4400" />
          <circle cx={m.x} cy={0} r={3} fill="#ffcc00" />
          <circle cx={m.x} cy={0} r={5} fill="#ff4400" opacity={0.5}
            style={{ animation: "glow-pulse 0.3s ease-in-out infinite" }} />
        </g>
      ))}
    </g>
  );
}

// ─── Estrelas ─────────────────────────────────────────────────────────────────
function Stars2D() {
  const stars = useMemo(() => Array.from({ length: 32 }, (_, i) => ({
    x: (i * 71 + 13) % 400, y: (i * 43 + 7) % 110, r: 0.7 + (i % 4) * 0.5, tw: i % 5 === 0,
  })), []);
  return (
    <>
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="white"
          opacity={s.tw ? 0.9 : 0.4}
          style={s.tw ? { animation: `glow-pulse ${1.5 + (i % 4) * 0.5}s ease-in-out infinite` } : undefined} />
      ))}
    </>
  );
}

// ─── Dano flutuante ───────────────────────────────────────────────────────────
function FloatDmg2D({ fd }: { fd: FloatingDamage }) {
  const x  = fd.target === "player" ? 82 : 290;
  const col = fd.target === "player" ? "#f87171" : "#facc15";
  return (
    <text x={x} y={70} textAnchor="middle" fontSize={20} fontWeight="bold" fontFamily="monospace"
      fill={col} stroke="black" strokeWidth={3} paintOrder="stroke"
      style={{ animation: "float-up-fade 0.9s ease-out forwards" }}>
      {fd.target === "enemy" ? "+" : "-"}{fd.value >= Number.MAX_SAFE_INTEGER ? "∞" : fd.value}
    </text>
  );
}

// ─── Grama do chão ────────────────────────────────────────────────────────────
function GroundGrass({ pal }: { pal: ReturnType<typeof palette> }) {
  const blades = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    x: 8 + i * 18, h: 4 + (i * 7) % 5,
  })), []);
  return (
    <g>
      {blades.map((b, i) => (
        <path key={i}
          d={`M ${b.x} 154 Q ${b.x - 2} ${154 - b.h} ${b.x + 1.5} ${154 - b.h * 1.2} Q ${b.x + 3} ${154 - b.h} ${b.x + 4} 154`}
          fill={pal.groundLine} opacity={0.6}
        />
      ))}
    </g>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function Scene2D({
  playerClass, isNight, battlePhase, enemy,
  charPos, playerShake, enemyShake, floatingDamage, mapTheme, quality,
  mobileControls, moveVector, playerScale,
}: Scene2DProps) {
  const pal = palette(mapTheme, isNight);
  const parallax = (charPos * 12) % 200;
  const playerRef = useRef<SVGGElement>(null);
  const playerPosition = useRef({ x: 82, y: 154 });

  useEffect(() => {
    if (!mobileControls || Math.hypot(moveVector.x, moveVector.y) <= 0.08) return;

    let animationFrame = 0;
    let previousTime = performance.now();
    const move = (time: number) => {
      const delta = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      const next = playerPosition.current;
      next.x = Math.max(26, Math.min(374, next.x + moveVector.x * 140 * delta));
      next.y = Math.max(96, Math.min(170, next.y + moveVector.y * 80 * delta));
      playerRef.current?.setAttribute("transform", `translate(${next.x}, ${next.y})`);
      animationFrame = requestAnimationFrame(move);
    };

    animationFrame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(animationFrame);
  }, [mobileControls, moveVector.x, moveVector.y]);

  const trees = useMemo(() => [
    { bx: -20, h: 52 }, { bx: 40,  h: 40 }, { bx: 78,  h: 58 },
    { bx: 128, h: 36 }, { bx: 165, h: 48 }, { bx: 202, h: 42 },
    { bx: 244, h: 56 }, { bx: 278, h: 44 }, { bx: 314, h: 52 },
    { bx: 352, h: 38 }, { bx: 390, h: 58 }, { bx: 424, h: 46 },
  ], []);

  const sunX    = isNight ? 362 : 46;
  const sunR    = isNight ? 14 : 22;
  const sunCol  = mapTheme === "meteoro" ? "#bb2200" : isNight ? "#c8ccff" : "#ffe55a";

  const inBattle = enemy !== null && battlePhase !== "idle";

  // ─── Overlay atmosférico (espelha Scene3D, leve para celular) ────────────────
  const overlayBg =
    mapTheme === "meteoro" ? "rgba(35, 4, 4, 0.40)" :
    mapTheme === "nevada" && isNight ? "rgba(4, 10, 32, 0.28)" :
    mapTheme === "nevada"  ? "rgba(180, 210, 240, 0.06)" :
    isNight ? "rgba(4, 6, 28, 0.28)" :
    "rgba(255, 148, 20, 0.04)";

  const horizonGlow =
    mapTheme === "meteoro" ? "rgba(160, 30, 10, 0.55)" :
    mapTheme === "nevada" && isNight ? "rgba(60, 80, 180, 0.22)" :
    mapTheme === "nevada"  ? "rgba(200, 225, 255, 0.28)" :
    isNight ? "rgba(60, 80, 200, 0.18)" :
    "rgba(255, 160, 40, 0.28)";

  return (
    <div className="w-full h-full relative select-none overflow-hidden rounded-lg">
      <svg viewBox="0 0 400 220" xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full" style={{ display: "block" }}>
        <defs>
          <style>{ANIM_CSS}</style>
          <linearGradient id="sky2d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={pal.skyTop} />
            <stop offset="100%" stopColor={pal.skyBot} />
          </linearGradient>
          <linearGradient id="ground2d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={pal.groundLine} />
            <stop offset="100%" stopColor={pal.ground} />
          </linearGradient>
          <radialGradient id="sun2d" cx="50%" cy="50%" r="50%">
            <stop offset="0%"   stopColor="white" stopOpacity={isNight ? 0.9 : 0.8} />
            <stop offset="100%" stopColor={sunCol} stopOpacity={1} />
          </radialGradient>
        </defs>

        {/* Céu */}
        <rect x="0" y="0" width="400" height="220" fill="url(#sky2d)" />

        {/* Estrelas */}
        {isNight && <Stars2D />}

        {/* Sol / Lua */}
        <circle cx={sunX} cy={38} r={sunR * 1.6} fill={sunCol} opacity={0.1} />
        <circle cx={sunX} cy={38} r={sunR} fill="url(#sun2d)" />
        {isNight && <circle cx={sunX + 7} cy={33} r={sunR - 3} fill={pal.skyTop} />}

        {/* Montanhas */}
        <Mountains2D pal={pal} />

        {/* Árvores com parallax */}
        {trees.map((t, i) => {
          const x = ((t.bx - parallax + 200 + 600) % 600) - 100;
          return <Tree2D key={i} x={x} h={t.h} pal={pal} idx={i} />;
        })}

        {/* Chão */}
        <rect x="0" y="152" width="400" height="68" fill="url(#ground2d)" />
        {/* Grama */}
        <GroundGrass pal={pal} />
        {/* Caminho */}
        <rect x="0" y="158" width="400" height="10" fill={pal.path} opacity={0.55} />
        {/* Borda do caminho */}
        <rect x="0" y="157" width="400" height="1.5" fill={pal.path} opacity={0.4} />
        <rect x="0" y="168" width="400" height="1.5" fill={pal.path} opacity={0.3} />

        {/* Partículas */}
        {quality !== "low" && mapTheme === "nevada" && <Snow2D />}
        {quality !== "low" && mapTheme === "meteoro" && <Meteors2D />}

        {/* Inimigo */}
        {inBattle && enemy && (
          <Enemy2D enemy={enemy} shakeN={enemyShake} battlePhase={battlePhase} />
        )}

        {/* Jogador */}
        <Player2D cls={playerClass} battlePhase={battlePhase} shakeN={playerShake} playerRef={playerRef} scale={playerScale ?? 1} />

        {/* Dano flutuante */}
        {floatingDamage && <FloatDmg2D fd={floatingDamage} />}

        {/* Vinheta */}
        <rect x="0" y="0" width="400" height="220" fill="none"
          stroke="rgba(0,0,0,0.35)" strokeWidth="16" />
      </svg>

      {/* Glow do horizonte — faixa atmosférica leve na base */}
       <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        height: "45%", pointerEvents: "none",
        background: `radial-gradient(ellipse 100% 80% at 50% 100%, ${horizonGlow}, transparent)`,
        transition: "background 3s ease",
         opacity: quality === "low" ? 0.45 : 1,
      }} />

      {/* Overlay de tom dia/noite */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: overlayBg,
        transition: "background 3s ease",
         opacity: quality === "low" ? 0.7 : 1,
      }} />
    </div>
  );
}
