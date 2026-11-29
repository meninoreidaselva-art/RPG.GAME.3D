import { useState, useRef, useEffect } from "react";
import { useClerk } from "@clerk/react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import PwaInstallButton from "@/components/PwaInstallButton";
import CoopDialog from "@/components/CoopDialog";
import CoopHud from "@/components/CoopHud";
import { useCoopRoom, type CoopReward, type AdminCmd } from "@/hooks/use-coop-room";
import { Coins, Heart, Skull, Shield, Sword, Activity, Moon, Sun, Bed, CloudMoon, Sparkles, FlaskConical, Zap, Crown, Backpack, Flame, Wand2, Target, Save, RotateCcw, Check, Trophy, Star, Music, ShieldCheck, Scissors, Leaf, Users, Footprints, HardHat, Bomb, BatteryFull, Gem, Wind, Shirt, Keyboard, BookOpen, Menu, Maximize2, Minimize2, X } from "lucide-react";
import Scene3D, { type MapTheme, type WorldEvent } from "@/components/Scene3D";
import VirtualJoystick, { type JoystickVector } from "@/components/VirtualJoystick";
import { GRAPHICS_OPTIONS, qualityLabel, resolveGraphicsQuality, type GraphicsQuality } from "@/lib/graphics";

type LogType = "default" | "damage" | "heal" | "gain" | "equip" | "rest" | "climate-night" | "climate-day" | "levelup" | "victory" | "encounter" | "tired";

type PlayerClass = "guerreiro" | "mago" | "arqueiro" | "bardo" | "paladino" | "assassino" | "druida" | "sukuna" | "advogado" | "tamagoshi" | "gulosao" | "leonardo_sim" | "leonardo_nao" | "maca_divina";

type ClassDef = {
  key: PlayerClass;
  name: string;
  desc: string;
  hpMax: number;
  bonusDamage: number;
  defense: number;
  weapon: string;
  primary: string;   // main color
  secondary: string; // accent
  skin: string;      // skin tone
  hair: string;      // hair color
  skillName: string;
  skillDesc: string;
  skillMultiplier: number; // damage multiplier
  skillEnergy: number;
  skillColor: string; // tailwind base for button
};

const CLASSES: Record<PlayerClass, ClassDef> = {
  guerreiro: {
    key: "guerreiro",
    name: "Guerreiro",
    desc: "Forte e resistente. +20 vida, +5 dano",
    hpMax: 120,
    bonusDamage: 5,
    defense: 5,
    weapon: "Espada Curta",
    primary: "#dc2626",
    secondary: "#7f1d1d",
    skin: "#f4c5a3",
    hair: "#3b2415",
    skillName: "GOLPE DUPLO",
    skillDesc: "Ataque devastador com dano 2,5x",
    skillMultiplier: 2.5,
    skillEnergy: 25,
    skillColor: "rose",
  },
  mago: {
    key: "mago",
    name: "Mago",
    desc: "Frágil mas devastador. -20 vida, +15 dano",
    hpMax: 80,
    bonusDamage: 15,
    defense: 0,
    weapon: "Cajado Místico",
    primary: "#7c3aed",
    secondary: "#4c1d95",
    skin: "#ecd0b6",
    hair: "#e5e7eb",
    skillName: "BOLA DE FOGO",
    skillDesc: "Explosão flamejante com dano 3x",
    skillMultiplier: 3.0,
    skillEnergy: 30,
    skillColor: "orange",
  },
  arqueiro: {
    key: "arqueiro",
    name: "Arqueiro",
    desc: "Equilibrado e ágil. +10 dano, +5 DEF",
    hpMax: 100,
    bonusDamage: 10,
    defense: 5,
    weapon: "Arco Curto",
    primary: "#16a34a",
    secondary: "#14532d",
    skin: "#e6b890",
    hair: "#7c5b3f",
    skillName: "TIRO CERTEIRO",
    skillDesc: "Crítico imparável com dano 2,8x",
    skillMultiplier: 2.8,
    skillEnergy: 25,
    skillColor: "lime",
  },
  bardo: {
    key: "bardo",
    name: "Bardo",
    desc: "Charmoso e versátil. Melodia caótica desestabiliza inimigos",
    hpMax: 90,
    bonusDamage: 8,
    defense: 3,
    weapon: "Alaude Magico",
    primary: "#d97706",
    secondary: "#92400e",
    skin: "#f0c8a0",
    hair: "#b45309",
    skillName: "BALADA DO CAOS",
    skillDesc: "Melodia caotica com dano 2,2x",
    skillMultiplier: 2.2,
    skillEnergy: 20,
    skillColor: "amber",
  },
  paladino: {
    key: "paladino",
    name: "Paladino",
    desc: "Guardiao sagrado. Golpe divino causa dano e cura +20 vida",
    hpMax: 130,
    bonusDamage: 3,
    defense: 15,
    weapon: "Maca Sagrada",
    primary: "#0369a1",
    secondary: "#075985",
    skin: "#f4d0b0",
    hair: "#fbbf24",
    skillName: "GOLPE SAGRADO",
    skillDesc: "Luz divina 2x dano + restaura 20 de vida",
    skillMultiplier: 2.0,
    skillEnergy: 28,
    skillColor: "sky",
  },
  assassino: {
    key: "assassino",
    name: "Assassino",
    desc: "Veloz e letal. Golpe furtivo devastador, mas muito fragil",
    hpMax: 75,
    bonusDamage: 22,
    defense: 0,
    weapon: "Adaga Envenenada",
    primary: "#1c1917",
    secondary: "#57534e",
    skin: "#d6b08a",
    hair: "#0a0a0a",
    skillName: "GOLPE FURTIVO",
    skillDesc: "Ataque critico com dano 4x",
    skillMultiplier: 4.0,
    skillEnergy: 30,
    skillColor: "zinc",
  },
  druida: {
    key: "druida",
    name: "Druida",
    desc: "Uno com a natureza. Habilidade causa dano e restaura +20 energia",
    hpMax: 100,
    bonusDamage: 10,
    defense: 8,
    weapon: "Cajado das Raizes",
    primary: "#0f766e",
    secondary: "#134e4a",
    skin: "#c4a882",
    hair: "#15803d",
    skillName: "FURIA DA NATUREZA",
    skillDesc: "Tempestade de raizes 2,4x dano + +20 energia",
    skillMultiplier: 2.4,
    skillEnergy: 22,
    skillColor: "teal",
  },
  maca_divina: {
    key: "maca_divina",
    name: "Maça Divina",
    desc: "Gabriel: uma maçã dourada viva. Usa o próprio corpo para rolar e atacar",
    hpMax: 500,
    bonusDamage: 200,
    defense: 40,
    weapon: "O próprio corpo (rolamento)",
    primary: "#d4a017",
    secondary: "#8a5b00",
    skin: "#facc15",
    hair: "#facc15",
    skillName: "ROLAMENTO DIVINO",
    skillDesc: "Gabriel se lança em um rolamento divino",
    skillMultiplier: 2,
    skillEnergy: 30,
    skillColor: "amber",
  },
  sukuna: {
    key: "sukuna",
    name: "Sukuna",
    desc: "Classe especial das maldições. Poder absoluto e domínio devastador",
    hpMax: 180,
    bonusDamage: 35,
    defense: 18,
    weapon: "Desmantelar",
    primary: "#991b1b",
    secondary: "#4c0519",
    skin: "#f0c4ad",
    hair: "#171717",
    skillName: "ZONA DE CONTROLE",
    skillDesc: "Cria uma zona de controle e atinge tudo ao redor com dano 4,5x",
    skillMultiplier: 4.5,
    skillEnergy: 35,
    skillColor: "rose",
  },
  advogado: {
    key: "advogado",
    name: "Advogado do Capeta",
    desc: "Classe secreta. Todo dano que ele toma fica acumulado no Livro da Justiça e vira ataque. Sem dano acumulado, causa 0 de dano",
    hpMax: 170,
    bonusDamage: 0,
    defense: 8,
    weapon: "Livro da Justiça",
    primary: "#7f1d1d",
    secondary: "#0c0a09",
    skin: "#e8c4a6",
    hair: "#0a0a0a",
    skillName: "SENTENÇA FINAL",
    skillDesc: "Cobra o dobro de todo o dano acumulado (0 se nada foi acumulado)",
    skillMultiplier: 2.0,
    skillEnergy: 30,
    skillColor: "red",
  },
  tamagoshi: {
    key: "tamagoshi",
    name: "Tamagoshi",
    desc: "Classe secreta. Desvia de 30% dos ataques, mas causa menos dano. O bônus de dano vai de +10% a +200% conforme a vida do inimigo em relação à dela",
    hpMax: 120,
    bonusDamage: 6,
    defense: 4,
    weapon: "Tamagoshi",
    primary: "#ec4899",
    secondary: "#9d174d",
    skin: "#f5d0b0",
    hair: "#22d3ee",
    skillName: "EVOLUÇÃO",
    skillDesc: "Evolui por um instante: 2,2x de dano (com o bônus Tamagoshi)",
    skillMultiplier: 2.2,
    skillEnergy: 25,
    skillColor: "pink",
  },
  gulosao: {
    key: "gulosao",
    name: "Gulosão",
    desc: "Classe secreta de David. Usa um microfone dourado para transformar música em impacto",
    hpMax: 140,
    bonusDamage: 25,
    defense: 12,
    weapon: "Microfone Dourado",
    primary: "#d97706",
    secondary: "#78350f",
    skin: "#e8bd9a",
    hair: "#292524",
    skillName: "REFRÃO DEVASTADOR",
    skillDesc: "Um refrão poderoso atinge o inimigo com dano 3x",
    skillMultiplier: 3,
    skillEnergy: 30,
    skillColor: "amber",
  },
  leonardo_sim: {
    key: "leonardo_sim",
    name: "Leonardo — SIM",
    desc: "Classe secreta. Roupa de maid, 500 de defesa e uma Thompson",
    hpMax: 150,
    bonusDamage: 18,
    defense: 500,
    weapon: "Thompson",
    primary: "#f5e7ef",
    secondary: "#a855f7",
    skin: "#f0c4a8",
    hair: "#29213b",
    skillName: "POSTURA IMPENETRÁVEL",
    skillDesc: "Reforça a defesa e desfere um ataque especial 2x",
    skillMultiplier: 2,
    skillEnergy: 25,
    skillColor: "purple",
  },
  leonardo_nao: {
    key: "leonardo_nao",
    name: "Leonardo — NÃO",
    desc: "Classe secreta extrema. Apenas 1 de vida, dano infinito e aplica veneno, fraqueza e cegueira",
    hpMax: 1,
    bonusDamage: 0,
    defense: 0,
    weapon: "Maldição Tripla",
    primary: "#18181b",
    secondary: "#7f1d1d",
    skin: "#d6b39a",
    hair: "#09090b",
    skillName: "MALDIÇÃO ABSOLUTA",
    skillDesc: "Aplica veneno, fraqueza e cegueira por 3 turnos e causa dano infinito",
    skillMultiplier: 1,
    skillEnergy: 0,
    skillColor: "red",
  },
};

// Tamagoshi (Rauan): causa menos dano base, desvia de 30% dos ataques e ganha
// de +10% a +200% de dano conforme (vida do inimigo / vida dela). Ex.: ela com 1000 e o inimigo com 100 = +10%.
const TAMAGOSHI_BASE_MULT = 0.7;
const TAMAGOSHI_DODGE = 0.3;
const TAMAGOSHI_EVOLVED_MULT = 1.05; // depois de evoluir: o dano base sobe de 0,7x para 1,05x
const TAMAGOSHI_EVOLVED_SCALE = 1.4; // e ela cresce
const TAMAGOSHI_EVOLVED_HP = 0.5; // +50% de vida máxima, permanente
const TAMAGOSHI_EVOLVED_DAMAGE = 10; // +10 de dano bônus, permanente
const tamagoshiBonus = (enemyHp: number, playerHp: number) =>
  Math.min(2, Math.max(0.1, enemyHp / Math.max(1, playerHp)));

type LogEntry = {
  id: number;
  text: string;
  type: LogType;
};

type Climate = "Dia" | "Noite";

type EnemyKind = "slime" | "lobo" | "morcego" | "esqueleto" | "fantasma" | "zumbi";

type Enemy = {
  kind: EnemyKind;
  name: string;
  bodyColor: string;
  accentColor: string;
  hp: number;
  hpMax: number;
  reward: number;
  baseDamage: number;
  debuffs?: { poisonTurns: number; weaknessTurns: number; blindTurns: number };
};

const DAY_ENEMIES: Omit<Enemy, "hp">[] = [
  { kind: "slime",    name: "Slime Verde",      bodyColor: "#22c55e", accentColor: "#15803d", hpMax: 25,  reward: 35,  baseDamage: 8  },
  { kind: "lobo",     name: "Lobo Selvagem",    bodyColor: "#a16207", accentColor: "#713f12", hpMax: 35,  reward: 55,  baseDamage: 14 },
  { kind: "morcego",  name: "Morcego",          bodyColor: "#6b7280", accentColor: "#1f2937", hpMax: 18,  reward: 30,  baseDamage: 10 },
  { kind: "slime",    name: "Gosma Ardente",    bodyColor: "#f97316", accentColor: "#c2410c", hpMax: 20,  reward: 45,  baseDamage: 11 },
  { kind: "morcego",  name: "Aranha Venenosa",  bodyColor: "#7c3aed", accentColor: "#4c1d95", hpMax: 32,  reward: 58,  baseDamage: 13 },
  { kind: "morcego",  name: "Harpia",           bodyColor: "#94a3b8", accentColor: "#334155", hpMax: 38,  reward: 68,  baseDamage: 16 },
  { kind: "lobo",     name: "Javali Raivoso",   bodyColor: "#78350f", accentColor: "#451a03", hpMax: 50,  reward: 78,  baseDamage: 19 },
  { kind: "zumbi",    name: "Ogro da Floresta", bodyColor: "#4d7c0f", accentColor: "#1a2e05", hpMax: 70,  reward: 95,  baseDamage: 23 },
  { kind: "zumbi",    name: "Troll de Pedra",   bodyColor: "#57534e", accentColor: "#292524", hpMax: 90,  reward: 110, baseDamage: 26 },
];

const NIGHT_ENEMIES: Omit<Enemy, "hp">[] = [
  { kind: "esqueleto", name: "Esqueleto",       bodyColor: "#e5e7eb", accentColor: "#9ca3af", hpMax: 40,  reward: 70,  baseDamage: 18 },
  { kind: "fantasma",  name: "Fantasma",        bodyColor: "#ddd6fe", accentColor: "#7c3aed", hpMax: 30,  reward: 60,  baseDamage: 16 },
  { kind: "zumbi",     name: "Zumbi",           bodyColor: "#65a30d", accentColor: "#365314", hpMax: 50,  reward: 80,  baseDamage: 20 },
  { kind: "esqueleto", name: "Arqueiro Morto",  bodyColor: "#d1d5db", accentColor: "#6b7280", hpMax: 35,  reward: 75,  baseDamage: 22 },
  { kind: "fantasma",  name: "Espírito Negro",  bodyColor: "#1e1b4b", accentColor: "#4338ca", hpMax: 28,  reward: 78,  baseDamage: 24 },
  { kind: "lobo",      name: "Lobisomem",       bodyColor: "#374151", accentColor: "#111827", hpMax: 65,  reward: 100, baseDamage: 28 },
  { kind: "esqueleto", name: "Necromante",      bodyColor: "#a78bfa", accentColor: "#5b21b6", hpMax: 45,  reward: 95,  baseDamage: 27 },
  { kind: "fantasma",  name: "Vampiro",         bodyColor: "#7f1d1d", accentColor: "#450a0a", hpMax: 55,  reward: 105, baseDamage: 30 },
  { kind: "zumbi",     name: "Golem Sombrio",   bodyColor: "#1c1917", accentColor: "#0c0a09", hpMax: 80,  reward: 120, baseDamage: 25 },
];

type BattlePhase = "idle" | "entering" | "playerTurn" | "playerAttack" | "playerSkill" | "playerDefend" | "enemyAttack" | "victory" | "fleeing";

type MissionType = "kill" | "earn" | "explore" | "rest" | "work";
type DailyMission = {
  id: string; type: MissionType; title: string; description: string;
  target: number; progress: number; xpReward: number; goldReward: number;
  completed: boolean; claimed: boolean;
};

const SAVE_KEY = "sandbox-rpg-save-v3";

type Difficulty = "facil" | "normal" | "dificil";
type DeviceType = "computador" | "celular";
// MapTheme is imported from Scene3D

const DIFF_LABEL: Record<Difficulty, string> = {
  facil: "FACIL",
  normal: "NORMAL",
  dificil: "DIFICIL",
};

const DIFF_CONFIG: Record<Difficulty, {
  enemyHpMult: number;
  enemyDamageMult: number;
  energyCostMult: number;
  coinMult: number;
  bossChance: number;
}> = {
  facil:   { enemyHpMult: 0.7,  enemyDamageMult: 0.6,  energyCostMult: 0.7,  coinMult: 1.3, bossChance: 0.03 },
  normal:  { enemyHpMult: 1.0,  enemyDamageMult: 1.0,  energyCostMult: 1.0,  coinMult: 1.0, bossChance: 0.07 },
  dificil: { enemyHpMult: 1.6,  enemyDamageMult: 1.6,  energyCostMult: 1.3,  coinMult: 0.75, bossChance: 0.12 },
};

type GameOverCause = "batalha" | "esgotamento";

type AchievementStats = {
  enemiesDefeated: number;
  bossesDefeated: number;
  workCount: number;
  restCount: number;
  skillUseCount: number;
  nearDeathSurvived: number;
  deathsByExhaustion: number;
  deathsByBattle: number;
  pvpBattles: number;
  pvpWins: number;
  pvpStreak: number;
  pvpMaxStreak: number;
  dailyStreak: number;
  dailyStreakDificil: number;
  totalDaysCompleted: number;
};

const DEFAULT_STATS: AchievementStats = {
  enemiesDefeated: 0, bossesDefeated: 0, workCount: 0, restCount: 0,
  skillUseCount: 0, nearDeathSurvived: 0, deathsByExhaustion: 0,
  deathsByBattle: 0, pvpBattles: 0, pvpWins: 0, pvpStreak: 0, pvpMaxStreak: 0,
  dailyStreak: 0, dailyStreakDificil: 0, totalDaysCompleted: 0,
};

type AchievementRarity = "bronze" | "prata" | "ouro" | "platina" | "diamante" | "mestre" | "elite" | "global";
type AchievementCategory = "combate" | "exploracao" | "trabalho" | "riqueza" | "nivel" | "habilidade" | "sobrevivencia" | "pvp" | "colecao" | "missoes" | "secreto";

type AchievementDef = {
  id: string;
  name: string;
  desc: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  secret?: boolean;
};

const ACHIEVEMENTS: AchievementDef[] = [
  // ── Combate ─────────────────────────────────────────────────────────────
  { id: "primeiro-sangue",  name: "Primeiro Sangue",       desc: "Derrote seu primeiro inimigo",          category: "combate",       rarity: "bronze"   },
  { id: "cacador",          name: "Cacador",               desc: "Derrote 10 inimigos",                   category: "combate",       rarity: "bronze"   },
  { id: "exterminador",     name: "Exterminador",          desc: "Derrote 50 inimigos",                   category: "combate",       rarity: "prata"    },
  { id: "lenda-batalha",    name: "Lenda da Batalha",      desc: "Derrote 100 inimigos",                  category: "combate",       rarity: "ouro"     },
  { id: "incansavel",       name: "Incansavel",            desc: "Derrote 200 inimigos",                  category: "combate",       rarity: "platina"  },
  { id: "implacavel",       name: "Implacavel",            desc: "Derrote 500 inimigos",                  category: "combate",       rarity: "diamante" },
  { id: "aniquilador",      name: "Aniquilador",           desc: "Derrote 1000 inimigos",                 category: "combate",       rarity: "mestre"   },
  { id: "deus-guerra",      name: "Deus da Guerra",        desc: "Derrote 2000 inimigos",                 category: "combate",       rarity: "elite"    },
  { id: "exterminio",       name: "Exterminio Total",      desc: "Derrote 5000 inimigos",                 category: "combate",       rarity: "global"   },
  { id: "cacador-chefes",   name: "Cacador de Chefes",     desc: "Derrote 1 chefe",                       category: "combate",       rarity: "prata"    },
  { id: "domador-chefes",   name: "Domador de Chefes",     desc: "Derrote 5 chefes",                      category: "combate",       rarity: "ouro"     },
  { id: "matador-chefes",   name: "Matador de Chefes",     desc: "Derrote 10 chefes",                     category: "combate",       rarity: "platina"  },
  { id: "terror-chefes",    name: "Terror dos Chefes",     desc: "Derrote 20 chefes",                     category: "combate",       rarity: "diamante" },
  // ── Sobrevivencia ───────────────────────────────────────────────────────
  { id: "por-um-fio",       name: "Por um Fio",            desc: "Sobreviva com HP <= 5 em batalha",      category: "sobrevivencia", rarity: "prata"    },
  { id: "imortal",          name: "Imortal",               desc: "Sobreviva 5 vezes com HP <= 5",         category: "sobrevivencia", rarity: "ouro"     },
  { id: "fantasma-morte",   name: "Fantasma da Morte",     desc: "Sobreviva 10 vezes com HP <= 5",        category: "sobrevivencia", rarity: "platina"  },
  { id: "morte-exaustao",   name: "Morte por Excesso",     desc: "Morra de esgotamento",                  category: "sobrevivencia", rarity: "bronze"   },
  { id: "insistente",       name: "Insistente",            desc: "Morra em batalha 5 vezes",              category: "sobrevivencia", rarity: "bronze"   },
  { id: "masoquista",       name: "Masoquista",            desc: "Morra em batalha 10 vezes",             category: "sobrevivencia", rarity: "prata"    },
  { id: "tenaz",            name: "Tenaz",                 desc: "Morra em batalha 20 vezes",             category: "sobrevivencia", rarity: "ouro"     },
  // ── Exploracao ──────────────────────────────────────────────────────────
  { id: "curioso",          name: "Curioso",               desc: "Explore 500m",                          category: "exploracao",    rarity: "bronze"   },
  { id: "caminhante",       name: "Caminhante",            desc: "Explore 5000m",                         category: "exploracao",    rarity: "bronze"   },
  { id: "andarilho",        name: "Andarilho",             desc: "Explore 10000m",                        category: "exploracao",    rarity: "prata"    },
  { id: "viajante",         name: "Viajante",              desc: "Explore 25000m",                        category: "exploracao",    rarity: "ouro"     },
  { id: "peregrino",        name: "Peregrino",             desc: "Explore 50000m",                        category: "exploracao",    rarity: "platina"  },
  { id: "nomade",           name: "Nomade",                desc: "Explore 100000m",                       category: "exploracao",    rarity: "diamante" },
  { id: "desbravador",      name: "Desbravador",           desc: "Explore 250000m",                       category: "exploracao",    rarity: "mestre"   },
  { id: "lenda-estradas",   name: "Lenda das Estradas",    desc: "Explore 500000m",                       category: "exploracao",    rarity: "global"   },
  // ── Trabalho ────────────────────────────────────────────────────────────
  { id: "trabalhador",      name: "Trabalhador",           desc: "Trabalhe 10 vezes",                     category: "trabalho",      rarity: "bronze"   },
  { id: "dedicado",         name: "Dedicado",              desc: "Trabalhe 30 vezes",                     category: "trabalho",      rarity: "prata"    },
  { id: "workaholic",       name: "Workaholic",            desc: "Trabalhe 50 vezes",                     category: "trabalho",      rarity: "ouro"     },
  { id: "empregado-mes",    name: "Empregado do Mes",      desc: "Trabalhe 100 vezes",                    category: "trabalho",      rarity: "platina"  },
  { id: "estajanovista",    name: "Estajanovista",         desc: "Trabalhe 300 vezes",                    category: "trabalho",      rarity: "diamante" },
  { id: "descansado",       name: "Bem Descansado",        desc: "Descanse 10 vezes",                     category: "trabalho",      rarity: "bronze"   },
  { id: "maquina",          name: "Maquina",               desc: "Descanse 30 vezes",                     category: "trabalho",      rarity: "prata"    },
  { id: "rei-descanso",     name: "Rei do Descanso",       desc: "Descanse 50 vezes",                     category: "trabalho",      rarity: "ouro"     },
  // ── Riqueza ─────────────────────────────────────────────────────────────
  { id: "rico",             name: "Rico",                  desc: "Tenha $10.000 de uma vez",              category: "riqueza",       rarity: "prata"    },
  { id: "milionario",       name: "Milionario",            desc: "Tenha $50.000 de uma vez",              category: "riqueza",       rarity: "ouro"     },
  { id: "investidor",       name: "Investidor",            desc: "Tenha $100.000 de uma vez",             category: "riqueza",       rarity: "platina"  },
  { id: "magnata",          name: "Magnata",               desc: "Tenha $500.000 de uma vez",             category: "riqueza",       rarity: "diamante" },
  { id: "bilionario",       name: "Bilionario",            desc: "Tenha $1.000.000 de uma vez",           category: "riqueza",       rarity: "mestre"   },
  { id: "tycoon",           name: "Tycoon",                desc: "Tenha $5.000.000 de uma vez",           category: "riqueza",       rarity: "elite"    },
  // ── Nivel ───────────────────────────────────────────────────────────────
  { id: "nivel-2",          name: "Calouro",               desc: "Alcance o nivel 2",                     category: "nivel",         rarity: "bronze"   },
  { id: "nivel-5",          name: "Aventureiro",           desc: "Alcance o nivel 5",                     category: "nivel",         rarity: "bronze"   },
  { id: "nivel-10",         name: "Heroi",                 desc: "Alcance o nivel 10",                    category: "nivel",         rarity: "prata"    },
  { id: "nivel-15",         name: "Veterano",              desc: "Alcance o nivel 15",                    category: "nivel",         rarity: "prata"    },
  { id: "nivel-20",         name: "Lendario",              desc: "Alcance o nivel 20",                    category: "nivel",         rarity: "ouro"     },
  { id: "nivel-30",         name: "Guardiao",              desc: "Alcance o nivel 30",                    category: "nivel",         rarity: "platina"  },
  { id: "nivel-50",         name: "Campeao",               desc: "Alcance o nivel 50",                    category: "nivel",         rarity: "diamante" },
  { id: "nivel-100",        name: "Deus",                  desc: "Alcance o nivel 100",                   category: "nivel",         rarity: "elite"    },
  // ── Habilidade ──────────────────────────────────────────────────────────
  { id: "habilidoso",       name: "Habilidoso",            desc: "Use uma habilidade especial 5 vezes",   category: "habilidade",    rarity: "bronze"   },
  { id: "iniciante-hab",    name: "Iniciante das Artes",   desc: "Use uma habilidade especial 10 vezes",  category: "habilidade",    rarity: "prata"    },
  { id: "mestre-hab",       name: "Mestre das Artes",      desc: "Use uma habilidade especial 20 vezes",  category: "habilidade",    rarity: "ouro"     },
  { id: "especialista-hab", name: "Especialista",          desc: "Use uma habilidade especial 50 vezes",  category: "habilidade",    rarity: "platina"  },
  { id: "grande-mestre",    name: "Grande Mestre",         desc: "Use uma habilidade especial 100 vezes", category: "habilidade",    rarity: "diamante" },
  { id: "virtuoso",         name: "Virtuoso",              desc: "Use uma habilidade especial 200 vezes", category: "habilidade",    rarity: "mestre"   },
  // ── PvP ─────────────────────────────────────────────────────────────────
  { id: "estreante-pvp",    name: "Estreante",             desc: "Participe de 1 batalha PvP",            category: "pvp",           rarity: "bronze"   },
  { id: "lutador-pvp",      name: "Lutador PvP",           desc: "Venca 1 batalha PvP",                   category: "pvp",           rarity: "prata"    },
  { id: "gladiador",        name: "Gladiador",             desc: "Venca 5 batalhas PvP",                  category: "pvp",           rarity: "ouro"     },
  { id: "campeao-pvp",      name: "Campeao PvP",           desc: "Venca 10 batalhas PvP",                 category: "pvp",           rarity: "platina"  },
  { id: "veterano-pvp",     name: "Veterano PvP",          desc: "Venca 25 batalhas PvP",                 category: "pvp",           rarity: "diamante" },
  { id: "mestre-pvp",       name: "Mestre PvP",            desc: "Venca 50 batalhas PvP",                 category: "pvp",           rarity: "mestre"   },
  { id: "elite-pvp",        name: "Elite PvP",             desc: "Venca 100 batalhas PvP",                category: "pvp",           rarity: "elite"    },
  { id: "rei-arena",        name: "Rei da Arena",          desc: "Venca 200 batalhas PvP",                category: "pvp",           rarity: "global"   },
  { id: "sequencia",        name: "Em Sequencia",          desc: "Venca 3 batalhas PvP seguidas",         category: "pvp",           rarity: "prata"    },
  { id: "invicto",          name: "Invicto",               desc: "Venca 5 batalhas PvP seguidas",         category: "pvp",           rarity: "ouro"     },
  { id: "imparavel",        name: "Imparavel",             desc: "Venca 10 batalhas PvP seguidas",        category: "pvp",           rarity: "platina"  },
  // ── Colecao ─────────────────────────────────────────────────────────────
  { id: "colecionador",     name: "Colecionador",          desc: "Desbloqueie 10 conquistas",             category: "colecao",       rarity: "bronze"   },
  { id: "entusiasta",       name: "Entusiasta",            desc: "Desbloqueie 25 conquistas",             category: "colecao",       rarity: "prata"    },
  { id: "aficionado",       name: "Aficionado",            desc: "Desbloqueie 50 conquistas",             category: "colecao",       rarity: "ouro"     },
  { id: "completista",      name: "Completista",           desc: "Desbloqueie 60 conquistas",                                  category: "colecao",  rarity: "platina"  },
  { id: "perfeito",         name: "Perfeito",              desc: "Desbloqueie todas as conquistas",                            category: "colecao",  rarity: "global"   },
  // ── Missoes Diarias ─────────────────────────────────────────────────────
  { id: "missao-dia",       name: "Primeiro Dever",        desc: "Conclua todas as missoes de um dia",                         category: "missoes",  rarity: "bronze"   },
  { id: "missao-3",         name: "Habitual",              desc: "Conclua missoes em 3 dias seguidos (qualquer dificuldade)",  category: "missoes",  rarity: "prata"    },
  { id: "missao-7",         name: "Devoto",                desc: "Conclua missoes em 7 dias seguidos",                         category: "missoes",  rarity: "ouro"     },
  { id: "missao-14",        name: "Disciplinado",          desc: "Conclua missoes em 14 dias seguidos",                        category: "missoes",  rarity: "platina"  },
  { id: "missao-30",        name: "Incansavel Diario",     desc: "Conclua missoes em 30 dias seguidos",                        category: "missoes",  rarity: "diamante" },
  { id: "missao-7-dif",     name: "Desafiante",            desc: "Conclua missoes 7 dias seguidos no modo DIFICIL",            category: "missoes",  rarity: "elite"    },
  { id: "missao-30-dif",    name: "Lenda das Missoes",     desc: "Conclua missoes 30 dias seguidos no modo DIFICIL",           category: "missoes",  rarity: "global"   },
  // ── Secreto ─────────────────────────────────────────────────────────────
  { id: "bahiano", name: "Bahiano", desc: "Durma 1000 vezes sem trabalhar uma vez sequer", category: "secreto", rarity: "elite", secret: true },
  { id: "rei-das-maldições", name: "Rei das Maldições", desc: "Escolha o nome Sukuna", category: "secreto", rarity: "global", secret: true },
];

const RARITY_STYLE: Record<AchievementRarity, { border: string; text: string; bg: string; badge: string }> = {
  bronze:   { border: "border-amber-700/60",   text: "text-amber-500",    bg: "bg-amber-900/20",   badge: "bg-amber-700 text-amber-100"     },
  prata:    { border: "border-slate-400/60",   text: "text-slate-300",    bg: "bg-slate-700/20",   badge: "bg-slate-500 text-white"         },
  ouro:     { border: "border-yellow-400/60",  text: "text-yellow-300",   bg: "bg-yellow-900/20",  badge: "bg-yellow-500 text-yellow-900"   },
  platina:  { border: "border-cyan-400/60",    text: "text-cyan-300",     bg: "bg-cyan-900/20",    badge: "bg-cyan-600 text-white"          },
  diamante: { border: "border-blue-400/60",    text: "text-blue-300",     bg: "bg-blue-900/20",    badge: "bg-blue-600 text-white"          },
  mestre:   { border: "border-violet-400/60",  text: "text-violet-300",   bg: "bg-violet-900/20",  badge: "bg-violet-600 text-white"        },
  elite:    { border: "border-rose-400/60",    text: "text-rose-300",     bg: "bg-rose-900/20",    badge: "bg-rose-600 text-white"          },
  global:   { border: "border-fuchsia-400/60", text: "text-fuchsia-300",  bg: "bg-fuchsia-900/20", badge: "bg-gradient-to-r from-fuchsia-600 to-pink-500 text-white" },
};

const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  combate: "Combate", exploracao: "Exploracao", trabalho: "Trabalho",
  riqueza: "Riqueza", nivel: "Nivel", habilidade: "Habilidade",
  sobrevivencia: "Sobrevivencia", pvp: "Arena PvP", colecao: "Colecao",
  missoes: "Missoes Diarias", secreto: "??? Segredos ???",
};

const ALL_CATEGORIES: AchievementCategory[] = [
  "combate", "sobrevivencia", "exploracao", "trabalho",
  "riqueza", "nivel", "habilidade", "pvp", "colecao", "missoes", "secreto",
];

type SaveData = {
  lvl: number; xp: number; xpNext: number; hp: number; hpMax: number;
  coins: number; distance: number; weapon: string; bonusDamage: number;
  defense: number; climate: Climate; hasAmulet: boolean; energia: number;
  playerClass: PlayerClass | null; invPocao: number; invPocaoMaior: number; invElixir: number;
  invBomba: number; invPocaoEnergia: number; invPedraAmolar: number;
  hasBoots: boolean; hasRing: boolean; hasHelmet: boolean; hasCape: boolean;
  tamaEvolved?: boolean;
  speed?: number;
  skillCooldown: number;
  playerName: string; difficulty: Difficulty; deviceType: DeviceType; mapTheme: MapTheme;
  graphicsQuality?: GraphicsQuality;
  achievementStats: AchievementStats; unlockedAchievements: string[];
  dailyMissions: DailyMission[]; dailyDate: string;
  ownedPets?: string[]; activePet?: string | null; petKillProgress?: number; petSpendProgress?: number; petQuestDate?: string;
  lastStreakDate: string; lastStreakDificilDate: string;
  introSeen?: boolean;
};

const MISSION_POOL: Omit<DailyMission, "progress" | "completed" | "claimed">[] = [
  { id:"kill-3",      type:"kill",    title:"Caçador",        description:"Derrote 3 inimigos",         target:3,    xpReward:30,  goldReward:150 },
  { id:"kill-8",      type:"kill",    title:"Guerreiro",      description:"Derrote 8 inimigos",         target:8,    xpReward:70,  goldReward:350 },
  { id:"kill-20",     type:"kill",    title:"Exterminador",   description:"Derrote 20 inimigos",        target:20,   xpReward:130, goldReward:700 },
  { id:"earn-500",    type:"earn",    title:"Saqueador",      description:"Ganhe $500 em batalhas",     target:500,  xpReward:40,  goldReward:200 },
  { id:"earn-1500",   type:"earn",    title:"Mercador",       description:"Ganhe $1500 em batalhas",    target:1500, xpReward:85,  goldReward:0   },
  { id:"explore-200", type:"explore", title:"Explorador",     description:"Explore 200 metros",         target:200,  xpReward:25,  goldReward:120 },
  { id:"explore-500", type:"explore", title:"Viajante",       description:"Explore 500 metros",         target:500,  xpReward:60,  goldReward:300 },
  { id:"rest-3",      type:"rest",    title:"Bem Descansado", description:"Descanse 3 vezes",           target:3,    xpReward:20,  goldReward:80  },
  { id:"rest-6",      type:"rest",    title:"Mestre do Sono", description:"Descanse 6 vezes",           target:6,    xpReward:45,  goldReward:180 },
  { id:"work-5",      type:"work",    title:"Trabalhador",    description:"Trabalhe 5 vezes",           target:5,    xpReward:30,  goldReward:100 },
  { id:"work-12",     type:"work",    title:"Dedicado",       description:"Trabalhe 12 vezes",          target:12,   xpReward:65,  goldReward:280 },
];

const getTodayStr = () => new Date().toISOString().slice(0, 10);

const genDailyMissions = (dateStr: string): DailyMission[] => {
  let seed = dateStr.split("").reduce((a, c, i) => a * 31 + c.charCodeAt(0) * (i + 1), 1);
  const rng = () => { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff; };
  const pool = [...MISSION_POOL];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  return pool.slice(0, 3).map(t => ({ ...t, progress: 0, completed: false, claimed: false }));
};

const BOSS_ENEMIES: Omit<Enemy, "hp">[] = [
  { kind: "esqueleto", name: "Lich Anciao",    bodyColor: "#c4b5fd", accentColor: "#6d28d9", hpMax: 160, reward: 300, baseDamage: 35 },
  { kind: "zumbi",     name: "Golem de Pedra", bodyColor: "#78716c", accentColor: "#44403c", hpMax: 200, reward: 400, baseDamage: 28 },
  { kind: "lobo",      name: "Dragao Jovem",   bodyColor: "#dc2626", accentColor: "#7f1d1d", hpMax: 180, reward: 350, baseDamage: 40 },
  { kind: "fantasma",  name: "Senhor das Sombras", bodyColor: "#818cf8", accentColor: "#312e81", hpMax: 140, reward: 280, baseDamage: 32 },
];

type PetId = "cachorro" | "gato" | "fantasma" | "dragao" | "anjo" | "demonio" | "mini_gabriel";
type PetDef = { id: PetId; name: string; emoji: string; chance: number; description: string };
const PETS: PetDef[] = [
  { id: "cachorro", name: "Cachorro Guardião", emoji: "🐕", chance: 20, description: "+5 dano e +5 defesa" },
  { id: "gato", name: "Gato Sombrio", emoji: "🐈‍⬛", chance: 20, description: "Você recebe 25% menos dano" },
  { id: "fantasma", name: "Fantasma Companheiro", emoji: "👻", chance: 20, description: "20% de chance de esquivar de ataques" },
  { id: "dragao", name: "Dragão de Fogo", emoji: "🐉", chance: 10, description: "Ataca com bola de fogo causando metade do seu dano" },
  { id: "anjo", name: "Anjo", emoji: "😇", chance: 10, description: "Regenera 1 HP por segundo durante a batalha, inclusive fora do seu turno" },
  { id: "demonio", name: "Demônio", emoji: "😈", chance: 19, description: "Você perde 10 HP por turno e ganha +10 de dano por turno" },
  { id: "mini_gabriel", name: "Mini Gabriel", emoji: "👦✨", chance: 1, description: "+50 em todos os atributos" },
];

type PvpRankingRow = { id: number; playerName: string; playerClass: string; wins: number; losses: number; maxStreak: number; dailyStreak: number };
type DailyRankingRow = { id: number; rankingDate: string; playerName: string; playerClass: string; dailyStreak: number; missionsCompleted: number };

function DailyMissionsDialog({ open, onOpenChange, dailyMissions, claimMission, achStats, difficulty }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  dailyMissions: DailyMission[]; claimMission: (id: string) => void;
  achStats: AchievementStats; difficulty: Difficulty;
}) {
  const [tab, setTab] = useState<"missoes" | "ranking">("missoes");
  const [streakRank, setStreakRank] = useState<DailyRankingRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchRanking = () => {
    setLoading(true);
    fetch("/api/rankings?by=streak")
      .then(r => {
        if (!r.ok) throw new Error("ranking request failed");
        return r.json() as Promise<DailyRankingRow[]>;
      })
      .then(rows => { setStreakRank(rows.filter(r => r.dailyStreak > 0)); setLoading(false); })
      .catch(() => setLoading(false));
  };

  const typeIcon: Record<MissionType, string> = { kill:"⚔", earn:"💰", explore:"🗺", rest:"😴", work:"⛏" };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-primary/30 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-yellow-400 text-xl font-bold font-mono tracking-wider flex items-center gap-2">
            <Star className="w-5 h-5" />
            MISSÕES DIÁRIAS
          </DialogTitle>
          <DialogDescription className="font-mono text-muted-foreground text-xs tracking-widest">
            Sequência: {achStats.dailyStreak} dias{difficulty === "dificil" ? ` | DIFICIL: ${achStats.dailyStreakDificil}` : ""} — {getTodayStr()}
          </DialogDescription>
        </DialogHeader>

        {/* tabs */}
        <div className="flex rounded-lg overflow-hidden border border-white/10 text-[11px] font-mono font-bold">
          <button onClick={() => setTab("missoes")} className={`flex-1 py-1.5 transition-colors ${tab === "missoes" ? "bg-yellow-600 text-white" : "bg-black/30 text-muted-foreground"}`}>MISSÕES</button>
          <button onClick={() => { setTab("ranking"); if (streakRank.length === 0) fetchRanking(); }} className={`flex-1 py-1.5 transition-colors ${tab === "ranking" ? "bg-yellow-600 text-white" : "bg-black/30 text-muted-foreground"}`}>RANKING</button>
        </div>

        {tab === "missoes" && (
          <div className="space-y-3 py-1">
            {dailyMissions.map(m => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              return (
                <div key={m.id} className={`rounded-xl p-3 border transition-all ${m.claimed ? "opacity-50 border-white/5 bg-black/10" : m.completed ? "border-yellow-500/40 bg-yellow-950/20" : "border-white/10 bg-black/20"}`}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold font-mono text-foreground flex items-center gap-1.5">
                        <span>{typeIcon[m.type]}</span>
                        {m.title}
                        {m.claimed && <span className="text-green-400 text-[10px]">✓ COLETADO</span>}
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{m.description}</p>
                    </div>
                    <div className="text-right shrink-0 text-[10px] font-mono">
                      <p className="text-yellow-400">+{m.xpReward} XP</p>
                      {m.goldReward > 0 && <p className="text-amber-400">+${m.goldReward}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-yellow-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">{m.progress}/{m.target}</span>
                    {m.completed && !m.claimed && (
                      <Button size="sm" onClick={() => claimMission(m.id)} className="h-6 px-2 text-[10px] font-bold font-mono bg-yellow-600 hover:bg-yellow-500 text-white shrink-0">
                        COLETAR
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {dailyMissions.every(m => m.claimed) && (
              <p className="text-center text-xs font-mono text-muted-foreground py-4">Todas as missões concluídas! Volte amanhã.</p>
            )}
          </div>
        )}

        {tab === "ranking" && (
          <div className="py-1">
            {loading ? (
              <p className="text-center text-xs font-mono text-muted-foreground py-6">Carregando...</p>
            ) : streakRank.length === 0 ? (
              <p className="text-center text-xs font-mono text-muted-foreground py-6">Nenhum jogador no ranking ainda.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {streakRank.map((row, i) => (
                  <div key={row.id} className="flex items-center gap-2 rounded-lg px-3 py-2 bg-black/20 border border-white/5">
                    <span className={`text-xs font-mono font-bold w-5 shrink-0 ${i === 0 ? "text-yellow-400" : i === 1 ? "text-slate-300" : i === 2 ? "text-amber-600" : "text-muted-foreground"}`}>{i + 1}</span>
                    <span className="flex-1 text-xs font-mono font-bold truncate">{row.playerName}</span>
                    <span className="text-[10px] font-mono text-yellow-400 shrink-0">{row.dailyStreak} dias</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── MURAL DE HONRA ─────────────────────────────────────────────────────────
// Fica FIXO no código (não usa banco de dados). Para incluir um amigo,
// basta adicionar uma linha aqui: { name, role, kind }.
//  kind "dono"      → coroa dourada/vermelha (destaque máximo)
//  kind "voluntario" → coração azul (quem testou e ajudou)
type HonorKind = "dono" | "voluntario";
type HonorEntry = { name: string; role: string; kind: HonorKind };
const HONOR_WALL: HonorEntry[] = [
  { name: "GABRIEL", role: "Dono", kind: "dono" },
  { name: "B.lk", role: "Voluntário", kind: "voluntario" },
];

function HonorWallView({ playerName }: { playerName: string }) {
  const me = playerName.trim().toLowerCase();
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-yellow-500/30 bg-gradient-to-b from-yellow-950/40 to-black/30 px-3 py-3 text-center">
        <Trophy className="mx-auto mb-1 h-6 w-6 text-yellow-400" />
        <p className="text-sm font-black font-mono tracking-[0.25em] text-yellow-300">MURAL DE HONRA</p>
        <p className="mt-1 text-[11px] font-mono leading-relaxed text-muted-foreground">
          Os amigos que testaram tudo e ajudaram a construir este jogo.
        </p>
      </div>

      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
        {HONOR_WALL.map((h) => {
          const isMe = h.name.trim().toLowerCase() === me;
          const owner = h.kind === "dono";
          return (
            <div
              key={`${h.kind}-${h.name}`}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 font-mono ${
                owner
                  ? "border-yellow-500/50 bg-gradient-to-r from-yellow-950/50 to-red-950/30"
                  : "border-cyan-500/30 bg-cyan-950/20"
              } ${isMe ? "ring-1 ring-white/40" : ""}`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                  owner ? "border-yellow-400/60 bg-yellow-900/40" : "border-cyan-400/50 bg-cyan-900/40"
                }`}
              >
                {owner ? <Crown className="h-4 w-4 text-yellow-300" /> : <Heart className="h-4 w-4 text-cyan-300" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-black tracking-wider ${owner ? "text-yellow-200" : "text-foreground"}`}>
                  {h.name}
                  {isMe && <span className="ml-1.5 text-[10px] font-bold text-white/60">(você)</span>}
                </p>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${owner ? "text-red-300" : "text-cyan-300"}`}>
                  {owner ? "👑 " : "🛡️ "}{h.role}
                </p>
              </div>
              <Star className={`h-4 w-4 shrink-0 ${owner ? "text-yellow-400" : "text-cyan-400/70"}`} />
            </div>
          );
        })}
      </div>

      <p className="text-center text-[10px] font-mono text-muted-foreground">
        Obrigado a todos que testaram! 💛
      </p>
    </div>
  );
}

function PvpIdleView({ playerName, playerClass, lvl, hpMax, bonusDamage, defense, onConnect }: {
  playerName: string; playerClass: PlayerClass | null; lvl: number;
  hpMax: number; bonusDamage: number; defense: number; onConnect: () => void;
}) {
  const [tab, setTab] = useState<"batalha" | "ranking" | "mural">("batalha");
  const [rankings, setRankings] = useState<PvpRankingRow[]>([]);
  const [loadingRank, setLoadingRank] = useState(false);

  const fetchRankings = () => {
    setLoadingRank(true);
    fetch("/api/rankings")
      .then(r => r.json() as Promise<PvpRankingRow[]>)
      .then(data => { setRankings(data); setLoadingRank(false); })
      .catch(() => setLoadingRank(false));
  };

  useEffect(() => {
    if (tab === "ranking") fetchRankings();
  }, [tab]);

  return (
    <div className="space-y-3 py-1">
      <div className="flex rounded-lg overflow-hidden border border-white/10">
        <button onClick={() => setTab("batalha")} className={`flex-1 py-2 text-xs font-mono font-bold tracking-widest transition-colors ${tab === "batalha" ? "bg-cyan-700 text-white" : "bg-black/30 text-muted-foreground hover:text-foreground"}`}>
          BATALHA
        </button>
        <button onClick={() => setTab("ranking")} className={`flex-1 py-2 text-xs font-mono font-bold tracking-widest transition-colors ${tab === "ranking" ? "bg-cyan-700 text-white" : "bg-black/30 text-muted-foreground hover:text-foreground"}`}>
          RANKING
        </button>
        <button onClick={() => setTab("mural")} className={`flex-1 py-2 text-xs font-mono font-bold tracking-widest transition-colors ${tab === "mural" ? "bg-yellow-700 text-white" : "bg-black/30 text-yellow-400/80 hover:text-yellow-300"}`}>
          🏛️ MURAL
        </button>
      </div>

      {tab === "mural" && <HonorWallView playerName={playerName} />}

      {tab === "batalha" && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-xs font-mono text-center leading-relaxed">
            Desafie outros jogadores em batalhas por turno em tempo real!
          </p>
          {playerClass && (
            <div className="bg-black/30 rounded-lg p-3 text-xs font-mono text-muted-foreground flex items-center gap-3">
              <div className="w-10 h-12 flex items-end justify-center bg-gradient-to-b from-indigo-950/40 to-emerald-950/40 rounded border border-white/5 shrink-0 pb-1">
                <PlayerSprite playerClass={playerClass} isNight={false} attacking={false} />
              </div>
              <div>
                <p className="text-foreground font-bold">{playerName}</p>
                <p>{CLASSES[playerClass].name} — Nv. {lvl}</p>
                <p>HP: {hpMax} | Dano: +{bonusDamage} | DEF: {defense}</p>
              </div>
            </div>
          )}
          <Button onClick={onConnect} disabled={!playerClass} className="w-full h-12 font-bold tracking-widest bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_4px_0_rgb(8,145,178)] active:shadow-none active:translate-y-1 transition-all">
            <Users className="w-4 h-4 mr-2" />
            PROCURAR BATALHA
          </Button>
          {!playerClass && <p className="text-red-400 text-xs font-mono text-center">Escolha uma classe primeiro</p>}
        </div>
      )}

      {tab === "ranking" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-muted-foreground tracking-widest">TOP 20 — VITORIAS PvP</p>
            <button onClick={fetchRankings} className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 transition-colors">
              {loadingRank ? "..." : "↻ Atualizar"}
            </button>
          </div>
          {loadingRank ? (
            <div className="flex justify-center py-6">
              <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : rankings.length === 0 ? (
            <p className="text-muted-foreground text-xs font-mono text-center py-6">Nenhum jogador no ranking ainda.</p>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {rankings.map((row, i) => (
                <div key={row.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-mono ${row.playerName === playerName ? "bg-cyan-900/30 border border-cyan-500/30" : "bg-black/20"}`}>
                  <span className={`w-5 text-center font-bold ${i === 0 ? "text-yellow-400" : i === 1 ? "text-slate-300" : i === 2 ? "text-amber-600" : "text-muted-foreground"}`}>{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-foreground font-bold truncate">{row.playerName}</p>
                    <p className="text-muted-foreground text-[10px]">{CLASSES[row.playerClass as PlayerClass]?.name ?? row.playerClass}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-green-400 font-bold">{row.wins}V</p>
                    <p className="text-red-400">{row.losses}D</p>
                  </div>
                  {row.maxStreak >= 3 && <span className="text-yellow-400 text-[10px] font-bold shrink-0">🔥{row.maxStreak}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const loadSave = (): SaveData | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SaveData;
  } catch { return null; }
};

// Conquistas por personagem — robusta: filtra IDs inválidos ao carregar
const charAchKey = (name: string) => `sandbox-rpg-ach-v1-${name.toLowerCase().trim()}`;
const loadCharAch = (name: string, validIds: Set<string>): { ids: string[]; stats: AchievementStats } | null => {
  if (!name) return null;
  try {
    const raw = localStorage.getItem(charAchKey(name));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ids: string[]; stats: AchievementStats };
    // Filtra IDs que não existem mais — nunca bugará ao adicionar novas conquistas
    const safeIds = (parsed.ids ?? []).filter(id => validIds.has(id));
    return { ids: safeIds, stats: { ...DEFAULT_STATS, ...(parsed.stats ?? {}) } };
  } catch { return null; }
};
const saveCharAch = (name: string, ids: string[], stats: AchievementStats) => {
  if (!name) return;
  try { localStorage.setItem(charAchKey(name), JSON.stringify({ ids, stats })); } catch {}
};

// Inventário permanente por personagem — NÃO é apagado em "novo jogo"/game over.
// Quem reiniciar e entrar com o mesmo nome recebe os mesmos itens de volta.
const charInvKey = (name: string) => `sandbox-rpg-inv-v1-${name.toLowerCase().trim()}`;
type CharInventory = {
  invPocao: number; invPocaoMaior: number; invElixir: number; invBomba: number;
  invPocaoEnergia: number; invPedraAmolar: number;
  hasBoots: boolean; hasRing: boolean; hasHelmet: boolean; hasCape: boolean; hasAmulet: boolean;
  // IDs de itens premium ficam protegidos contra perda ao morrer (a loja ainda será adicionada).
  protectedItems: string[];
};
const cleanInvCount = (v: unknown): number => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : 0;
  return Math.min(9999, Math.max(0, n));
};
const loadCharInv = (name: string): CharInventory | null => {
  if (!name.trim()) return null;
  try {
    const raw = localStorage.getItem(charInvKey(name));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Record<keyof CharInventory, unknown>>;
    return {
      invPocao: cleanInvCount(p.invPocao), invPocaoMaior: cleanInvCount(p.invPocaoMaior),
      invElixir: cleanInvCount(p.invElixir), invBomba: cleanInvCount(p.invBomba),
      invPocaoEnergia: cleanInvCount(p.invPocaoEnergia), invPedraAmolar: cleanInvCount(p.invPedraAmolar),
      hasBoots: p.hasBoots === true, hasRing: p.hasRing === true,
      hasHelmet: p.hasHelmet === true, hasCape: p.hasCape === true, hasAmulet: p.hasAmulet === true,
      protectedItems: Array.isArray(p.protectedItems) ? p.protectedItems.filter((id): id is string => typeof id === "string") : [],
    };
  } catch { return null; }
};
const saveCharInv = (name: string, inv: CharInventory) => {
  if (!name.trim()) return;
  try {
    const key = charInvKey(name);
    // Não apaga os itens premium já registrados se uma atualização antiga não os enviar.
    let protectedItems = inv.protectedItems;
    if (!Array.isArray(protectedItems)) {
      const previous = localStorage.getItem(key);
      const parsed = previous ? JSON.parse(previous) as { protectedItems?: unknown } : {};
      protectedItems = Array.isArray(parsed.protectedItems)
        ? parsed.protectedItems.filter((id): id is string => typeof id === "string") : [];
    }
    localStorage.setItem(key, JSON.stringify({ ...inv, protectedItems }));
  } catch {}
};

// Coleção de pets permanente por personagem. Fica separada do save global para
// que reset, morte ou troca de personagem não apaguem os pets conquistados.
const charPetsKey = (name: string) => `sandbox-rpg-pets-v1-${name.toLocaleLowerCase("pt-BR").trim()}`;
type CharPets = { ownedPets: PetId[]; activePet: PetId | null };
const loadCharPets = (name: string): CharPets | null => {
  if (!name.trim()) return null;
  try {
    const raw = localStorage.getItem(charPetsKey(name));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{ ownedPets: unknown; activePet: unknown }>;
    const ownedPets = Array.isArray(parsed.ownedPets)
      ? [...new Set(parsed.ownedPets.filter((id): id is PetId => typeof id === "string" && PETS.some(p => p.id === id)))]
      : [];
    const activePet = typeof parsed.activePet === "string" && ownedPets.includes(parsed.activePet as PetId)
      ? parsed.activePet as PetId : null;
    return { ownedPets, activePet };
  } catch { return null; }
};
const saveCharPets = (name: string, pets: CharPets) => {
  if (!name.trim()) return;
  try {
    const ownedPets = [...new Set(pets.ownedPets.filter(id => PETS.some(p => p.id === id)))];
    const activePet = pets.activePet && ownedPets.includes(pets.activePet) ? pets.activePet : null;
    localStorage.setItem(charPetsKey(name), JSON.stringify({ ownedPets, activePet }));
  } catch {}
};

function MobileCharacter({ playerClass, className, delay = 0 }: {
  playerClass: PlayerClass;
  className: string;
  delay?: number;
}) {
  const def = CLASSES[playerClass];
  if (playerClass === "maca_divina") return (
    <motion.div className={`absolute bottom-[18%] z-10 w-[30%] max-w-[138px] ${className}`} initial={{opacity:0,y:36}} animate={{opacity:1,y:[0,-5,0]}} transition={{opacity:{duration:0.55,delay},y:{duration:2.8,repeat:Infinity,ease:"easeInOut",delay}}}>
      <svg viewBox="0 0 120 150" className="w-full drop-shadow-xl" aria-label="Maça Divina">
        <ellipse cx="60" cy="82" rx="54" ry="60" fill="#fde047" opacity=".18" />
        <ellipse cx="60" cy="136" rx="34" ry="8" fill="#d4a017" opacity=".25" />
        <ellipse cx="60" cy="18" rx="28" ry="5" fill="none" stroke="#fde047" strokeWidth="5" />
        <path d="M59 30 Q53 18 61 9" stroke="#7c3f00" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M60 39 C29 24 11 52 20 85 C25 112 43 130 60 128 C77 130 95 112 100 85 C109 52 91 24 60 39Z" fill="#eab308" stroke="#a16207" strokeWidth="4" />
        <ellipse cx="45" cy="60" rx="8" ry="11" fill="#fff7ae" opacity=".45" />
      </svg>
    </motion.div>
  );


  return (
    <motion.div
      className={`absolute bottom-[18%] z-10 w-[30%] max-w-[138px] ${className}`}
      initial={{ opacity: 0, y: 36 }}
      animate={{ opacity: 1, y: [0, -5, 0] }}
      transition={{ opacity: { duration: 0.55, delay }, y: { duration: 2.8, repeat: Infinity, ease: "easeInOut", delay } }}
    >
      <div
        className="absolute bottom-1 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full blur-md"
        style={{ backgroundColor: def.primary, opacity: 0.28 }}
      />
      <svg viewBox="0 0 120 190" className="relative h-auto w-full overflow-visible drop-shadow-[0_10px_10px_rgba(0,0,0,0.45)]" aria-label={def.name}>
        <defs>
          <linearGradient id={`cloak-${playerClass}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={def.primary} />
            <stop offset="1" stopColor={def.secondary} />
          </linearGradient>
        </defs>
        <path d="M39 184 L44 116 L77 116 L84 184 Z" fill={`url(#cloak-${playerClass})`} stroke="#020617" strokeWidth="4" />
        <path d="M45 119 Q60 107 76 119 L82 166 Q61 177 41 166 Z" fill={def.primary} opacity="0.9" />
        <circle cx="60" cy="74" r="25" fill={def.skin} stroke="#020617" strokeWidth="4" />
        <path d="M36 72 Q38 39 60 40 Q84 40 86 72 Q74 60 60 60 Q46 61 36 72Z" fill={def.hair} stroke="#020617" strokeWidth="4" />
        <circle cx="51" cy="76" r="2.5" fill="#020617" />
        <circle cx="69" cy="76" r="2.5" fill="#020617" />
        <path d="M53 88 Q60 93 67 88" fill="none" stroke="#7f1d1d" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M43 122 L27 153 M77 122 L92 153" stroke="#020617" strokeWidth="9" strokeLinecap="round" />
        <path d="M49 183 L42 189 M72 183 L79 189" stroke="#020617" strokeWidth="8" strokeLinecap="round" />
        {playerClass === "guerreiro" && (
          <path d="M86 145 L111 99 M103 99 L115 107 M104 96 L96 92" stroke="#dbeafe" strokeWidth="5" strokeLinecap="round" />
        )}
        {playerClass === "mago" && (
          <>
            <path d="M90 158 L92 78" stroke="#92400e" strokeWidth="5" strokeLinecap="round" />
            <circle cx="92" cy="71" r="11" fill="#fbbf24" stroke="#fef3c7" strokeWidth="3" opacity="0.95" />
          </>
        )}
        {playerClass === "arqueiro" && (
          <>
            <path d="M90 105 Q112 130 90 157 M91 105 L91 157" fill="none" stroke="#d6b08a" strokeWidth="4" />
            <path d="M90 131 L115 116" stroke="#fef3c7" strokeWidth="3" />
          </>
        )}
        {playerClass === "bardo" && (
          <path d="M88 121 Q110 113 108 145 Q98 154 87 145 Z" fill="#fbbf24" stroke="#451a03" strokeWidth="3" />
        )}
        {playerClass === "paladino" && (
          <>
            <circle cx="25" cy="143" r="18" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="3" />
            <path d="M25 132 V154 M14 143 H36" stroke="#f8fafc" strokeWidth="3" />
          </>
        )}
        {playerClass === "assassino" && (
          <path d="M88 139 L112 116 M93 145 L117 122" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
        )}
        {playerClass === "druida" && (
          <>
            <path d="M91 161 L102 76" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
            <path d="M101 91 Q115 77 111 67 Q98 71 96 86 Q84 78 83 90 Q92 97 101 91Z" fill="#4ade80" stroke="#14532d" strokeWidth="2" />
          </>
        )}
        {playerClass === "advogado" && (
          <>
            <rect x="84" y="116" width="28" height="36" rx="3" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="3" />
            <path d="M98 116 V152 M89 130 H107 M89 139 H107" stroke="#fbbf24" strokeWidth="2" />
          </>
        )}
        {playerClass === "tamagoshi" && (
          <>
            <ellipse cx="98" cy="134" rx="16" ry="20" fill="#f472b6" stroke="#fdf2f8" strokeWidth="3" />
            <rect x="89" y="123" width="18" height="14" rx="2" fill="#bbf7d0" stroke="#14532d" strokeWidth="1.5" />
            <circle cx="92" cy="146" r="2.2" fill="#fdf2f8" />
            <circle cx="98" cy="146" r="2.2" fill="#fdf2f8" />
            <circle cx="104" cy="146" r="2.2" fill="#fdf2f8" />
          </>
        )}
      </svg>
      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-slate-950/75 px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-white/75">
        {def.name}
      </div>
    </motion.div>
  );
}

function MobileIntroAnimation({ playerClass, onFinish }: {
  playerClass: PlayerClass;
  onFinish: () => void;
}) {
  const alternateClass = (Object.keys(CLASSES) as PlayerClass[]).find(key => key !== playerClass) ?? "mago";
  const guideClass = (Object.keys(CLASSES) as PlayerClass[]).find(key => key !== playerClass && key !== alternateClass) ?? "druida";
  const selectedName = CLASSES[playerClass].name;
  const alternateName = CLASSES[alternateClass].name;
  const [dialogueIndex, setDialogueIndex] = useState(0);
  const dialogues = [
    { speaker: "Mira, a guia", side: "npc", text: `${selectedName}, então foi você quem escolheu este caminho?` },
    { speaker: selectedName, side: "player", text: "Fui eu. O que existe além da floresta?" },
    { speaker: alternateName, side: "other", text: "As ruínas guardam respostas, mas o perigo já despertou." },
    { speaker: "Mira, a guia", side: "npc", text: `Escute ${alternateName}. Vocês dois precisarão confiar um no outro.` },
    { speaker: selectedName, side: "player", text: "Então vamos descobrir o que este mundo esconde." },
    { speaker: "Mira, a guia", side: "npc", text: "A jornada começa agora. Que sua lenda seja digna." },
  ];
  const current = dialogues[dialogueIndex]!;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDialogueIndex(index => {
        if (index >= dialogues.length - 1) {
          window.clearInterval(timer);
          onFinish();
          return index;
        }
        return index + 1;
      });
    }, 2700);
    return () => window.clearInterval(timer);
  }, [onFinish, dialogues.length]);

  const advanceDialogue = () => {
    if (dialogueIndex >= dialogues.length - 1) {
      onFinish();
      return;
    }
    setDialogueIndex(index => index + 1);
  };

  return (
    <AnimatePresence>
      <motion.div
        key="mobile-intro-animation"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] overflow-hidden bg-[#07111d] text-white"
        role="dialog"
        aria-modal="true"
        aria-label="Introdução 2D de Uma Aventura Onde o Sol Não Alcança"
        onClick={advanceDialogue}
      >
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="mobile-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#071525" />
              <stop offset="0.55" stopColor="#12344a" />
              <stop offset="1" stopColor="#06131d" />
            </linearGradient>
            <linearGradient id="mobile-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#173e42" />
              <stop offset="1" stopColor="#030914" />
            </linearGradient>
            <radialGradient id="mobile-moon">
              <stop stopColor="#d9fbff" stopOpacity="0.9" />
              <stop offset="1" stopColor="#8de8ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="390" height="844" fill="url(#mobile-sky)" />
          <circle cx="300" cy="155" r="115" fill="url(#mobile-moon)" opacity="0.55" />
          <circle cx="300" cy="155" r="36" fill="#d9fbff" opacity="0.86" />
          <path d="M0 465 L68 342 L126 428 L202 300 L283 427 L349 335 L430 468 V625 H0Z" fill="#102e46" opacity="0.95" />
          <path d="M0 535 L83 406 L157 500 L230 390 L321 503 L410 406 V700 H0Z" fill="#0a2032" />
          <path d="M0 614 Q120 559 205 590 Q286 557 390 610 V844 H0Z" fill="url(#mobile-ground)" />
          <path d="M195 588 Q205 694 190 844 H280 Q246 692 210 588Z" fill="#1f5960" opacity="0.27" />
          <path d="M0 675 Q100 630 195 675 T390 672" fill="none" stroke="#62d8c6" strokeOpacity="0.18" strokeWidth="2" />
          {[45, 85, 132, 252, 338].map((x, index) => (
            <path key={x} d={`M${x} 645 L${x - 18} ${570 - index * 7} M${x} 610 L${x + 21} ${548 - index * 5}`} stroke="#06161e" strokeWidth="11" strokeLinecap="round" />
          ))}
        </svg>

        {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
          <motion.span
            key={index}
            className="absolute h-1 w-1 rounded-full bg-cyan-200"
            style={{ left: `${12 + ((index * 31) % 78)}%`, top: `${18 + ((index * 17) % 48)}%` }}
            animate={{ y: [0, -12, 0], opacity: [0.2, 0.8, 0.2] }}
            transition={{ duration: 2.4 + index * 0.2, repeat: Infinity, delay: index * 0.18 }}
          />
        ))}

        <div className="absolute left-0 right-0 top-[7%] flex justify-center">
          <div className="rounded-full border border-cyan-200/20 bg-slate-950/30 px-3 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.28em] text-cyan-100/70">
            A lenda começa aqui
          </div>
        </div>

        <MobileCharacter playerClass={alternateClass} className="left-[1%] scale-[0.82] origin-bottom-left" delay={0.25} />
        <MobileCharacter playerClass={playerClass} className="left-[34%] z-20 scale-[1.12] origin-bottom-center" delay={0.05} />
        <MobileCharacter playerClass={guideClass} className="right-[1%] scale-[0.82] origin-bottom-right" delay={0.45} />

        <div className="absolute left-4 right-4 top-[20%] z-30">
          <AnimatePresence mode="wait">
            <motion.div
              key={dialogueIndex}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className={`max-w-[88%] rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md ${
                current.side === "player"
                  ? "ml-auto border-cyan-300/35 bg-cyan-950/80"
                  : current.side === "other"
                    ? "mx-auto border-emerald-300/30 bg-emerald-950/75"
                    : "mr-auto border-violet-300/30 bg-violet-950/80"
              }`}
            >
              <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-200/80">
                {current.speaker}
              </div>
              <p className="text-xs leading-relaxed text-white/90">{current.text}</p>
              <div className="mt-2 flex gap-1">
                {dialogues.map((_, index) => (
                  <span key={index} className={`h-1 rounded-full transition-all ${index === dialogueIndex ? "w-5 bg-cyan-300" : "w-1 bg-white/25"}`} />
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute bottom-[5%] left-0 right-0 z-30 flex justify-center">
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); advanceDialogue(); }}
            className="rounded-full border border-white/20 bg-black/35 px-4 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.22em] text-white/65 backdrop-blur-md"
          >
            {dialogueIndex === dialogues.length - 1 ? "começar jornada" : "tocar para continuar"}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function IntroCutscene({ open, onFinish, isComputer, playerClass }: {
  open: boolean;
  onFinish: () => void;
  isComputer: boolean;
  playerClass: PlayerClass;
}) {
  if (!open) return null;

  if (isComputer) {
    return (
      <AnimatePresence>
        <motion.div
          key="intro-video-cutscene"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-0 z-[100] overflow-hidden bg-black"
          role="dialog"
          aria-modal="true"
          aria-label="Vídeo de introdução de Uma Aventura Onde o Sol Não Alcança"
        >
          <video
            autoPlay
            muted
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
            src="/intro-computer.mp4"
            onEnded={onFinish}
            onError={onFinish}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  return <MobileIntroAnimation playerClass={playerClass} onFinish={onFinish} />;
}

function SukunaDomainCutscene({ onFinish }: { onFinish: () => void }) {
  const [cinematicPhase, setCinematicPhase] = useState(0);
  const particles = Array.from({ length: 36 }, (_, index) => ({
    left: `${8 + ((index * 37) % 84)}%`,
    top: `${10 + ((index * 23) % 72)}%`,
    delay: index * 0.07,
    size: 2 + (index % 3),
  }));

  useEffect(() => {
    // Original synthesized sound effect for the Zone of Control cutscene.
    const audio = new Audio("/zona-controle.wav");
    audio.volume = 0.72;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Browsers may block playback; the visual cutscene still runs normally.
    });
    const phaseTimers = [
      window.setTimeout(() => setCinematicPhase(1), 650),
      window.setTimeout(() => setCinematicPhase(2), 1850),
      window.setTimeout(() => setCinematicPhase(3), 3450),
      window.setTimeout(() => setCinematicPhase(4), 5050),
    ];
    const timer = window.setTimeout(onFinish, 6800);
    return () => {
      phaseTimers.forEach((phaseTimer) => window.clearTimeout(phaseTimer));
      window.clearTimeout(timer);
      audio.pause();
      audio.currentTime = 0;
    };
  }, []);

  return (
    <AnimatePresence>
      <motion.div
        key="sukuna-domain-cutscene"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-[160] overflow-hidden bg-[#050006] text-white"
        role="dialog"
        aria-modal="true"
        aria-label="Animação cinematográfica da Zona de Controle"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(153,27,27,0.34),transparent_24%),radial-gradient(circle_at_50%_100%,rgba(76,5,25,0.6),transparent_55%),#050006]" />
        {/* CSS fallback cinematic motion, independent of Framer Motion state */}
        <style>{`
          @keyframes zc-camera-pulse { 0%,100% { transform: scale(1); opacity:.72 } 35% { transform: scale(1.16); opacity:1 } 70% { transform:scale(1.04); opacity:.88 } }
          @keyframes zc-ring-expand { 0% { transform:scale(.12); opacity:0 } 12% { opacity:.9 } 80% { opacity:.25 } 100% { transform:scale(6.4); opacity:0 } }
          @keyframes zc-flash { 0%,100% { opacity:0 } 8% { opacity:.75 } 16% { opacity:0 } 55% { opacity:.12 } 63% { opacity:0 } }
          @keyframes zc-title-in { 0%,18% { opacity:0; transform:translateY(18px) scale(.92); filter:blur(6px) } 32%,72% { opacity:1; transform:translateY(0) scale(1); filter:blur(0) } 100% { opacity:0; transform:translateY(-12px) scale(1.04); filter:blur(5px) }
          .zc-camera-fallback { animation: zc-camera-pulse 5.8s ease-in-out both; }
          .zc-ring-fallback { position:absolute; left:50%; top:50%; width:18vmin; height:18vmin; margin:-9vmin 0 0 -9vmin; border:3px solid rgba(255,210,220,.78); border-radius:50%; box-shadow:0 0 24px rgba(251,113,133,.55),inset 0 0 18px rgba(251,113,133,.24); animation:zc-ring-expand 2.6s ease-out both; pointer-events:none; z-index:4 }
          .zc-flash-fallback { position:absolute; inset:0; background:#fff1f4; pointer-events:none; z-index:8; animation:zc-flash 5.2s ease-out both }
          .zc-title-fallback { position:absolute; inset-inline:0; top:44%; z-index:9; text-align:center; color:#fff1f4; font:900 clamp(1rem,4vw,2.5rem) monospace; letter-spacing:.28em; text-shadow:0 0 24px rgba(251,113,133,.95); animation:zc-title-in 5.7s ease-out both; pointer-events:none }
        `}</style>
        <div className="zc-camera-fallback absolute inset-0 pointer-events-none" />
        <div className="zc-ring-fallback" style={{ animationDelay: "1.2s" }} />
        <div className="zc-ring-fallback" style={{ animationDelay: "2.15s", borderColor: "rgba(251,113,133,.5)" }} />
        <div className="zc-flash-fallback" />
        <div className="zc-title-fallback">ZONA DE CONTROLE</div>

        <motion.div
          className="absolute inset-[7%] rounded-[45%] border border-rose-300/20"
          style={{ perspective: "900px", transformStyle: "preserve-3d" }}
          initial={{ rotateX: 58, rotateZ: -8, scale: 0.7, opacity: 0 }}
          animate={{ rotateX: [58, 12, 0], rotateZ: [-8, 2, 0], scale: [0.7, 1.12, 1], opacity: [0, 0.9, 0.7] }}
          transition={{ duration: 3.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="absolute inset-0 rounded-[45%] border border-red-500/30 shadow-[0_0_80px_rgba(220,38,38,0.24),inset_0_0_80px_rgba(127,29,29,0.25)]" />
          <div className="absolute inset-[9%] rounded-[45%] border border-fuchsia-300/15" />
          <div className="absolute inset-[18%] rounded-[45%] border border-red-300/10" />
        </motion.div>

        <motion.div
          className="absolute inset-0 z-[1] pointer-events-none bg-rose-100"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.55, 0, 0.18, 0] }}
          transition={{ duration: 4.8, times: [0, 0.08, 0.16, 0.34, 1], ease: "easeOut" }}
        />

        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="domain-moon">
              <stop offset="0" stopColor="#fecdd3" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#fb7185" stopOpacity="0.55" />
              <stop offset="1" stopColor="#881337" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="domain-sky" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#020204" />
              <stop offset="0.56" stopColor="#18040d" />
              <stop offset="1" stopColor="#050006" />
            </linearGradient>
            <filter id="domain-glow">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          <rect width="1200" height="900" fill="url(#domain-sky)" />
          <circle cx="600" cy="310" r="260" fill="url(#domain-moon)" />
          <circle cx="600" cy="310" r="112" fill="#fecdd3" opacity="0.18" filter="url(#domain-glow)" />

          <motion.g
            initial={{ opacity: 0, rotate: -14, scale: 0.7 }}
            animate={{ opacity: [0, 0.95, 0.5], rotate: [-14, 4, 0], scale: [0.7, 1.08, 1] }}
            transition={{ duration: 2.6, ease: "easeOut" }}
            style={{ transformOrigin: "600px 310px" }}
          >
            <ellipse cx="600" cy="310" rx="310" ry="92" fill="none" stroke="#fb7185" strokeOpacity="0.6" strokeWidth="2" />
            <ellipse cx="600" cy="310" rx="225" ry="66" fill="none" stroke="#fda4af" strokeOpacity="0.42" strokeWidth="2" />
            {Array.from({ length: 12 }, (_, index) => (
              <line
                key={index}
                x1="600"
                y1="310"
                x2={600 + Math.cos((index * Math.PI) / 6) * 310}
                y2={310 + Math.sin((index * Math.PI) / 6) * 92}
                stroke="#fb7185"
                strokeOpacity="0.3"
                strokeWidth="1"
              />
            ))}
          </motion.g>

          <motion.g
            initial={{ y: 90, opacity: 0, scale: 0.88 }}
            animate={{ y: [90, -3, 0], opacity: [0, 1, 1], scale: [0.88, 1.04, 1] }}
            transition={{ duration: 2.2, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: "600px 650px" }}
          >
            {/* Original cursed-king silhouette, intentionally not a copy of an anime character. */}
            <path d="M528 730 L548 515 Q600 475 652 515 L672 730Z" fill="#09090b" stroke="#fb7185" strokeOpacity="0.35" strokeWidth="3" />
            <path d="M548 535 Q600 575 652 535 L644 710 Q600 735 556 710Z" fill="#1f0710" />
            <circle cx="600" cy="430" r="72" fill="#09090b" stroke="#fda4af" strokeOpacity="0.5" strokeWidth="3" />
            <path d="M548 412 Q558 346 600 350 Q642 346 652 412 Q625 388 600 393 Q575 388 548 412Z" fill="#0a0a0a" />
            <path d="M574 432 L590 438 M626 432 L610 438 M584 470 Q600 480 616 470" fill="none" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" />
            <path d="M570 400 L558 462 M630 400 L642 462 M600 374 V490" fill="none" stroke="#ef4444" strokeOpacity="0.8" strokeWidth="2" />
            <path d="M552 566 L470 654 M648 566 L730 654 M558 590 L490 710 M642 590 L710 710" fill="none" stroke="#09090b" strokeWidth="22" strokeLinecap="round" />
            <path d="M552 566 L470 654 M648 566 L730 654" fill="none" stroke="#fb7185" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
          </motion.g>

          <motion.g
            initial={{ opacity: 0, pathLength: 0 }}
            animate={{ opacity: [0, 1, 0.5], pathLength: [0, 1, 1] }}
            transition={{ duration: 2.5, delay: 0.85 }}
            fill="none"
            stroke="#fda4af"
            strokeWidth="4"
            strokeLinecap="round"
          >
            <path d="M110 760 L420 500 L515 448" />
            <path d="M1090 760 L780 500 L685 448" />
            <path d="M210 210 L455 400" />
            <path d="M990 210 L745 400" />
          </motion.g>

          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.2, 1] }}
            transition={{ duration: 1.1, delay: 2.45 }}
            stroke="#fecdd3"
            strokeWidth="5"
            strokeLinecap="round"
          >
            <path d="M170 180 L410 720" />
            <path d="M1030 180 L790 720" />
            <path d="M70 520 L1130 520" strokeOpacity="0.2" />
          </motion.g>
        </svg>

        {particles.map((particle, index) => (
          <motion.span
            key={index}
            className="absolute rounded-full bg-rose-200 shadow-[0_0_10px_rgba(251,113,133,0.9)]"
            style={{ left: particle.left, top: particle.top, width: particle.size, height: particle.size }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0], y: [12, -30 - (index % 4) * 12, -65] }}
            transition={{ duration: 2.2, delay: particle.delay, repeat: 1, ease: "easeOut" }}
          />
        ))}

        <motion.div
          className="absolute inset-x-0 top-[10%] text-center font-mono font-black uppercase tracking-[0.38em] text-rose-200"
          initial={{ opacity: 0, y: -18, letterSpacing: "0.8em" }}
          animate={{ opacity: [0, 1, 1, 0], y: [-18, 0, 0, -8], letterSpacing: ["0.8em", "0.38em", "0.38em", "0.5em"] }}
          transition={{ duration: 3.6, times: [0, 0.22, 0.78, 1] }}
        >
          ZONA DE CONTROLE
        </motion.div>

        <motion.div
          className="absolute inset-x-0 bottom-[12%] text-center"
          initial={{ opacity: 0, scale: 1.35, filter: "blur(12px)" }}
          animate={{ opacity: [0, 1, 1, 0], scale: [1.35, 1, 1, 0.96], filter: ["blur(12px)", "blur(0px)", "blur(0px)", "blur(8px)"] }}
          transition={{ duration: 3.6, times: [0, 0.28, 0.78, 1] }}
        >
          <p className="font-mono text-[clamp(1.3rem,5vw,3.8rem)] font-black tracking-[0.22em] text-white drop-shadow-[0_0_18px_rgba(251,113,133,0.8)]">
            ZONA DE CONTROLE
          </p>
          <p className="mt-3 font-mono text-[10px] font-bold tracking-[0.45em] text-rose-300">
            SUKUNA · ATAQUE DE ÁREA
          </p>
        </motion.div>
        {/* Original expanding shockwave rings, camera flashes and timed title cards. */}
        <motion.div className="absolute left-1/2 top-1/2 z-[3] h-[20vmin] w-[20vmin] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-rose-200/70"
          initial={{ opacity: 0, scale: .15 }} animate={{ opacity: [0, .9, 0], scale: [0.15, 3.8, 6.2] }}
          transition={{ duration: 2.1, delay: 2.5, ease: "easeOut" }} />
        <motion.div className="absolute left-1/2 top-1/2 z-[3] h-[12vmin] w-[12vmin] -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-300/60"
          initial={{ opacity: 0, scale: .2 }} animate={{ opacity: [0, .75, 0], scale: [0.2, 2.8, 4.6] }}
          transition={{ duration: 1.7, delay: 3.05, ease: "easeOut" }} />
        <motion.div className="absolute inset-x-0 top-[42%] z-[7] text-center font-mono text-[clamp(1rem,4vw,2.4rem)] font-bold tracking-[.35em] text-white drop-shadow-[0_0_22px_rgba(251,113,133,.9)]"
          initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
          animate={{ opacity: cinematicPhase === 1 ? 1 : cinematicPhase === 2 ? [1, 0] : 0, y: cinematicPhase === 1 ? 0 : -10, filter: cinematicPhase === 1 ? "blur(0px)" : "blur(5px)" }}
          transition={{ duration: .55 }}>
          {cinematicPhase === 1 ? "A ENERGIA SE CONCENTRA" : ""}
        </motion.div>
        <motion.div className="absolute inset-x-0 top-[42%] z-[7] text-center font-mono text-[clamp(1rem,4vw,2.4rem)] font-bold tracking-[.35em] text-rose-100 drop-shadow-[0_0_22px_rgba(251,113,133,.9)]"
          initial={{ opacity: 0, scale: .85 }} animate={{ opacity: cinematicPhase === 2 ? [0, 1, 0] : 0, scale: cinematicPhase === 2 ? [0.85, 1, 1.08] : .9 }}
          transition={{ duration: 1.2 }}>
          ZONA DE CONTROLE
        </motion.div>



      </motion.div>
    </AnimatePresence>
  );
}

// ── Efeitos do Painel Admin (buffs / debuffs temporários, duração em segundos) ──
type EffectId = "forca" | "resistencia" | "regeneracao" | "velocidade" | "veneno" | "fraqueza" | "fragilidade" | "lentidao";
type ActiveEffect = { id: EffectId; remaining: number };
const EFFECT_DEFS: Record<EffectId, { label: string; emoji: string; kind: "buff" | "debuff"; desc: string }> = {
  forca: { label: "Força", emoji: "💪", kind: "buff", desc: "Dano causado ×1,5" },
  resistencia: { label: "Resistência", emoji: "🛡️", kind: "buff", desc: "+50 de defesa" },
  regeneracao: { label: "Regeneração", emoji: "💚", kind: "buff", desc: "+3 de vida por segundo" },
  velocidade: { label: "Velocidade", emoji: "💨", kind: "buff", desc: "Movimento ×1,5" },
  veneno: { label: "Veneno", emoji: "☠️", kind: "debuff", desc: "-2 de vida por segundo (não mata)" },
  fraqueza: { label: "Fraqueza", emoji: "🥀", kind: "debuff", desc: "Dano causado ×0,5" },
  fragilidade: { label: "Fragilidade", emoji: "💔", kind: "debuff", desc: "Defesa pela metade" },
  lentidao: { label: "Lentidão", emoji: "🐌", kind: "debuff", desc: "Movimento ×0,5" },
};
const ADMIN_MAX_LEVEL = 999;
const ADMIN_STAT_MAX = 999999;

export default function Home() {
  const { toast } = useToast();
  const { signOut } = useClerk();
  const [saved] = useState<SaveData | null>(() => loadSave());
  const initialCharInventory = saved?.playerName ? loadCharInv(saved.playerName) : null;

  // Game State
  const [lvl, setLvl] = useState(saved?.lvl ?? 1);
  const [xp, setXp] = useState(saved?.xp ?? 75);
  const [xpNext, setXpNext] = useState(saved?.xpNext ?? 100);
  const [hp, setHp] = useState(saved?.hp ?? 85);
  const [hpMax, setHpMax] = useState(saved?.hpMax ?? 100);
  const [coins, setCoins] = useState(saved?.coins ?? 1461);
  const ADMIN_STARTING_COINS = 1_000_000;
  const OWNER_ACHIEVEMENT_COINS = 1_000_000_000;
  const [distance, setDistance] = useState(saved?.distance ?? 728);
  const [weapon, setWeapon] = useState(saved?.weapon ?? "Punhos");
  const [bonusDamage, setBonusDamage] = useState(saved?.bonusDamage ?? 0);
  const [defense, setDefense] = useState(saved?.defense ?? 0);
  const [speed, setSpeed] = useState(saved?.speed ?? 100);
  const [effects, setEffects] = useState<ActiveEffect[]>([]);
  const effectsRef = useRef<ActiveEffect[]>([]);
  effectsRef.current = effects;
  const hpMaxRef = useRef(hpMax);
  hpMaxRef.current = hpMax;
  const effHas = (id: EffectId) => effects.some(e => e.id === id);
  // Multiplicador final de movimento (velocidade base × buffs/debuffs). 100% sem efeitos = ×1.
  const speedMultRef = useRef(1);
  speedMultRef.current = (speed / 100) * (effHas("velocidade") ? 1.5 : 1) * (effHas("lentidao") ? 0.5 : 1);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cur = effectsRef.current;
      if (!cur.length) return;
      if (cur.some(e => e.id === "regeneracao")) setHp(h => (h > 0 ? Math.min(hpMaxRef.current, h + 3) : h));
      if (cur.some(e => e.id === "veneno")) setHp(h => (h > 1 ? Math.max(1, h - 2) : h));
      setEffects(prev => prev.map(e => ({ ...e, remaining: e.remaining - 1 })).filter(e => e.remaining > 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [climate, setClimate] = useState<Climate>(saved?.climate ?? "Dia");
  const [hasAmulet, setHasAmulet] = useState(initialCharInventory?.hasAmulet ?? saved?.hasAmulet ?? false);

  // Energy / fatigue
  const [energia, setEnergia] = useState(saved?.energia ?? 80);
  const [energiaMax] = useState(100);

  // Player identity
  const [playerName, setPlayerName] = useState(saved?.playerName ?? "");
  // Ao recarregar com um save, o cargo volta pelo nome salvo (antes ficava falso e o painel sumia).
  const savedNameNorm = (saved?.playerName ?? "").trim().toLocaleLowerCase("pt-BR");
  const [isAdmin, setIsAdmin] = useState(
    ["gabriel", "guilherme", "benjamim", "samuel", "leonardo", "rauan", "david", "sukuna", "esther"].includes(savedNameNorm),
  );
  const [isOwner, setIsOwner] = useState(savedNameNorm === "gabriel");

  // Administradores voltam ao saldo inicial quando gastam todo o dinheiro.
  useEffect(() => {
    if (isAdmin && !isOwner && coins <= 0) {
      setCoins(ADMIN_STARTING_COINS);
      addLog("Saldo administrativo restaurado para $1.000.000.", "gain");
      toast({ title: "Saldo restaurado", description: "Seu dinheiro de administrador voltou para $1.000.000." });
    }
  }, [coins, isAdmin, isOwner]);
  const [difficulty, setDifficulty] = useState<Difficulty>(saved?.difficulty ?? "normal");
  const [deviceType, setDeviceType] = useState<DeviceType>(saved?.deviceType ?? "celular");
  const [mapTheme, setMapTheme] = useState<MapTheme>(saved?.mapTheme ?? "floresta");
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(saved?.graphicsQuality ?? "auto");
  const [nameInputValue, setNameInputValue] = useState("");
  const [diffPending, setDiffPending] = useState<Difficulty>("normal");
  const [devicePending, setDevicePending] = useState<DeviceType>("celular");
  const [mapThemePending, setMapThemePending] = useState<MapTheme>("floresta");
  const [qualityPending, setQualityPending] = useState<GraphicsQuality>(saved?.graphicsQuality ?? "auto");
  const [isLandscape, setIsLandscape] = useState(
    () => typeof window !== "undefined" && window.innerWidth > window.innerHeight,
  );
  const [isImmersive, setIsImmersive] = useState(() => {
    if (typeof window === "undefined") return false;
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone;
    return Boolean(
      document.fullscreenElement ||
      standalone ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches,
    );
  });
  // FLUIDEZ: o vetor do joystick é um objeto mutável e estável (não é estado do React).
  // Antes, cada toque no joystick refazia a tela inteira do jogo (milhares de linhas).
  const moveVector = useRef<JoystickVector>({ x: 0, y: 0 }).current;
  const setMoveVector = (v: JoystickVector) => {
    moveVector.x = v.x * speedMultRef.current;
    moveVector.y = v.y * speedMultRef.current;
  };
  const mobileMoveRef = useRef(moveVector);
  const pressedKeysRef = useRef(new Set<string>());
  const [isCrouching, setIsCrouching] = useState(false);
  const [jumpSignal, setJumpSignal] = useState(0);
  mobileMoveRef.current = moveVector;
  const movementTickRef = useRef<() => void>(() => {});
  const [showMeteorPrompt, setShowMeteorPrompt] = useState(false);
  const [introSeen, setIntroSeen] = useState(saved?.introSeen ?? false);
  const [showIntroCutscene, setShowIntroCutscene] = useState(Boolean(saved?.playerName && saved?.playerClass && !saved?.introSeen));
  const [showSukunaCutscene, setShowSukunaCutscene] = useState(false);
  // Advogado do Capeta: dano acumulado no Livro da Justiça (zera a cada batalha nova)
  const justicePoolRef = useRef(0);
  const [justicePool, setJusticePoolState] = useState(0);
  const setPool = (v: number) => { justicePoolRef.current = v; setJusticePoolState(v); };
  // Tamagoshi: a Evolução só pode ser usada 1 vez e é permanente (fica no save)
  const [tamaEvolved, setTamaEvolvedState] = useState(saved?.tamaEvolved === true);
  const tamaEvolvedRef = useRef(saved?.tamaEvolved === true);
  const setTamaEvolved = (v: boolean) => { tamaEvolvedRef.current = v; setTamaEvolvedState(v); };
  const [isSetupOpen, setIsSetupOpen] = useState(!saved?.playerName);
  const [gameOverCause, setGameOverCause] = useState<GameOverCause>("batalha");

  // Character class
  const [playerClass, setPlayerClass] = useState<PlayerClass | null>(saved?.playerClass ?? null);
  const [isClassSelectionOpen, setIsClassSelectionOpen] = useState(!saved?.playerName ? false : !saved?.playerClass);

  // Inventory — consumíveis
  const [invPocao, setInvPocao] = useState(initialCharInventory?.invPocao ?? saved?.invPocao ?? 0);
  const [invPocaoMaior, setInvPocaoMaior] = useState(initialCharInventory?.invPocaoMaior ?? saved?.invPocaoMaior ?? 0);
  const [invElixir, setInvElixir] = useState(initialCharInventory?.invElixir ?? saved?.invElixir ?? 0);
  const [invBomba, setInvBomba] = useState(initialCharInventory?.invBomba ?? saved?.invBomba ?? 0);
  const [invPocaoEnergia, setInvPocaoEnergia] = useState(initialCharInventory?.invPocaoEnergia ?? saved?.invPocaoEnergia ?? 0);
  const [invPedraAmolar, setInvPedraAmolar] = useState(initialCharInventory?.invPedraAmolar ?? saved?.invPedraAmolar ?? 0);
  // Inventory — equipamentos não-consumíveis
  const [hasBoots, setHasBoots] = useState(initialCharInventory?.hasBoots ?? saved?.hasBoots ?? false);
  const [hasRing, setHasRing] = useState(initialCharInventory?.hasRing ?? saved?.hasRing ?? false);
  const [hasHelmet, setHasHelmet] = useState(initialCharInventory?.hasHelmet ?? saved?.hasHelmet ?? false);
  const [hasCape, setHasCape] = useState(initialCharInventory?.hasCape ?? saved?.hasCape ?? false);

  // Skill cooldown (battles remaining)
  const [skillCooldown, setSkillCooldown] = useState(saved?.skillCooldown ?? 0);

  // Achievements
  const [achStats, setAchStats] = useState<AchievementStats>(saved?.achievementStats ?? DEFAULT_STATS);

  // Daily missions
  const [dailyMissions, setDailyMissions] = useState<DailyMission[]>(() => {
    const today = getTodayStr();
    if (saved?.dailyDate === today && saved?.dailyMissions?.length === 3) return saved.dailyMissions;
    return genDailyMissions(today);
  });
  const [isDailyOpen, setIsDailyOpen] = useState(false);
  const [ownedPets, setOwnedPets] = useState<PetId[]>(() => (saved?.ownedPets ?? []).filter((id): id is PetId => PETS.some(p => p.id === id)));
  const [activePet, setActivePet] = useState<PetId | null>(() => saved?.activePet && PETS.some(p => p.id === saved.activePet) ? saved.activePet : null);
  const [isPetsOpen, setIsPetsOpen] = useState(false);
  // Mini Gabriel: +50 de velocidade (pontos percentuais) junto com os outros atributos.
  if (activePet === "mini_gabriel") speedMultRef.current += 0.5;
  const [petKillProgress, setPetKillProgress] = useState(saved?.petQuestDate === getTodayStr() ? (saved?.petKillProgress ?? 0) : 0);
  const [petSpendProgress, setPetSpendProgress] = useState(saved?.petQuestDate === getTodayStr() ? (saved?.petSpendProgress ?? 0) : 0);
  const previousCoinsRef = useRef(saved?.coins ?? 1461);
  const petQuestDateRef = useRef(getTodayStr());
  const petRoll = () => {
    const available = PETS.filter(p => !ownedPets.includes(p.id));
    if (!available.length) { toast({ title: "Coleção completa!", description: "Você já possui todos os pets." }); return; }
    const total = available.reduce((sum, pet) => sum + pet.chance, 0);
    let roll = Math.random() * total;
    const won = available.find(pet => (roll -= pet.chance) < 0) ?? available[available.length - 1];
    setOwnedPets(prev => [...prev, won.id]);
    setActivePet(won.id);
    addLog(`PET ENCONTRADO: ${won.name}!`, "levelup");
    toast({ title: `${won.emoji} ${won.name}!`, description: won.description });
  };
  useEffect(() => {
    if (petQuestDateRef.current !== getTodayStr()) {
      petQuestDateRef.current = getTodayStr();
      setPetKillProgress(0); setPetSpendProgress(0);
    }
  }, [dailyMissions]);
  useEffect(() => {
    const previous = previousCoinsRef.current;
    if (coins < previous && petQuestDateRef.current === getTodayStr()) {
      setPetSpendProgress(progress => {
        const next = Math.min(10000, progress + previous - coins);
        if (progress < 10000 && next >= 10000) setTimeout(() => petRoll(), 0);
        return next;
      });
    }
    previousCoinsRef.current = coins;
  }, [coins]);
  const [lastStreakDate, setLastStreakDate] = useState(saved?.lastStreakDate ?? "");
  const [lastStreakDificilDate, setLastStreakDificilDate] = useState(saved?.lastStreakDificilDate ?? "");
  const [unlockedAch, setUnlockedAch] = useState<string[]>(saved?.unlockedAchievements ?? []);
  const unlockedRef = useRef<Set<string>>(new Set(saved?.unlockedAchievements ?? []));
  const [isAchOpen, setIsAchOpen] = useState(false);

  // PvP state
  const [isPvpOpen, setIsPvpOpen] = useState(false);
  const [isCoopOpen, setIsCoopOpen] = useState(false);
  const pvpWsRef = useRef<WebSocket | null>(null);
  const [pvpStatus, setPvpStatus] = useState<"idle" | "connecting" | "waiting" | "battle" | "ended">("idle");
  const [pvpOnline, setPvpOnline] = useState(0);
  const [pvpOpponent, setPvpOpponent] = useState<{ name: string; playerClass: PlayerClass; hpMax: number } | null>(null);
  const [pvpMyHp, setPvpMyHp] = useState(0);
  const [pvpMyHpMax, setPvpMyHpMax] = useState(0);
  const [pvpOppHp, setPvpOppHp] = useState(0);
  const [pvpYourTurn, setPvpYourTurn] = useState(false);
  const [pvpWon, setPvpWon] = useState(false);
  const [pvpLogs, setPvpLogs] = useState<string[]>([]);
  const pvpLogsEndRef = useRef<HTMLDivElement>(null);

  // Save indicator
  const [savedFlash, setSavedFlash] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logIdCounter = useRef(0);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Animation states
  const [charPos, setCharPos] = useState(50); // pixels from left
  const [isGameOver, setIsGameOver] = useState(false);
  const [isMarketOpen, setIsMarketOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [isLimitedAdminPanelOpen, setIsLimitedAdminPanelOpen] = useState(false);
  const [isBanPanelOpen, setIsBanPanelOpen] = useState(false);
  const [adminCoinInput, setAdminCoinInput] = useState("");
  const [adminTarget, setAdminTarget] = useState("self");
  const [adminTab, setAdminTab] = useState<"stats" | "itens" | "efeitos" | "moedas" | "pets">("stats");
  type NameBan = { name: string; normalized: string; expiresAt: number | null; reason: string; createdAt: number };
  const NAME_BANS_KEY = "rpg_name_bans_v1";
  const [banNameInput, setBanNameInput] = useState("");
  const [banDaysInput, setBanDaysInput] = useState("100");
  const [banReasonInput, setBanReasonInput] = useState("");
  const [nameBans, setNameBans] = useState<NameBan[]>(() => {
    try { const raw = localStorage.getItem(NAME_BANS_KEY); const list: NameBan[] = raw ? JSON.parse(raw) : []; return list.filter(b => !b.expiresAt || b.expiresAt > Date.now()); } catch { return []; }
  });
  const saveNameBans = (next: NameBan[]) => { setNameBans(next); try { localStorage.setItem(NAME_BANS_KEY, JSON.stringify(next)); } catch {} };
  const normalizeBanName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
  const applyNameBan = () => {
    if (!isOwner) return;
    const name = banNameInput.trim().replace(/\s+/g, " "); const normalized = normalizeBanName(name);
    if (!normalized) { toast({ title: "Informe o nome", description: "Digite o nome que deseja banir.", variant: "destructive" }); return; }
    const days = Number(banDaysInput); if (!Number.isFinite(days) || days < 0 || days > 36500) { toast({ title: "Duração inválida", description: "Use 0 para permanente ou um número de dias até 36500.", variant: "destructive" }); return; }
    const next = nameBans.filter(b => b.normalized !== normalized); next.unshift({ name, normalized, expiresAt: days === 0 ? null : Date.now() + days * 86400000, reason: banReasonInput.trim() || "Sem motivo informado", createdAt: Date.now() });
    saveNameBans(next); setBanNameInput(""); setBanReasonInput(""); toast({ title: "Nome banido", description: `${name} foi bloqueado${days === 0 ? " permanentemente" : ` por ${days} dias`}.` });
  };
  const removeNameBan = (normalized: string) => { if (!isOwner) return; saveNameBans(nameBans.filter(b => b.normalized !== normalized)); };
  const [adminInputs, setAdminInputs] = useState<Record<string, string>>({});
  const [adminQty, setAdminQty] = useState<Record<string, string>>({});
  const [adminEffDuration, setAdminEffDuration] = useState("30");
  const [showKeyGuide, setShowKeyGuide] = useState(false);
  const [isMobileActionMenuOpen, setIsMobileActionMenuOpen] = useState(false);

  // Battle state
  const [enemy, setEnemy] = useState<Enemy | null>(null);
  const [battlePhase, setBattlePhase] = useState<BattlePhase>("idle");
  const [playerShake, setPlayerShake] = useState(0);
  const [enemyShake, setEnemyShake] = useState(0);
  // Pet Anjo: regeneração contínua, independentemente do turno.
  useEffect(() => {
    if (!enemy || activePet !== "anjo") return;
    const timer = window.setInterval(() => setHp(current => Math.min(hpMax, current + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [enemy, activePet, hpMax]);
  const [floatingDamage, setFloatingDamage] = useState<{ id: number; target: "player" | "enemy"; value: number } | null>(null);
  const floatingIdRef = useRef(0);

  useEffect(() => {
    const updateOrientation = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
      const standalone = (navigator as Navigator & { standalone?: boolean }).standalone;
      setIsImmersive(Boolean(
        document.fullscreenElement ||
        standalone ||
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches,
      ));
    };
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);
    document.addEventListener("fullscreenchange", updateOrientation);
    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      document.removeEventListener("fullscreenchange", updateOrientation);
    };
  }, []);

  const requestLandscapeOrientation = async () => {
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches;
    if (!document.fullscreenElement && !standalone) {
      try {
        await document.documentElement.requestFullscreen?.({ navigationUI: "hide" });
      } catch {
        // Some browsers only allow landscape locking after the app is installed.
      }
    }
    if (typeof screen !== "undefined") {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (value: string) => Promise<void>;
      };
      try {
        await orientation.lock?.("landscape");
      } catch {
        // Keep the landscape prompt visible so the player can rotate manually.
      }
    }
    const immersive = Boolean(
      document.fullscreenElement ||
      standalone ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches,
    );
    setIsImmersive(immersive);
    setIsLandscape(window.innerWidth > window.innerHeight);
    if (!immersive) {
      toast({
        title: "Tela cheia não disponível",
        description: "Gire o celular manualmente ou instale o jogo pela opção do navegador.",
      });
    }
  };

  const leaveLandscapeFullscreen = async () => {
    if (typeof screen !== "undefined") {
      try {
        (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
      } catch {}
    }
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {}
    }
    setIsImmersive(false);
  };

  const addLog = (text: string, type: LogType = "default") => {
    // Mantém só as últimas 100 mensagens: a lista crescia sem limite (memória e DOM)
    setLogs(prev => [...prev.slice(-99), { id: logIdCounter.current++, text, type }]);
  };

  // Scroll to bottom of log
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const showFloatingDamage = (target: "player" | "enemy", value: number) => {
    const id = floatingIdRef.current++;
    setFloatingDamage({ id, target, value });
    setTimeout(() => {
      setFloatingDamage(prev => (prev && prev.id === id ? null : prev));
    }, 900);
  };

  // PvP logic
  const pvpSend = (data: object) => {
    if (pvpWsRef.current?.readyState === WebSocket.OPEN) {
      pvpWsRef.current.send(JSON.stringify(data));
    }
  };

  const connectPvp = () => {
    if (!playerClass || !playerName) return;
    if (pvpWsRef.current) {
      pvpWsRef.current.onclose = null;
      pvpWsRef.current.close();
      pvpWsRef.current = null;
    }
    setPvpOpponent(null);
    setPvpLogs([]);
    setPvpYourTurn(false);
    setPvpStatus("connecting");

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/api/pvp`);
    pvpWsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: "join",
        stats: { name: playerName, playerClass, lvl, bonusDamage, defense, hpMax },
      }));
    };

    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data as string) as Record<string, unknown>;
      if (msg["type"] === "online") setPvpOnline(msg["count"] as number);
      if (msg["type"] === "waiting") setPvpStatus("waiting");
      if (msg["type"] === "matched") {
        const opp = msg["opponent"] as { name: string; playerClass: PlayerClass; hpMax: number };
        const myMax = msg["myHpMax"] as number;
        setPvpOpponent(opp);
        setPvpMyHp(myMax);
        setPvpMyHpMax(myMax);
        setPvpOppHp(opp.hpMax);
        setPvpYourTurn(msg["yourTurn"] as boolean);
        setPvpStatus("battle");
        setPvpLogs(["Batalha iniciada! Boa sorte!"]);
      }
      if (msg["type"] === "battle_update") {
        setPvpMyHp(msg["myHp"] as number);
        setPvpOppHp(msg["opponentHp"] as number);
        setPvpYourTurn(msg["yourTurn"] as boolean);
        setPvpLogs(prev => [...prev, msg["log"] as string].slice(-30));
        setTimeout(() => pvpLogsEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
      if (msg["type"] === "battle_end") {
        const won = msg["won"] as boolean;
        setPvpMyHp(msg["myHp"] as number);
        setPvpOppHp(msg["opponentHp"] as number);
        setPvpWon(won);
        setPvpStatus("ended");
        setPvpLogs(prev => [...prev, msg["log"] as string].slice(-30));
        setTimeout(() => pvpLogsEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        setAchStats(prev => {
          const newStreak = won ? prev.pvpStreak + 1 : 0;
          const newMaxStreak = Math.max(prev.pvpMaxStreak, newStreak);
          const updated: AchievementStats = {
            ...prev,
            pvpBattles: prev.pvpBattles + 1,
            pvpWins: won ? prev.pvpWins + 1 : prev.pvpWins,
            pvpStreak: newStreak,
            pvpMaxStreak: newMaxStreak,
          };
          checkAchievements(updated, { unlockedCount: unlockedRef.current.size });
          return updated;
        });
        if (playerName && playerClass) {
          fetch("/api/rankings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ playerName, playerClass, won }),
          }).catch(() => {});
        }
      }
      if (msg["type"] === "opponent_left") {
        setPvpWon(true);
        setPvpStatus("ended");
        setPvpLogs(prev => [...prev, "Oponente desconectou — voce venceu!"].slice(-30));
        setAchStats(prev => {
          const newStreak = prev.pvpStreak + 1;
          const newMaxStreak = Math.max(prev.pvpMaxStreak, newStreak);
          const updated: AchievementStats = {
            ...prev,
            pvpBattles: prev.pvpBattles + 1,
            pvpWins: prev.pvpWins + 1,
            pvpStreak: newStreak,
            pvpMaxStreak: newMaxStreak,
          };
          checkAchievements(updated, { unlockedCount: unlockedRef.current.size });
          return updated;
        });
        if (playerName && playerClass) {
          fetch("/api/rankings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ playerName, playerClass, won: true }),
          }).catch(() => {});
        }
      }
    };

    ws.onclose = () => {
      pvpWsRef.current = null;
      setPvpStatus(prev => (prev === "ended" ? "ended" : "idle"));
    };

    ws.onerror = () => {
      pvpWsRef.current = null;
      setPvpStatus("idle");
    };
  };

  const disconnectPvp = () => {
    if (pvpWsRef.current) {
      pvpWsRef.current.onclose = null;
      pvpWsRef.current.close();
      pvpWsRef.current = null;
    }
    setPvpStatus("idle");
    setPvpOpponent(null);
    setPvpLogs([]);
    setPvpYourTurn(false);
  };

  const pvpAttack = () => {
    if (!pvpYourTurn) return;
    pvpSend({ type: "attack" });
    setPvpYourTurn(false);
  };

  // Level Up
  const verificarLvlUp = (ganhoXp: number, currentHp: number) => {
    let newXp = xp + ganhoXp;
    let newLvl = lvl;
    let newXpNext = xpNext;
    let newHpMax = hpMax;
    let newHp = currentHp;
    let leveledUp = false;

    while (newXp >= newXpNext) {
      newXp = 0;
      newLvl += 1;
      newXpNext = Math.floor(newXpNext * 1.5);
      newHpMax += 20;
      newHp = newHpMax;
      leveledUp = true;
    }

    setXp(newXp);
    if (leveledUp) {
      setLvl(newLvl);
      setXpNext(newXpNext);
      setHpMax(newHpMax);
      setHp(newHp);
      addLog(`LEVEL UP! Você agora é nível ${newLvl}!`, "levelup");
      checkAchievements(achStats, { lvlNow: newLvl });
    }
  };

  // Co-op: recompensa de uma onda vencida em dupla (XP, moedas, missões e conquistas)
  const handleCoopReward = (r: CoopReward) => {
    addLog(`CO-OP: ${r.enemyName} foi derrotado em dupla! +$${r.coins}`, "victory");
    setCoins(c => c + r.coins);
    const ns: AchievementStats = { ...achStats, enemiesDefeated: achStats.enemiesDefeated + 1 };
    setAchStats(ns);
    checkAchievements(ns, { coinsNow: coins + r.coins });
    updateMissionProgress("kill", 1);
    updateMissionProgress("earn", r.coins);
    verificarLvlUp(r.xp, hp);
  };

  // Co-op (mundo compartilhado): a conexão da sala vive aqui, então continua ligada
  // mesmo com a janela fechada — todos jogam no mesmo mapa.
  const adminCmdHandlerRef = useRef<(cmd: AdminCmd, from: string) => void>(() => {});
  const coop = useCoopRoom({
    stats: playerClass && playerName
      ? { name: playerName, playerClass, lvl, bonusDamage, defense, hpMax, evolved: playerClass === "tamagoshi" && tamaEvolved }
      : null,
    onReward: handleCoopReward,
    onAdminCmd: (cmd, from) => adminCmdHandlerRef.current(cmd, from),
  });
  const coopInRoomRef = useRef(false);
  coopInRoomRef.current = coop.inRoom;
  const coopBlockToast = () =>
    toast({ title: "👥 Você está em uma sala co-op", description: "As batalhas são por votação do dono da sala." });

  // Choose character class — sets stats and closes dialog
  const chooseClass = (cls: PlayerClass) => {
    const def = CLASSES[cls];
    setTamaEvolved(false);
    setPlayerClass(cls);
    setHpMax(def.hpMax);
    setHp(def.hpMax);
    setBonusDamage(def.bonusDamage);
    setDefense(def.defense);
    setWeapon(def.weapon);
    setEnergia(energiaMax);
    setIsClassSelectionOpen(false);
    setShowIntroCutscene(true);
    addLog(`Você escolheu ser ${def.name}!`, "levelup");
  };

  // Auto-save whenever relevant state changes (debounced & only after class chosen)
  useEffect(() => {
    if (!playerClass || !playerName) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const data: SaveData = {
        lvl, xp, xpNext, hp, hpMax, coins, distance, weapon, bonusDamage,
        defense, climate, hasAmulet, energia, playerClass,
        invPocao, invPocaoMaior, invElixir, invBomba, invPocaoEnergia, invPedraAmolar,
        hasBoots, hasRing, hasHelmet, hasCape, tamaEvolved, speed, skillCooldown,
        playerName, difficulty, deviceType, mapTheme, graphicsQuality,
        achievementStats: achStats, unlockedAchievements: unlockedAch,
        dailyMissions, dailyDate: getTodayStr(),
        ownedPets, activePet, petKillProgress, petSpendProgress, petQuestDate: getTodayStr(),
        lastStreakDate, lastStreakDificilDate,
        introSeen,
      };
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 1200);
      } catch {}
    }, 400);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [lvl, xp, xpNext, hp, hpMax, coins, distance, weapon, bonusDamage, defense, climate, hasAmulet, energia, playerClass, invPocao, invPocaoMaior, invElixir, invBomba, invPocaoEnergia, invPedraAmolar, hasBoots, hasRing, hasHelmet, hasCape, skillCooldown, playerName, difficulty, deviceType, mapTheme, graphicsQuality, achStats, unlockedAch, dailyMissions, lastStreakDate, lastStreakDificilDate, introSeen, ownedPets, activePet, petKillProgress, petSpendProgress, tamaEvolved, speed]);

  // Salva o inventário por nome. Em reset/game over o nome é limpo no mesmo instante em que os
  // itens zeram, então o "zero" nunca sobrescreve o inventário guardado (a guarda abaixo impede).
  useEffect(() => {
    if (!playerName.trim()) return;
    saveCharInv(playerName, {
      invPocao, invPocaoMaior, invElixir, invBomba, invPocaoEnergia, invPedraAmolar,
      hasBoots, hasRing, hasHelmet, hasCape, hasAmulet, protectedItems: loadCharInv(playerName)?.protectedItems ?? [],
    });
  }, [playerName, invPocao, invPocaoMaior, invElixir, invBomba, invPocaoEnergia, invPedraAmolar, hasBoots, hasRing, hasHelmet, hasCape, hasAmulet]);

  // Pets são salvos em uma chave independente para cada nome, inclusive o pet equipado.
  // Assim, a morte e o botão de reiniciar não removem a coleção do personagem.
  useEffect(() => {
    if (!playerName.trim()) return;
    saveCharPets(playerName, { ownedPets, activePet });
  }, [playerName, ownedPets, activePet]);

  // A mochila pertence ao nome do personagem, não ao save global do navegador.
  // Em morte comum, perde os itens obtidos no jogo; IDs premium ficam preservados.
  const handleInventoryDeathLoss = () => {
    if (isAdmin || isOwner || !playerName.trim()) return;
    const previous = loadCharInv(playerName);
    const lostCount = invPocao + invPocaoMaior + invElixir + invBomba + invPocaoEnergia + invPedraAmolar +
      [hasBoots, hasRing, hasHelmet, hasCape, hasAmulet].filter(Boolean).length;
    const emptyInventory: CharInventory = {
      invPocao: 0, invPocaoMaior: 0, invElixir: 0, invBomba: 0,
      invPocaoEnergia: 0, invPedraAmolar: 0,
      hasBoots: false, hasRing: false, hasHelmet: false, hasCape: false, hasAmulet: false,
      protectedItems: previous?.protectedItems ?? [],
    };
    // Grava primeiro, de forma síncrona, para sobreviver até a uma atualização imediata.
    saveCharInv(playerName, emptyInventory);
    setInvPocao(0); setInvPocaoMaior(0); setInvElixir(0); setInvBomba(0);
    setInvPocaoEnergia(0); setInvPedraAmolar(0);
    setHasBoots(false); setHasRing(false); setHasHelmet(false); setHasCape(false); setHasAmulet(false);
    if (lostCount > 0) {
      addLog(`☠ Você perdeu ${lostCount} itens da mochila ao morrer. Itens premium foram preservados.`, "damage");
    }
  };

  const handleResetGame = () => {
    if (!confirm("Apagar o progresso salvo e começar do zero?\n\nSeus itens ficam guardados: se entrar com o mesmo nome, eles voltam.")) return;
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    setLvl(1); setXp(75); setXpNext(100); setHp(85); setHpMax(100);
    setCoins(1461); setDistance(728); setWeapon("Punhos");
    setBonusDamage(0); setDefense(0); setClimate("Dia"); setHasAmulet(false);
    setEnergia(80); setPlayerClass(null); setIsClassSelectionOpen(false);
    setIntroSeen(false); setShowIntroCutscene(false);
    setInvPocao(0); setInvPocaoMaior(0); setInvElixir(0);
    setInvBomba(0); setInvPocaoEnergia(0); setInvPedraAmolar(0);
    setHasBoots(false); setHasRing(false); setHasHelmet(false); setHasCape(false);
    setSkillCooldown(0);
    setLogs([]); setEnemy(null); setBattlePhase("idle"); setCharPos(50);
    setTamaEvolved(false); setPool(0); setSpeed(100); setEffects([]);
    setPlayerName(""); setIsAdmin(false); setIsOwner(false); setDifficulty("normal");
    setNameInputValue(""); setDiffPending("normal"); setIsSetupOpen(true);
    setAchStats(DEFAULT_STATS); setUnlockedAch([]); unlockedRef.current = new Set();
    setDailyMissions(genDailyMissions(getTodayStr()));
    setOwnedPets([]); setActivePet(null); setPetKillProgress(0); setPetSpendProgress(0); previousCoinsRef.current = 1461;
    addLog("Jogo reiniciado!", "default");
    toast({ title: "Progresso apagado", description: "Insira seu nome para comecar." });
  };

  // Check and unlock achievements — safe to call from any event handler
  const checkAchievements = (
    newStats: AchievementStats,
    opts: { lvlNow?: number; distNow?: number; coinsNow?: number; unlockedCount?: number; playerNameNow?: string } = {}
  ) => {
    const lvlNow = opts.lvlNow ?? lvl;
    const distNow = opts.distNow ?? distance;
    const coinsNow = opts.coinsNow ?? coins;
    const playerNameNow = opts.playerNameNow ?? playerName;
    const prev = unlockedRef.current;
    const toUnlock: string[] = [];
    const totalUnlocked = opts.unlockedCount ?? prev.size;

    const check = (id: string, cond: boolean) => { if (cond && !prev.has(id)) toUnlock.push(id); };

    // Combate
    check("primeiro-sangue",  newStats.enemiesDefeated >= 1);
    check("cacador",          newStats.enemiesDefeated >= 10);
    check("exterminador",     newStats.enemiesDefeated >= 50);
    check("lenda-batalha",    newStats.enemiesDefeated >= 100);
    check("incansavel",       newStats.enemiesDefeated >= 200);
    check("implacavel",       newStats.enemiesDefeated >= 500);
    check("aniquilador",      newStats.enemiesDefeated >= 1000);
    check("deus-guerra",      newStats.enemiesDefeated >= 2000);
    check("exterminio",       newStats.enemiesDefeated >= 5000);
    check("cacador-chefes",   newStats.bossesDefeated >= 1);
    check("domador-chefes",   newStats.bossesDefeated >= 5);
    check("matador-chefes",   newStats.bossesDefeated >= 10);
    check("terror-chefes",    newStats.bossesDefeated >= 20);
    // Sobrevivencia
    check("por-um-fio",       newStats.nearDeathSurvived >= 1);
    check("imortal",          newStats.nearDeathSurvived >= 5);
    check("fantasma-morte",   newStats.nearDeathSurvived >= 10);
    check("morte-exaustao",   newStats.deathsByExhaustion >= 1);
    check("insistente",       newStats.deathsByBattle >= 5);
    check("masoquista",       newStats.deathsByBattle >= 10);
    check("tenaz",            newStats.deathsByBattle >= 20);
    // Exploracao
    check("curioso",          distNow >= 500);
    check("caminhante",       distNow >= 5000);
    check("andarilho",        distNow >= 10000);
    check("viajante",         distNow >= 25000);
    check("peregrino",        distNow >= 50000);
    check("nomade",           distNow >= 100000);
    check("desbravador",      distNow >= 250000);
    check("lenda-estradas",   distNow >= 500000);
    // Trabalho
    check("trabalhador",      newStats.workCount >= 10);
    check("dedicado",         newStats.workCount >= 30);
    check("workaholic",       newStats.workCount >= 50);
    check("empregado-mes",    newStats.workCount >= 100);
    check("estajanovista",    newStats.workCount >= 300);
    check("descansado",       newStats.restCount >= 10);
    check("maquina",          newStats.restCount >= 30);
    check("rei-descanso",     newStats.restCount >= 50);
    // Riqueza
    check("rico",             coinsNow >= 10000);
    check("milionario",       coinsNow >= 50000);
    check("investidor",       coinsNow >= 100000);
    check("magnata",          coinsNow >= 500000);
    check("bilionario",       coinsNow >= 1000000);
    check("tycoon",           coinsNow >= 5000000);
    // Nivel
    check("nivel-2",          lvlNow >= 2);
    check("nivel-5",          lvlNow >= 5);
    check("nivel-10",         lvlNow >= 10);
    check("nivel-15",         lvlNow >= 15);
    check("nivel-20",         lvlNow >= 20);
    check("nivel-30",         lvlNow >= 30);
    check("nivel-50",         lvlNow >= 50);
    check("nivel-100",        lvlNow >= 100);
    // Habilidade
    check("habilidoso",       newStats.skillUseCount >= 5);
    check("iniciante-hab",    newStats.skillUseCount >= 10);
    check("mestre-hab",       newStats.skillUseCount >= 20);
    check("especialista-hab", newStats.skillUseCount >= 50);
    check("grande-mestre",    newStats.skillUseCount >= 100);
    check("virtuoso",         newStats.skillUseCount >= 200);
    // PvP
    check("estreante-pvp",    newStats.pvpBattles >= 1);
    check("lutador-pvp",      newStats.pvpWins >= 1);
    check("gladiador",        newStats.pvpWins >= 5);
    check("campeao-pvp",      newStats.pvpWins >= 10);
    check("veterano-pvp",     newStats.pvpWins >= 25);
    check("mestre-pvp",       newStats.pvpWins >= 50);
    check("elite-pvp",        newStats.pvpWins >= 100);
    check("rei-arena",        newStats.pvpWins >= 200);
    check("sequencia",        newStats.pvpMaxStreak >= 3);
    check("invicto",          newStats.pvpMaxStreak >= 5);
    check("imparavel",        newStats.pvpMaxStreak >= 10);
    // Missoes Diarias — streak leva dificuldade em conta
    check("missao-dia",       newStats.totalDaysCompleted >= 1);
    check("missao-3",         newStats.dailyStreak >= 3);
    check("missao-7",         newStats.dailyStreak >= 7);
    check("missao-14",        newStats.dailyStreak >= 14);
    check("missao-30",        newStats.dailyStreak >= 30);
    check("missao-7-dif",     newStats.dailyStreakDificil >= 7);
    check("missao-30-dif",    newStats.dailyStreakDificil >= 30);
    // Colecao
    check("colecionador",     totalUnlocked >= 10);
    check("entusiasta",       totalUnlocked >= 25);
    check("aficionado",       totalUnlocked >= 50);
    check("completista",      totalUnlocked >= 60);
    check("perfeito",         totalUnlocked >= ACHIEVEMENTS.length - 1);
    // Secreto
    check("bahiano",          newStats.restCount >= 1000 && newStats.workCount === 0);
    check("rei-das-maldições", playerNameNow.trim().toLowerCase() === "sukuna");

    if (toUnlock.length > 0) {
      const merged = new Set([...prev, ...toUnlock]);
      unlockedRef.current = merged;
      const arr = [...merged];
      setUnlockedAch(arr);
      toUnlock.forEach(id => {
        const def = ACHIEVEMENTS.find(a => a.id === id);
        if (!def) return;
        const st = RARITY_STYLE[def.rarity];
        addLog(`CONQUISTA [${def.rarity.toUpperCase()}]: ${def.name}`, "levelup");
        toast({ title: `Conquista ${def.rarity.toUpperCase()}!`, description: def.name,
          className: `border ${st.border} ${st.bg}` });
      });
      // check collection achievements again with updated count
      const newCount = merged.size;
      const collectionIds = ["colecionador","entusiasta","aficionado","completista","perfeito"];
      const collectionThresholds: Record<string,number> = { "colecionador":10,"entusiasta":25,"aficionado":50,"completista":60,"perfeito":ACHIEVEMENTS.length-1 };
      collectionIds.forEach(id => {
        if (!merged.has(id) && newCount >= collectionThresholds[id]!) {
          merged.add(id);
          const def = ACHIEVEMENTS.find(a => a.id === id)!;
          if (def) { addLog(`CONQUISTA [${def.rarity.toUpperCase()}]: ${def.name}`, "levelup"); toast({ title: "Conquista!", description: def.name }); }
        }
      });
      unlockedRef.current = merged;
      const finalArr = [...merged];
      setUnlockedAch(finalArr);
       saveCharAch(playerNameNow, finalArr, newStats);
    }
  };

  const handleSetupSubmit = () => {
    const name = nameInputValue.trim() || "Aventureiro";
    // Mantém os cargos clássicos do projeto. A comparação ignora maiúsculas
    // e espaços extras para evitar que o cargo dependa da formatação do nome.
    const normalizedName = name.trim().toLocaleLowerCase("pt-BR");
    const normalizedForBan = normalizeBanName(name);
    const activeBan = nameBans.find(b => b.normalized === normalizedForBan && (!b.expiresAt || b.expiresAt > Date.now()));
    if (activeBan) { const left = activeBan.expiresAt ? Math.max(1, Math.ceil((activeBan.expiresAt - Date.now()) / 86400000)) : null; toast({ title: "Nome bloqueado", description: `Este nome está banido. Motivo: ${activeBan.reason}. ${left === null ? "Banimento permanente." : `Restam ${left} dia(s).`}`, variant: "destructive" }); return; }
    const OWNER_NAME = "gabriel";
    const ADMIN_NAMES = ["guilherme", "benjamim", "samuel", "leonardo", "rauan", "david", "sukuna", "esther"];
    const owner = normalizedName === OWNER_NAME;
    const admin = owner || ADMIN_NAMES.includes(normalizedName);
    setPlayerName(name);
    setIsAdmin(admin);
    setIsOwner(owner);
    setDifficulty(diffPending);
    setDeviceType(devicePending);
    setMapTheme(mapThemePending);
    setGraphicsQuality(qualityPending);
    if (devicePending === "celular") requestLandscapeOrientation();
    setIsSetupOpen(false);
    if (owner) setShowMeteorPrompt(true);

    // Restaurar conquistas do personagem (filtra IDs inválidos automaticamente)
    const validAchIds = new Set(ACHIEVEMENTS.map(a => a.id));
    const charAch = loadCharAch(name, validAchIds);
    if (charAch && charAch.ids.length > 0) {
      const merged = new Set(charAch.ids);
      unlockedRef.current = merged;
      setUnlockedAch(charAch.ids);
      setAchStats(s => {
        const r: AchievementStats = { ...DEFAULT_STATS, ...s };
        (Object.keys(charAch.stats) as (keyof AchievementStats)[]).forEach(k => {
          (r[k] as number) = Math.max((r[k] as number), charAch.stats[k] as number);
        });
        return r;
      });
      addLog(`Conquistas de ${name} restauradas! (${charAch.ids.length} desbloqueadas)`, "levelup");
    }
    // Restaurar coleção de pets pelo nome. Se ainda não existir registro individual,
    // migra os pets do save antigo somente quando ele pertencia a esse mesmo nome.
    const savedCharPets = loadCharPets(name);
    const legacySaveMatchesName = saved?.playerName?.trim().toLocaleLowerCase("pt-BR") === normalizedName;
    const petsToRestore = savedCharPets ?? (legacySaveMatchesName ? {
      ownedPets: (saved?.ownedPets ?? []).filter((id): id is PetId => PETS.some(p => p.id === id)),
      activePet: saved?.activePet && (saved?.ownedPets ?? []).includes(saved.activePet) && PETS.some(p => p.id === saved.activePet)
        ? saved.activePet as PetId : null,
    } : { ownedPets: [], activePet: null });
    setOwnedPets(petsToRestore.ownedPets);
    setActivePet(petsToRestore.activePet);
    saveCharPets(name, petsToRestore);
    if (petsToRestore.ownedPets.length > 0) {
      addLog(`Coleção de pets de ${name} restaurada! (${petsToRestore.ownedPets.length}/${PETS.length})`, "gain");
    }

    // Restaurar inventário do personagem (mesmo nome = mesmos itens)
    const charInv = loadCharInv(name);
    if (charInv) {
      setInvPocao(charInv.invPocao); setInvPocaoMaior(charInv.invPocaoMaior);
      setInvElixir(charInv.invElixir); setInvBomba(charInv.invBomba);
      setInvPocaoEnergia(charInv.invPocaoEnergia); setInvPedraAmolar(charInv.invPedraAmolar);
      setHasBoots(charInv.hasBoots); setHasRing(charInv.hasRing);
      setHasHelmet(charInv.hasHelmet); setHasCape(charInv.hasCape); setHasAmulet(charInv.hasAmulet);
      const restored =
        charInv.invPocao + charInv.invPocaoMaior + charInv.invElixir + charInv.invBomba +
        charInv.invPocaoEnergia + charInv.invPedraAmolar +
        [charInv.hasBoots, charInv.hasRing, charInv.hasHelmet, charInv.hasCape, charInv.hasAmulet].filter(Boolean).length;
      if (restored > 0) addLog(`Inventário de ${name} restaurado! (${restored} itens)`, "gain");
    }
    checkAchievements(achStats, { playerNameNow: name });

    if (owner) {
      // Dono — privilégios máximos
      setCoins(OWNER_ACHIEVEMENT_COINS);
      setInvPocao(99);
      setInvPocaoMaior(99);
      setInvElixir(99);
      setHasAmulet(true);
      setBonusDamage(bd => bd + 500);
      setDefense(d => d + 200);
      setHpMax(9999);
      setHp(9999);
      setLvl(99);
      setXp(0);
      setXpNext(999999);
      setWeapon("Lâmina do Dono");
      addLog(`⚜ BEM-VINDO, DONO ${name.toUpperCase()}! Controle total ativado.`, "levelup");
      addLog("Modo Deus ativado — você não pode morrer.", "levelup");
      addLog("Stats e recursos no máximo absoluto.", "gain");
      toast({ title: "⚜ MODO DONO", description: "Controle total do servidor desbloqueado." });
    } else if (admin) {
      setCoins(ADMIN_STARTING_COINS);
      setInvPocao(99);
      setInvPocaoMaior(99);
      setInvElixir(99);
      setHasAmulet(true);
      setBonusDamage(bd => bd + 50);
      setDefense(d => d + 30);
      addLog(`BEM-VINDO, ADMINISTRADOR ${name.toUpperCase()}! Modo admin ativado.`, "levelup");
      addLog("Recursos ilimitados desbloqueados!", "gain");
      toast({ title: "Modo Admin ativado!", description: "Todos os recursos foram liberados." });
    } else {
      addLog(`Bem-vindo, ${name}! Dificuldade: ${DIFF_LABEL[diffPending]}.`, "levelup");
    }
    setIsClassSelectionOpen(true);
  };

  const checkEnergia = (custo: number): boolean => {
    if (energia < custo) {
      addLog("Você está exausto! Descanse para recuperar energia.", "tired");
      toast({ title: "Sem energia!", description: "Use DESCANSAR para recuperar.", variant: "destructive" });
      return false;
    }
    return true;
  };

  // Actions
  const updateMissionProgress = (type: MissionType, amount: number) => {
    setDailyMissions(prev => prev.map(m => {
      if (m.type !== type || m.completed || m.claimed) return m;
      const newProgress = Math.min(m.target, m.progress + amount);
      const nowComplete = newProgress >= m.target && !m.completed;
      if (nowComplete) toast({ title: "Missão concluída!", description: `${m.title} — Colete a recompensa!` });
      return { ...m, progress: newProgress, completed: newProgress >= m.target };
    }));
  };

  movementTickRef.current = () => {
    setDistance(current => {
      const nextDistance = current + Math.max(1, Math.round(3 * speedMultRef.current));
      checkAchievements(achStats, { distNow: nextDistance });
      return nextDistance;
    });
    updateMissionProgress("explore", 3);
  };

  const claimMission = (missionId: string) => {
    const mission = dailyMissions.find(m => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return;

    const updatedMissions = dailyMissions.map(m => m.id === missionId ? { ...m, claimed: true } : m);
    setDailyMissions(updatedMissions);
    if (mission.goldReward > 0) setCoins(c => c + mission.goldReward);
    verificarLvlUp(mission.xpReward, hp);
    addLog(`Missão '${mission.title}' concluída! +${mission.xpReward} XP${mission.goldReward > 0 ? ` +$${mission.goldReward}` : ""}`, "levelup");
    toast({ title: "Recompensa coletada!", description: `+${mission.xpReward} XP${mission.goldReward > 0 ? ` | +$${mission.goldReward}` : ""}` });

    // Se todas as missões do dia foram coletadas, atualiza streak
    const allClaimed = updatedMissions.every(m => m.claimed);
    if (!allClaimed) return;

    const today = getTodayStr();
    // Evita contar o mesmo dia duas vezes
    if (lastStreakDate === today) return;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yd = yesterday.toISOString().slice(0, 10);

    setAchStats(prev => {
      const newStreak = lastStreakDate === yd ? prev.dailyStreak + 1 : 1;
      const newStreakDif = (difficulty === "dificil" && lastStreakDificilDate === yd)
        ? prev.dailyStreakDificil + 1 : (difficulty === "dificil" ? 1 : 0);
      const updated: AchievementStats = {
        ...prev,
        dailyStreak: newStreak,
        dailyStreakDificil: difficulty === "dificil" ? newStreakDif : 0,
        totalDaysCompleted: prev.totalDaysCompleted + 1,
      };
      checkAchievements(updated);
      return updated;
    });

    setLastStreakDate(today);
    if (difficulty === "dificil") setLastStreakDificilDate(today);
    addLog(`Todas as missões do dia concluídas! Sequência diária atualizada.`, "gain");
    toast({ title: "Dia completo!", description: difficulty === "dificil" ? "Missões no modo DIFICIL — sequência conta em dobro!" : "Todas as missões do dia coletadas!" });

    // Envia streak ao servidor (sem await — fire and forget)
    if (playerName && playerClass) {
      const nextDailyStreak = lastStreakDate === yd ? achStats.dailyStreak + 1 : 1;
      fetch("/api/rankings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerName,
          playerClass,
          dailyStreak: nextDailyStreak,
          missionsCompleted: updatedMissions.length,
        }),
      }).catch(() => {});
    }
  };

  const handleExplore = () => {
    if (battlePhase !== "idle") return;
    const custo = Math.ceil(5 * DIFF_CONFIG[difficulty].energyCostMult);
    if (!checkEnergia(custo)) return;
    setEnergia(e => Math.max(0, e - custo));
    const baseMin = hasBoots ? 55 : 40;
    const baseMax = hasBoots ? 95 : 80;
    const dist = Math.floor(Math.random() * (baseMax - baseMin + 1)) + baseMin;
    setDistance(d => {
      const nd = d + dist;
      const ns = { ...achStats };
      checkAchievements(ns, { distNow: nd });
      return nd;
    });
    setCharPos(p => (p + dist) % 350);
    addLog(`Você explorou ${dist}m adiante.`, "default");
    verificarLvlUp(10, hp);
    updateMissionProgress("explore", dist);
  };

  const handleWork = () => {
    if (battlePhase !== "idle") return;
    const custo = Math.ceil(15 * DIFF_CONFIG[difficulty].energyCostMult);

    // MORTE POR ESGOTAMENTO: trabalhar com energia critica causa dano
    if (energia <= 0) {
      const dano = Math.floor(Math.random() * 16) + 20; // 20-35
      const newHp = hp - dano;
      addLog("COLAPSO! Voce desmaiou de exaustao ao trabalhar!", "damage");
      addLog(`Perdeu ${dano} de vida por esgotamento extremo!`, "damage");
      setPlayerShake(s => s + 1);
      showFloatingDamage("player", dano);
      if (newHp <= 0 && !isAdmin && !isOwner) {
        handleInventoryDeathLoss();
        setHp(0);
        setGameOverCause("esgotamento");
        setIsGameOver(true);
        const ns = { ...achStats, deathsByExhaustion: achStats.deathsByExhaustion + 1 };
        setAchStats(ns);
        checkAchievements(ns);
      } else {
        setHp(Math.max(1, newHp));
      }
      return;
    }

    if (energia < custo) {
      // energia baixa mas nao zerada: aviso de dano leve + forca o trabalho com penalidade
      const dano = Math.floor(Math.random() * 11) + 10; // 10-20
      const newHp = Math.max(1, hp - dano);
      addLog("Voce esta exausto mas insiste em trabalhar... -" + dano + " de vida!", "damage");
      setPlayerShake(s => s + 1);
      showFloatingDamage("player", dano);
      setHp(newHp);
      setEnergia(0);
      const ganho = Math.floor((Math.random() * 51 + 50) * DIFF_CONFIG[difficulty].coinMult);
      setCoins(c => c + ganho);
      addLog(`Recursos coletados com sofrimento: +$${ganho}`, "gain");
      return;
    }

    setEnergia(e => Math.max(0, e - custo));
    const ganho = Math.floor((Math.random() * 51 + 50) * DIFF_CONFIG[difficulty].coinMult);
    setCoins(c => c + ganho);
    addLog(`Recursos coletados: +$${ganho} (cansaco aumentou)`, "gain");
    const ns = { ...achStats, workCount: achStats.workCount + 1 };
    setAchStats(ns);
    checkAchievements(ns, { coinsNow: coins + ganho });
    updateMissionProgress("work", 1);
  };

  const handleRest = () => {
    if (battlePhase !== "idle") return;
    const cura = 20;
    const recEnergia = 40;
    const newHp = Math.min(hpMax, hp + cura);
    const newEnergia = Math.min(energiaMax, energia + recEnergia);
    setHp(newHp);
    setEnergia(newEnergia);
    addLog(`Você descansou sob a árvore. +${cura} de vida, +${recEnergia} de energia`, "rest");
    updateMissionProgress("rest", 1);
    const ns = { ...achStats, restCount: achStats.restCount + 1 };
    setAchStats(ns);
    checkAchievements(ns);
  };

  const handleSleep = () => {
    if (battlePhase !== "idle") return;
    setHp(hpMax);
    setEnergia(energiaMax);
    addLog("Você dormiu profundamente. Vida e energia restauradas!", "rest");
    updateMissionProgress("rest", 1);
    const ns = { ...achStats, restCount: achStats.restCount + 1 };
    setAchStats(ns);
    checkAchievements(ns);
  };

  const handleClimateChange = () => {
    if (battlePhase !== "idle") return;
    if (climate === "Dia") {
      setClimate("Noite");
      addLog("A noite chegou... monstros são mais fortes!", "climate-night");
    } else {
      setClimate("Dia");
      addLog("O sol nasceu.", "climate-day");
    }
  };

  const pickEnemy = (): Enemy => {
    const cfg = DIFF_CONFIG[difficulty];
    const isBoss = lvl >= 3 && Math.random() < cfg.bossChance;
    let base: Omit<Enemy, "hp">;
    if (isBoss) {
      base = BOSS_ENEMIES[Math.floor(Math.random() * BOSS_ENEMIES.length)];
    } else {
      const pool = climate === "Noite" ? NIGHT_ENEMIES : DAY_ENEMIES;
      base = pool[Math.floor(Math.random() * pool.length)];
    }
    const scaledHpMax = Math.ceil(base.hpMax * cfg.enemyHpMult);
    return { ...base, hpMax: scaledHpMax, hp: scaledHpMax };
  };

  // BATTLE: orchestrated as a small state machine using setTimeouts
  const handleBattle = () => {
    if (battlePhase !== "idle") return;
    if (coopInRoomRef.current) { coopBlockToast(); return; }
    const custo = Math.ceil(10 * DIFF_CONFIG[difficulty].energyCostMult);
    if (!checkEnergia(custo)) return;
    setEnergia(e => Math.max(0, e - custo));
    if (skillCooldown > 0) setSkillCooldown(c => Math.max(0, c - 1));

    const newEnemy = pickEnemy();
    const isBoss = BOSS_ENEMIES.some(b => b.name === newEnemy.name);
    setEnemy(newEnemy);
    setBattlePhase("entering");
    if (isBoss) {
      addLog(`CHEFE: ${newEnemy.name} apareceu! Prepare-se!`, "levelup");
    } else {
      addLog(`Um ${newEnemy.name} apareceu!`, "encounter");
    }

    setPool(0);
    setTimeout(() => setBattlePhase("playerTurn"), 700);
  };

  // Combate por turnos: o jogador escolhe ataque, defesa ou super a cada rodada.
  const performBattleAction = (action: "attack" | "defend" | "super") => {
    if (battlePhase !== "playerTurn" || !enemy) return;
    if (coopInRoomRef.current) { coopBlockToast(); return; }

    const currentEnemy = enemy;
    let currentPlayerHp = hp;
    let useSuper = action === "super";
    let tamaEvolvedForAction = tamaEvolvedRef.current;
    if (useSuper) {
      if (!playerClass) return;
      if (skillCooldown > 0) {
        toast({ title: "Habilidade em recarga!", description: `Aguarde ${skillCooldown} batalha(s).`, variant: "destructive" });
        return;
      }
      if (playerClass === "tamagoshi" && tamaEvolvedRef.current) {
        toast({ title: "Você já evoluiu!", description: "A Evolução só pode ser usada 1 vez.", variant: "destructive" });
        return;
      }
      const cost = Math.ceil(CLASSES[playerClass].skillEnergy * DIFF_CONFIG[difficulty].energyCostMult);
      if (!checkEnergia(cost)) return;
      setEnergia(e => Math.max(0, e - cost));
      setSkillCooldown(3);
      const ns = { ...achStats, skillUseCount: achStats.skillUseCount + 1 };
      setAchStats(ns); checkAchievements(ns);
      if (playerClass === "tamagoshi") {
        const hpGain = Math.ceil(hpMax * TAMAGOSHI_EVOLVED_HP);
        setTamaEvolved(true); tamaEvolvedForAction = true; setHpMax(m => m + hpGain); currentPlayerHp += hpGain; setHp(currentPlayerHp);
        setBonusDamage(d => d + TAMAGOSHI_EVOLVED_DAMAGE);
        addLog(`🥚✨ EVOLUÇÃO! +${hpGain} de vida máxima e +${TAMAGOSHI_EVOLVED_DAMAGE} de dano!`, "levelup");
      }
      if (playerClass === "sukuna") setShowSukunaCutscene(true);
      addLog(`${CLASSES[playerClass].skillName}!`, "levelup");
    }

    const isDefending = action === "defend";
    setBattlePhase(isDefending ? "playerDefend" : useSuper ? "playerSkill" : "playerAttack");
    if (isDefending) addLog("🛡️ Você assumiu posição defensiva. Próximo dano recebido -20%.", "equip");
    const petDamageBonus = (activePet === "cachorro" ? 5 : 0) + (activePet === "demonio" ? 10 : 0) + (activePet === "mini_gabriel" ? 50 : 0);
    const isAdv = playerClass === "advogado";
    const isLeonardoNao = playerClass === "leonardo_nao";
    const baseDamage = isLeonardoNao ? Number.MAX_SAFE_INTEGER : isAdv ? justicePoolRef.current : 12 + lvl * 4 + bonusDamage + petDamageBonus + Math.floor(Math.random() * 8);
    const skillMult = useSuper && playerClass ? CLASSES[playerClass].skillMultiplier : 1;
    const isTama = playerClass === "tamagoshi";
    const tamaBonus = isTama ? tamagoshiBonus(currentEnemy.hp, currentPlayerHp) : 0;
    const playerDamage = isDefending ? 0 : isLeonardoNao ? Number.MAX_SAFE_INTEGER : Math.floor(baseDamage * skillMult * (effHas("forca") ? 1.5 : 1) * (effHas("fraqueza") ? 0.5 : 1) * (isTama ? (tamaEvolvedForAction ? TAMAGOSHI_EVOLVED_MULT : TAMAGOSHI_BASE_MULT) * (1 + tamaBonus) : 1));
    const dragonDamage = !isDefending && activePet === "dragao" ? Math.floor(playerDamage / 2) : 0;
    const enemyAfter = Math.max(0, currentEnemy.hp - playerDamage - dragonDamage);
    const healed = isAdv ? Math.min(hpMax, currentPlayerHp + playerDamage) - currentPlayerHp : 0;
    // Demônio: drena 10 de vida a cada turno (nunca mata sozinho).
    const demonCost = activePet === "demonio" ? 10 : 0;
    const hpAfterHeal = Math.max(1, currentPlayerHp + healed - demonCost);

    window.setTimeout(() => {
      if (demonCost > 0) addLog(`😈 O Demônio drenou ${demonCost} de vida (e deu +10 de dano)!`, "damage");
      if (!isDefending) {
        setEnemyShake(v => v + 1); showFloatingDamage("enemy", playerDamage + dragonDamage);
        setEnemy(prev => prev ? { ...prev, hp: enemyAfter, ...(isLeonardoNao ? { debuffs: { poisonTurns: 3, weaknessTurns: 3, blindTurns: 3 } } : {}) } : prev);
        if (isLeonardoNao) addLog("☠️ MALDIÇÃO TRIPLA: veneno, fraqueza e cegueira aplicados por 3 turnos!", "levelup");
        if (dragonDamage > 0) addLog(`🐉 O Dragão lançou uma bola de fogo! -${dragonDamage}`, "victory");
        addLog(useSuper && playerClass ? `${CLASSES[playerClass].skillName} atingiu ${currentEnemy.name}! -${playerDamage} CRÍTICO` : `Você atacou ${currentEnemy.name}! -${playerDamage}`, useSuper ? "victory" : "default");
        if (healed > 0) { setHp(hpAfterHeal); addLog(`💖 O Livro da Justiça curou +${healed} de vida`, "heal"); }
        if (isTama) addLog(`🥚 Bônus Tamagoshi +${Math.round(tamaBonus * 100)}%`, "equip");
      }

      if (enemyAfter <= 0) {
        setBattlePhase("victory");
        const reward = Math.ceil(currentEnemy.reward * DIFF_CONFIG[difficulty].coinMult);
        const isBossKill = BOSS_ENEMIES.some(b => b.name === currentEnemy.name);
        const xpGain = isBossKill ? Math.ceil(currentEnemy.reward * 0.5) + 30 : Math.ceil(currentEnemy.reward * 0.4) + 10;
        addLog(`${currentEnemy.name} foi derrotado! +$${reward}`, "victory");
        setCoins(c => { const next = c + reward; setAchStats(prev => { const stats = { ...prev, enemiesDefeated: prev.enemiesDefeated + 1, bossesDefeated: prev.bossesDefeated + (isBossKill ? 1 : 0), nearDeathSurvived: prev.nearDeathSurvived + (hpAfterHeal <= 5 ? 1 : 0) }; checkAchievements(stats, { coinsNow: next }); return stats; }); return next; });
        updateMissionProgress("kill", 1); setPetKillProgress(progress => { const next = Math.min(15, progress + 1); if (progress < 15 && next >= 15) setTimeout(() => petRoll(), 0); return next; });
        updateMissionProgress("earn", reward); verificarLvlUp(xpGain, hpAfterHeal);
        if (useSuper && playerClass === "paladino") setHp(h => Math.min(hpMax, h + 20));
        if (useSuper && playerClass === "druida") setEnergia(e => Math.min(energiaMax, e + 20));
        setTimeout(() => { setEnemy(null); setBattlePhase("idle"); }, 900);
        return;
      }

      // Turno do inimigo: cada família usa uma animação visual própria na cena.
      setTimeout(() => {
        setBattlePhase("enemyAttack");
        const nightMult = climate === "Noite" ? 1.5 : 1;
        const diffMult = DIFF_CONFIG[difficulty].enemyDamageMult;
        const baseEnemyDamage = currentEnemy.baseDamage + Math.floor(Math.random() * 6);
        const enemyAttackNames: Record<Enemy["kind"], string> = {
          slime: "Salto Ácido", lobo: "Bote Selvagem", morcego: "Mergulho Aéreo",
          esqueleto: "Estocada Óssea", fantasma: "Investida Espectral", zumbi: "Golpe Pesado",
        };
        let received = Math.floor(baseEnemyDamage * nightMult * diffMult) - Math.floor((Math.floor(defense * (effHas("fragilidade") ? 0.5 : 1)) + (effHas("resistencia") ? 50 : 0) + (activePet === "cachorro" ? 5 : 0) + (activePet === "mini_gabriel" ? 50 : 0)) / 5);
        if (playerClass === "tamagoshi" && Math.random() < TAMAGOSHI_DODGE) { addLog("🥚 Tamagoshi desviou do ataque!", "equip"); received = 0; }
        else if (activePet === "fantasma" && Math.random() < 0.2) { addLog("👻 Seu Fantasma esquivou do ataque!", "equip"); received = 0; }
        else if (activePet === "gato") received = Math.floor(received * 0.75);
        received = Math.max(0, received);
        if (isDefending) received = Math.floor(received * 0.8);
        const hpAfterEnemy = hpAfterHeal - received;
        window.setTimeout(() => {
          if (received > 0) {
            setPlayerShake(v => v + 1); showFloatingDamage("player", received);
            addLog(`${currentEnemy.name} usou ${enemyAttackNames[currentEnemy.kind]}! -${received} de vida${isDefending ? " (defesa -20%)" : ""}`, "damage");
            if (playerClass === "advogado") { setPool(justicePoolRef.current + received); addLog(`⚖️ +${received} acumulado no Livro`, "equip"); }
          }
          if (hpAfterEnemy <= 0 && !isAdmin && !isOwner) {
            handleInventoryDeathLoss(); setHp(0); setEnemy(null); setBattlePhase("idle"); setGameOverCause("batalha"); setIsGameOver(true);
          } else {
            setHp(Math.max(1, hpAfterEnemy));
            setEnemy(prev => prev ? { ...prev, hp: enemyAfter } : prev);
            setBattlePhase("playerTurn");
            addLog("Sua vez! Escolha sua próxima ação.", "default");
          }
        }, 450);
      }, 450);
    }, useSuper ? 750 : 350);
  };

  // ── Mundo aberto: vilas e masmorras ──────────────────────────────────────
  // Masmorra: luta contra um chefe com recompensa 1,5x. Vila: descanso (vida + energia).
  const startDungeonFight = () => {
    const cfg = DIFF_CONFIG[difficulty];
    const base = BOSS_ENEMIES[Math.floor(Math.random() * BOSS_ENEMIES.length)];
    const bossHp = Math.ceil(base.hpMax * cfg.enemyHpMult);
    const boss: Enemy = { ...base, hpMax: bossHp, hp: bossHp, reward: Math.ceil(base.reward * 1.5) };
    setEnemy(boss);
    setBattlePhase("entering");
    addLog(`🏰 Você entrou na masmorra! CHEFE: ${boss.name} apareceu!`, "levelup");
    setPool(0);
    setTimeout(() => setBattlePhase("playerTurn"), 700);
  };

  const worldVisitRef = useRef<Record<string, number>>({});
  const worldEventRef = useRef<(e: WorldEvent) => void>(() => {});
  worldEventRef.current = (e) => {
    if (!playerClass || isGameOver) return;
    if (e.type === "sight") {
      toast({
        title: e.kind === "vila" ? "🏘️ Vila avistada!" : "🏰 Masmorra avistada!",
        description: `Cerca de ${e.dist} blocos ao ${e.dir}.`,
      });
      return;
    }
    if (battlePhase !== "idle") return;
    const now = Date.now();
    const last = worldVisitRef.current[e.id] ?? 0;
    if (e.kind === "vila") {
      if (now - last < 120000) return;
      worldVisitRef.current[e.id] = now;
      const heal = Math.ceil(hpMax * 0.25);
      setHp(h => Math.min(hpMax, h + heal));
      setEnergia(en => Math.min(energiaMax, en + 20));
      addLog(`🏘️ Você descansou na vila: +${heal} de vida e +20 de energia.`, "rest");
      toast({ title: "🏘️ Você chegou a uma vila", description: `Descansou: +${heal} de vida e +20 de energia.` });
    } else {
      if (now - last < 90000) return;
      worldVisitRef.current[e.id] = now;
      if (coopInRoomRef.current) {
        toast({ title: "🏰 Masmorra!", description: "Em grupo, o dono pode abrir uma votação de CHEFÃO." });
        return;
      }
      toast({ title: "🏰 Masmorra!", description: "Um chefe guarda a entrada. Prepare-se!" });
      startDungeonFight();
    }
  };

  // Revive normal — só restaura HP, perde 10% ouro (sem roguelike)
  const handleGameOverClose = () => {
    setHp(hpMax);
    setCoins(c => Math.floor(c * 0.9));
    setIsGameOver(false);
  };

  // Roguelike revival — volta com metade de tudo
  const handleRoguelikeContinue = () => {
    handleInventoryDeathLoss();
    setLvl(l => Math.max(1, Math.floor(l / 2)));
    setXp(0);
    setXpNext(100);
    setHpMax(m => {
      const half = Math.max(50, Math.floor(m / 2));
      setHp(half);
      return half;
    });
    setBonusDamage(d => Math.floor(d / 2));
    setDefense(d => Math.floor(d / 2));
    setCoins(c => Math.floor(c / 2));
    setDistance(0);
    setCharPos(50);
    setEnergia(80);
    // A morte já zerou a mochila dos jogadores comuns; cargos especiais mantêm tudo.
    if (!isAdmin && !isOwner) {
      setHasAmulet(false);
      setInvPocao(0); setInvPocaoMaior(0); setInvElixir(0); setInvBomba(0);
      setInvPocaoEnergia(0); setInvPedraAmolar(0);
      setHasBoots(false); setHasRing(false); setHasHelmet(false); setHasCape(false);
    }
    setSkillCooldown(0);
    setEnemy(null);
    setBattlePhase("idle");
    setIsGameOver(false);
    addLog("Ressurreicao Roguelike — voltou com metade de tudo!", "levelup");
    toast({ title: "Ressurreicao!", description: "Voce voltou com metade dos seus atributos." });
  };

  // Game over — comecar novo jogo do zero
  const handleGameOverNewGame = () => {
    setIsGameOver(false);
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    setLvl(1); setXp(75); setXpNext(100); setHp(85); setHpMax(100);
    setCoins(1461); setDistance(728); setWeapon("Punhos");
    setBonusDamage(0); setDefense(0); setClimate("Dia"); setHasAmulet(false);
    setEnergia(80); setPlayerClass(null);
    setIntroSeen(false); setShowIntroCutscene(false);
    setInvPocao(0); setInvPocaoMaior(0); setInvElixir(0);
    setInvBomba(0); setInvPocaoEnergia(0); setInvPedraAmolar(0);
    setHasBoots(false); setHasRing(false); setHasHelmet(false); setHasCape(false);
    setSkillCooldown(0);
    setLogs([]); setEnemy(null); setBattlePhase("idle"); setCharPos(50);
    setTamaEvolved(false); setPool(0); setSpeed(100); setEffects([]);
    setPlayerName(""); setIsAdmin(false); setIsOwner(false); setDifficulty("normal");
    setMapTheme("floresta"); setNameInputValue(""); setDiffPending("normal");
    setMapThemePending("floresta"); setDevicePending("celular");
    setAchStats(DEFAULT_STATS); setUnlockedAch([]); unlockedRef.current = new Set();
    setDailyMissions(genDailyMissions(getTodayStr()));
    setIsSetupOpen(true);
  };

  const tryBuy = (price: number): boolean => {
    if (coins < price) {
      toast({ title: "Moedas insuficientes!", variant: "destructive" });
      return false;
    }
    setCoins(c => c - price);
    return true;
  };

  const buyPotion = () => {
    if (!tryBuy(60)) return;
    setInvPocao(n => n + 1);
    addLog("Poção de Cura adicionada à mochila", "gain");
  };

  const buyGreaterPotion = () => {
    if (!tryBuy(150)) return;
    setInvPocaoMaior(n => n + 1);
    addLog("Poção Maior adicionada à mochila", "gain");
  };

  const buyElixir = () => {
    if (!tryBuy(400)) return;
    setInvElixir(n => n + 1);
    addLog("Elixir de Vida adicionado à mochila", "gain");
  };

  // Use items from inventory
  const usePocao = () => {
    if (invPocao <= 0) return;
    setInvPocao(n => n - 1);
    setHp(h => Math.min(hpMax, h + 50));
    addLog("Você bebeu uma Poção de Cura. +50 de vida", "heal");
  };

  const usePocaoMaior = () => {
    if (invPocaoMaior <= 0) return;
    setInvPocaoMaior(n => n - 1);
    setHp(hpMax);
    addLog("Você bebeu uma Poção Maior. Vida restaurada!", "heal");
  };

  const useElixir = () => {
    if (invElixir <= 0) return;
    setInvElixir(n => n - 1);
    setHpMax(m => m + 20);
    setHp(h => h + 20);
    addLog("Você bebeu um Elixir. +20 de vida máxima!", "heal");
  };

  const useBomba = () => {
    if (invBomba <= 0 || !enemy) return;
    setInvBomba(n => n - 1);
    const dmg = Math.floor(Math.random() * 30) + 20; // 20-50
    const newEnemyHp = Math.max(0, enemy.hp - dmg);
    showFloatingDamage("enemy", dmg);
    addLog(`Bomba de Fumaça! Causou ${dmg} de dano ao inimigo!`, "damage");
    if (newEnemyHp <= 0) {
      setEnemy(null);
      setBattlePhase("idle");
      addLog("O inimigo foi derrotado pela bomba!", "gain");
    } else {
      setEnemy(e => e ? { ...e, hp: newEnemyHp } : null);
    }
  };

  const usePocaoEnergia = () => {
    if (invPocaoEnergia <= 0) return;
    setInvPocaoEnergia(n => n - 1);
    setEnergia(e => Math.min(100, e + 40));
    addLog("Você bebeu uma Poção de Energia. +40 energia!", "heal");
  };

  const usePedraAmolar = () => {
    if (invPedraAmolar <= 0) return;
    setInvPedraAmolar(n => n - 1);
    setBonusDamage(d => d + 5);
    addLog("Pedra de Amolar usada. +5 dano (permanente)!", "equip");
  };

  const totalItems = invPocao + invPocaoMaior + invElixir + invBomba + invPocaoEnergia + invPedraAmolar;
  const totalEquipment = (hasBoots ? 1 : 0) + (hasRing ? 1 : 0) + (hasHelmet ? 1 : 0) + (hasCape ? 1 : 0) + (hasAmulet ? 1 : 0);

  const buyArmor = () => {
    if (!tryBuy(500)) return;
    setDefense(d => d + 10);
    addLog("Equipado: Armadura de Ferro (+10 DEF)", "equip");
  };

  const buySteelArmor = () => {
    if (!tryBuy(1200)) return;
    setDefense(d => d + 25);
    addLog("Equipado: Armadura de Aço (+25 DEF)", "equip");
  };

  const buySword = () => {
    if (!tryBuy(800)) return;
    setBonusDamage(d => d + 8);
    setWeapon("Espada de Aço");
    addLog("Equipado: Espada de Aço (+8 dano)", "equip");
  };

  const buyGreatSword = () => {
    if (!tryBuy(2000)) return;
    setBonusDamage(d => d + 18);
    setWeapon("Espada Lendária");
    addLog("Equipado: Espada Lendária (+18 dano)", "equip");
  };

  const buyAmulet = () => {
    if (hasAmulet) {
      toast({ title: "Você já possui o Amuleto!", variant: "destructive" });
      return;
    }
    if (!tryBuy(1500)) return;
    setHasAmulet(true);
    setHpMax(m => m + 30);
    setHp(h => h + 30);
    setDefense(d => d + 5);
    addLog("Equipado: Amuleto Místico (+30 vida máx, +5 DEF)", "equip");
  };

  // --- Consumíveis novos ---
  const buyBomba = () => {
    if (!tryBuy(80)) return;
    setInvBomba(n => n + 1);
    addLog("Bomba de Fumaça adicionada à mochila", "gain");
  };
  const buyPocaoEnergia = () => {
    if (!tryBuy(70)) return;
    setInvPocaoEnergia(n => n + 1);
    addLog("Poção de Energia adicionada à mochila", "gain");
  };
  const buyPedraAmolar = () => {
    if (!tryBuy(300)) return;
    setInvPedraAmolar(n => n + 1);
    addLog("Pedra de Amolar adicionada à mochila", "gain");
  };

  // --- Equipamentos novos (únicos) ---
  const buyBoots = () => {
    if (hasBoots) { toast({ title: "Você já tem as Botas!", variant: "destructive" }); return; }
    if (!tryBuy(600)) return;
    setHasBoots(true);
    addLog("Equipado: Botas de Ferro (+15m por exploração)", "equip");
  };
  const buyRing = () => {
    if (hasRing) { toast({ title: "Você já tem o Anel!", variant: "destructive" }); return; }
    if (!tryBuy(900)) return;
    setHasRing(true);
    setBonusDamage(d => d + 5);
    addLog("Equipado: Anel Rúnico (+5 dano)", "equip");
  };
  const buyHelmet = () => {
    if (hasHelmet) { toast({ title: "Você já tem o Capacete!", variant: "destructive" }); return; }
    if (!tryBuy(750)) return;
    setHasHelmet(true);
    setHpMax(m => m + 20);
    setHp(h => h + 20);
    addLog("Equipado: Capacete de Aço (+20 vida máxima)", "equip");
  };
  const buyCape = () => {
    if (hasCape) { toast({ title: "Você já tem a Capa!", variant: "destructive" }); return; }
    if (!tryBuy(1100)) return;
    setHasCape(true);
    setDefense(d => d + 8);
    addLog("Equipado: Capa da Escuridão (+8 DEF)", "equip");
  };

  // ── Painel Admin (dono): stats, itens e efeitos ──
  const adminClamp = (v: number | string, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.floor(Number(v) || 0)));
  const adminXpNextFor = (level: number) => {
    let n = 100;
    for (let i = 1; i < level; i++) n = Math.min(1e12, Math.floor(n * 1.5));
    return n;
  };
  const adminClassAttack = () => playerClass
    ? CLASSES[playerClass].bonusDamage + (playerClass === "tamagoshi" && tamaEvolved ? TAMAGOSHI_EVOLVED_DAMAGE : 0)
    : 0;
  const adminClassDefense = () => (playerClass ? CLASSES[playerClass].defense : 0);
  const adminSetAttack = (v: number) => {
    const n = adminClamp(v, 0, ADMIN_STAT_MAX);
    setBonusDamage(n);
    addLog(`Admin: ataque definido para ${n.toLocaleString("pt-BR")}.`, "equip");
  };
  const adminSetDefense = (v: number) => {
    const n = adminClamp(v, 0, ADMIN_STAT_MAX);
    setDefense(n);
    addLog(`Admin: defesa definida para ${n.toLocaleString("pt-BR")}.`, "equip");
  };
  const adminSetSpeed = (v: number) => {
    const n = adminClamp(v, 10, 500);
    setSpeed(n);
    addLog(`Admin: velocidade definida para ${n}%.`, "equip");
  };
  const adminSetLevel = (v: number) => {
    const n = adminClamp(v, 1, ADMIN_MAX_LEVEL);
    const diff = n - lvl;
    const nextXpNext = adminXpNextFor(n);
    const newHpMax = Math.max(20, hpMax + diff * 20); // mesma regra do level up: +20 de vida máxima por nível
    setLvl(n);
    setXpNext(nextXpNext);
    setXp(x => Math.min(x, nextXpNext - 1));
    setHpMax(newHpMax);
    setHp(h => (diff > 0 ? newHpMax : Math.max(1, Math.min(h, newHpMax))));
    addLog(`Admin: nível definido para ${n}.`, "levelup");
  };
  const adminSetXp = (v: number) => {
    const n = adminClamp(v, 0, Math.max(0, xpNext - 1));
    setXp(n);
    addLog(`Admin: XP definido para ${n.toLocaleString("pt-BR")}.`, "equip");
  };
  const adminStatRows: { key: string; label: string; current: string; hint: string; apply: (v: number) => void; reset: () => void }[] = [
    { key: "attack", label: "Ataque", current: String(bonusDamage), hint: `0 a ${ADMIN_STAT_MAX}`, apply: adminSetAttack, reset: () => adminSetAttack(adminClassAttack()) },
    { key: "defense", label: "Defesa", current: String(defense), hint: `0 a ${ADMIN_STAT_MAX}`, apply: adminSetDefense, reset: () => adminSetDefense(adminClassDefense()) },
    { key: "speed", label: "Velocidade (%)", current: `${speed}%`, hint: "10 a 500 (100 = normal)", apply: adminSetSpeed, reset: () => adminSetSpeed(100) },
    { key: "level", label: "Nível", current: String(lvl), hint: `1 a ${ADMIN_MAX_LEVEL}`, apply: adminSetLevel, reset: () => adminSetLevel(1) },
    { key: "xp", label: "XP", current: `${xp}/${xpNext}`, hint: `0 a ${Math.max(0, xpNext - 1)}`, apply: adminSetXp, reset: () => adminSetXp(0) },
  ];

  const adminConsumables = [
    { id: "pocao", label: "Poção de Cura", count: invPocao, set: setInvPocao },
    { id: "pocaoMaior", label: "Poção Maior", count: invPocaoMaior, set: setInvPocaoMaior },
    { id: "elixir", label: "Elixir de Vida", count: invElixir, set: setInvElixir },
    { id: "bomba", label: "Bomba de Fumaça", count: invBomba, set: setInvBomba },
    { id: "pocaoEnergia", label: "Poção de Energia", count: invPocaoEnergia, set: setInvPocaoEnergia },
    { id: "pedraAmolar", label: "Pedra de Amolar", count: invPedraAmolar, set: setInvPedraAmolar },
  ];
  const adminEquipment = [
    { id: "boots", label: "Botas de Ferro", note: "+15m por exploração", owned: hasBoots, set: setHasBoots, atk: 0, def: 0, hp: 0 },
    { id: "ring", label: "Anel Rúnico", note: "+5 dano", owned: hasRing, set: setHasRing, atk: 5, def: 0, hp: 0 },
    { id: "helmet", label: "Capacete de Aço", note: "+20 vida máx.", owned: hasHelmet, set: setHasHelmet, atk: 0, def: 0, hp: 20 },
    { id: "cape", label: "Capa da Escuridão", note: "+8 DEF", owned: hasCape, set: setHasCape, atk: 0, def: 8, hp: 0 },
    { id: "amulet", label: "Amuleto Místico", note: "+30 vida máx., +5 DEF", owned: hasAmulet, set: setHasAmulet, atk: 0, def: 5, hp: 30 },
  ];
  const adminItemChange = (item: (typeof adminConsumables)[number], mode: "add" | "remove" | "set", qty?: number) => {
    const q = adminClamp(qty ?? adminQty[item.id] ?? "1", 0, 9999);
    const next = mode === "add" ? Math.min(9999, item.count + q) : mode === "remove" ? Math.max(0, item.count - q) : q;
    item.set(next);
    addLog(`Admin: ${item.label} → ${next}.`, "gain");
  };
  // Equipamentos aplicam/revertem os mesmos bônus da loja (soma única, para não errar a vida máxima).
  const adminEquipChange = (list: typeof adminEquipment, give: boolean) => {
    const sel = list.filter(e => e.owned !== give);
    if (!sel.length) return;
    const s = give ? 1 : -1;
    const atk = sel.reduce((a, e) => a + e.atk, 0);
    const def = sel.reduce((a, e) => a + e.def, 0);
    const hpB = sel.reduce((a, e) => a + e.hp, 0);
    sel.forEach(e => e.set(give));
    if (atk) setBonusDamage(d => Math.max(0, d + s * atk));
    if (def) setDefense(d => Math.max(0, d + s * def));
    if (hpB) {
      const nm = Math.max(20, hpMax + s * hpB);
      setHpMax(nm);
      setHp(h => (give ? h + hpB : Math.max(1, Math.min(h, nm))));
    }
    addLog(`Admin: ${sel.map(e => e.label).join(", ")} ${give ? "adicionado(s)" : "removido(s)"}.`, "gain");
  };
  const adminClearInventory = () => {
    adminConsumables.forEach(c => c.set(0));
    adminEquipChange(adminEquipment, false);
    addLog("Admin: inventário limpo.", "tired");
  };
  const adminApplyEffect = (id: EffectId, durSeconds?: number) => {
    const dur = adminClamp(durSeconds ?? adminEffDuration, 1, 3600);
    setEffects(prev => [...prev.filter(e => e.id !== id), { id, remaining: dur }]);
    addLog(`Admin: ${EFFECT_DEFS[id].label} aplicado por ${dur}s.`, EFFECT_DEFS[id].kind === "buff" ? "gain" : "tired");
  };
  const adminRemoveEffect = (id: EffectId) => {
    setEffects(prev => prev.filter(e => e.id !== id));
    addLog(`Admin: ${EFFECT_DEFS[id].label} removido.`, "default");
  };
  const adminClearEffects = () => {
    setEffects([]);
    addLog("Admin: todos os efeitos removidos.", "default");
  };
  const adminCoins = (op: "set" | "add" | "remove" | "zero" | "max", v = 0) => {
    const val = Math.max(0, Math.floor(Number(v) || 0));
    const fmt = (n: number) => `$${n.toLocaleString("pt-BR")}`;
    setCoins(c => {
      const next = op === "set" ? Math.min(OWNER_ACHIEVEMENT_COINS, val)
        : op === "add" ? Math.min(OWNER_ACHIEVEMENT_COINS, c + val)
        : op === "remove" ? Math.max(0, c - val)
        : op === "zero" ? 0 : OWNER_ACHIEVEMENT_COINS;
      addLog(`Admin: moedas → ${fmt(next)}.`, next >= c ? "gain" : "tired");
      setAdminCoinInput(String(next));
      return next;
    });
  };
  // Aplica um comando (vindo do próprio painel ou de outro jogador pelo servidor) em ESTE jogador
  const adminApplyCmd = (cmd: AdminCmd) => {
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    switch (cmd.k) {
      case "stat": {
        const row = adminStatRows.find(r => r.key === str(cmd.stat));
        if (!row) return;
        if (cmd.op === "reset") row.reset(); else row.apply(Number(cmd.v) || 0);
        return;
      }
      case "item": {
        const item = adminConsumables.find(i => i.id === str(cmd.item));
        const op = str(cmd.op);
        if (item && (op === "add" || op === "remove" || op === "set")) adminItemChange(item, op, Number(cmd.q));
        return;
      }
      case "equip": {
        const e = adminEquipment.find(x => x.id === str(cmd.item));
        if (e) adminEquipChange([e], cmd.give === true);
        return;
      }
      case "clearInv": adminClearInventory(); return;
      case "effect": {
        const id = str(cmd.id);
        if (id in EFFECT_DEFS) adminApplyEffect(id as EffectId, Number(cmd.dur));
        return;
      }
      case "effectRemove": {
        const id = str(cmd.id);
        if (id in EFFECT_DEFS) adminRemoveEffect(id as EffectId);
        return;
      }
      case "effectsClear": adminClearEffects(); return;
      case "petAdd": {
        const id = str(cmd.pet) as PetId;
        if (!PETS.some(p => p.id === id)) return;
        setOwnedPets(prev => prev.includes(id) ? prev : [...prev, id]);
        addLog(`Admin: pet ${PETS.find(p => p.id === id)?.name} adicionado permanentemente.`, "gain");
        return;
      }
      case "petRemove": {
        const id = str(cmd.pet) as PetId;
        if (!PETS.some(p => p.id === id)) return;
        setOwnedPets(prev => prev.filter(p => p !== id));
        setActivePet(prev => prev === id ? null : prev);
        addLog(`Admin: pet ${PETS.find(p => p.id === id)?.name} removido.`, "tired");
        return;
      }
      case "coins": {
        const op = str(cmd.op);
        if (op === "set" || op === "add" || op === "remove" || op === "zero" || op === "max") adminCoins(op, Number(cmd.v));
        return;
      }
    }
  };
  adminCmdHandlerRef.current = (cmd, from) => {
    adminApplyCmd(cmd);
    addLog(`⚙️ ${from} alterou algo em você.`, "gain");
  };
  // Alvo do painel: "self" ou outro jogador online da sala co-op
  const adminTargets = coop.room ? coop.room.players.filter(p => p.id !== coop.room!.youId && p.online) : [];
  const adminTargetObj = adminTarget === "self" ? null : adminTargets.find(p => p.id === adminTarget) ?? null;
  const adminRemote = adminTargetObj !== null;
  const adminRun = (cmd: AdminCmd) => {
    if (!isOwner) return;
    if (adminTarget === "self") { adminApplyCmd(cmd); return; }
    if (!adminTargetObj) {
      toast({ title: "Esse jogador saiu da sala", description: "Escolha o alvo de novo.", variant: "destructive" });
      setAdminTarget("self");
      return;
    }
    coop.adminCmd(adminTargetObj.id, cmd);
  };
  const admInputCls = "w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-sm text-white outline-none focus:border-red-400/60";

  const limitedAdminCoins = (op: "set" | "add" | "remove" | "zero", value = 0) => {
    const amount = Math.max(0, Math.floor(Number(value) || 0));
    setCoins(current => {
      const next = op === "set" ? Math.min(500000, amount)
        : op === "add" ? Math.min(500000, current + amount)
        : op === "remove" ? Math.max(0, current - amount) : 0;
      addLog(`Admin limitado: moedas → $${next.toLocaleString("pt-BR")}.`, next >= current ? "gain" : "tired");
      setAdminCoinInput(String(next));
      return next;
    });
  };

  const isNight = climate === "Noite";
  const inBattle = battlePhase !== "idle";
  const phoneLandscape = deviceType === "celular" && isLandscape;
  const renderQuality = resolveGraphicsQuality(graphicsQuality, deviceType);
  const joystickDisabled =
    inBattle || isSetupOpen || isClassSelectionOpen || isGameOver || isMarketOpen ||
    isInventoryOpen || isAchOpen || isPvpOpen || isCoopOpen || isDailyOpen || isAdminPanelOpen ||
    showIntroCutscene || showSukunaCutscene;
  const runMobileMenuAction = (action: () => void) => {
    action();
    if (phoneLandscape) setIsMobileActionMenuOpen(false);
  };

  useEffect(() => {
    if (joystickDisabled && (moveVector.x !== 0 || moveVector.y !== 0)) {
      setMoveVector({ x: 0, y: 0 });
    }
  }, [joystickDisabled, moveVector.x, moveVector.y]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!joystickDisabled && Math.hypot(mobileMoveRef.current.x, mobileMoveRef.current.y) > 0.12) {
        movementTickRef.current();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deviceType, joystickDisabled]);

  // Teclado: usa refs para manter os handlers atuais sem recriar os listeners
  // a cada render (o cleanup antigo zerava o WASD durante o movimento).
  const keyboardActionsRef = useRef({ handleBattle, handleRest, handleWork, performBattleAction, battlePhase });
  keyboardActionsRef.current = { handleBattle, handleRest, handleWork, performBattleAction, battlePhase };

  // Computador: WASD move o personagem; atalhos funcionam mesmo se o save
  // antigo ainda estiver marcado como celular em um navegador desktop.
  useEffect(() => {
    const hasDesktopKeyboard = deviceType === "computador" ||
      (window.innerWidth >= 768 && window.matchMedia("(pointer: fine)").matches);
    if (!hasDesktopKeyboard) return;
    const blocked = () =>
      isSetupOpen || isClassSelectionOpen || isGameOver || isMarketOpen ||
      isInventoryOpen || isAchOpen || isPvpOpen || isCoopOpen || isDailyOpen || isAdminPanelOpen ||
      showIntroCutscene || showSukunaCutscene;
    const updateMovement = () => {
      const keys = pressedKeysRef.current;
      setMoveVector({
        x: (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0),
        y: (keys.has("s") ? 1 : 0) - (keys.has("w") ? 1 : 0),
      });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      const key = event.key.toLowerCase();
      const gameKeys = ["w", "a", "s", "d", "z", "x", "q", "c", "v", "b", "n", "p", "m", "shift", " "];
      if (!gameKeys.includes(key)) return;
      // M abre/fecha o mercado; o atalho deve continuar funcionando para fechar a loja.
      if (key === "m") {
        event.preventDefault();
        if (isMarketOpen) { setIsMarketOpen(false); return; }
        if (inBattle || isSetupOpen || isClassSelectionOpen || isGameOver || isInventoryOpen || isAchOpen || isPvpOpen || isCoopOpen || isDailyOpen || isAdminPanelOpen || showIntroCutscene || showSukunaCutscene) return;
        setIsMarketOpen(true);
        return;
      }
      if (blocked()) return;
      event.preventDefault();
      if (event.repeat && !["w", "a", "s", "d"].includes(key)) return;
      // X inicia um encontro quando estiver explorando e ataca no próprio turno.
      // Q usa a habilidade SUPER durante o turno do jogador.
      if (key === "x") {
        if (keyboardActionsRef.current.battlePhase === "idle") keyboardActionsRef.current.handleBattle();
        else if (keyboardActionsRef.current.battlePhase === "playerTurn") keyboardActionsRef.current.performBattleAction("attack");
        return;
      }
      if (key === "q") {
        if (keyboardActionsRef.current.battlePhase === "playerTurn") keyboardActionsRef.current.performBattleAction("super");
        return;
      }
      if (key === "shift") { if (!inBattle) setIsCrouching(true); return; }
      if (key === " ") { if (!inBattle) setJumpSignal((v) => v + 1); return; }
      if (inBattle) return;
      switch (key) {
        case "z": setIsPvpOpen(true); return;
        case "c": setIsCoopOpen(true); return;
        case "v": keyboardActionsRef.current.handleRest(); return;
        case "b": keyboardActionsRef.current.handleWork(); return;
        case "n": setIsDailyOpen(true); return;
        case "p": setIsPetsOpen(true); return;
        default:
          pressedKeysRef.current.add(key);
          updateMovement();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "shift") { setIsCrouching(false); return; }
      if (!["w", "a", "s", "d"].includes(key)) return;
      pressedKeysRef.current.delete(key);
      updateMovement();
    };
    const clearMovement = () => {
      pressedKeysRef.current.clear();
      setIsCrouching(false);
      setMoveVector({ x: 0, y: 0 });
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearMovement);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearMovement);
      clearMovement();
    };
  }, [deviceType, inBattle, isSetupOpen, isClassSelectionOpen, isGameOver, isMarketOpen, isInventoryOpen, isAchOpen, isPvpOpen, isCoopOpen, isDailyOpen, isAdminPanelOpen, showIntroCutscene, showSukunaCutscene]);

  // Player x position during battle (lunge forward when attacking)
  const playerBattleX = battlePhase === "playerAttack" || battlePhase === "playerSkill" ? 200 : inBattle ? 80 : charPos;
  const enemyX = battlePhase === "entering" ? 380 : battlePhase === "fleeing" ? 420 : 280;

  return (
    <div className={`${phoneLandscape ? "fixed inset-0 h-[100dvh] min-h-0 w-[100dvw] items-stretch justify-start" : "min-h-[100dvh] items-center justify-center"} w-full flex bg-black overflow-hidden relative selection:bg-cyan-500/30`}>
      {/* Background Decor */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-20">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-[120px]" />
      </div>

      <Card className={`w-full ${deviceType === "computador" || phoneLandscape ? "max-w-none h-[100dvh] flex-row rounded-none" : "max-w-[420px] h-[100dvh] sm:h-[860px] flex-col sm:rounded-3xl"} flex ${phoneLandscape ? "border-0 bg-black shadow-none ring-0 backdrop-blur-0" : "bg-card/90 backdrop-blur-md border-card-border shadow-2xl ring-1 ring-white/5"} relative z-10 overflow-hidden`}>
        {deviceType === "celular" && !isLandscape && !isSetupOpen && !isClassSelectionOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-6 text-center">
            <section className="w-full max-w-sm rounded-2xl border border-cyan-300/25 bg-slate-950 p-6 shadow-2xl">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-400/10 text-cyan-200">
                <Maximize2 className="h-6 w-6" />
              </div>
              <h2 className="font-mono text-lg font-black tracking-wide text-white">JOGUE NA PAISAGEM</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                {isImmersive
                  ? "Gire o celular para a horizontal para abrir o mundo 3D em tela cheia."
                  : "Toque para tentar abrir em tela cheia e girar o celular. Se o navegador não girar, vire o aparelho manualmente."}
              </p>
              <Button
                type="button"
                data-testid="button-enter-mobile-landscape"
                onClick={() => void requestLandscapeOrientation()}
                className="mt-5 h-12 w-full rounded-xl bg-cyan-500 font-mono text-xs font-black tracking-widest text-slate-950 hover:bg-cyan-400"
              >
                {isImmersive ? "TENTAR PAISAGEM" : "INICIAR EM TELA CHEIA"}
              </Button>
            </section>
          </div>
        )}
        {phoneLandscape && !isImmersive && (
          <button
            type="button"
            data-testid="button-enter-fullscreen"
            onClick={() => void requestLandscapeOrientation()}
            aria-label="Entrar em tela cheia"
            className="absolute left-1/2 top-2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-cyan-300/50 bg-slate-950/90 px-3 py-1.5 font-mono text-[9px] font-black tracking-widest text-cyan-100 shadow-lg"
          >
            <Maximize2 className="h-3 w-3" />
            TELA CHEIA
          </button>
        )}
        {/* SAVE INDICATOR + RESET (top-right floating) */}
        <div className={`${phoneLandscape ? "hidden" : "absolute top-2 right-2 z-50 flex items-center gap-1"}`}>
          <select
            aria-label="Qualidade gráfica"
            title={`Qualidade gráfica: ${qualityLabel(graphicsQuality, renderQuality)}`}
            value={graphicsQuality}
            onChange={(event) => setGraphicsQuality(event.target.value as GraphicsQuality)}
            className="max-w-[96px] rounded-md border border-cyan-300/25 bg-slate-950/90 px-1.5 py-1 font-mono text-[9px] font-bold text-cyan-100 outline-none"
          >
            <option value="auto">GFX AUTO</option>
            <option value="ultra">GFX ULTRA</option>
            <option value="high">GFX ALTO</option>
            <option value="balanced">GFX MÉDIO</option>
            <option value="low">GFX LEVE</option>
          </select>
          <AnimatePresence>
            {savedFlash && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono uppercase tracking-wider"
              >
                <Check className="w-3 h-3" /> Salvo
              </motion.div>
            )}
          </AnimatePresence>
          <button
            onClick={handleResetGame}
            title="Reiniciar jogo"
            className="p-1.5 rounded-md bg-black/50 hover:bg-red-900/40 border border-white/10 hover:border-red-500/40 text-white/60 hover:text-red-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* LEFT PANEL (computador: col esquerda; celular: flex-col flex-none) */}
        <div className={deviceType === "computador"
          ? "flex h-full min-h-0 w-full flex-col overflow-hidden"
          : phoneLandscape
            ? "relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
            : "relative flex flex-col flex-none"}>

        {/* TOP STATUS HEADER */}
        <div className={`${phoneLandscape ? "hidden" : deviceType === "celular" ? "px-3 py-2" : "p-4 sm:p-5"} bg-black/40 border-b border-white/5 font-mono text-xs tracking-tight`}>
          {/* Player name + admin badge + difficulty */}
          {playerName && (
            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
              {isOwner && <Crown className="w-3.5 h-3.5 text-red-400" />}
              {isAdmin && !isOwner && <Crown className="w-3.5 h-3.5 text-yellow-400" />}
              <span className={`text-[10px] font-bold uppercase tracking-widest ${isOwner ? "text-red-400" : isAdmin ? "text-yellow-400" : "text-white/50"}`}>
                {isOwner ? `[DONO] ${playerName}` : isAdmin ? `[ADMIN] ${playerName}` : playerName}
              </span>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => { setAdminCoinInput(String(coins)); setIsAdminPanelOpen(true); }}
                  title="Painel de administrador"
                  className="rounded border border-red-400/50 bg-red-950/60 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-red-200 hover:bg-red-800/70"
                >
                  PAINEL ADMIN
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setIsBanPanelOpen(true)}
                  title="Painel de banimento"
                  className="rounded border border-red-500/70 bg-red-900/70 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-red-100 hover:bg-red-800/80"
                >
                  🚫 BANIR
                </button>
              )}
              {isAdmin && !isOwner && (
                <button
                  type="button"
                  onClick={() => { setAdminCoinInput(String(Math.min(500000, coins))); setIsLimitedAdminPanelOpen(true); }}
                  title="Painel Mercado (ADM)"
                  className="rounded border border-yellow-400/40 bg-yellow-950/50 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-yellow-200 hover:bg-yellow-800/60"
                >
                  PAINEL MERCADO
                </button>
              )}
              {effects.map(e => (
                <span
                  key={e.id}
                  title={EFFECT_DEFS[e.id].desc}
                  className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${EFFECT_DEFS[e.id].kind === "buff" ? "border-emerald-500/40 bg-emerald-900/60 text-emerald-300" : "border-red-500/40 bg-red-900/60 text-red-300"}`}
                >
                  {EFFECT_DEFS[e.id].emoji} {EFFECT_DEFS[e.id].label} {e.remaining}s
                </span>
              ))}
              <button
                type="button"
                onClick={() => setIsClassSelectionOpen(true)}
                title="Ver e trocar de classe"
                className="ml-auto rounded border border-fuchsia-400/40 bg-fuchsia-950/50 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-fuchsia-200 hover:bg-fuchsia-800/60"
              >
                CLASSE: {playerClass ? CLASSES[playerClass].name : "ESCOLHER"}
              </button>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${
                difficulty === "facil"   ? "bg-emerald-900/60 text-emerald-400" :
                difficulty === "dificil" ? "bg-red-900/60 text-red-400" :
                                           "bg-blue-900/60 text-blue-400"
              }`}>
                {DIFF_LABEL[difficulty]}
              </span>
            </div>
          )}
          <div className={`grid ${deviceType === "celular" ? "gap-0.5" : "gap-1.5"} text-foreground/80 font-medium`}>
            <div className="flex justify-between items-center text-primary/90">
              <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> Nv: {lvl}</span>
              <span className={deviceType === "celular" ? "" : "pr-16"}>EXP: {xp}/{xpNext}</span>
            </div>
            <div className="flex justify-between items-center text-yellow-500/90">
              <span className="flex items-center gap-1"><Coins className="w-3 h-3" /> MOEDAS: ${coins}</span>
              <span>DIST: {distance}m</span>
            </div>
            <div className="flex justify-between items-center text-purple-400/90">
              <span className="flex items-center gap-1"><Sword className="w-3 h-3" /> EQUIP: {weapon}</span>
              <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> DEF: {defense}</span>
            </div>
            <div className={`flex justify-between items-center ${isNight ? "text-indigo-300/90" : "text-amber-400/90"}`}>
              <span className="flex items-center gap-1">
                {isNight ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                CLIMA: {climate}
              </span>
              {isNight && <span className="text-red-400/80 text-[10px] uppercase tracking-widest">+50% dano</span>}
            </div>
          </div>

          {/* XP bar */}
          <div className={`${deviceType === "celular" ? "mt-1.5" : "mt-3"} flex items-center gap-1.5`}>
            <span className="text-[9px] uppercase font-bold text-cyan-400 w-8 shrink-0">EXP</span>
            <div className="flex-1 h-1.5 bg-cyan-950/50 rounded-full overflow-hidden border border-cyan-900/50">
              <motion.div
                className="h-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                initial={{ width: `${(xp / xpNext) * 100}%` }}
                animate={{ width: `${(xp / xpNext) * 100}%` }}
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            </div>
            <span className="text-[9px] text-cyan-400 font-bold w-16 text-right shrink-0">{xp}/{xpNext}</span>
          </div>

          {/* HP bar */}
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-[9px] uppercase font-bold text-red-400 w-8 shrink-0">VIDA</span>
            <div className="flex-1 h-1.5 bg-red-950/50 rounded-full overflow-hidden border border-red-900/50">
              <motion.div
                className="h-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                initial={{ width: `${(hp / hpMax) * 100}%` }}
                animate={{ width: `${(hp / hpMax) * 100}%` }}
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            </div>
            <span className="text-[9px] text-red-400 font-bold w-16 text-right shrink-0">{hp}/{hpMax}</span>
          </div>

          {/* ENERGIA bar */}
          <div className="mt-1 flex items-center gap-1.5">
            <span className={`text-[9px] uppercase font-bold w-8 shrink-0 flex items-center gap-0.5 ${energia < 20 ? "text-red-400 animate-pulse" : "text-amber-400"}`}>
              <Flame className="w-2.5 h-2.5" />EN
            </span>
            <div className="flex-1 h-1.5 bg-amber-950/50 rounded-full overflow-hidden border border-amber-900/50">
              <motion.div
                className={`h-full shadow-[0_0_10px_rgba(245,158,11,0.5)] ${energia < 20 ? "bg-red-500" : "bg-amber-400"}`}
                initial={{ width: `${(energia / energiaMax) * 100}%` }}
                animate={{ width: `${(energia / energiaMax) * 100}%` }}
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            </div>
            <span className={`text-[9px] font-bold w-16 text-right shrink-0 ${energia < 20 ? "text-red-400" : "text-amber-400"}`}>{energia}/{energiaMax}</span>
          </div>
        </div>

        {/* A cena 3D é compartilhada; Scene3D usa Scene2D somente se WebGL faltar. */}
        <Scene3D
          playerClass={playerClass}
          isNight={isNight}
          battlePhase={battlePhase}
          enemy={enemy}
          charPos={charPos}
          playerShake={playerShake}
          enemyShake={enemyShake}
          floatingDamage={floatingDamage}
          mapTheme={mapTheme}
          quality={renderQuality}
          mobileControls={deviceType === "celular"}
          desktopControls={deviceType === "computador"}
          landscapeMobile={phoneLandscape}
          moveVector={moveVector}
          isCrouching={isCrouching}
          jumpSignal={jumpSignal}
          playerScale={playerClass === "tamagoshi" && tamaEvolved ? TAMAGOSHI_EVOLVED_SCALE : 1}
          ownedPets={ownedPets}
          onWorldEvent={(e) => worldEventRef.current(e)}
          coop={coop.room && coop.inRoom ? {
            enemy: coop.room.enemy,
            localId: coop.room.youId,
            ownerId: coop.room.ownerId,
            players: coop.room.players,
            remotePos: coop.remotePos,
            teleport: coop.teleport,
            fx: coop.fx,
            onLocalPosition: coop.sendMove,
          } : undefined}
        />
        {phoneLandscape && inBattle && (
          <div
            role="status"
            aria-label="Informações da batalha"
            data-testid="mobile-battle-hud"
            className="pointer-events-none absolute left-1/2 top-3 z-20 w-[min(360px,calc(100%-10rem))] -translate-x-1/2 rounded-xl border border-red-300/30 bg-slate-950/90 px-3 py-2 font-mono shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 text-[10px] font-black uppercase tracking-widest">
              <span className="truncate text-red-200">{enemy?.name ?? "BATALHA"}</span>
              <span className="shrink-0 text-white/50">{battlePhase === "victory" ? "VITÓRIA" : "EM COMBATE"}</span>
            </div>
            {enemy && (
              <div className="mt-1.5 flex items-center gap-2">
                <span className="w-8 shrink-0 text-[8px] font-bold text-red-300">INIMIGO</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-red-950">
                  <div className="h-full rounded-full bg-red-500 transition-all" style={{ width: `${Math.max(0, (enemy.hp / enemy.hpMax) * 100)}%` }} />
                </div>
                <span className="w-14 shrink-0 text-right text-[8px] text-red-200">{enemy.hp}/{enemy.hpMax}</span>
              </div>
            )}
            <div className="mt-1 flex items-center gap-2">
              <span className="w-8 shrink-0 text-[8px] font-bold text-emerald-300">VOCÊ</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-emerald-950">
                <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${Math.max(0, (hp / hpMax) * 100)}%` }} />
              </div>
              <span className="w-14 shrink-0 text-right text-[8px] text-emerald-200">{hp}/{hpMax}</span>
            </div>
          </div>
        )}
        {deviceType === "celular" && (
          <>
            <VirtualJoystick disabled={joystickDisabled} onMove={setMoveVector} />
            {!inBattle && (
              <div className="absolute bottom-5 left-[124px] z-40 flex flex-col gap-3 sm:bottom-7 sm:left-[145px]" aria-label="Controles de movimento">
                <Button type="button" aria-label="Pular" title="Pular" disabled={joystickDisabled} onClick={() => setJumpSignal((v) => v + 1)} className="h-12 w-12 rounded-full border border-cyan-200/60 bg-cyan-700/85 p-0 text-lg font-black text-white shadow-lg active:scale-95 disabled:opacity-40">↑</Button>
                <Button type="button" aria-label="Agachar" title="Segure para agachar" disabled={joystickDisabled} onPointerDown={(e) => { e.preventDefault(); setIsCrouching(true); }} onPointerUp={() => setIsCrouching(false)} onPointerCancel={() => setIsCrouching(false)} onPointerLeave={() => setIsCrouching(false)} className={`h-12 w-12 rounded-full border border-amber-200/60 p-0 text-lg font-black text-white shadow-lg active:scale-95 disabled:opacity-40 ${isCrouching ? "bg-amber-500" : "bg-slate-800/85"}`}>↓</Button>
              </div>
            )}
            {inBattle && (
              <div
                data-testid="mobile-battle-actions"
                className="absolute bottom-3 right-3 z-40 flex flex-col gap-2 sm:bottom-5 sm:right-5"
                aria-label="Ações de combate"
              >
                <Button
                  onClick={() => performBattleAction("attack")}
                  disabled={battlePhase !== "playerTurn"}
                  className="h-10 min-w-[112px] border border-red-300/40 bg-red-700/95 px-3 text-[11px] font-black tracking-wider text-white shadow-lg disabled:opacity-40"
                >
                  <Sword className="mr-1.5 h-4 w-4" /> ATAQUE
                </Button>
                <Button
                  onClick={() => performBattleAction("defend")}
                  disabled={battlePhase !== "playerTurn"}
                  className="h-10 min-w-[112px] border border-blue-300/40 bg-blue-700/95 px-3 text-[11px] font-black tracking-wider text-white shadow-lg disabled:opacity-40"
                >
                  <Shield className="mr-1.5 h-4 w-4" /> DEFESA
                </Button>
                <Button
                  onClick={() => performBattleAction("super")}
                  disabled={battlePhase !== "playerTurn" || !playerClass || skillCooldown > 0 || (playerClass === "tamagoshi" && tamaEvolved)}
                  title={playerClass ? CLASSES[playerClass].skillDesc : "Escolha uma classe"}
                  className="h-10 min-w-[112px] border border-violet-300/40 bg-violet-700/95 px-3 text-[11px] font-black tracking-wider text-white shadow-lg disabled:opacity-40"
                >
                  <Zap className="mr-1.5 h-4 w-4" /> SUPER
                </Button>
              </div>
            )}
          </>
        )}
        {coop.inRoom && (
          <CoopHud
            coop={coop}
            classLabel={(cls) => CLASSES[cls as PlayerClass]?.name ?? cls}
            desktop={deviceType === "computador"}
            onOpenRoom={() => setIsCoopOpen(true)}
          />
        )}

        </div>{/* end LEFT PANEL */}

        {/* RIGHT PANEL (computador: col direita; celular: flex-col flex-1) */}
        <div className={deviceType === "computador"
          ? "hidden"
          : phoneLandscape
            ? isMobileActionMenuOpen
              ? "absolute inset-y-2 right-2 z-40 flex w-[min(320px,46vw)] min-w-[220px] flex-col overflow-hidden rounded-2xl border border-cyan-300/30 bg-slate-950/95 shadow-2xl"
              : "hidden"
            : "flex flex-col flex-1 min-h-0"}>

        {phoneLandscape && (
          <div className="flex shrink-0 flex-col gap-2 border-b border-white/10 px-3 py-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-black tracking-[0.18em] text-cyan-200">MENU DO JOGO</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="button-reset-mobile-game"
                  onClick={handleResetGame}
                  aria-label="Reiniciar jogo"
                  title="Reiniciar jogo"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-testid="button-exit-mobile-fullscreen"
                  onClick={() => void leaveLandscapeFullscreen()}
                  aria-label="Sair da tela cheia"
                  title="Sair da tela cheia"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                >
                  <Minimize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-testid="button-close-mobile-actions"
                  onClick={() => setIsMobileActionMenuOpen(false)}
                  aria-label="Fechar menu de ações"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[8px] font-bold tracking-widest text-white/45">GRÁFICOS</span>
              <select
                aria-label="Qualidade gráfica"
                data-testid="mobile-graphics-quality"
                title={`Qualidade gráfica: ${qualityLabel(graphicsQuality, renderQuality)}`}
                value={graphicsQuality}
                onChange={(event) => setGraphicsQuality(event.target.value as GraphicsQuality)}
                className="min-w-0 flex-1 rounded-md border border-cyan-300/25 bg-black/70 px-1.5 py-1 font-mono text-[9px] font-bold text-cyan-100 outline-none"
              >
                <option value="auto">GFX AUTO</option>
                <option value="ultra">GFX ULTRA</option>
                <option value="high">GFX ALTO</option>
                <option value="balanced">GFX MÉDIO</option>
                <option value="low">GFX LEVE</option>
              </select>
            </div>
          </div>
        )}

        {/* ACTION LOG */}
        <div className={`${phoneLandscape ? "hidden" : "flex-1 p-4"} bg-black overflow-y-auto font-mono text-xs border-b border-white/5 shrink shadow-inner flex flex-col min-h-0`}>
          <div className="flex-1 flex flex-col justify-end space-y-1.5">
            <AnimatePresence initial={false}>
              {logs.map((log) => {
                let colorClass = "text-emerald-400";
                if (log.type === "damage") colorClass = "text-red-400";
                if (log.type === "heal") colorClass = "text-yellow-400";
                if (log.type === "gain") colorClass = "text-yellow-300";
                if (log.type === "equip") colorClass = "text-purple-400";
                if (log.type === "rest") colorClass = "text-fuchsia-400";
                if (log.type === "climate-night") colorClass = "text-indigo-300";
                if (log.type === "climate-day") colorClass = "text-amber-300";
                if (log.type === "levelup") colorClass = "text-yellow-300 font-bold";
                if (log.type === "victory") colorClass = "text-lime-300 font-bold";
                if (log.type === "encounter") colorClass = "text-orange-300";
                if (log.type === "tired") colorClass = "text-amber-400 italic";

                return (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -10, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    className={`flex gap-2 ${colorClass}`}
                  >
                    <span className="opacity-50 select-none">{'>'}</span>
                    <span>{log.text}</span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            <div ref={logsEndRef} />
          </div>
        </div>

        {/* ACTION BUTTONS — no PC ficam dentro do menu superior */}
        <div className={deviceType === "computador"
          ? `absolute top-14 left-1/2 z-40 w-[min(620px,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-cyan-400/25 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-xl ${showKeyGuide ? "block" : "hidden"}`
          : phoneLandscape
            ? "min-h-0 flex-1 content-start overflow-y-auto bg-transparent p-2 grid grid-cols-2 gap-1.5"
            : "p-3 grid grid-cols-2 gap-2 bg-card shrink-0"}>
          {deviceType === "computador" && (
            <div className="mb-3 rounded-xl border border-cyan-400/30 bg-cyan-950/35 p-3">
              <div className="mb-2 flex items-center gap-2 font-mono text-xs font-black tracking-widest text-cyan-200">
                <Keyboard className="h-4 w-4" /> COMANDOS — CONTROLES DO PC
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["W A S D", "Mover personagem"],
                  ["ESPAÇO", "Pular"],
                  ["SHIFT", "Agachar (segure)"],
                  ["Z", "Arena PvP"],
                  ["X", "Iniciar monstro / atacar no seu turno"],
                  ["Q", "Usar habilidade SUPER"],
                  ["C", "Co-op"],
                  ["V", "Descansar"],
                  ["B", "Trabalhar"],
                  ["N", "Missões diárias"],
                  ["P", "Pets"],
                  ["M", "Abrir mercado (loja)"],
                ].map(([key, description]) => (
                  <div key={key} className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/35 px-2 py-2">
                    <kbd className="min-w-9 rounded-md border border-cyan-300/40 bg-slate-900 px-2 py-1 text-center font-mono text-xs font-black text-cyan-200">{key}</kbd>
                    <span className="font-mono text-[10px] text-white/80">{description}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[9px] font-mono text-white/45">Segure SHIFT para agachar. Use ESPAÇO para pular. Clique em CONTROLES para consultar este guia.</p>
            </div>
          )}
          {deviceType === "computador" && (
            <div className="mb-3 overflow-hidden rounded-xl border border-white/10 bg-black/45">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 font-mono text-[10px] font-bold tracking-[0.18em] text-cyan-300">
                <span>INFORMAÇÕES DA RUN</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/45">{logs.length} eventos</span>
              </div>
              <div className="max-h-44 overflow-y-auto p-3 font-mono text-[11px] shadow-inner">
                {logs.length === 0 ? (
                  <p className="text-white/40">Use W, A, S ou D para começar sua aventura.</p>
                ) : (
                  <AnimatePresence initial={false}>
                    {logs.map((log) => {
                      let colorClass = "text-emerald-400";
                      if (log.type === "damage") colorClass = "text-red-400";
                      if (log.type === "heal") colorClass = "text-yellow-400";
                      if (log.type === "gain") colorClass = "text-yellow-300";
                      if (log.type === "equip") colorClass = "text-purple-400";
                      if (log.type === "rest") colorClass = "text-fuchsia-400";
                      if (log.type === "climate-night") colorClass = "text-indigo-300";
                      if (log.type === "climate-day") colorClass = "text-amber-300";
                      if (log.type === "levelup") colorClass = "text-yellow-300 font-bold";
                      if (log.type === "victory") colorClass = "text-lime-300 font-bold";
                      if (log.type === "encounter") colorClass = "text-orange-300";
                      if (log.type === "tired") colorClass = "text-amber-400 italic";
                      return (
                        <motion.div key={log.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className={`flex gap-2 ${colorClass}`}>
                          <span className="opacity-50 select-none">{'>'}</span>
                          <span>{log.text}</span>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                )}
              </div>
            </div>
          )}
          {playerClass === "advogado" && (
            <div className="col-span-full rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-1 text-center font-mono text-[11px] font-bold uppercase tracking-widest text-red-300">
              ⚖️ Dano acumulado no Livro: {justicePool}
            </div>
          )}
          {inBattle && deviceType === "computador" && (
            <div className="col-span-full grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/35 p-2">
              <Button onClick={() => performBattleAction("attack")} disabled={battlePhase !== "playerTurn"} className="h-12 bg-red-600 hover:bg-red-500 font-black tracking-wide disabled:opacity-40"><Sword className="w-4 h-4 mr-1"/>ATAQUE BASE</Button>
              <Button onClick={() => performBattleAction("defend")} disabled={battlePhase !== "playerTurn"} className="h-12 bg-blue-700 hover:bg-blue-600 font-black tracking-wide disabled:opacity-40"><Shield className="w-4 h-4 mr-1"/>DEFESA -20%</Button>
              <Button onClick={() => performBattleAction("super")} disabled={battlePhase !== "playerTurn" || !playerClass || skillCooldown > 0 || (playerClass === "tamagoshi" && tamaEvolved)} title={playerClass ? CLASSES[playerClass].skillDesc : "Escolha uma classe"} className="h-12 bg-violet-700 hover:bg-violet-600 font-black tracking-wide disabled:opacity-40"><Zap className="w-4 h-4 mr-1"/>SUPER</Button>
              <div className="col-span-full text-center text-[10px] font-mono text-white/60">{battlePhase === "playerTurn" ? "SUA VEZ — escolha uma ação" : battlePhase === "enemyAttack" ? "VEZ DO INIMIGO" : "AÇÃO EM ANDAMENTO"}{skillCooldown > 0 ? ` · SUPER: ${skillCooldown} batalhas` : ""}</div>
            </div>
          )}
          <div className={deviceType === "computador" ? "grid grid-cols-2 gap-2" : "contents"}>
          <Button
            onClick={() => runMobileMenuAction(handleWork)}
            disabled={inBattle}
            className="h-11 text-xs sm:text-sm font-bold tracking-widest bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_4px_0_rgb(5,150,105)] active:shadow-[0_0px_0_rgb(5,150,105)] active:translate-y-1 transition-all rounded-xl disabled:opacity-50"
          >
            TRABALHAR
          </Button>
          <Button
            onClick={() => runMobileMenuAction(handleBattle)}
            disabled={inBattle}
            className="h-11 text-xs sm:text-sm font-bold tracking-widest bg-red-600 hover:bg-red-500 text-white shadow-[0_4px_0_rgb(220,38,38)] active:shadow-[0_0px_0_rgb(220,38,38)] active:translate-y-1 transition-all rounded-xl disabled:opacity-50"
          >
            {deviceType === "computador" && <kbd className="mr-1 rounded bg-white/20 px-1.5 py-0.5 text-[10px]">A</kbd>}
            {playerClass === "sukuna" ? "DESMANTELAR" : playerClass === "advogado" ? "LIVRO DA JUSTIÇA" : playerClass === "tamagoshi" ? "TAMAGOSHI" : playerClass === "gulosao" ? "MICROFONE DOURADO" : playerClass === "leonardo_sim" ? "THOMPSON" : playerClass === "leonardo_nao" ? "MALDIÇÃO TRIPLA" : "BATALHAR"}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(handleSleep)}
            disabled={inBattle}
            className="h-11 text-xs sm:text-sm font-bold tracking-widest bg-indigo-700 hover:bg-indigo-600 text-white shadow-[0_4px_0_rgb(67,56,202)] active:shadow-[0_0px_0_rgb(67,56,202)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {deviceType === "computador" && <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">S</kbd>}
            <Moon className="w-4 h-4" />
            DORMIR
          </Button>
          <Button
            onClick={() => runMobileMenuAction(handleRest)}
            disabled={inBattle}
            className="h-11 text-xs sm:text-sm font-bold tracking-widest bg-fuchsia-700 hover:bg-fuchsia-600 text-white shadow-[0_4px_0_rgb(126,34,206)] active:shadow-[0_0px_0_rgb(126,34,206)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {deviceType === "computador" && <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">D</kbd>}
            <Bed className="w-4 h-4" />
            DESCANSAR
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsMarketOpen(true))}
            disabled={inBattle}
            className="h-11 text-xs sm:text-sm font-bold tracking-widest bg-orange-600 hover:bg-orange-500 text-white shadow-[0_4px_0_rgb(234,88,12)] active:shadow-[0_0px_0_rgb(234,88,12)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {deviceType === "computador" && <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">M</kbd>}
            MERCADO
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsInventoryOpen(true))}
            className="relative h-11 text-xs sm:text-sm font-bold tracking-widest bg-amber-700 hover:bg-amber-600 text-white shadow-[0_4px_0_rgb(146,64,14)] active:shadow-[0_0px_0_rgb(146,64,14)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2"
          >
            <Backpack className="w-4 h-4" />
            MOCHILA
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-yellow-400 text-black text-[10px] font-mono font-bold rounded-full flex items-center justify-center border-2 border-card shadow">
                {totalItems}
              </span>
            )}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsAchOpen(true))}
            className="relative h-11 text-xs sm:text-sm font-bold tracking-widest bg-violet-700 hover:bg-violet-600 text-white shadow-[0_4px_0_rgb(109,40,217)] active:shadow-[0_0px_0_rgb(109,40,217)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4" />
            TROFEUS
            {unlockedAch.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-yellow-400 text-black text-[10px] font-mono font-bold rounded-full flex items-center justify-center border-2 border-card shadow">
                {unlockedAch.length}
              </span>
            )}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsPvpOpen(true))}
            disabled={inBattle}
            className="relative h-11 text-xs sm:text-sm font-bold tracking-widest bg-cyan-700 hover:bg-cyan-600 text-white shadow-[0_4px_0_rgb(14,116,144)] active:shadow-[0_0px_0_rgb(14,116,144)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Users className="w-4 h-4" />
            {deviceType === "computador" && <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">X</kbd>}
            ARENA PVP
            {pvpStatus === "battle" && (
              <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-green-400 rounded-full border-2 border-card animate-pulse" />
            )}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsCoopOpen(true))}
            disabled={inBattle}
            className="relative col-span-2 h-11 text-xs sm:text-sm font-bold tracking-widest bg-emerald-700 hover:bg-emerald-600 text-white shadow-[0_4px_0_rgb(4,120,87)] active:shadow-[0_0px_0_rgb(4,120,87)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Users className="w-4 h-4" />
            CO-OP ATÉ 4 JOGADORES
            {coop.inRoom && (
              <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-green-400 rounded-full border-2 border-card animate-pulse" />
            )}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsPetsOpen(true))}
            className="relative col-span-2 h-11 text-xs sm:text-sm font-bold tracking-widest bg-violet-700 hover:bg-violet-600 text-white shadow-[0_4px_0_rgb(91,33,182)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2"
          >
            <span>🐾</span> PETS {activePet ? `— ${PETS.find(p => p.id === activePet)?.name}` : "— COLEÇÃO"}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(() => setIsDailyOpen(true))}
            className="relative col-span-2 h-11 text-xs sm:text-sm font-bold tracking-widest bg-yellow-600 hover:bg-yellow-500 text-white shadow-[0_4px_0_rgb(161,98,7)] active:shadow-[0_0px_0_rgb(161,98,7)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2"
          >
            <Star className="w-4 h-4" />
            MISSÕES DIÁRIAS
            {dailyMissions.some(m => m.completed && !m.claimed) && (
              <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-red-400 rounded-full border-2 border-card animate-pulse" />
            )}
          </Button>
          <Button
            onClick={() => runMobileMenuAction(handleClimateChange)}
            disabled={inBattle}
            className="col-span-2 h-11 text-xs sm:text-sm font-bold tracking-widest bg-slate-700 hover:bg-slate-600 text-white shadow-[0_4px_0_rgb(51,65,85)] active:shadow-[0_0px_0_rgb(51,65,85)] active:translate-y-1 transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CloudMoon className="w-4 h-4" />
            CLIMA
          </Button>
        </div>
        {phoneLandscape && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 px-3 py-2">
            <PwaInstallButton compact />
            <button
              type="button"
              data-testid="button-mobile-sign-out"
              onClick={() => void signOut({ redirectUrl: import.meta.env.BASE_URL || "/" })}
              className="h-8 rounded-lg border border-white/10 bg-white/5 px-3 font-mono text-[9px] font-bold tracking-widest text-white/70 hover:bg-white/10"
            >
              SAIR DA CONTA
            </button>
          </div>
        )}

        </div>

        </div>{/* end RIGHT PANEL */}

        {/* Botão de painel Admin para dono em modo paisagem mobile, acima do MENU */}
        {phoneLandscape && isOwner && !isMobileActionMenuOpen && (
          <button
            type="button"
            data-testid="button-open-owner-admin-landscape"
            onClick={() => { setAdminCoinInput(String(coins)); setIsAdminPanelOpen(true); }}
            title="Painel Admin — Gabriel"
            aria-label="Abrir Painel Admin"
            className="absolute right-0 top-[calc(50%-82px)] z-50 rounded-l-xl border border-red-400/50 border-r-0 bg-red-950/95 px-2 py-2 font-mono text-[8px] font-black tracking-wider text-red-100 shadow-xl backdrop-blur-md"
          >
            PAINEL ADMIN
          </button>
        )}
        {phoneLandscape && isOwner && !isMobileActionMenuOpen && (
          <button
            type="button"
            data-testid="button-open-owner-ban-landscape"
            onClick={() => setIsBanPanelOpen(true)}
            title="Painel de banimento — Gabriel"
            aria-label="Abrir Painel de Banimento"
            className="absolute right-0 top-[calc(50%-128px)] z-50 rounded-l-xl border border-red-500/70 border-r-0 bg-red-900/95 px-2 py-2 font-mono text-[8px] font-black tracking-wider text-red-100 shadow-xl backdrop-blur-md"
          >
            🚫 BANIR
          </button>
        )}

        {/* Painel Mercado para ADM (não-dono) em modo paisagem mobile */}
        {phoneLandscape && isAdmin && !isOwner && !isMobileActionMenuOpen && (
          <button
            type="button"
            data-testid="button-open-adm-market-landscape"
            onClick={() => { setAdminCoinInput(String(Math.min(500000, coins))); setIsLimitedAdminPanelOpen(true); }}
            title="Painel Mercado (ADM)"
            aria-label="Abrir Painel Mercado"
            className="absolute right-0 top-[calc(50%-82px)] z-50 rounded-l-xl border border-yellow-400/50 border-r-0 bg-yellow-950/95 px-2 py-2 font-mono text-[8px] font-black tracking-wider text-yellow-100 shadow-xl backdrop-blur-md"
          >
            PAINEL MERCADO
          </button>
        )}

        {phoneLandscape && !isMobileActionMenuOpen && (
          <button
            type="button"
            data-testid="button-open-mobile-actions"
            onClick={() => setIsMobileActionMenuOpen(true)}
            aria-label="Abrir menu de ações"
            aria-expanded={false}
            className="absolute right-0 top-1/2 z-40 flex h-[76px] -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-l-xl border border-r-0 border-cyan-300/35 bg-slate-950/90 px-2 text-cyan-100 shadow-xl backdrop-blur-md"
          >
            <Menu className="h-5 w-5" />
            <span className="font-mono text-[8px] font-black tracking-widest">MENU</span>
          </button>
        )}

        {/* CONTROLES — menu único no topo central do computador */}
        {deviceType === "computador" && (
          <div className="absolute left-1/2 top-3 z-50 -translate-x-1/2">
            <button
              type="button"
              onClick={() => setShowKeyGuide(value => !value)}
              aria-expanded={showKeyGuide}
              aria-label="Abrir aba de comandos e controles"
              className={`flex items-center gap-2 rounded-full border px-5 py-2 font-mono text-[10px] font-bold tracking-[0.2em] shadow-xl backdrop-blur-md transition ${
                showKeyGuide
                  ? "border-cyan-300/70 bg-cyan-950 text-cyan-100"
                  : "border-cyan-400/35 bg-slate-950/90 text-cyan-200 hover:border-cyan-300/70 hover:bg-slate-900"
              }`}
            >
              {showKeyGuide ? <X className="h-4 w-4" /> : <Keyboard className="h-4 w-4" />}
              {showKeyGuide ? "FECHAR" : "COMANDOS"}
            </button>
          </div>
        )}
      </Card>

      <IntroCutscene
        open={showIntroCutscene}
        isComputer={deviceType === "computador"}
        playerClass={playerClass ?? "guerreiro"}
        onFinish={() => {
          setShowIntroCutscene(false);
          setIntroSeen(true);
        }}
      />
      {showSukunaCutscene && (
        <SukunaDomainCutscene onFinish={() => setShowSukunaCutscene(false)} />
      )}

      {/* METEOR PROMPT (Gabriel only) */}
      <Dialog open={showMeteorPrompt} onOpenChange={() => {}}>
        <DialogContent
          className="bg-black border-red-900/60 sm:max-w-xs"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-red-400 text-lg font-bold font-mono tracking-widest text-center">
              ACESSO ADMIN
            </DialogTitle>
          </DialogHeader>
          <p className="text-center text-sm font-mono text-white/80 py-2">
            admin quer entrar na chuva?
          </p>
          <DialogFooter className="flex gap-2 sm:justify-center">
            <Button
              onClick={() => { setMapTheme("meteoro"); setShowMeteorPrompt(false); }}
              className="flex-1 bg-red-700 hover:bg-red-600 text-white font-bold font-mono tracking-widest"
            >
              SIM
            </Button>
            <Button
              onClick={() => setShowMeteorPrompt(false)}
              className="flex-1 bg-black/60 border border-white/20 text-white/70 hover:text-white font-bold font-mono tracking-widest"
            >
              NAO
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PETS DIALOG */}
      <Dialog open={isPetsOpen} onOpenChange={setIsPetsOpen}>
        <DialogContent className="bg-card border-violet-500/30 sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-violet-300 text-xl font-bold font-mono flex items-center gap-2">🐾 COMPANHEIROS</DialogTitle>
            <DialogDescription className="font-mono text-xs text-muted-foreground">Complete as missões diárias para encontrar pets. Cada pet só pode ser obtido uma vez.</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-3">
            <p className="text-xs font-bold font-mono text-yellow-300">MISSÕES DE HOJE — {getTodayStr()}</p>
            <div><div className="flex justify-between text-xs font-mono"><span>Derrote 15 monstros</span><span>{petKillProgress}/15</span></div><div className="h-2 bg-white/10 rounded-full mt-1 overflow-hidden"><div className="h-full bg-red-500" style={{width:`${petKillProgress/15*100}%`}} /></div></div>
            <div><div className="flex justify-between text-xs font-mono"><span>Gaste 10.000 moedas</span><span>{petSpendProgress.toLocaleString("pt-BR")}/10.000</span></div><div className="h-2 bg-white/10 rounded-full mt-1 overflow-hidden"><div className="h-full bg-yellow-500" style={{width:`${petSpendProgress/10000*100}%`}} /></div></div>
            <p className="text-[10px] text-muted-foreground font-mono">Ao completar cada missão, você recebe um pet aleatório que ainda não possui. O progresso reinicia diariamente.</p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold font-mono text-violet-300">SEUS PETS ({ownedPets.length}/{PETS.length})</p>
            {PETS.map(pet => {
              const owned = ownedPets.includes(pet.id);
              return <div key={pet.id} className={`rounded-xl border p-3 flex items-center gap-3 ${activePet === pet.id ? "border-violet-400 bg-violet-950/30" : "border-white/10 bg-black/20"}`}>
                <span className="text-3xl">{owned ? pet.emoji : "❔"}</span>
                <div className="flex-1 min-w-0"><p className="text-sm font-bold font-mono">{owned ? pet.name : "Pet desconhecido"}</p><p className="text-[10px] text-muted-foreground">{owned ? pet.description : `Chance base: ${pet.chance}%`}</p></div>
                {owned && <Button size="sm" onClick={() => setActivePet(activePet === pet.id ? null : pet.id)} className="text-[10px]">{activePet === pet.id ? "GUARDADO" : "EQUIPAR"}</Button>}
              </div>;
            })}
            {activePet && <Button variant="outline" className="w-full" onClick={() => setActivePet(null)}>GUARDAR PET</Button>}
          </div>
        </DialogContent>
      </Dialog>

      {/* DAILY MISSIONS DIALOG */}
      <DailyMissionsDialog
        open={isDailyOpen}
        onOpenChange={setIsDailyOpen}
        dailyMissions={dailyMissions}
        claimMission={claimMission}
        achStats={achStats}
        difficulty={difficulty}
      />

      {/* ACHIEVEMENTS DIALOG */}
      <Dialog open={isAchOpen} onOpenChange={setIsAchOpen}>
        <DialogContent className="bg-card border-primary/30 sm:max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-primary text-xl font-bold font-mono tracking-wider flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-400" />
              TROFEUS E CONQUISTAS
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground text-xs tracking-widest">
              {unlockedAch.length}/{ACHIEVEMENTS.length} desbloqueadas
            </DialogDescription>
          </DialogHeader>

          {/* Progress bar */}
          <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden shrink-0">
            <motion.div
              className="h-full bg-gradient-to-r from-yellow-500 to-yellow-300 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${(unlockedAch.length / ACHIEVEMENTS.length) * 100}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>

          {/* Achievements list */}
          <div className="overflow-y-auto flex-1 pr-1 space-y-2 mt-1">
            {ALL_CATEGORIES.map(cat => {
              const catAchs = ACHIEVEMENTS.filter(a => a.category === cat);
              const isSecretCat = cat === "secreto";
              return (
                <div key={cat}>
                  <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mb-1.5 mt-2 ${
                    isSecretCat ? "text-fuchsia-400/70" : "text-muted-foreground"
                  }`}>
                    {CATEGORY_LABEL[cat]}
                  </p>
                  <div className="grid gap-1.5">
                    {catAchs.map(ach => {
                      const unlocked = unlockedAch.includes(ach.id);
                      const st = RARITY_STYLE[ach.rarity];
                      const isSecret = ach.secret && !unlocked;
                      return (
                        <motion.div
                          key={ach.id}
                          initial={false}
                          animate={unlocked ? { opacity: 1 } : { opacity: isSecret ? 0.6 : 0.45 }}
                          className={`flex items-center gap-3 px-3 py-2 rounded-xl border transition-all ${
                            isSecret
                              ? "border-fuchsia-500/20 bg-fuchsia-950/20"
                              : `${st.border} ${unlocked ? st.bg : "bg-black/20"}`
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            isSecret
                              ? "bg-fuchsia-900/20 border-fuchsia-500/20"
                              : `${unlocked ? st.bg : "bg-black/30"} ${st.border}`
                          }`}>
                            {unlocked
                              ? <Star className={`w-4 h-4 ${st.text}`} fill="currentColor" />
                              : isSecret
                                ? <span className="text-fuchsia-400/60 text-sm font-bold">?</span>
                                : <Trophy className="w-4 h-4 text-white/20" />
                            }
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-bold font-mono truncate ${
                              unlocked ? st.text : isSecret ? "text-fuchsia-300/50" : "text-white/40"
                            }`}>
                              {unlocked ? ach.name : "???"}
                            </p>
                            <p className={`text-[10px] font-mono truncate ${
                              unlocked ? "text-white/60" : isSecret ? "text-fuchsia-200/25 italic" : "text-white/25"
                            }`}>
                              {unlocked ? ach.desc : isSecret ? "Conquista secreta — descubra por conta própria" : ach.desc}
                            </p>
                          </div>
                          <span className={`shrink-0 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            unlocked ? st.badge : isSecret ? "bg-fuchsia-900/40 text-fuchsia-300/50" : "bg-white/10 text-white/30"
                          }`}>
                            {isSecret ? "???" : ach.rarity}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <DialogFooter className="shrink-0 pt-2">
            <Button onClick={() => setIsAchOpen(false)} className="w-full font-mono font-bold tracking-widest bg-violet-700 hover:bg-violet-600">
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PVP DIALOG */}
      <Dialog open={isPvpOpen} onOpenChange={(o) => { if (!o) disconnectPvp(); setIsPvpOpen(o); }}>
        <DialogContent className="bg-card border-primary/30 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-primary text-xl font-bold font-mono tracking-wider flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-400" />
              ARENA PvP
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground text-xs tracking-widest">
              {pvpOnline} jogador{pvpOnline !== 1 ? "es" : ""} online agora
            </DialogDescription>
          </DialogHeader>

          {pvpStatus === "idle" && (
            <PvpIdleView
              playerName={playerName} playerClass={playerClass} lvl={lvl}
              hpMax={hpMax} bonusDamage={bonusDamage} defense={defense}
              onConnect={connectPvp}
            />
          )}

          {pvpStatus === "connecting" && (
            <div className="py-10 flex flex-col items-center gap-4">
              <div className="w-10 h-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <p className="text-muted-foreground font-mono text-sm tracking-widest">CONECTANDO...</p>
            </div>
          )}

          {pvpStatus === "waiting" && (
            <div className="py-8 flex flex-col items-center gap-4">
              <motion.div
                animate={{ scale: [1, 1.15, 1] }}
                transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
                className="w-16 h-16 rounded-full bg-cyan-500/20 border-2 border-cyan-500/40 flex items-center justify-center"
              >
                <Users className="w-8 h-8 text-cyan-400" />
              </motion.div>
              <p className="text-cyan-400 font-bold font-mono text-sm tracking-widest">PROCURANDO OPONENTE...</p>
              <p className="text-muted-foreground font-mono text-xs">{pvpOnline} online</p>
              <Button variant="outline" size="sm" onClick={disconnectPvp} className="mt-1 font-mono text-xs tracking-widest">
                Cancelar
              </Button>
            </div>
          )}

          {(pvpStatus === "battle" || pvpStatus === "ended") && pvpOpponent && (
            <div className="space-y-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-mono text-muted-foreground mb-1 truncate">
                    {playerName} · {playerClass ? CLASSES[playerClass].name : ""}
                  </p>
                  <div className="h-4 bg-black/50 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-green-500 rounded-full"
                      animate={{ width: `${pvpMyHpMax > 0 ? (pvpMyHp / pvpMyHpMax) * 100 : 0}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <p className="text-xs font-mono text-right mt-0.5 text-green-400">{pvpMyHp}/{pvpMyHpMax}</p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted-foreground mb-1 truncate">
                    {pvpOpponent.name} · {CLASSES[pvpOpponent.playerClass]?.name ?? pvpOpponent.playerClass}
                  </p>
                  <div className="h-4 bg-black/50 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-red-500 rounded-full"
                      animate={{ width: `${pvpOpponent.hpMax > 0 ? (pvpOppHp / pvpOpponent.hpMax) * 100 : 0}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <p className="text-xs font-mono text-right mt-0.5 text-red-400">{pvpOppHp}/{pvpOpponent.hpMax}</p>
                </div>
              </div>

              <div className="h-32 bg-black/30 rounded-lg p-2 overflow-y-auto space-y-0.5 border border-white/5">
                {pvpLogs.map((log, i) => (
                  <p key={i} className="text-xs font-mono text-muted-foreground leading-relaxed">{log}</p>
                ))}
                <div ref={pvpLogsEndRef} />
              </div>

              {pvpStatus === "battle" && (
                <div className="flex flex-col items-center gap-2">
                  {pvpYourTurn ? (
                    <Button
                      onClick={pvpAttack}
                      className="w-full h-12 font-bold tracking-widest bg-red-600 hover:bg-red-500 text-white shadow-[0_4px_0_rgb(185,28,28)] active:shadow-none active:translate-y-1 transition-all"
                    >
                      <Sword className="w-4 h-4 mr-2" />
                      ATACAR — SUA VEZ!
                    </Button>
                  ) : (
                    <div className="w-full h-12 flex items-center justify-center gap-2 text-muted-foreground font-mono text-sm tracking-widest border border-white/5 rounded-xl bg-black/20">
                      <motion.div animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>
                        <Activity className="w-4 h-4 text-cyan-400" />
                      </motion.div>
                      Vez do oponente...
                    </div>
                  )}
                </div>
              )}

              {pvpStatus === "ended" && (
                <div className="flex flex-col items-center gap-3 pt-1">
                  <motion.p
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`text-2xl font-black font-mono tracking-widest ${pvpWon ? "text-yellow-400" : "text-red-400"}`}
                  >
                    {pvpWon ? "VITÓRIA!" : "DERROTA!"}
                  </motion.p>
                  <Button
                    onClick={connectPvp}
                    className="w-full h-10 font-bold tracking-widest bg-cyan-600 hover:bg-cyan-500 text-white"
                  >
                    JOGAR NOVAMENTE
                  </Button>
                  <Button variant="outline" onClick={disconnectPvp} className="w-full h-9 text-xs font-mono tracking-widest">
                    Sair da Arena
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CO-OP DIALOG */}
      <CoopDialog
        open={isCoopOpen}
        onOpenChange={setIsCoopOpen}
        coop={coop}
        playerName={playerName}
        playerClass={playerClass}
        classLabel={(cls) => CLASSES[cls as PlayerClass]?.name ?? cls}
        lvl={lvl}
      />

      {/* CHARACTER SELECTION DIALOG */}
      <Dialog open={isClassSelectionOpen} onOpenChange={(open) => { if (playerClass) setIsClassSelectionOpen(open); }}>
        <DialogContent className="bg-card border-primary/30 sm:max-w-md p-0 overflow-hidden max-h-[90svh] flex flex-col" onEscapeKeyDown={(e) => { if (!playerClass) e.preventDefault(); }} onPointerDownOutside={(e) => { if (!playerClass) e.preventDefault(); }}>
          <div className="px-6 pt-6 pb-3 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-primary text-xl font-bold font-mono tracking-wider text-center">
                ESCOLHA SEU PERSONAGEM
              </DialogTitle>
              <DialogDescription className="font-mono text-muted-foreground uppercase text-xs tracking-widest text-center">
                Cada classe tem um estilo único de luta
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="overflow-y-auto flex-1 px-6 pb-6">
          <div className="grid gap-3 py-2">
             {(Object.keys(CLASSES) as PlayerClass[])
               .filter(key => key !== "maca_divina" || playerName.trim().toLocaleLowerCase("pt-BR") === "gabriel")
               .filter(key => key !== "sukuna" || playerName.trim().toLocaleLowerCase("pt-BR") === "sukuna")
               .filter(key => key !== "advogado" || playerName.trim().toLocaleLowerCase("pt-BR") === "benjamim")
               .filter(key => key !== "tamagoshi" || playerName.trim().toLocaleLowerCase("pt-BR") === "rauan")
               .filter(key => key !== "gulosao" || playerName.trim().toLocaleLowerCase("pt-BR") === "david")
               .filter(key => !["leonardo_sim", "leonardo_nao"].includes(key) || playerName.trim().toLocaleLowerCase("pt-BR") === "leonardo")
               .map((key) => {
              const def = CLASSES[key];
               const Icon = key === "guerreiro" ? Sword : key === "mago" ? Wand2 : key === "arqueiro" ? Target : key === "bardo" ? Music : key === "paladino" ? ShieldCheck : key === "assassino" ? Scissors : key === "druida" ? Leaf : key === "advogado" ? BookOpen : key === "tamagoshi" ? Sparkles : key === "gulosao" ? Music : key.startsWith("leonardo_") ? Shirt : key === "maca_divina" ? Sparkles : Crown;
              return (
                <button
                  key={key}
                  onClick={() => chooseClass(key)}
                  className="group relative bg-black/50 border border-white/10 hover:border-primary/50 rounded-xl p-4 transition-all hover:scale-[1.02] active:scale-[0.99] text-left"
                >
                  <div className="flex items-center gap-4">
                    {/* Mini sprite preview */}
                    <div className="w-16 h-20 flex items-end justify-center bg-gradient-to-b from-indigo-950/40 to-emerald-950/40 rounded-lg border border-white/5 shrink-0 pb-1">
                      <PlayerSprite playerClass={key} isNight={false} attacking={false} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="w-4 h-4 text-primary" />
                        <div className="font-bold text-foreground text-base">{def.name}</div>
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mb-1.5">{def.desc}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-mono uppercase tracking-wider mb-1">
                        <span className="text-red-400">VIDA {def.hpMax}</span>
                        <span className="text-purple-400">DANO +{def.bonusDamage}</span>
                        <span className="text-cyan-400">DEF {def.defense}</span>
                      </div>
                       <div className="text-[10px] font-mono uppercase tracking-wider text-yellow-300">
                         Habilidade: {def.skillName}
                       </div>
                       {key === "sukuna" && (
                         <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-rose-300">
                           Ataque: DESMANTELAR · Classe secreta
                         </div>
                       )}
                       {key === "advogado" && (
                         <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-red-300">
                           Arma: LIVRO DA JUSTIÇA · Classe secreta
                         </div>
                       )}
                       {key === "tamagoshi" && (
                         <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-pink-300">
                           Arma: TAMAGOSHI · Classe secreta
                         </div>
                       )}
                       {key === "gulosao" && <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-amber-300">Arma: MICROFONE DOURADO · Classe secreta</div>}
                       {key === "leonardo_sim" && <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-purple-300">MAID · THOMPSON · DEFESA 500</div>}
                       {key === "leonardo_nao" && <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-red-300">1 VIDA · DANO INFINITO · MALDIÇÃO TRIPLA</div>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* GAME OVER DIALOG */}
      <Dialog open={isGameOver} onOpenChange={() => {}}>
        <DialogContent
          className="bg-black border-red-900/50 sm:max-w-sm p-0 overflow-hidden"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <div className="overflow-y-auto max-h-[88svh] p-4 flex flex-col gap-3">
            {/* Título */}
            <div className="text-center pt-1">
              <Skull className="w-8 h-8 mx-auto text-red-500 animate-bounce mb-1" />
              <p className="text-red-500 text-xl font-bold font-mono tracking-widest">FIM DE JOGO</p>
              {gameOverCause === "esgotamento" ? (
                <p className="text-orange-300 text-xs font-mono mt-0.5">MORTE POR ESGOTAMENTO</p>
              ) : (
                <p className="text-red-300 text-xs font-mono mt-0.5">DERROTADO EM BATALHA</p>
              )}
            </div>

            {/* Preview roguelike */}
            <div className="rounded-lg border border-yellow-700/50 bg-yellow-950/30 p-3 font-mono">
              <p className="text-yellow-400 font-bold text-center text-[10px] tracking-widest mb-2">
                RESSURREICAO ROGUELIKE — METADE DE TUDO
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">
                <span className="text-white/50">Nivel</span>
                <span className="text-yellow-300 font-bold">{lvl} → {Math.max(1, Math.floor(lvl / 2))}</span>

                <span className="text-white/50">Vida Max</span>
                <span className="text-yellow-300 font-bold">{hpMax} → {Math.max(50, Math.floor(hpMax / 2))}</span>

                <span className="text-white/50">Dano Bonus</span>
                <span className="text-yellow-300 font-bold">{bonusDamage} → {Math.floor(bonusDamage / 2)}</span>

                <span className="text-white/50">Defesa</span>
                <span className="text-yellow-300 font-bold">{defense} → {Math.floor(defense / 2)}</span>

                <span className="text-white/50">Moedas</span>
                <span className="text-yellow-300 font-bold">{coins} → {Math.floor(coins / 2)}</span>

                <span className="text-white/50">XP / Dist.</span>
                <span className="text-yellow-300 font-bold">0 / 0</span>
              </div>
              <p className="text-white/30 text-[9px] text-center mt-1.5">Classe e nome mantidos</p>
            </div>

            {/* Botões */}
            <Button
              onClick={handleRoguelikeContinue}
              className="w-full bg-yellow-600 hover:bg-yellow-500 text-black font-bold font-mono tracking-widest text-sm py-3"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              RESSURREICAO — METADE DE TUDO
            </Button>
            <Button
              onClick={handleGameOverNewGame}
              className="w-full bg-transparent border border-white/20 text-white/60 hover:text-white hover:bg-white/10 font-bold font-mono tracking-widest text-xs py-2.5"
            >
              NOVO JOGO (DO ZERO)
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* SETUP DIALOG: name + difficulty */}
      <Dialog open={isSetupOpen} onOpenChange={() => {}}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto bg-card border-primary/30 sm:max-w-sm"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-primary text-xl font-bold font-mono tracking-wider text-center">
              NOVO JOGO
            </DialogTitle>
            <DialogDescription className="text-center font-mono text-muted-foreground text-xs uppercase tracking-widest">
              Insira seu nome e escolha a dificuldade
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Name input */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                Seu nome
              </label>
              <input
                type="text"
                value={nameInputValue}
                onChange={(e) => setNameInputValue(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && nameInputValue.trim()) handleSetupSubmit(); }}
                placeholder="Aventureiro"
                maxLength={20}
                className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/10 text-white font-mono text-sm placeholder:text-white/30 focus:outline-none focus:border-primary/50"
                autoFocus
              />
              {["gabriel","guilherme","benjamim","samuel","leonardo","rauan","david"].includes(nameInputValue.trim().toLowerCase()) && (
                <p className="text-yellow-400 text-[11px] font-mono font-bold tracking-widest animate-pulse">
                  MODO ADMIN DETECTADO
                </p>
              )}
            </div>

            {/* Mapa */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                Mapa
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["floresta", "nevada"] as MapTheme[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setMapThemePending(t)}
                    className={`py-2.5 rounded-lg font-mono text-xs font-bold tracking-widest border transition-all flex flex-col items-center gap-1 ${
                      mapThemePending === t
                        ? t === "floresta"
                          ? "bg-emerald-700 border-emerald-400 text-white"
                          : "bg-sky-700 border-sky-300 text-white"
                        : "bg-black/40 border-white/10 text-white/50 hover:text-white/80"
                    }`}
                  >
                    <span className="text-lg">{t === "floresta" ? "🌲" : "❄️"}</span>
                    {t === "floresta" ? "FLORESTA" : "NEVADA"}
                  </button>
                ))}
              </div>
            </div>

            {/* Device */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                Dispositivo
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["celular", "computador"] as DeviceType[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDevicePending(d)}
                    className={`py-2.5 rounded-lg font-mono text-xs font-bold tracking-widest border transition-all flex flex-col items-center gap-1 ${
                      devicePending === d
                        ? "bg-primary/80 border-primary text-white"
                        : "bg-black/40 border-white/10 text-white/50 hover:text-white/80"
                    }`}
                  >
                    <span className="text-lg">{d === "celular" ? "📱" : "🖥️"}</span>
                    {d === "celular" ? "CELULAR" : "COMPUTADOR"}
                  </button>
                ))}
              </div>
              <p className="text-[10px] font-mono text-muted-foreground">
                {devicePending === "celular" && "Jogo 3D em paisagem com exploração livre e joystick."}
                {devicePending === "computador" && "Layout expandido em duas colunas para telas grandes."}
              </p>
            </div>

            {/* Graphics quality */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                Qualidade gráfica
              </label>
              <p className="text-[10px] font-mono text-cyan-200/70">
                Selecionada: {qualityLabel(qualityPending, resolveGraphicsQuality(qualityPending, devicePending))}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {GRAPHICS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    title={option.description}
                    onClick={() => setQualityPending(option.value)}
                    className={`rounded-lg border px-2 py-2 text-left font-mono transition-all ${
                      qualityPending === option.value
                        ? "border-cyan-300 bg-cyan-950/70 text-cyan-100"
                        : "border-white/10 bg-black/40 text-white/60 hover:text-white/90"
                    }`}
                  >
                    <span className="block text-[10px] font-bold tracking-wider">{option.label}</span>
                    <span className="mt-1 block text-[9px] leading-snug text-white/45">{option.description}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                Dificuldade
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["facil", "normal", "dificil"] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDiffPending(d)}
                    className={`py-2 rounded-lg font-mono text-xs font-bold tracking-widest border transition-all ${
                      diffPending === d
                        ? d === "facil"
                          ? "bg-emerald-600 border-emerald-400 text-white"
                          : d === "normal"
                          ? "bg-blue-600 border-blue-400 text-white"
                          : "bg-red-700 border-red-400 text-white"
                        : "bg-black/40 border-white/10 text-white/50 hover:text-white/80"
                    }`}
                  >
                    {DIFF_LABEL[d]}
                  </button>
                ))}
              </div>
              <p className="text-[10px] font-mono text-muted-foreground">
                {diffPending === "facil" && "Inimigos mais fracos, mais ouro, menos energia gasta."}
                {diffPending === "normal" && "Experiencia balanceada, ideal para novos jogadores."}
                {diffPending === "dificil" && "Inimigos mais fortes e resistentes, menos ouro, mais energia gasta."}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={handleSetupSubmit}
              className="w-full bg-primary hover:bg-primary/80 text-primary-foreground font-bold font-mono tracking-widest"
            >
              COMECAR AVENTURA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PAINEL MERCADO — admins (ADM) exceto Gabriel */}
      <Dialog open={isLimitedAdminPanelOpen && isAdmin && !isOwner} onOpenChange={(open) => { if (!isOwner) setIsLimitedAdminPanelOpen(open); }}>
        <DialogContent className="bg-card border-yellow-900/40 sm:max-w-md max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-yellow-300 text-xl font-bold font-mono tracking-wider flex items-center gap-2">
              <Crown className="w-5 h-5" /> Painel Mercado
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground uppercase text-xs tracking-widest">
              Acesso ADM — moedas para o mercado (máximo de 500.000). O painel completo é só do Gabriel (dono).
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-lg border border-yellow-500/30 bg-yellow-950/30 px-3 py-2">
            <span className="text-xs font-mono uppercase tracking-wider text-yellow-200/80">Saldo atual</span>
            <span className="text-lg font-mono font-black text-yellow-400">${coins.toLocaleString("pt-BR")}</span>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-mono uppercase tracking-widest text-white/50">Definir moedas (até 500.000)</label>
            <div className="flex gap-2">
              <input type="number" min={0} max={500000} value={adminCoinInput} onChange={(e) => setAdminCoinInput(e.target.value === "" ? "" : String(Math.min(500000, Math.max(0, Math.floor(Number(e.target.value) || 0)))))} placeholder="Máximo 500000" className={admInputCls} />
              <Button onClick={() => limitedAdminCoins("set", Number(adminCoinInput))} className="bg-yellow-700 hover:bg-yellow-600 font-mono font-bold tracking-wider">APLICAR</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[1000, 10000, 100000, 500000].map(amount => (
              <Button key={`plus-${amount}`} variant="outline" onClick={() => limitedAdminCoins("add", amount)} className="border-yellow-500/40 text-yellow-200 font-mono text-xs">+{amount.toLocaleString("pt-BR")}</Button>
            ))}
            {[1000, 10000, 100000, 500000].map(amount => (
              <Button key={`minus-${amount}`} variant="outline" onClick={() => limitedAdminCoins("remove", amount)} className="border-red-500/40 text-red-200 font-mono text-xs">−{amount.toLocaleString("pt-BR")}</Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => limitedAdminCoins("zero")} className="font-mono text-xs border-white/20 text-white/70">ZERAR</Button>
            <Button onClick={() => limitedAdminCoins("set", 500000)} className="bg-yellow-600 hover:bg-yellow-500 font-mono text-xs font-bold text-black">LIMITE 500K</Button>
          </div>
          <Button
            disabled={inBattle}
            onClick={() => { setIsLimitedAdminPanelOpen(false); setIsMarketOpen(true); }}
            className="w-full bg-orange-600 hover:bg-orange-500 font-mono text-xs font-bold tracking-wider text-white disabled:opacity-50"
          >
            ABRIR MERCADO
          </Button>
        </DialogContent>
      </Dialog>

      {/* ADMIN PANEL — só aparece para o nome Gabriel (dono) */}
      <Dialog open={isAdminPanelOpen && isOwner} onOpenChange={(open) => { if (!isOwner) return; setIsAdminPanelOpen(open); }}>
        <DialogContent className="bg-card border-red-900/40 sm:max-w-md max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-red-400 text-xl font-bold font-mono tracking-wider flex items-center gap-2">
              <Crown className="w-5 h-5" /> Painel Admin
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground uppercase text-xs tracking-widest">
              Controle total — exclusivo do dono (Gabriel)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-widest text-white/50">Alvo</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAdminTarget("self")}
                className={`rounded-md border px-3 py-1.5 font-mono text-[11px] font-black ${adminTarget === "self" ? "border-cyan-400/70 bg-cyan-900/60 text-cyan-100" : "border-white/10 bg-black/30 text-white/60"}`}
              >
                EU
              </button>
              {adminTargets.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTarget(t.id)}
                  className={`rounded-md border px-3 py-1.5 font-mono text-[11px] font-black ${adminTarget === t.id ? "border-amber-400/70 bg-amber-900/60 text-amber-100" : "border-white/10 bg-black/30 text-white/60"}`}
                >
                  {t.name} · Nv {t.lvl}
                </button>
              ))}
            </div>
            {adminTargets.length === 0 && (
              <p className="text-[10px] font-mono text-white/40">Entre numa sala co-op para escolher outros jogadores.</p>
            )}
            {adminRemote && (
              <p className="rounded-md border border-amber-500/30 bg-amber-950/30 px-2 py-1 text-[10px] font-mono text-amber-200/90">
                Agindo em {adminTargetObj!.name}. Os valores atuais dele não aparecem aqui; os comandos são enviados direto.
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {([["stats", "STATS"], ["itens", "ITENS"], ["efeitos", "EFEITOS"], ["moedas", "MOEDAS"], ["pets", "PETS"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAdminTab(id)}
                className={`rounded-md border px-1 py-2 font-mono text-[10px] font-black tracking-wider ${adminTab === id ? "border-red-400/70 bg-red-800/60 text-red-100" : "border-white/10 bg-black/30 text-white/60"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Botao direto: abre o painel de banimento separado (nao fica escondido no fim da lista) */}
          <button type="button" onClick={() => { setIsAdminPanelOpen(false); setIsBanPanelOpen(true); }} className="w-full rounded-md border-2 border-red-500 bg-red-900/60 px-3 py-3 font-mono text-sm font-black tracking-widest text-red-100">
            🚫 ABRIR PAINEL DE BANIMENTO
          </button>

          {adminTab === "moedas" && (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between rounded-lg border border-yellow-500/30 bg-yellow-950/30 px-3 py-2">
                <span className="text-xs font-mono uppercase tracking-wider text-yellow-200/80">Moedas atuais</span>
                <span className="text-lg font-mono font-black text-yellow-400">{adminRemote ? "—" : `$${coins.toLocaleString("pt-BR")}`}</span>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase tracking-widest text-white/50">Definir valor exato (máx. 1 bilhão)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={adminCoinInput}
                    onChange={(e) => setAdminCoinInput(e.target.value)}
                    placeholder="Ex: 500000"
                    className={admInputCls}
                  />
                  <Button
                    onClick={() => adminRun({ k: "coins", op: "set", v: Math.max(0, Math.floor(Number(adminCoinInput) || 0)) })}
                    className="bg-red-700 hover:bg-red-600 font-mono font-bold tracking-wider"
                  >
                    APLICAR
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-widest text-white/50">Adicionar / Remover</p>
                {(["add", "remove"] as const).map(op => (
                  <div key={op} className="grid grid-cols-3 gap-2">
                    {[1000, 10000, 100000, 1000000, 10000000, 100000000].map((amount) => (
                      <Button
                        key={`${op}-${amount}`}
                        variant="outline"
                        onClick={() => adminRun({ k: "coins", op, v: amount })}
                        className={`font-mono text-xs ${op === "add" ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50" : "border-red-500/40 text-red-300 hover:bg-red-950/50"}`}
                      >
                        {op === "add" ? "+" : "-"}{amount >= 1000000 ? `${amount / 1000000}M` : `${amount / 1000}k`}
                      </Button>
                    ))}
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <Button variant="outline" onClick={() => adminRun({ k: "coins", op: "zero" })} className="flex-1 font-mono text-xs border-white/20 text-white/70">
                  ZERAR
                </Button>
                <Button onClick={() => adminRun({ k: "coins", op: "max" })} className="flex-1 bg-yellow-600 hover:bg-yellow-500 font-mono text-xs font-bold text-black">
                  MÁXIMO
                </Button>
              </div>
            </div>
          )}

          {adminTab === "stats" && (
            <div className="space-y-3 py-2">
              {adminStatRows.map(row => (
                <div key={row.key} className="space-y-1.5 rounded-lg border border-white/10 bg-black/20 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/80">{row.label}</span>
                    <span className="text-xs font-mono font-black text-cyan-300">{adminRemote ? "—" : row.current}</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={adminInputs[row.key] ?? ""}
                      onChange={(e) => setAdminInputs(p => ({ ...p, [row.key]: e.target.value }))}
                      placeholder={row.hint}
                      className={admInputCls}
                    />
                    <Button
                      onClick={() => {
                        const raw = adminInputs[row.key];
                        if (raw === undefined || raw === "") { toast({ title: "Digite um valor", variant: "destructive" }); return; }
                        adminRun({ k: "stat", stat: row.key, op: "set", v: Number(raw) });
                        setAdminInputs(p => ({ ...p, [row.key]: "" }));
                      }}
                      className="bg-red-700 hover:bg-red-600 font-mono text-xs font-bold tracking-wider"
                    >
                      APLICAR
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => { adminRun({ k: "stat", stat: row.key, op: "reset" }); setAdminInputs(p => ({ ...p, [row.key]: "" })); }}
                      className="font-mono text-xs border-white/20 text-white/70"
                    >
                      RESETAR
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() => adminStatRows.forEach(r => adminRun({ k: "stat", stat: r.key, op: "reset" }))}
                className="w-full font-mono text-xs border-white/20 text-white/70"
              >
                RESETAR TUDO
              </Button>
            </div>
          )}

          {adminTab === "itens" && (
            <div className="space-y-3 py-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-white/50">Consumíveis (0 a 9999)</p>
              {adminConsumables.map(item => {
                const qty = adminClamp(adminQty[item.id] ?? "1", 0, 9999);
                return (
                  <div key={item.id} className="space-y-1.5 rounded-lg border border-white/10 bg-black/20 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-white/80">{item.label}</span>
                      <span className="text-xs font-mono font-black text-cyan-300">{adminRemote ? "—" : `x${item.count}`}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={adminQty[item.id] ?? "1"}
                        onChange={(e) => setAdminQty(p => ({ ...p, [item.id]: e.target.value }))}
                        className={`${admInputCls} !w-16 shrink-0 !px-2`}
                      />
                      <Button variant="outline" onClick={() => adminRun({ k: "item", item: item.id, op: "add", q: qty })} className="flex-1 px-1 font-mono text-[10px] border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50">ADICIONAR</Button>
                      <Button variant="outline" onClick={() => adminRun({ k: "item", item: item.id, op: "set", q: qty })} className="flex-1 px-1 font-mono text-[10px] border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/50">DEFINIR</Button>
                      <Button variant="outline" onClick={() => adminRun({ k: "item", item: item.id, op: "remove", q: qty })} className="flex-1 px-1 font-mono text-[10px] border-red-500/40 text-red-300 hover:bg-red-950/50">REMOVER</Button>
                    </div>
                  </div>
                );
              })}
              <p className="pt-1 text-[10px] font-mono uppercase tracking-widest text-white/50">Equipamentos</p>
              {adminEquipment.map(e => (
                <div key={e.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/20 p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-mono font-bold text-white/80">{e.label}</p>
                    <p className="text-[10px] font-mono text-white/40">{e.note}</p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {(adminRemote || !e.owned) && (
                      <Button variant="outline" onClick={() => adminRun({ k: "equip", item: e.id, give: true })} className="font-mono text-[10px] border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50">ADICIONAR</Button>
                    )}
                    {(adminRemote || e.owned) && (
                      <Button variant="outline" onClick={() => adminRun({ k: "equip", item: e.id, give: false })} className="font-mono text-[10px] border-red-500/40 text-red-300 hover:bg-red-950/50">REMOVER</Button>
                    )}
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() => {
                  if (!confirm(`Limpar todo o inventário${adminRemote ? ` de ${adminTargetObj!.name}` : ""} (itens e equipamentos)?`)) return;
                  adminRun({ k: "clearInv" });
                }}
                className="w-full font-mono text-xs border-red-500/40 text-red-300 hover:bg-red-950/50"
              >
                LIMPAR INVENTÁRIO
              </Button>
            </div>
          )}

          {adminTab === "efeitos" && (
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2">
                <label className="shrink-0 text-[10px] font-mono uppercase tracking-widest text-white/50">Duração (s)</label>
                <input type="number" min={1} value={adminEffDuration} onChange={(e) => setAdminEffDuration(e.target.value)} className={admInputCls} />
              </div>
              {(["buff", "debuff"] as const).map(kind => (
                <div key={kind} className="space-y-1.5">
                  <p className={`text-[10px] font-mono uppercase tracking-widest ${kind === "buff" ? "text-emerald-300/80" : "text-red-300/80"}`}>
                    {kind === "buff" ? "Buffs (positivos)" : "Debuffs (negativos)"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(EFFECT_DEFS) as EffectId[]).filter(id => EFFECT_DEFS[id].kind === kind).map(id => (
                      <Button
                        key={id}
                        variant="outline"
                        onClick={() => adminRun({ k: "effect", id, dur: adminClamp(adminEffDuration, 1, 3600) })}
                        title={EFFECT_DEFS[id].desc}
                        className={`h-auto flex-col items-start gap-0.5 px-2 py-2 font-mono text-[10px] ${kind === "buff" ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50" : "border-red-500/40 text-red-300 hover:bg-red-950/50"}`}
                      >
                        <span className="font-black">{EFFECT_DEFS[id].emoji} {EFFECT_DEFS[id].label}</span>
                        <span className="whitespace-normal text-left text-[9px] font-normal opacity-70">{EFFECT_DEFS[id].desc}</span>
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="space-y-1.5">
                <p className="text-[10px] font-mono uppercase tracking-widest text-white/50">{adminRemote ? "Remover efeito" : "Efeitos ativos"}</p>
                {!adminRemote && effects.length === 0 && <p className="text-[11px] font-mono text-white/40">Nenhum efeito ativo.</p>}
                {adminRemote
                  ? (Object.keys(EFFECT_DEFS) as EffectId[]).map(id => (
                      <div key={id} className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5">
                        <span className="text-[11px] font-mono text-white/80">{EFFECT_DEFS[id].emoji} {EFFECT_DEFS[id].label}</span>
                        <Button variant="outline" onClick={() => adminRun({ k: "effectRemove", id })} className="h-7 px-2 font-mono text-[10px] border-red-500/40 text-red-300 hover:bg-red-950/50">REMOVER</Button>
                      </div>
                    ))
                  : effects.map(e => (
                      <div key={e.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5">
                        <span className="text-[11px] font-mono text-white/80">{EFFECT_DEFS[e.id].emoji} {EFFECT_DEFS[e.id].label} — {e.remaining}s</span>
                        <Button variant="outline" onClick={() => adminRun({ k: "effectRemove", id: e.id })} className="h-7 px-2 font-mono text-[10px] border-red-500/40 text-red-300 hover:bg-red-950/50">REMOVER</Button>
                      </div>
                    ))}
                <Button variant="outline" onClick={() => adminRun({ k: "effectsClear" })} className="w-full font-mono text-xs border-white/20 text-white/70">
                  LIMPAR TODOS OS EFEITOS
                </Button>
              </div>
            </div>
          )}

          {adminTab === "pets" && (
            <div className="space-y-3 py-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-violet-300">Gerenciar coleção permanente de pets {adminRemote ? `— ${adminTargetObj!.name}` : "— Gabriel"}</p>
              <p className="text-[10px] font-mono text-white/50">Adicionar pets salva na coleção e não se perde ao morrer, reiniciar ou trocar de classe. {adminRemote ? "O status da coleção do alvo não é exibido." : "Sua coleção aparece abaixo."}</p>
              {PETS.map(pet => {
                const owned = !adminRemote && ownedPets.includes(pet.id);
                return <div key={`admin-pet-${pet.id}`} className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 p-2.5">
                  <span className="text-2xl">{pet.emoji}</span>
                  <div className="min-w-0 flex-1"><p className="text-[11px] font-mono font-bold text-white/80">{pet.name}</p><p className="text-[10px] text-white/40">{pet.description}</p>{!adminRemote && <p className="text-[9px] font-mono text-violet-300/80">{owned ? "JÁ POSSUI" : "NÃO POSSUI"}</p>}</div>
                  <div className="flex gap-1">
                    {(adminRemote || !owned) && <Button size="sm" variant="outline" onClick={() => adminRun({ k: "petAdd", pet: pet.id })} className="h-7 px-2 font-mono text-[9px] border-emerald-500/40 text-emerald-300">ADICIONAR</Button>}
                    {(adminRemote || owned) && <Button size="sm" variant="outline" onClick={() => adminRun({ k: "petRemove", pet: pet.id })} className="h-7 px-2 font-mono text-[9px] border-red-500/40 text-red-300">REMOVER</Button>}
                  </div>
                </div>;
              })}
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setIsAdminPanelOpen(false)} className="w-full font-mono font-bold tracking-widest bg-zinc-700 hover:bg-zinc-600">
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PAINEL DE BANIMENTO (exclusivo do dono) - janela propria, sempre visivel e compacta */}
      <Dialog open={isBanPanelOpen && isOwner} onOpenChange={(open) => { if (!isOwner) return; setIsBanPanelOpen(open); }}>
        <DialogContent className="z-[300] bg-card border-red-900/40 w-[96vw] max-w-2xl max-h-[92svh] overflow-y-auto p-4">
          <DialogHeader>
            <DialogTitle className="text-red-400 text-lg font-bold font-mono tracking-wider">🚫 Painel de Banimento</DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground text-[10px] tracking-widest">
              Exclusivo do dono (Gabriel) · bloqueia o nome neste navegador/dispositivo · 0 dias = permanente
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-3">
              <div className="space-y-3">
                <div className="space-y-1"><label className="text-xs font-mono text-white/60">Nome</label><input value={banNameInput} onChange={e => setBanNameInput(e.target.value)} placeholder="nome-teste" className={admInputCls} maxLength={32}/></div>
                <div className="space-y-1"><label className="text-xs font-mono text-white/60">Duração (dias)</label><input type="number" min="0" max="36500" value={banDaysInput} onChange={e => setBanDaysInput(e.target.value)} placeholder="100" className={admInputCls}/></div>
              </div>
              <div className="space-y-1"><label className="text-xs font-mono text-white/60">Motivo personalizável</label><textarea value={banReasonInput} onChange={e => setBanReasonInput(e.target.value)} placeholder="Escreva o motivo do banimento..." maxLength={250} rows={4} className={`${admInputCls} min-h-[96px] resize-y`}/></div>
            </div>
            <Button onClick={applyNameBan} className="w-full bg-red-700 hover:bg-red-600">BANIR NOME</Button>
            <div className="space-y-2 pt-1"><p className="text-xs font-mono font-bold text-white/70">BANIMENTOS ATIVOS ({nameBans.length})</p>
              {nameBans.length === 0 && <p className="text-xs text-white/40">Nenhum nome banido.</p>}
              {nameBans.map(b => <div key={b.normalized} className="rounded-md border border-white/10 bg-black/20 p-2 space-y-1">
                <div className="flex items-center justify-between gap-2"><span className="font-bold text-sm text-red-200 break-all">{b.name}</span><Button size="sm" variant="outline" onClick={() => removeNameBan(b.normalized)} className="h-7 shrink-0">Desbanir</Button></div>
                <p className="text-[11px] text-white/60">Motivo: {b.reason}</p><p className="text-[10px] text-white/40">{b.expiresAt ? `Expira em ${new Date(b.expiresAt).toLocaleString("pt-BR")}` : "Permanente"}</p>
              </div>)}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsBanPanelOpen(false)} className="w-full font-mono font-bold tracking-widest bg-zinc-700 hover:bg-zinc-600">FECHAR</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MARKET DIALOG */}
      <Dialog open={isMarketOpen} onOpenChange={setIsMarketOpen}>
        <DialogContent className="bg-card border-orange-900/30 sm:max-w-md flex flex-col max-h-[90svh]">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-orange-500 text-xl font-bold font-mono tracking-wider">
              Mercado da Vi
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground uppercase text-xs tracking-widest">
              MERCADO DISPONÍVEL
            </DialogDescription>
          </DialogHeader>

          <div className="text-xs font-mono text-yellow-500/90 flex items-center gap-2 px-1 shrink-0">
            <Coins className="w-3 h-3" /> Suas moedas: ${coins}
          </div>

          <div className="overflow-y-auto flex-1 pr-1">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest py-1 px-1">— Consumíveis —</p>
            <div className="grid gap-2 pb-2">
              <ShopItem icon={<Heart className="w-5 h-5" />} iconBg="bg-red-500/20" iconColor="text-red-400"
                name="Poção de Cura" desc="Recupera 50 de vida" price={60} coins={coins} onBuy={buyPotion} />
              <ShopItem icon={<FlaskConical className="w-5 h-5" />} iconBg="bg-pink-500/20" iconColor="text-pink-400"
                name="Poção Maior" desc="Restaura toda a vida" price={150} coins={coins} onBuy={buyGreaterPotion} />
              <ShopItem icon={<BatteryFull className="w-5 h-5" />} iconBg="bg-lime-500/20" iconColor="text-lime-400"
                name="Poção de Energia" desc="+40 energia" price={70} coins={coins} onBuy={buyPocaoEnergia} />
              <ShopItem icon={<Bomb className="w-5 h-5" />} iconBg="bg-orange-500/20" iconColor="text-orange-400"
                name="Bomba de Fumaça" desc="20-50 de dano ao inimigo" price={80} coins={coins} onBuy={buyBomba} />
              <ShopItem icon={<Gem className="w-5 h-5" />} iconBg="bg-violet-500/20" iconColor="text-violet-400"
                name="Pedra de Amolar" desc="+5 dano permanente" price={300} coins={coins} onBuy={buyPedraAmolar} />
              <ShopItem icon={<Sparkles className="w-5 h-5" />} iconBg="bg-emerald-500/20" iconColor="text-emerald-400"
                name="Elixir de Vida" desc="+20 vida máxima permanente" price={400} coins={coins} onBuy={buyElixir} />
            </div>

            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest py-1 px-1">— Equipamentos —</p>
            <div className="grid gap-2 pb-2">
              <ShopItem icon={<Shield className="w-5 h-5" />} iconBg="bg-zinc-500/20" iconColor="text-zinc-300"
                name="Armadura de Ferro" desc="+10 Defesa" price={500} coins={coins} onBuy={buyArmor} />
              <ShopItem icon={<Shield className="w-5 h-5" />} iconBg="bg-cyan-500/20" iconColor="text-cyan-300"
                name="Armadura de Aço" desc="+25 Defesa" price={1200} coins={coins} onBuy={buySteelArmor} />
              <ShopItem icon={<HardHat className="w-5 h-5" />} iconBg="bg-slate-500/20" iconColor="text-slate-300"
                name="Capacete de Aço" desc="+20 vida máxima (único)" price={750} coins={coins} onBuy={buyHelmet}
                disabled={hasHelmet} disabledLabel="EQUIPADO" />
              <ShopItem icon={<Footprints className="w-5 h-5" />} iconBg="bg-amber-500/20" iconColor="text-amber-400"
                name="Botas de Ferro" desc="+15m por exploração (único)" price={600} coins={coins} onBuy={buyBoots}
                disabled={hasBoots} disabledLabel="EQUIPADO" />
              <ShopItem icon={<Sword className="w-5 h-5" />} iconBg="bg-blue-500/20" iconColor="text-blue-300"
                name="Espada de Aço" desc="+8 dano por golpe" price={800} coins={coins} onBuy={buySword} />
              <ShopItem icon={<Zap className="w-5 h-5" />} iconBg="bg-yellow-500/20" iconColor="text-yellow-300"
                name="Espada Lendária" desc="+18 dano por golpe" price={2000} coins={coins} onBuy={buyGreatSword} />
              <ShopItem icon={<Gem className="w-5 h-5" />} iconBg="bg-indigo-500/20" iconColor="text-indigo-300"
                name="Anel Rúnico" desc="+5 dano (único)" price={900} coins={coins} onBuy={buyRing}
                disabled={hasRing} disabledLabel="EQUIPADO" />
              <ShopItem icon={<Wind className="w-5 h-5" />} iconBg="bg-purple-500/20" iconColor="text-purple-300"
                name="Capa da Escuridão" desc="+8 DEF (único)" price={1100} coins={coins} onBuy={buyCape}
                disabled={hasCape} disabledLabel="EQUIPADO" />
              <ShopItem icon={<Crown className="w-5 h-5" />} iconBg="bg-fuchsia-500/20" iconColor="text-fuchsia-300"
                name="Amuleto Místico" desc="+30 vida máx, +5 DEF (único)" price={1500} coins={coins} onBuy={buyAmulet}
                disabled={hasAmulet} disabledLabel="EQUIPADO" />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* INVENTORY DIALOG */}
      <Dialog open={isInventoryOpen} onOpenChange={setIsInventoryOpen}>
        <DialogContent className="bg-card border-amber-900/30 sm:max-w-md flex flex-col max-h-[90svh]">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-amber-400 text-xl font-bold font-mono tracking-wider flex items-center gap-2">
              <Backpack className="w-5 h-5" />
              MOCHILA
            </DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground uppercase text-xs tracking-widest">
              {totalItems + totalEquipment > 0
                ? `${totalItems} consumível${totalItems !== 1 ? "is" : ""} · ${totalEquipment} equipamento${totalEquipment !== 1 ? "s" : ""}`
                : "MOCHILA VAZIA"}
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 space-y-4">
            {/* Equipment doll */}
            <div>
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest px-1 pb-1">— Equipamentos —</p>
              <EquipmentDoll
                hasAmulet={hasAmulet} hasBoots={hasBoots} hasRing={hasRing}
                hasHelmet={hasHelmet} hasCape={hasCape} weapon={weapon}
              />
            </div>

            {/* Consumíveis */}
            <div>
              <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest px-1 pb-1">— Consumíveis —</p>
              {totalItems === 0 ? (
                <div className="py-4 text-center text-muted-foreground font-mono text-sm">
                  Nenhum consumível guardado.
                  <br /><span className="text-xs opacity-60">Compre no mercado.</span>
                </div>
              ) : (
                <div className="grid gap-2">
                  {invPocao > 0 && (
                    <InventoryItem icon={<Heart className="w-5 h-5" />} iconBg="bg-red-500/20" iconColor="text-red-400"
                      name="Poção de Cura" desc="Recupera 50 de vida" count={invPocao} onUse={usePocao} />
                  )}
                  {invPocaoMaior > 0 && (
                    <InventoryItem icon={<FlaskConical className="w-5 h-5" />} iconBg="bg-pink-500/20" iconColor="text-pink-400"
                      name="Poção Maior" desc="Restaura toda a vida" count={invPocaoMaior} onUse={usePocaoMaior} />
                  )}
                  {invPocaoEnergia > 0 && (
                    <InventoryItem icon={<BatteryFull className="w-5 h-5" />} iconBg="bg-lime-500/20" iconColor="text-lime-400"
                      name="Poção de Energia" desc="+40 energia" count={invPocaoEnergia} onUse={usePocaoEnergia} />
                  )}
                  {invBomba > 0 && (
                    <InventoryItem icon={<Bomb className="w-5 h-5" />} iconBg="bg-orange-500/20" iconColor="text-orange-400"
                      name="Bomba de Fumaça" desc="20-50 dano ao inimigo (em batalha)" count={invBomba}
                      onUse={useBomba} disabled={!enemy} disabledLabel={!enemy ? "Só em batalha" : undefined} />
                  )}
                  {invPedraAmolar > 0 && (
                    <InventoryItem icon={<Gem className="w-5 h-5" />} iconBg="bg-violet-500/20" iconColor="text-violet-400"
                      name="Pedra de Amolar" desc="+5 dano permanente" count={invPedraAmolar} onUse={usePedraAmolar} />
                  )}
                  {invElixir > 0 && (
                    <InventoryItem icon={<Sparkles className="w-5 h-5" />} iconBg="bg-emerald-500/20" iconColor="text-emerald-400"
                      name="Elixir de Vida" desc="+20 vida máxima permanente" count={invElixir} onUse={useElixir} />
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ShopItem({
  icon,
  iconBg,
  iconColor,
  name,
  desc,
  price,
  coins,
  onBuy,
  disabled,
  disabledLabel,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  name: string;
  desc: string;
  price: number;
  coins: number;
  onBuy: () => void;
  disabled?: boolean;
  disabledLabel?: string;
}) {
  const canAfford = coins >= price;
  return (
    <Card className="bg-black/50 border-white/5 overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-center justify-between p-3">
          <div className="flex gap-3 items-center min-w-0">
            <div className={`w-10 h-10 rounded-full ${iconBg} flex items-center justify-center ${iconColor} shrink-0`}>
              {icon}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-foreground text-sm truncate">{name}</div>
              <div className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">{desc}</div>
            </div>
          </div>
          <Button
            onClick={onBuy}
            disabled={disabled}
            variant="secondary"
            className={`font-bold font-mono shrink-0 border ${
              disabled
                ? "text-muted-foreground bg-muted/30 border-muted/30"
                : canAfford
                  ? "text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20 border-yellow-500/30"
                  : "text-red-400/70 bg-red-500/5 hover:bg-red-500/10 border-red-500/20"
            }`}
          >
            {disabled ? disabledLabel : `$${price}`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Simple SVG-style enemy sprites built from divs
function EnemySprite({ enemy }: { enemy: Enemy }) {
  switch (enemy.kind) {
    case "slime":
      return (
        <div className="relative w-10 h-8">
          <div
            className="absolute bottom-0 left-0 w-10 h-7 rounded-t-full rounded-b-md"
            style={{ backgroundColor: enemy.bodyColor, boxShadow: `inset -3px -3px 0 ${enemy.accentColor}` }}
          />
          {/* eyes */}
          <div className="absolute top-2 left-2 w-1.5 h-1.5 bg-black rounded-full" />
          <div className="absolute top-2 right-2 w-1.5 h-1.5 bg-black rounded-full" />
          {/* shine */}
          <div className="absolute top-1 left-3 w-1 h-1 bg-white/70 rounded-full" />
        </div>
      );
    case "lobo":
      return (
        <div className="relative w-12 h-9">
          {/* body */}
          <div
            className="absolute bottom-0 left-1 w-10 h-5 rounded-md"
            style={{ backgroundColor: enemy.bodyColor }}
          />
          {/* head */}
          <div
            className="absolute top-0 left-0 w-5 h-5 rounded-md"
            style={{ backgroundColor: enemy.bodyColor }}
          />
          {/* ears */}
          <div className="absolute -top-1 left-0 w-1.5 h-2" style={{ backgroundColor: enemy.accentColor, clipPath: "polygon(0 100%, 50% 0, 100% 100%)" }} />
          <div className="absolute -top-1 left-3 w-1.5 h-2" style={{ backgroundColor: enemy.accentColor, clipPath: "polygon(0 100%, 50% 0, 100% 100%)" }} />
          {/* eye */}
          <div className="absolute top-2 left-1 w-1 h-1 bg-yellow-300 rounded-full" />
          {/* legs */}
          <div className="absolute bottom-0 left-2 w-1 h-2" style={{ backgroundColor: enemy.accentColor }} />
          <div className="absolute bottom-0 right-2 w-1 h-2" style={{ backgroundColor: enemy.accentColor }} />
          {/* tail */}
          <div className="absolute bottom-3 right-0 w-2 h-1 rounded-full" style={{ backgroundColor: enemy.bodyColor }} />
        </div>
      );
    case "morcego":
      return (
        <div className="relative w-12 h-7">
          {/* body */}
          <div
            className="absolute bottom-1 left-1/2 -translate-x-1/2 w-3 h-4 rounded-full"
            style={{ backgroundColor: enemy.bodyColor }}
          />
          {/* wings */}
          <motion.div
            className="absolute top-1 left-0 w-4 h-3 rounded-l-full"
            style={{ backgroundColor: enemy.accentColor, transformOrigin: "right center" }}
            animate={{ scaleY: [1, 0.4, 1] }}
            transition={{ repeat: Infinity, duration: 0.4, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute top-1 right-0 w-4 h-3 rounded-r-full"
            style={{ backgroundColor: enemy.accentColor, transformOrigin: "left center" }}
            animate={{ scaleY: [1, 0.4, 1] }}
            transition={{ repeat: Infinity, duration: 0.4, ease: "easeInOut" }}
          />
          {/* eyes */}
          <div className="absolute top-2 left-1/2 -translate-x-2 w-1 h-1 bg-red-400 rounded-full" />
          <div className="absolute top-2 left-1/2 translate-x-1 w-1 h-1 bg-red-400 rounded-full" />
        </div>
      );
    case "esqueleto":
      return (
        <div className="relative w-7 h-12">
          {/* skull */}
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-5 rounded-md"
            style={{ backgroundColor: enemy.bodyColor }}
          />
          {/* eyes (sockets) */}
          <div className="absolute top-1.5 left-1/2 -translate-x-2 w-1 h-1 bg-black rounded-full" />
          <div className="absolute top-1.5 left-1/2 translate-x-0.5 w-1 h-1 bg-black rounded-full" />
          {/* ribs / body */}
          <div className="absolute top-5 left-1/2 -translate-x-1/2 w-4 h-5 rounded-sm" style={{ backgroundColor: enemy.bodyColor }} />
          <div className="absolute top-6 left-1/2 -translate-x-1/2 w-4 h-px" style={{ backgroundColor: enemy.accentColor }} />
          <div className="absolute top-7 left-1/2 -translate-x-1/2 w-4 h-px" style={{ backgroundColor: enemy.accentColor }} />
          <div className="absolute top-8 left-1/2 -translate-x-1/2 w-4 h-px" style={{ backgroundColor: enemy.accentColor }} />
          {/* legs */}
          <div className="absolute bottom-0 left-1.5 w-1 h-2" style={{ backgroundColor: enemy.bodyColor }} />
          <div className="absolute bottom-0 right-1.5 w-1 h-2" style={{ backgroundColor: enemy.bodyColor }} />
        </div>
      );
    case "fantasma":
      return (
        <motion.div
          className="relative w-8 h-10"
          animate={{ y: [0, -2, 0] }}
          transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
        >
          <div
            className="absolute top-0 left-0 w-8 h-9 rounded-t-full opacity-90"
            style={{ backgroundColor: enemy.bodyColor, boxShadow: `0 0 10px ${enemy.accentColor}` }}
          />
          {/* wavy bottom */}
          <div className="absolute bottom-0 left-0 flex">
            <div className="w-2 h-2 rounded-b-full" style={{ backgroundColor: enemy.bodyColor }} />
            <div className="w-2 h-1.5 rounded-b-full" style={{ backgroundColor: enemy.bodyColor }} />
            <div className="w-2 h-2 rounded-b-full" style={{ backgroundColor: enemy.bodyColor }} />
            <div className="w-2 h-1.5 rounded-b-full" style={{ backgroundColor: enemy.bodyColor }} />
          </div>
          {/* eyes */}
          <div className="absolute top-3 left-2 w-1.5 h-1.5 bg-black rounded-full" />
          <div className="absolute top-3 right-2 w-1.5 h-1.5 bg-black rounded-full" />
          {/* mouth */}
          <div className="absolute top-5 left-1/2 -translate-x-1/2 w-1.5 h-2 bg-black rounded-full" />
        </motion.div>
      );
    case "zumbi":
      return (
        <div className="relative w-7 h-12">
          {/* head */}
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-5 rounded-md"
            style={{ backgroundColor: enemy.bodyColor }}
          />
          {/* eye */}
          <div className="absolute top-1.5 left-1/2 -translate-x-2 w-1 h-1 bg-red-500 rounded-full" />
          <div className="absolute top-1.5 left-1/2 translate-x-0.5 w-1 h-1 bg-red-500 rounded-full" />
          {/* drool */}
          <div className="absolute top-3.5 left-1/2 -translate-x-0.5 w-0.5 h-1.5 bg-emerald-300/80" />
          {/* body */}
          <div className="absolute top-5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-sm" style={{ backgroundColor: enemy.accentColor }} />
          {/* arms outstretched */}
          <div className="absolute top-5 -left-1 w-2 h-1.5" style={{ backgroundColor: enemy.bodyColor }} />
          <div className="absolute top-5 -right-1 w-2 h-1.5" style={{ backgroundColor: enemy.bodyColor }} />
          {/* legs */}
          <div className="absolute bottom-0 left-1 w-1.5 h-2" style={{ backgroundColor: enemy.accentColor }} />
          <div className="absolute bottom-0 right-1 w-1.5 h-2" style={{ backgroundColor: enemy.accentColor }} />
        </div>
      );
  }
}

function InventoryItem({
  icon, iconBg, iconColor, name, desc, count, onUse, disabled, disabledLabel,
}: {
  icon: React.ReactNode; iconBg: string; iconColor: string;
  name: string; desc: string; count: number; onUse: () => void;
  disabled?: boolean; disabledLabel?: string;
}) {
  return (
    <Card className="bg-black/50 border-white/5 overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-center justify-between p-3">
          <div className="flex gap-3 items-center min-w-0">
            <div className={`relative w-10 h-10 rounded-full ${iconBg} flex items-center justify-center ${iconColor} shrink-0`}>
              {icon}
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-yellow-400 text-black text-[10px] font-mono font-bold rounded-full flex items-center justify-center border border-black/40">
                {count}
              </span>
            </div>
            <div className="min-w-0">
              <div className="font-bold text-foreground text-sm truncate">{name}</div>
              <div className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">
                {disabled && disabledLabel ? <span className="text-amber-400/70">{disabledLabel}</span> : desc}
              </div>
            </div>
          </div>
          <Button
            onClick={onUse}
            disabled={disabled}
            variant="secondary"
            className={`font-bold font-mono shrink-0 border ${
              disabled
                ? "text-muted-foreground bg-muted/30 border-muted/30"
                : "text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30"
            }`}
          >
            USAR
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function EquipmentDoll({
  hasAmulet, hasBoots, hasRing, hasHelmet, hasCape, weapon,
}: {
  hasAmulet: boolean; hasBoots: boolean; hasRing: boolean;
  hasHelmet: boolean; hasCape: boolean; weapon: string;
}) {
  const hasWeapon = weapon !== "Punhos";
  const hasAny = hasAmulet || hasBoots || hasRing || hasHelmet || hasCape || hasWeapon;
  return (
    <div className="flex items-start gap-4 p-3 bg-black/30 rounded-xl border border-white/5">
      {/* SVG doll */}
      <div className="shrink-0 relative w-[72px] h-[96px]">
        <svg viewBox="0 0 72 96" width="72" height="96" xmlns="http://www.w3.org/2000/svg">
          {/* body */}
          <ellipse cx="36" cy="24" rx="10" ry="11" fill="#c8a87e" />
          {/* torso */}
          <rect x="24" y="34" width="24" height="22" rx="4" fill="#4a5568" />
          {/* arms */}
          <rect x="12" y="35" width="11" height="6" rx="3" fill="#4a5568" />
          <rect x="49" y="35" width="11" height="6" rx="3" fill="#4a5568" />
          {/* legs */}
          <rect x="25" y="55" width="9" height="20" rx="4" fill="#2d3748" />
          <rect x="38" y="55" width="9" height="20" rx="4" fill="#2d3748" />

          {/* Capacete */}
          {hasHelmet && (
            <g>
              <ellipse cx="36" cy="17" rx="11" ry="7" fill="#94a3b8" />
              <rect x="26" y="17" width="20" height="5" rx="1" fill="#94a3b8" />
              <rect x="28" y="21" width="16" height="2" fill="#64748b" />
            </g>
          )}
          {/* Amuleto */}
          {hasAmulet && (
            <g>
              <circle cx="36" cy="41" r="4" fill="#a855f7" />
              <circle cx="36" cy="41" r="2" fill="#e9d5ff" />
              <line x1="28" y1="36" x2="36" y2="41" stroke="#a855f7" strokeWidth="1.5" />
              <line x1="44" y1="36" x2="36" y2="41" stroke="#a855f7" strokeWidth="1.5" />
            </g>
          )}
          {/* Capa */}
          {hasCape && (
            <path d="M24 36 Q18 50 20 72 Q28 68 36 70 Q44 68 52 72 Q54 50 48 36 Z" fill="#6d28d9" opacity="0.7" />
          )}
          {/* Anel */}
          {hasRing && (
            <g>
              <circle cx="11" cy="40" r="3.5" fill="none" stroke="#fcd34d" strokeWidth="1.5" />
              <circle cx="11" cy="40" r="1.5" fill="#fcd34d" />
            </g>
          )}
          {/* Arma */}
          {hasWeapon && (
            <g>
              <rect x="52" y="30" width="3" height="20" rx="1.5" fill={weapon.includes("Lendária") ? "#fbbf24" : "#94a3b8"} />
              <rect x="49" y="33" width="9" height="2.5" rx="1" fill={weapon.includes("Lendária") ? "#f59e0b" : "#6b7280"} />
              {weapon.includes("Lendária") && <circle cx="53.5" cy="29" r="2.5" fill="#fde68a" />}
            </g>
          )}
          {/* Botas */}
          {hasBoots && (
            <g>
              <rect x="24" y="71" width="11" height="7" rx="3" fill="#78350f" />
              <rect x="37" y="71" width="11" height="7" rx="3" fill="#78350f" />
              <rect x="23" y="74" width="13" height="4" rx="2" fill="#92400e" />
              <rect x="36" y="74" width="13" height="4" rx="2" fill="#92400e" />
            </g>
          )}
        </svg>
      </div>

      {/* Equipment list */}
      <div className="flex-1 grid gap-1 text-[11px] font-mono">
        {!hasAny && (
          <span className="text-muted-foreground italic">Nenhum equipamento.</span>
        )}
        {hasHelmet  && <span className="text-slate-300">🪖 Capacete de Aço</span>}
        {hasCape    && <span className="text-purple-300">🌑 Capa da Escuridão</span>}
        {hasAmulet  && <span className="text-fuchsia-300">✨ Amuleto Místico</span>}
        {hasWeapon  && <span className="text-yellow-300">⚔️ {weapon}</span>}
        {hasRing    && <span className="text-yellow-400">💍 Anel Rúnico</span>}
        {hasBoots   && <span className="text-amber-400">👢 Botas de Ferro</span>}
      </div>
    </div>
  );
}

function PlayerSprite({
  playerClass,
  isNight,
  attacking,
}: {
  playerClass: PlayerClass;
  isNight: boolean;
  attacking: boolean;
}) {
  const def = CLASSES[playerClass];
  // Darken colors at night
  const dim = (color: string) => isNight ? `color-mix(in srgb, ${color} 70%, black)` : color;
  const primary = dim(def.primary);
  const secondary = dim(def.secondary);
  const skin = dim(def.skin);
  const hair = dim(def.hair);
  if (playerClass === "maca_divina") return (
    <div className={`relative flex items-center justify-center w-9 h-14 ${attacking ? "animate-bounce" : ""}`} aria-label="Maça Divina">
      <svg viewBox="0 0 64 76" className="h-full w-full overflow-visible">
        <ellipse cx="32" cy="46" rx="30" ry="31" fill="#fde047" opacity=".2" />
        <ellipse cx="32" cy="9" rx="17" ry="3.5" fill="none" stroke="#fde047" strokeWidth="3" />
        <path d="M31 20 Q26 10 34 5" fill="none" stroke="#7c3f00" strokeWidth="5" strokeLinecap="round" />
        <path d="M32 24 C14 14 2 29 8 48 C12 64 22 72 32 70 C42 72 52 64 56 48 C62 29 50 14 32 24Z" fill={primary} stroke="#a16207" strokeWidth="3" />
        <ellipse cx="23" cy="37" rx="5" ry="7" fill="#fff7ae" opacity=".45" />
      </svg>
    </div>
  );


  return (
    <div className="relative w-9 h-14 flex flex-col items-center">
      {/* Visual secreto: roupa de maid do Leonardo SIM */}
      {playerClass === "leonardo_sim" && <>
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-7 h-3 rounded-t-full border border-purple-300 bg-white z-20" />
        <div className="absolute top-[25px] left-1/2 -translate-x-1/2 w-8 h-5 z-20 border border-purple-300 bg-white" style={{ clipPath: "polygon(20% 0,80% 0,100% 100%,0 100%)" }} />
        <div className="absolute top-[25px] left-1/2 -translate-x-1/2 w-2 h-5 z-30 bg-purple-500/80" />
      </>}
      {/* Hat / hood for mage */}
      {playerClass === "mago" && (
        <div
          className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 z-20"
          style={{
            backgroundColor: secondary,
            clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
          }}
        />
      )}

      {/* Headband for archer */}
      {playerClass === "arqueiro" && (
        <div
          className="absolute top-1.5 left-1/2 -translate-x-1/2 w-5 h-1 z-20 rounded-full"
          style={{ backgroundColor: secondary }}
        />
      )}

      {/* Helmet for warrior */}
      {playerClass === "guerreiro" && (
        <div
          className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-5 h-2.5 z-20 rounded-t-md"
          style={{ backgroundColor: "#94a3b8", boxShadow: "inset -1px -1px 0 #475569" }}
        />
      )}

      {/* Beret for bard */}
      {playerClass === "bardo" && (
        <div
          className="absolute -top-1 left-1/2 -translate-x-[40%] w-6 h-2.5 z-20 rounded-full"
          style={{ backgroundColor: primary, transform: "translateX(-40%) rotate(-12deg)" }}
        />
      )}

      {/* Golden ornate helmet for paladin */}
      {playerClass === "paladino" && (
        <>
          <div
            className="absolute -top-1 left-1/2 -translate-x-1/2 w-5 h-3 z-20 rounded-t-lg"
            style={{ backgroundColor: "#fbbf24", boxShadow: "inset -1px -1px 0 #d97706" }}
          />
          <div
            className="absolute top-0.5 left-1/2 -translate-x-1/2 w-1 h-4 z-20 rounded-sm"
            style={{ backgroundColor: "#fbbf24" }}
          />
        </>
      )}

      {/* Dark hood for assassin */}
      {playerClass === "assassino" && (
        <div
          className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-7 h-6 z-20 rounded-t-full"
          style={{ backgroundColor: secondary, opacity: 0.85 }}
        />
      )}

      {/* Leaf crown for druid */}
      {playerClass === "druida" && (
        <>
          <div
            className="absolute -top-2 left-1 w-2.5 h-3 z-20"
            style={{ backgroundColor: "#22c55e", clipPath: "polygon(50% 0, 100% 100%, 0 100%)", transform: "rotate(-20deg)" }}
          />
          <div
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-2.5 h-3.5 z-20"
            style={{ backgroundColor: "#16a34a", clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }}
          />
          <div
            className="absolute -top-2 right-1 w-2.5 h-3 z-20"
            style={{ backgroundColor: "#22c55e", clipPath: "polygon(50% 0, 100% 100%, 0 100%)", transform: "rotate(20deg)" }}
          />
        </>
      )}

      {/* Hair */}
      <div
        className="absolute top-0.5 left-1/2 -translate-x-1/2 w-5 h-2.5 rounded-t-full z-10"
        style={{ backgroundColor: hair }}
      />

      {/* Head */}
      <div
        className="w-5 h-5 rounded-full border z-10 relative"
        style={{ backgroundColor: skin, borderColor: "rgba(0,0,0,0.3)" }}
      >
        {/* Eyes */}
        <div className="absolute top-2 left-1 w-0.5 h-0.5 bg-black rounded-full" />
        <div className="absolute top-2 right-1 w-0.5 h-0.5 bg-black rounded-full" />
        {/* Mouth */}
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-1.5 h-px bg-black/60 rounded-full" />
      </div>

      {/* Body */}
      <div
        className="w-6 h-6 -mt-0.5 rounded-t-md rounded-b-sm border relative z-10"
        style={{ backgroundColor: primary, borderColor: secondary }}
      >
        {/* Belt */}
        <div className="absolute bottom-0 left-0 right-0 h-1" style={{ backgroundColor: secondary }} />
        {/* Buckle */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1 bg-yellow-500 rounded-sm" />
      </div>

      {/* Arms */}
      <div
        className="absolute top-[22px] -left-0.5 w-1.5 h-4 rounded-sm z-0"
        style={{ backgroundColor: primary }}
      />
      <motion.div
        className="absolute top-[22px] -right-0.5 w-1.5 h-4 rounded-sm z-20 origin-top"
        style={{ backgroundColor: primary }}
        animate={attacking ? { rotate: [0, -80, 0] } : {}}
        transition={{ duration: 0.4 }}
      >
        {/* Weapon attached to right arm */}
        {playerClass === "guerreiro" && (
          <div
            className="absolute -top-3 left-1/2 -translate-x-1/2 w-1 h-5 rounded-sm"
            style={{ backgroundColor: "#cbd5e1", boxShadow: "inset -1px 0 0 #64748b" }}
          />
        )}
        {playerClass === "mago" && (
          <div className="absolute -top-4 left-1/2 -translate-x-1/2">
            <div
              className="w-0.5 h-6 rounded-full"
              style={{ backgroundColor: "#a16207" }}
            />
            <div
              className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
              style={{ backgroundColor: "#22d3ee", boxShadow: "0 0 6px #22d3ee" }}
            />
          </div>
        )}
        {playerClass === "arqueiro" && (
          <div className="absolute -top-2 left-1/2 -translate-x-1/2">
            <div
              className="w-3 h-3 rounded-full border-2 border-amber-700"
              style={{ borderRightColor: "transparent" }}
            />
          </div>
        )}
        {/* Bard lute */}
        {playerClass === "bardo" && (
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <div className="w-px h-3 rounded-full" style={{ backgroundColor: "#92400e" }} />
            <div className="w-3 h-3.5 rounded-full" style={{ backgroundColor: "#a16207", boxShadow: "inset -1px -1px 0 #78350f" }} />
          </div>
        )}
        {/* Paladin mace */}
        {playerClass === "paladino" && (
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: "#fbbf24", boxShadow: "0 0 5px #fbbf24" }}
            />
            <div className="w-0.5 h-4 rounded-full" style={{ backgroundColor: "#94a3b8" }} />
          </div>
        )}
        {/* Assassin dagger */}
        {playerClass === "assassino" && (
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex flex-col items-center" style={{ transform: "translateX(-50%) rotate(15deg)" }}>
            <div
              className="w-1 h-3"
              style={{
                background: "linear-gradient(180deg, #e2e8f0 0%, #94a3b8 100%)",
                clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
              }}
            />
            <div className="w-2.5 h-0.5 rounded-full" style={{ backgroundColor: "#57534e" }} />
            <div className="w-0.5 h-2 rounded-full" style={{ backgroundColor: "#44403c" }} />
          </div>
        )}
        {/* Druid nature staff */}
        {playerClass === "druida" && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: "#4ade80", boxShadow: "0 0 6px #22c55e" }}
            />
            <div className="w-0.5 h-5 rounded-full" style={{ backgroundColor: "#5a3a1a" }} />
          </div>
        )}
        {/* Livro da Justiça */}
        {playerClass === "advogado" && (
          <div
            className="absolute -top-3 left-1/2 -translate-x-1/2 w-3.5 h-4 rounded-sm"
            style={{ backgroundColor: "#7f1d1d", border: "1px solid #fbbf24", boxShadow: "0 0 6px #ef4444" }}
          />
        )}
        {playerClass === "gulosao" && <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex flex-col items-center"><div className="w-2.5 h-2.5 rounded-full bg-yellow-300 border border-yellow-600 shadow-[0_0_7px_#facc15]"/><div className="w-1 h-4 rounded-full bg-yellow-500"/><div className="w-2 h-0.5 bg-yellow-700"/></div>}
        {playerClass === "leonardo_sim" && <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-5 h-2 rounded-sm bg-zinc-800 border border-zinc-500"><div className="absolute -right-2 top-0.5 w-2 h-1 rounded-sm bg-zinc-700"/></div>}
        {playerClass === "leonardo_nao" && <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-3 h-4 rounded-sm bg-red-950 border border-red-500 shadow-[0_0_7px_#ef4444]"/>}
        {/* Tamagoshi */}
        {playerClass === "tamagoshi" && (
          <div
            className="absolute -top-3 left-1/2 -translate-x-1/2 w-3 h-4 rounded-full"
            style={{ backgroundColor: "#f472b6", border: "1px solid #fdf2f8", boxShadow: "0 0 6px #ec4899" }}
          />
        )}
      </motion.div>

      {/* Legs */}
      <div className="flex gap-0.5 -mt-0.5 z-10">
        <div className="w-1.5 h-3 rounded-b-sm" style={{ backgroundColor: secondary }} />
        <div className="w-1.5 h-3 rounded-b-sm" style={{ backgroundColor: secondary }} />
      </div>

      {/* Boots */}
      <div className="flex gap-0.5 -mt-0.5 z-10">
        <div className="w-2 h-1 rounded-sm bg-stone-800" />
        <div className="w-2 h-1 rounded-sm bg-stone-800" />
      </div>
    </div>
  );
}

function PlayerAttackEffect({
  playerClass,
  startX,
  endX,
}: {
  playerClass: PlayerClass;
  startX: number;
  endX: number;
}) {
  // GUERREIRO — slash arc on the enemy
  if (playerClass === "guerreiro") {
    return (
      <motion.div
        className="absolute bottom-[60px] z-30 pointer-events-none"
        style={{ left: endX - 30 }}
        initial={{ opacity: 0, scale: 0.4, rotate: -70 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.4, 1.6, 1.8], rotate: [-70, 20, 60, 90] }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        <svg width="70" height="70" viewBox="0 0 70 70">
          <defs>
            <linearGradient id="slashGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="40%" stopColor="#fde68a" stopOpacity="1" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 8 55 Q 35 5 62 55"
            stroke="url(#slashGrad)"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            style={{ filter: "drop-shadow(0 0 6px white)" }}
          />
          <path
            d="M 14 50 Q 35 12 56 50"
            stroke="white"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>
      </motion.div>
    );
  }

  // MAGO — magical orb that flies and explodes
  if (playerClass === "mago") {
    return (
      <>
        {/* Flying orb */}
        <motion.div
          className="absolute bottom-[64px] z-30 pointer-events-none"
          initial={{ x: startX + 20, opacity: 0, scale: 0.5 }}
          animate={{ x: [startX + 20, endX - 10], opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1.4, 0.6] }}
          transition={{ duration: 0.45, ease: "easeIn" }}
        >
          <div
            className="w-5 h-5 rounded-full"
            style={{
              background: "radial-gradient(circle, #cffafe 0%, #22d3ee 50%, #0e7490 100%)",
              boxShadow: "0 0 18px #22d3ee, 0 0 40px #06b6d4",
            }}
          />
        </motion.div>
        {/* Explosion at impact */}
        <motion.div
          className="absolute bottom-[58px] z-30 pointer-events-none"
          style={{ left: endX - 30 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0, 0.9, 0], scale: [0, 0, 1.6, 2.4] }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <div
            className="w-16 h-16 rounded-full"
            style={{
              background: "radial-gradient(circle, #67e8f9 0%, #22d3ee 30%, transparent 70%)",
              filter: "blur(2px)",
            }}
          />
        </motion.div>
        {/* Sparks */}
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <motion.div
            key={angle}
            className="absolute bottom-[68px] z-30 pointer-events-none"
            style={{ left: endX - 12 }}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={{
              opacity: [0, 0, 1, 0],
              x: [0, 0, Math.cos((angle * Math.PI) / 180) * 25],
              y: [0, 0, Math.sin((angle * Math.PI) / 180) * 25],
            }}
            transition={{ duration: 0.7 }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-cyan-200" style={{ boxShadow: "0 0 6px #22d3ee" }} />
          </motion.div>
        ))}
      </>
    );
  }

  // BARDO — musical note projectile
  if (playerClass === "bardo") {
    return (
      <motion.div
        className="absolute bottom-[66px] z-30 pointer-events-none"
        initial={{ x: startX + 20, opacity: 0, rotate: 0 }}
        animate={{ x: [startX + 20, endX - 10], opacity: [0, 1, 1, 0], rotate: [0, 20, -10, 30] }}
        transition={{ duration: 0.45, ease: "easeIn" }}
      >
        <div className="text-amber-400 font-bold text-xl" style={{ textShadow: "0 0 8px #fbbf24, 0 0 20px #f59e0b" }}>♪</div>
      </motion.div>
    );
  }

  // PALADINO — golden flash impact
  if (playerClass === "paladino") {
    return (
      <motion.div
        className="absolute bottom-[55px] z-30 pointer-events-none"
        style={{ left: endX - 20 }}
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.2, 1.5, 0.8] }}
        transition={{ duration: 0.5 }}
      >
        <div
          className="w-10 h-10 rounded-full"
          style={{
            background: "radial-gradient(circle, #fef9c3 0%, #fbbf24 50%, transparent 80%)",
            boxShadow: "0 0 20px #fbbf24",
          }}
        />
      </motion.div>
    );
  }

  // ASSASSINO — dark dagger slash
  if (playerClass === "assassino") {
    return (
      <motion.div
        className="absolute bottom-[58px] z-30 pointer-events-none"
        style={{ left: endX - 25 }}
        initial={{ opacity: 0, scale: 0.5, rotate: -30 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.3, 1.6], rotate: [-30, 10, 30] }}
        transition={{ duration: 0.35 }}
      >
        <svg width="50" height="50" viewBox="0 0 50 50">
          <path d="M 5 45 L 45 5" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 4px #a8a29e)" }} />
          <path d="M 8 42 L 42 8" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
        </svg>
      </motion.div>
    );
  }

  // DRUIDA — green leaf swirl
  if (playerClass === "druida") {
    return (
      <>
        {[0, 90, 180, 270].map((angle) => (
          <motion.div
            key={angle}
            className="absolute bottom-[68px] z-30 pointer-events-none"
            style={{ left: endX - 8 }}
            initial={{ opacity: 0, x: 0, y: 0, rotate: angle }}
            animate={{ opacity: [0, 1, 0], x: Math.cos((angle * Math.PI) / 180) * 18, y: Math.sin((angle * Math.PI) / 180) * 18 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-green-400 text-sm font-bold" style={{ textShadow: "0 0 6px #22c55e" }}>✿</div>
          </motion.div>
        ))}
      </>
    );
  }

  // ARQUEIRO — flying arrow
  return (
    <motion.div
      className="absolute bottom-[68px] z-30 pointer-events-none"
      initial={{ x: startX + 20, opacity: 0 }}
      animate={{ x: [startX + 20, endX - 10], opacity: [0, 1, 1, 0] }}
      transition={{ duration: 0.4, ease: "easeIn" }}
    >
      <div className="relative w-10 h-1">
        {/* shaft */}
        <div className="absolute inset-0 bg-amber-700 rounded-full" />
        {/* arrowhead */}
        <div
          className="absolute -right-1 top-1/2 -translate-y-1/2"
          style={{
            width: 0,
            height: 0,
            borderLeft: "6px solid #94a3b8",
            borderTop: "4px solid transparent",
            borderBottom: "4px solid transparent",
            filter: "drop-shadow(0 0 3px white)",
          }}
        />
        {/* fletching */}
        <div
          className="absolute -left-1 top-1/2 -translate-y-1/2"
          style={{
            width: 0,
            height: 0,
            borderRight: "5px solid #ef4444",
            borderTop: "3px solid transparent",
            borderBottom: "3px solid transparent",
          }}
        />
      </div>
      {/* Speed trail */}
      <motion.div
        className="absolute top-1/2 -translate-y-1/2 right-2 h-px bg-gradient-to-r from-transparent to-white/60"
        initial={{ width: 0 }}
        animate={{ width: [0, 20, 0] }}
        transition={{ duration: 0.4 }}
      />
    </motion.div>
  );
}

function EnemyAttackEffect({ playerX }: { playerX: number }) {
  return (
    <>
      {/* Red claw slashes on player */}
      <motion.div
        className="absolute bottom-[60px] z-30 pointer-events-none"
        style={{ left: playerX - 10 }}
        initial={{ opacity: 0, scale: 0.5, rotate: 30 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.3, 1.5], rotate: [30, -10, -30] }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <svg width="50" height="50" viewBox="0 0 50 50">
          <g stroke="#ef4444" strokeWidth="3" fill="none" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 4px #ef4444)" }}>
            <path d="M 5 10 L 45 35" />
            <path d="M 8 22 L 45 45" />
            <path d="M 5 35 L 38 48" />
          </g>
        </svg>
      </motion.div>
      {/* Impact flash */}
      <motion.div
        className="absolute bottom-[62px] z-20 pointer-events-none"
        style={{ left: playerX - 8 }}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: [0, 0.6, 0], scale: [0, 1.4, 1.8] }}
        transition={{ duration: 0.5 }}
      >
        <div
          className="w-12 h-12 rounded-full"
          style={{ background: "radial-gradient(circle, #fca5a5 0%, transparent 70%)" }}
        />
      </motion.div>
    </>
  );
}

function PlayerSkillEffect({
  playerClass,
  startX,
  endX,
}: {
  playerClass: PlayerClass;
  startX: number;
  endX: number;
}) {
  // ===== GUERREIRO — GOLPE DUPLO =====
  if (playerClass === "guerreiro") {
    return (
      <>
        {/* Big screen flash */}
        <motion.div
          className="absolute inset-0 z-20 pointer-events-none"
          style={{ background: "radial-gradient(circle at 70% 60%, rgba(254,240,138,0.4), transparent 60%)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.8, 0] }}
          transition={{ duration: 0.7 }}
        />
        {/* First slash */}
        <motion.div
          className="absolute bottom-[60px] z-30 pointer-events-none"
          style={{ left: endX - 35 }}
          initial={{ opacity: 0, scale: 0.4, rotate: -80 }}
          animate={{ opacity: [0, 1, 0], scale: [0.4, 1.6, 1.8], rotate: [-80, 30, 60] }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <svg width="80" height="80" viewBox="0 0 80 80">
            <path
              d="M 5 65 Q 40 5 75 65"
              stroke="#fde68a"
              strokeWidth="7"
              fill="none"
              strokeLinecap="round"
              style={{ filter: "drop-shadow(0 0 8px #fbbf24)" }}
            />
          </svg>
        </motion.div>
        {/* Second slash (perpendicular) */}
        <motion.div
          className="absolute bottom-[60px] z-30 pointer-events-none"
          style={{ left: endX - 35 }}
          initial={{ opacity: 0, scale: 0.4, rotate: 80 }}
          animate={{ opacity: [0, 0, 1, 0], scale: [0.4, 0.4, 1.6, 1.8], rotate: [80, 80, -30, -60] }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <svg width="80" height="80" viewBox="0 0 80 80">
            <path
              d="M 5 65 Q 40 5 75 65"
              stroke="#ffffff"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              style={{ filter: "drop-shadow(0 0 10px white)" }}
            />
          </svg>
        </motion.div>
        {/* Impact ring */}
        <motion.div
          className="absolute bottom-[58px] z-20 pointer-events-none rounded-full border-2 border-yellow-300"
          style={{ left: endX - 25 }}
          initial={{ opacity: 0, scale: 0, width: 50, height: 50 }}
          animate={{ opacity: [0, 0, 0.9, 0], scale: [0, 0, 1, 1.8] }}
          transition={{ duration: 0.7 }}
        />
      </>
    );
  }

  // ===== MAGO — BOLA DE FOGO =====
  if (playerClass === "mago") {
    return (
      <>
        {/* Charging glow at player */}
        <motion.div
          className="absolute bottom-[68px] z-30 pointer-events-none"
          style={{ left: startX + 8 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0.5] }}
          transition={{ duration: 0.3 }}
        >
          <div
            className="w-6 h-6 rounded-full"
            style={{
              background: "radial-gradient(circle, #fef3c7 0%, #f59e0b 50%, #b45309 100%)",
              boxShadow: "0 0 16px #f59e0b, 0 0 32px #ea580c",
            }}
          />
        </motion.div>
        {/* Flying fireball */}
        <motion.div
          className="absolute bottom-[64px] z-30 pointer-events-none"
          initial={{ x: startX + 18, opacity: 0, scale: 0.6 }}
          animate={{ x: [startX + 18, endX - 10], opacity: [0, 0, 1, 1, 0], scale: [0.6, 0.6, 1.5, 1.8, 0.5] }}
          transition={{ duration: 0.7, ease: "easeIn" }}
        >
          <div
            className="w-8 h-8 rounded-full"
            style={{
              background: "radial-gradient(circle, #fef3c7 0%, #fbbf24 30%, #ea580c 60%, #991b1b 100%)",
              boxShadow: "0 0 24px #f59e0b, 0 0 48px #dc2626",
            }}
          />
          {/* trailing flames */}
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute top-1/2 -translate-y-1/2 rounded-full"
              style={{
                right: 18 + i * 8,
                width: 8 - i * 2,
                height: 8 - i * 2,
                background: `radial-gradient(circle, #fbbf24, #ea580c)`,
                opacity: 0.8 - i * 0.2,
                filter: "blur(1px)",
              }}
            />
          ))}
        </motion.div>
        {/* Big explosion at impact */}
        <motion.div
          className="absolute bottom-[40px] z-30 pointer-events-none"
          style={{ left: endX - 50 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0, 0, 1, 0], scale: [0, 0, 0, 1.5, 2.5] }}
          transition={{ duration: 1.0, ease: "easeOut" }}
        >
          <div
            className="w-32 h-32 rounded-full"
            style={{
              background: "radial-gradient(circle, #fef3c7 0%, #fbbf24 25%, #ea580c 50%, #991b1b 75%, transparent 100%)",
              filter: "blur(2px)",
            }}
          />
        </motion.div>
        {/* Ember particles */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <motion.div
            key={angle}
            className="absolute bottom-[68px] z-30 pointer-events-none"
            style={{ left: endX - 8 }}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={{
              opacity: [0, 0, 0, 1, 0],
              x: [0, 0, 0, Math.cos((angle * Math.PI) / 180) * 45],
              y: [0, 0, 0, Math.sin((angle * Math.PI) / 180) * 45 - 10],
            }}
            transition={{ duration: 1.0 }}
          >
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: "radial-gradient(circle, #fbbf24, #dc2626)",
                boxShadow: "0 0 6px #f59e0b",
              }}
            />
          </motion.div>
        ))}
      </>
    );
  }

  // ===== BARDO — BALADA DO CAOS =====
  if (playerClass === "bardo") {
    return (
      <>
        {/* Sound wave rings expanding from player */}
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={i}
            className="absolute bottom-[60px] z-20 pointer-events-none rounded-full border-2 border-amber-400"
            style={{ left: startX + 10 }}
            initial={{ opacity: 0, width: 10, height: 10 }}
            animate={{ opacity: [0, 0.9, 0], width: 60 + i * 20, height: 60 + i * 20, x: -(30 + i * 10), y: -(30 + i * 10) }}
            transition={{ duration: 0.8, delay: i * 0.12 }}
          />
        ))}
        {/* Chaotic notes flying at enemy */}
        {["♪", "♫", "♩", "♬"].map((note, i) => (
          <motion.div
            key={i}
            className="absolute z-30 pointer-events-none font-bold"
            style={{ bottom: 62 + (i % 2 === 0 ? 8 : -8), color: ["#fbbf24","#fb923c","#f472b6","#a78bfa"][i], fontSize: 14 + i * 2, textShadow: "0 0 8px currentColor" }}
            initial={{ x: startX + 15, opacity: 0 }}
            animate={{ x: [startX + 15, endX - 10 + (i - 2) * 8], opacity: [0, 0, 1, 1, 0], rotate: [0, 0, 20 * (i % 2 === 0 ? 1 : -1)] }}
            transition={{ duration: 0.7, delay: i * 0.08, ease: "easeIn" }}
          >
            {note}
          </motion.div>
        ))}
        {/* Chaos explosion at target */}
        <motion.div
          className="absolute bottom-[40px] z-20 pointer-events-none"
          style={{ left: endX - 45 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0, 1, 0], scale: [0, 0, 1.4, 2] }}
          transition={{ duration: 0.9 }}
        >
          <div className="w-24 h-24 rounded-full" style={{ background: "radial-gradient(circle, #fde68a 0%, #fb923c 30%, #a78bfa 60%, transparent 80%)", filter: "blur(3px)" }} />
        </motion.div>
      </>
    );
  }

  // ===== PALADINO — GOLPE SAGRADO =====
  if (playerClass === "paladino") {
    return (
      <>
        {/* Divine beam from sky */}
        <motion.div
          className="absolute z-20 pointer-events-none"
          style={{ left: endX - 8, bottom: 60 }}
          initial={{ opacity: 0, scaleY: 0, height: 0 }}
          animate={{ opacity: [0, 1, 1, 0], height: [0, 120, 120, 0], scaleY: [0, 1, 1, 0] }}
          transition={{ duration: 0.8 }}
        >
          <div className="w-4" style={{ height: 120, background: "linear-gradient(180deg, transparent, #fbbf24, #fef9c3, #fbbf24)", filter: "blur(2px)", opacity: 0.9 }} />
        </motion.div>
        {/* Cross flash */}
        <motion.div
          className="absolute bottom-[55px] z-30 pointer-events-none"
          style={{ left: endX - 30 }}
          initial={{ opacity: 0, scale: 0.2, rotate: 0 }}
          animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.2, 0.2, 1.3, 1.5, 0.5], rotate: [0, 0, 15, 25, 45] }}
          transition={{ duration: 0.9 }}
        >
          <svg width="60" height="60" viewBox="0 0 60 60">
            <g fill="#fbbf24" style={{ filter: "drop-shadow(0 0 8px #fbbf24)" }}>
              <rect x="26" y="5" width="8" height="50" rx="3" />
              <rect x="5" y="26" width="50" height="8" rx="3" />
            </g>
          </svg>
        </motion.div>
        {/* Holy heal aura on player */}
        <motion.div
          className="absolute bottom-[56px] z-20 pointer-events-none rounded-full"
          style={{ left: startX - 10 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0, 0, 0.8, 0], scale: [0, 0, 0, 1.4, 1.8] }}
          transition={{ duration: 1.1 }}
        >
          <div className="w-16 h-16 rounded-full" style={{ background: "radial-gradient(circle, #fef9c3 0%, #fbbf24 50%, transparent 80%)" }} />
        </motion.div>
        {/* "SAGRADO!" text */}
        <motion.div
          className="absolute bottom-[115px] z-40 pointer-events-none font-mono font-bold text-yellow-200 text-xs tracking-widest"
          style={{ left: endX - 30, textShadow: "0 0 8px #fbbf24" }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: [0, 0, 1, 1, 0], y: [10, 10, -5, -15, -25] }}
          transition={{ duration: 1.0 }}
        >
          SAGRADO!
        </motion.div>
      </>
    );
  }

  // ===== ASSASSINO — GOLPE FURTIVO =====
  if (playerClass === "assassino") {
    return (
      <>
        {/* Dark smoke cloud at player (stealth) */}
        <motion.div
          className="absolute bottom-[50px] z-20 pointer-events-none"
          style={{ left: startX - 5 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0.9, 0], scale: [0, 1.2, 1.8] }}
          transition={{ duration: 0.4 }}
        >
          <div className="w-16 h-16 rounded-full" style={{ background: "radial-gradient(circle, #1c1917 0%, #57534e 50%, transparent 80%)", filter: "blur(4px)" }} />
        </motion.div>
        {/* Three rapid slashes */}
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute bottom-[56px] z-30 pointer-events-none"
            style={{ left: endX - 30 + i * 4 }}
            initial={{ opacity: 0, scale: 0.3, rotate: -60 + i * 15 }}
            animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.3, 0.3, 1.4, 1.6, 0.5], rotate: [-60 + i * 15, -60 + i * 15, 10 + i * 10, 30 + i * 10, 50] }}
            transition={{ duration: 0.6, delay: i * 0.06 }}
          >
            <svg width="55" height="55" viewBox="0 0 55 55">
              <path d="M 5 50 L 50 5" stroke={i === 2 ? "#cbd5e1" : "#78716c"} strokeWidth={5 - i} strokeLinecap="round" style={{ filter: "drop-shadow(0 0 4px #a8a29e)" }} />
            </svg>
          </motion.div>
        ))}
        {/* Poison particles */}
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <motion.div
            key={angle}
            className="absolute bottom-[68px] z-30 pointer-events-none"
            style={{ left: endX - 8 }}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={{ opacity: [0, 0, 1, 0], x: Math.cos((angle * Math.PI) / 180) * 30, y: Math.sin((angle * Math.PI) / 180) * 30 }}
            transition={{ duration: 0.7, delay: 0.2 }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" style={{ boxShadow: "0 0 4px #10b981" }} />
          </motion.div>
        ))}
        {/* "4x CRÍTICO!" text */}
        <motion.div
          className="absolute bottom-[115px] z-40 pointer-events-none font-mono font-bold text-slate-200 text-xs tracking-widest"
          style={{ left: endX - 35, textShadow: "0 0 6px #44403c, 0 0 12px #1c1917" }}
          initial={{ opacity: 0, y: 10, scale: 0.5 }}
          animate={{ opacity: [0, 0, 1, 1, 0], y: [10, 10, -5, -10, -20], scale: [0.5, 0.5, 1.3, 1.1, 1] }}
          transition={{ duration: 1.0 }}
        >
          4x CRITICO!
        </motion.div>
      </>
    );
  }

  // ===== DRUIDA — FURIA DA NATUREZA =====
  if (playerClass === "druida") {
    return (
      <>
        {/* Nature glow charging at player */}
        <motion.div
          className="absolute bottom-[60px] z-20 pointer-events-none"
          style={{ left: startX + 5 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0, 1.3, 0.5] }}
          transition={{ duration: 0.35 }}
        >
          <div className="w-8 h-8 rounded-full" style={{ background: "radial-gradient(circle, #bbf7d0 0%, #4ade80 60%, transparent 80%)", boxShadow: "0 0 16px #22c55e" }} />
        </motion.div>
        {/* Vine roots erupting at enemy */}
        {[-15, -5, 5, 15].map((offset, i) => (
          <motion.div
            key={i}
            className="absolute z-30 pointer-events-none"
            style={{ left: endX - 10 + offset, bottom: 55 }}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: [0, 0, 40 + i * 8, 40 + i * 8, 0], opacity: [0, 0, 1, 1, 0] }}
            transition={{ duration: 0.9, delay: i * 0.06 }}
          >
            <div className="w-1.5 rounded-full" style={{ height: "100%", background: `linear-gradient(180deg, #4ade80, #15803d)`, filter: "blur(0.5px)" }} />
          </motion.div>
        ))}
        {/* Leaf burst explosion */}
        <motion.div
          className="absolute bottom-[40px] z-20 pointer-events-none"
          style={{ left: endX - 50 }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0, 0, 1, 0], scale: [0, 0, 0, 1.3, 2] }}
          transition={{ duration: 1.0 }}
        >
          <div className="w-28 h-28 rounded-full" style={{ background: "radial-gradient(circle, #bbf7d0 0%, #4ade80 30%, #15803d 60%, transparent 80%)", filter: "blur(3px)" }} />
        </motion.div>
        {/* Floating leaves */}
        {[0, 72, 144, 216, 288].map((angle) => (
          <motion.div
            key={angle}
            className="absolute bottom-[68px] z-30 pointer-events-none text-green-400 font-bold"
            style={{ left: endX - 8, fontSize: 12, textShadow: "0 0 6px #22c55e" }}
            initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
            animate={{ opacity: [0, 0, 0, 1, 0], x: Math.cos((angle * Math.PI) / 180) * 40, y: Math.sin((angle * Math.PI) / 180) * 40, rotate: 360 }}
            transition={{ duration: 1.0 }}
          >
            ✿
          </motion.div>
        ))}
        {/* "+20 ENERGIA!" text */}
        <motion.div
          className="absolute bottom-[115px] z-40 pointer-events-none font-mono font-bold text-green-300 text-xs tracking-widest"
          style={{ left: startX - 10, textShadow: "0 0 6px #4ade80" }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: [0, 0, 0, 1, 1, 0], y: [10, 10, 10, 0, -10, -20] }}
          transition={{ duration: 1.1 }}
        >
          +20 ENERGIA!
        </motion.div>
      </>
    );
  }

  // ===== ARQUEIRO — TIRO CERTEIRO =====
  return (
    <>
      {/* Aiming reticle on enemy (charge) */}
      <motion.div
        className="absolute bottom-[60px] z-20 pointer-events-none"
        style={{ left: endX - 20 }}
        initial={{ opacity: 0, scale: 1.5, rotate: 0 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [1.5, 1, 0.8, 0.6], rotate: [0, 90, 180, 270] }}
        transition={{ duration: 0.5 }}
      >
        <svg width="40" height="40" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" stroke="#fbbf24" strokeWidth="2" fill="none" strokeDasharray="4 3" />
          <circle cx="20" cy="20" r="10" stroke="#fbbf24" strokeWidth="1.5" fill="none" />
          <line x1="20" y1="0" x2="20" y2="8" stroke="#fbbf24" strokeWidth="2" />
          <line x1="20" y1="32" x2="20" y2="40" stroke="#fbbf24" strokeWidth="2" />
          <line x1="0" y1="20" x2="8" y2="20" stroke="#fbbf24" strokeWidth="2" />
          <line x1="32" y1="20" x2="40" y2="20" stroke="#fbbf24" strokeWidth="2" />
        </svg>
      </motion.div>
      {/* Triple arrow volley */}
      {[-6, 0, 6].map((offset, i) => (
        <motion.div
          key={i}
          className="absolute z-30 pointer-events-none"
          style={{ bottom: 70 + offset }}
          initial={{ x: startX + 18, opacity: 0 }}
          animate={{ x: [startX + 18, startX + 18, endX - 10], opacity: [0, 0, 1, 1, 0] }}
          transition={{ duration: 0.7, delay: i * 0.05, ease: "easeIn" }}
        >
          <div className="relative w-12 h-1">
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: "linear-gradient(90deg, #f59e0b, #fef3c7)",
                boxShadow: "0 0 8px #fbbf24",
              }}
            />
            <div
              className="absolute -right-1.5 top-1/2 -translate-y-1/2"
              style={{
                width: 0,
                height: 0,
                borderLeft: "8px solid #fef3c7",
                borderTop: "5px solid transparent",
                borderBottom: "5px solid transparent",
                filter: "drop-shadow(0 0 4px #fbbf24)",
              }}
            />
          </div>
        </motion.div>
      ))}
      {/* Critical impact starburst */}
      <motion.div
        className="absolute bottom-[58px] z-30 pointer-events-none"
        style={{ left: endX - 30 }}
        initial={{ opacity: 0, scale: 0, rotate: 0 }}
        animate={{ opacity: [0, 0, 0, 1, 0], scale: [0, 0, 0, 1.5, 2], rotate: [0, 0, 0, 45, 90] }}
        transition={{ duration: 0.9 }}
      >
        <svg width="60" height="60" viewBox="0 0 60 60">
          <g stroke="#fbbf24" strokeWidth="3" fill="#fde68a" style={{ filter: "drop-shadow(0 0 6px #fbbf24)" }}>
            <polygon points="30,5 35,25 55,30 35,35 30,55 25,35 5,30 25,25" />
          </g>
        </svg>
      </motion.div>
      {/* "CRÍTICO!" text */}
      <motion.div
        className="absolute bottom-[110px] z-40 pointer-events-none font-mono font-bold text-yellow-300 text-xs tracking-widest"
        style={{ left: endX - 30, textShadow: "0 0 6px #fbbf24" }}
        initial={{ opacity: 0, y: 10, scale: 0.5 }}
        animate={{ opacity: [0, 0, 0, 1, 1, 0], y: [10, 10, 10, -5, -10, -20], scale: [0.5, 0.5, 0.5, 1.2, 1, 1] }}
        transition={{ duration: 1.0 }}
      >
        CRÍTICO!
      </motion.div>
    </>
  );
}
