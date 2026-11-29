import { Canvas, useFrame, useThree, useLoader } from "@react-three/fiber";
import { ContactShadows, Html, Sparkles as DreiSparkles, Sky as DreiSky } from "@react-three/drei";
import { useRef, useMemo, useEffect, useState, type ReactNode } from "react";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import type { RenderQuality } from "@/lib/graphics";
import type { JoystickVector } from "./VirtualJoystick";
import Scene2D from "./Scene2D";
import { HumanoidBody, HumanoidRightArm, GoldenApple } from "./CharacterModel";
import VoxelWorld, { type WorldEvent } from "./VoxelWorld";
import { isBlocked, terrainHeightAt } from "@/lib/voxelWorld";
import type { CoopEnemyView, CoopFx, CoopPlayerView, RemotePos } from "@/hooks/use-coop-room";

export type { WorldEvent };

export type MapTheme = "floresta" | "nevada" | "meteoro";
export type ClassKey = "guerreiro" | "mago" | "arqueiro" | "bardo" | "paladino" | "assassino" | "druida" | "sukuna" | "advogado" | "tamagoshi" | "gulosao" | "leonardo_sim" | "leonardo_nao" | "maca_divina";
export type EnemyKind = "slime" | "lobo" | "morcego" | "esqueleto" | "fantasma" | "zumbi";
export type BattlePhase =
  | "idle"
  | "entering"
  | "playerTurn"
  | "playerAttack"
  | "playerSkill"
  | "playerDefend"
  | "enemyAttack"
  | "victory"
  | "fleeing";

export interface SceneEnemy {
  kind: EnemyKind;
  name: string;
  bodyColor: string;
  accentColor: string;
  hp: number;
  hpMax: number;
}

export interface FloatingDamage {
  id: number;
  target: "player" | "enemy";
  value: number;
}

interface Scene3DProps {
  playerClass: ClassKey | null;
  isNight: boolean;
  battlePhase: BattlePhase;
  enemy: SceneEnemy | null;
  charPos: number;
  playerShake: number;
  enemyShake: number;
  floatingDamage: FloatingDamage | null;
  mapTheme: MapTheme;
  quality: RenderQuality;
  mobileControls: boolean;
  desktopControls: boolean;
  landscapeMobile: boolean;
  moveVector: JoystickVector;
  isCrouching?: boolean;
  jumpSignal?: number;
  playerScale?: number;
  ownedPets?: string[];
  onWorldEvent?: (e: WorldEvent) => void;
  coop?: CoopSceneProps;
}

type SceneContentsProps = Scene3DProps & {
  onPointerLockChange: (locked: boolean) => void;
};

type DesktopCameraAngles = { yaw: number; pitch: number };

function DesktopMouseControls({
  enabled,
  cameraAngles,
  onPointerLockChange,
}: {
  enabled: boolean;
  cameraAngles: { current: DesktopCameraAngles };
  onPointerLockChange: (locked: boolean) => void;
}) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    if (!enabled) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      onPointerLockChange(false);
      return;
    }

    let dragging = false;
    const requestLock = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragging = true;
      try {
        canvas.requestPointerLock();
      } catch {
        // Drag-to-look remains available when the browser denies pointer lock.
      }
    };
    const stopDragging = () => { dragging = false; };
    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas && !dragging) return;
      cameraAngles.current.yaw -= event.movementX * 0.0025;
      cameraAngles.current.pitch = THREE.MathUtils.clamp(
        cameraAngles.current.pitch + event.movementY * 0.0018,
        0.04,
        0.85,
      );
    };
    const updateLock = () => {
      onPointerLockChange(document.pointerLockElement === canvas);
    };
    const onBlur = () => {
      dragging = false;
      updateLock();
    };

    canvas.addEventListener("pointerdown", requestLock);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("blur", onBlur);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockchange", updateLock);
    document.addEventListener("pointerlockerror", updateLock);
    return () => {
      canvas.removeEventListener("pointerdown", requestLock);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("pointerlockchange", updateLock);
      document.removeEventListener("pointerlockerror", updateLock);
    };
  }, [cameraAngles, enabled, gl, onPointerLockChange]);

  return null;
}

const CLASS_COLORS: Record<ClassKey, { body: string; head: string; accent: string }> = {
  guerreiro: { body: "#dc2626", head: "#fde68a", accent: "#a3a3a3" },
  mago:      { body: "#7c3aed", head: "#f5d0c5", accent: "#fbbf24" },
  arqueiro:  { body: "#16a34a", head: "#fde68a", accent: "#7c5e3a" },
  bardo:     { body: "#d97706", head: "#f0c8a0", accent: "#fbbf24" },
  paladino:  { body: "#0369a1", head: "#f4d0b0", accent: "#fbbf24" },
  assassino: { body: "#1c1917", head: "#d6b08a", accent: "#78716c" },
  druida:    { body: "#0f766e", head: "#c4a882", accent: "#4ade80" },
  sukuna:    { body: "#991b1b", head: "#f0c4ad", accent: "#fda4af" },
  advogado:  { body: "#7f1d1d", head: "#e8c4a6", accent: "#fbbf24" },
  tamagoshi: { body: "#ec4899", head: "#f5d0b0", accent: "#22d3ee" },
  gulosao: { body: "#d97706", head: "#e8bd9a", accent: "#facc15" },
  leonardo_sim: { body: "#f5e7ef", head: "#f0c4a8", accent: "#a855f7" },
  leonardo_nao: { body: "#18181b", head: "#d6b39a", accent: "#ef4444" },
  maca_divina: { body: "#facc15", head: "#facc15", accent: "#fde047" },
};

// Tamanho do personagem no mundo (1 = tamanho antigo). Quer menor/maior? Mude só este número.
// Câmera e colisão se ajustam sozinhas a ele.
const WORLD_CHAR_SCALE = 0.55;
const PLAYER_RADIUS = 0.35 * Math.max(0.55, WORLD_CHAR_SCALE * 1.15); // raio de colisão do personagem
const CAM_K = 0.5 + WORLD_CHAR_SCALE * 0.5; // aproxima a câmera junto com o encolhimento

function CameraRig({
  battlePhase,
  enemyPresent,
  playerRef,
  mobileControls,
  desktopControls,
  cameraAngles,
}: {
  battlePhase: BattlePhase;
  enemyPresent: boolean;
  playerRef: { current: THREE.Group | null };
  mobileControls: boolean;
  desktopControls: boolean;
  cameraAngles: { current: DesktopCameraAngles };
}) {
  const targetPos = useRef(new THREE.Vector3(-3.2, 3.2, 6.5));
  const targetLook = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((state) => {
    let desired: [number, number, number] = [-3.2, 3.2, 6.5];
    let look: [number, number, number] = [0, 1, 0];
    const player = playerRef.current?.position;

    if ((mobileControls || desktopControls) && player) {
      const battling = enemyPresent || battlePhase !== "idle";
      if (desktopControls && !battling) {
        const { yaw, pitch } = cameraAngles.current;
        const distance = 8 * CAM_K;
        const targetY = player.y + 1.15 * CAM_K;
        desired = [
          player.x + Math.sin(yaw) * distance * Math.cos(pitch),
          targetY + Math.sin(pitch) * distance,
          player.z + Math.cos(yaw) * distance * Math.cos(pitch),
        ];
        look = [player.x, targetY, player.z];
      } else {
        const ck = battling ? 0.5 + CAM_K * 0.5 : CAM_K; // na batalha chega menos perto (precisa ver o inimigo)
        desired = [
          player.x + (battling ? -1.5 : -2.4) * ck,
          (battling ? 4.2 : 5.1) * ck + player.y,
          player.z + (battling ? 7.4 : 9) * ck,
        ];
        look = [player.x + (battling ? 1.2 : 0), (battling ? 0.9 : 0.9 * CAM_K) + player.y, player.z];
      }
    } else if (enemyPresent || battlePhase !== "idle") {
      desired = [-1.0, 2.6, 6.0];
      look = [1.5, 0.8, 0];
    }
    if (battlePhase === "playerSkill") {
      desired = [0, 2.2, 5.2];
      look = [1.5, 0.8, 0];
    }
    if (battlePhase === "victory") {
      desired = [-2.0, 2.4, 5.2];
      look = [0, 1, 0];
    }

    targetPos.current.lerp(new THREE.Vector3(...desired), desktopControls ? 0.12 : 0.04);
    targetLook.current.lerp(new THREE.Vector3(...look), 0.06);
    state.camera.position.copy(targetPos.current);
    state.camera.lookAt(targetLook.current);
  });

  return null;
}

function Ground({ isNight, mapTheme }: { isNight: boolean; mapTheme: MapTheme }) {
  const grassColor =
    mapTheme === "nevada"  ? (isNight ? "#8aa8c4" : "#d8eaf8") :
    mapTheme === "meteoro" ? (isNight ? "#301115" : "#672f2b") :
    isNight ? "#0e3a23" : "#3a8a3a";
  const pathColor =
    mapTheme === "nevada"  ? (isNight ? "#6a8aaa" : "#b8ccdc") :
    mapTheme === "meteoro" ? (isNight ? "#482020" : "#a45b45") :
    isNight ? "#3b3024" : "#8a6b40";
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color={grassColor} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0.5]} receiveShadow>
        <planeGeometry args={[200, 1.6]} />
        <meshStandardMaterial color={pathColor} roughness={1} />
      </mesh>
    </group>
  );
}

function TerrainDetails({ isNight, mapTheme }: { isNight: boolean; mapTheme: MapTheme }) {
  const stones = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    x: -14 + i * 1.65 + Math.sin(i * 4.2) * 0.35,
    z: 0.18 + Math.cos(i * 2.7) * 0.28,
    scale: 0.7 + (i % 3) * 0.16,
    rotation: (i * 1.7) % Math.PI,
  })), []);
  const tufts = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    x: -18 + ((i * 29) % 36),
    z: (i % 2 === 0 ? -1 : 1) * (2.4 + (i % 4) * 0.55),
    scale: 0.5 + (i % 4) * 0.1,
  })), []);
  const stoneColor =
    mapTheme === "nevada" ? (isNight ? "#64748b" : "#e2e8f0") :
    mapTheme === "meteoro" ? "#4b2118" :
    isNight ? "#55483a" : "#a58b68";
  const grassColor =
    mapTheme === "nevada" ? (isNight ? "#9fb7d0" : "#edf7ff") :
    mapTheme === "meteoro" ? "#7c2718" :
    isNight ? "#1e6b40" : "#63a84f";

  return (
    <>
      {stones.map((stone, i) => (
        <mesh
          key={`stone-${i}`}
          position={[stone.x, 0.025, stone.z]}
          rotation={[-Math.PI / 2, 0, stone.rotation]}
          scale={stone.scale}
          receiveShadow
          castShadow
        >
          <dodecahedronGeometry args={[0.16, 1]} />
          <meshStandardMaterial color={stoneColor} roughness={0.92} metalness={0.02} />
        </mesh>
      ))}
      {tufts.map((tuft, i) => (
        <group key={`tuft-${i}`} position={[tuft.x, 0, tuft.z]} scale={tuft.scale}>
          <mesh position={[-0.09, 0.16, 0]} rotation={[0, 0, -0.35]} castShadow>
            <coneGeometry args={[0.035, 0.32, 5]} />
            <meshStandardMaterial color={grassColor} roughness={1} />
          </mesh>
          <mesh position={[0.06, 0.17, 0]} rotation={[0, 0, 0.3]} castShadow>
            <coneGeometry args={[0.04, 0.36, 5]} />
            <meshStandardMaterial color={grassColor} roughness={1} />
          </mesh>
        </group>
      ))}
    </>
  );
}

const TREE_MODEL_NAMES = ["palm-tree-obj", "christmas-tree-obj", "birch-tree-obj", "apple-tree-obj", "jungle-tree-obj", "spruce-tree-obj"] as const;
const TREE_MODEL_FILES: Record<string, string> = {
  "palm-tree-obj": "palm-tree", "christmas-tree-obj": "christmas-tree", "birch-tree-obj": "birch-tree",
  "apple-tree-obj": "apple-tree", "jungle-tree-obj": "jungle-tree", "spruce-tree-obj": "spruce-tree",
};

function TreeModel({ position, scale, modelName }: { position: [number, number, number]; scale: number; modelName: string }) {
  const base = `/models/${modelName}/${TREE_MODEL_FILES[modelName]}`;
  const materials = useLoader(MTLLoader, `${base}.mtl`);
  materials.preload();
  const object = useLoader(OBJLoader, `${base}.obj`, (loader) => loader.setMaterials(materials));
  const normalized = useMemo(() => {
    const clone = object.clone(true);
    clone.traverse((child) => { if ((child as THREE.Mesh).isMesh) { (child as THREE.Mesh).castShadow = true; (child as THREE.Mesh).receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const maxHeight = modelName === "bounce-mushroom-obj" ? 1.45 : 7.2; // árvores maiores que o personagem; cogumelos permanecem baixos
    const factor = maxHeight / Math.max(size.y, 0.001);
    clone.scale.setScalar(factor);
    const scaledBox = new THREE.Box3().setFromObject(clone);
    clone.position.y -= scaledBox.min.y;
    return clone;
  }, [object, scale]);
  return <primitive object={normalized} position={position} scale={scale * (modelName === "bounce-mushroom-obj" ? 0.48 : 0.78)} />;
}


function PetCompanions({ playerRef, isNight, ownedPets = [] }: { playerRef: { current: THREE.Group | null }; isNight: boolean; ownedPets?: string[] }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const petInfo: Record<string, { emoji: string; name: string }> = {
    cachorro: { emoji: "🐶", name: "Cachorro" }, gato: { emoji: "🐱", name: "Gato" },
    fantasma: { emoji: "👻", name: "Fantasma" }, dragao: { emoji: "🐉", name: "Dragão" },
    anjo: { emoji: "😇", name: "Anjo" }, demonio: { emoji: "😈", name: "Demônio" }, mini_gabriel: { emoji: "👦✨", name: "Mini Gabriel" },
  };
  useFrame(({ clock }) => {
    const p = playerRef.current?.position;
    if (!p) return;
    const t = clock.getElapsedTime();
    ownedPets.forEach((id, i) => {
      const group = refs.current[i];
      if (!group) return;
      const angle = (i / Math.max(ownedPets.length, 1)) * Math.PI * 2 + t * 0.18;
      const radius = ownedPets.length > 1 ? 1.25 : 1.05;
      group.position.set(p.x + Math.cos(angle) * radius, p.y + 0.08 + Math.sin(t * 2 + i) * 0.06, p.z + Math.sin(angle) * radius);
      group.rotation.y = -angle + Math.PI / 2;
    });
  });
  return <>{ownedPets.filter(id => petInfo[id]).map((id, i) => <group key={id} ref={el => { refs.current[i] = el; }}>
    <Html center distanceFactor={8} style={{ pointerEvents: "none" }}><div style={{ fontSize: "30px", filter: "drop-shadow(0 2px 4px rgba(0,0,0,.8))", userSelect: "none" }} title={petInfo[id].name}>{petInfo[id].emoji}</div></Html>
  </group>)}</>;

}

function Rock({ position, scale, isNight }: { position: [number, number, number]; scale: number; isNight: boolean }) {
  const color = isNight ? "#3b3a45" : "#7a7480";
  return (
    <mesh position={position} scale={scale} castShadow>
      <dodecahedronGeometry args={[0.5, 0]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

function SnowParticles() {
  const particles = useMemo(() => Array.from({ length: 60 }, (_, i) => ({
    x: -30 + ((i * 17) % 60), y: 5 + ((i * 7) % 8), z: -5 + ((i * 3) % 10),
    speed: 0.3 + ((i * 11) % 7) * 0.1, size: 0.025 + ((i * 3) % 4) * 0.01,
  })), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    particles.forEach((p, i) => {
      const mesh = refs.current[i];
      if (mesh) {
        mesh.position.y = p.y - ((t * p.speed + i * 0.7) % 7);
        mesh.position.x = p.x + Math.sin(t * 0.5 + i) * 0.3;
      }
    });
  });
  return (
    <>
      {particles.map((p, i) => (
        <mesh key={i} ref={el => { refs.current[i] = el; }} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[p.size, 4, 4]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
    </>
  );
}

function MeteorParticles() {
  const meteors = useMemo(() => Array.from({ length: 10 }, (_, i) => ({
    x: -22 + ((i * 13) % 44), y: 10 + ((i * 3) % 6), z: -6 + ((i * 5) % 10),
    speed: 0.8 + ((i * 7) % 4) * 0.3, phase: (i * 1.7) % (Math.PI * 2),
  })), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    meteors.forEach((m, i) => {
      const group = refs.current[i];
      if (group) {
        const cycle = (t * m.speed + m.phase) % 12;
        group.position.y = m.y - cycle * 1.5;
        group.position.x = m.x - cycle * 0.5;
        group.visible = cycle < 9;
      }
    });
  });
  return (
    <>
      {meteors.map((m, i) => (
        <group key={i} ref={el => { refs.current[i] = el; }} position={[m.x, m.y, m.z]}>
          <mesh>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial color="#ff5500" />
          </mesh>
          <mesh position={[0.12, 0.3, 0]} rotation={[0, 0, -0.5]}>
            <coneGeometry args={[0.06, 0.55, 6]} />
            <meshBasicMaterial color="#ff9900" transparent opacity={0.6} />
          </mesh>
          <pointLight intensity={2} color="#ff4400" distance={5} />
        </group>
      ))}
    </>
  );
}

function Mountains({ isNight, mapTheme }: { isNight: boolean; mapTheme: MapTheme }) {
  const color =
    mapTheme === "nevada"  ? "#c8dff0" :
    mapTheme === "meteoro" ? "#5a1010" :
    isNight ? "#1d1b3a" : "#5a6f8a";
  const peaks = useMemo(() => {
    const arr: { x: number; z: number; h: number; r: number }[] = [];
    for (let i = 0; i < 14; i++) {
      arr.push({
        x: -40 + i * 6 + Math.sin(i * 1.7) * 3,
        z: -22 - (i % 3) * 4,
        h: 6 + ((i * 13) % 5),
        r: 4 + ((i * 7) % 3),
      });
    }
    return arr;
  }, []);
  return (
    <group>
      {peaks.map((p, i) => (
        <mesh key={i} position={[p.x, p.h / 2 - 0.5, p.z]}>
          <coneGeometry args={[p.r, p.h, 6]} />
          <meshStandardMaterial color={color} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function MovingScenery({
  charPos,
  isNight,
  mapTheme,
  quality,
}: {
  charPos: number;
  isNight: boolean;
  mapTheme: MapTheme;
  quality: RenderQuality;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetX = useRef(0);

  useFrame(() => {
    targetX.current = THREE.MathUtils.lerp(targetX.current, -charPos * 0.06, 0.08);
    if (groupRef.current) {
      groupRef.current.position.x = targetX.current;
    }
  });

  const decorations = useMemo(() => {
    const items: { type: "tree" | "rock" | "mushroom"; model?: string; x: number; z: number; scale: number }[] = [];
    const count = quality === "low" ? 0 : quality === "balanced" ? 24 : quality === "high" ? 44 : 64;
    const span = 180;
    for (let i = 0; i < count; i++) {
      const r1 = Math.sin(i * 11.3) * 0.5 + 0.5;
      const r2 = Math.sin(i * 7.7 + 1) * 0.5 + 0.5;
      const r3 = Math.sin(i * 3.1 + 2) * 0.5 + 0.5;
      const x = -span / 2 + (i / count) * span + (r1 - 0.5) * 5;
      const z = -72 + ((i * 47) % 144) + (r2 - 0.5) * 4;
      const type: "tree" | "rock" | "mushroom" = r3 > 0.2 ? "tree" : r3 > 0.12 ? "mushroom" : "rock";
      const scale = type === "tree" ? 0.55 + r3 * 0.25 : type === "mushroom" ? 0.55 + r3 * 0.25 : 0.5 + r3 * 0.6;
      const model = type === "tree" ? TREE_MODEL_NAMES[Math.floor(r1 * TREE_MODEL_NAMES.length)] : type === "mushroom" ? "bounce-mushroom-obj" : undefined;
      items.push({ type, model, x, z, scale });
    }
    return items;
  }, [quality]);

  return (
    <group ref={groupRef}>
      {decorations.map((d, i) =>
        d.type === "tree" ? (
          <TreeModel key={i} position={[d.x, 0, d.z]} scale={d.scale} modelName={d.model!} />
        ) : d.type === "mushroom" ? (
          <TreeModel key={i} position={[d.x, 0, d.z]} scale={d.scale * 0.45} modelName="bounce-mushroom-obj" />
        ) : (
          <Rock key={i} position={[d.x, 0.2, d.z]} scale={d.scale} isNight={isNight} />
        )
      )}
    </group>
  );
}

function WeaponBlade({ color = "#cbd5e1", length = 0.86, width = 0.17, curve = 0 }: { color?: string; length?: number; width?: number; curve?: number }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-width * 0.28, 0);
    shape.lineTo(-width * 0.46, length * 0.58);
    shape.lineTo(-width * 0.5 + curve, length * 0.86);
    shape.lineTo(curve * 1.6, length);
    shape.lineTo(width * 0.5 + curve, length * 0.86);
    shape.lineTo(width * 0.46, length * 0.58);
    shape.lineTo(width * 0.28, 0);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.012, bevelThickness: 0.012 });
  }, [length, width, curve]);
  return <mesh geometry={geometry} position={[0, 0, -0.025]} castShadow>
    <meshStandardMaterial color={color} metalness={0.88} roughness={0.22} />
  </mesh>;
}


function HeldWeapon({
  playerClass,
  colors,
  lights = false,
}: {
  playerClass: ClassKey | null;
  colors: { body: string; head: string; accent: string };
  lights?: boolean;
}) {
  const steel = "#cbd5e1";
  const darkMetal = "#374151";
  const leather = "#713f12";
  return (
    <>
      {/* GUERREIRO — espada longa com lâmina chanfrada, guarda, pomo e grip */}
      {playerClass === "guerreiro" && <group position={[0, -0.55, 0.05]} rotation={[0, 0, -0.28]}>
        <WeaponBlade color={steel} length={0.92} width={0.2} />
        <mesh position={[0, -0.09, 0]} castShadow><cylinderGeometry args={[0.045, 0.04, 0.27, 10]} /><meshStandardMaterial color={leather} roughness={0.85} /></mesh>
        {[-0.065, -0.015, 0.035, 0.085].map(y => <mesh key={y} position={[0, y, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.043, 0.009, 6, 12]} /><meshStandardMaterial color="#a16207" metalness={0.65} /></mesh>)}
        <mesh position={[0, 0.03, 0]} castShadow><boxGeometry args={[0.36, 0.065, 0.095]} /><meshStandardMaterial color={colors.accent} metalness={0.72} roughness={0.28} /></mesh>
        <mesh position={[0, -0.245, 0]} castShadow><sphereGeometry args={[0.055, 12, 12]} /><meshStandardMaterial color="#fbbf24" metalness={0.8} /></mesh>
        <mesh position={[0, 0.53, 0.025]}><boxGeometry args={[0.045, 0.48, 0.008]} /><meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} /></mesh>
      </group>}
      {/* MAGO — bastão arcano entalhado, anéis metálicos e cristal facetado */}
      {playerClass === "mago" && <group position={[0, -0.55, 0.05]} rotation={[0, 0, -0.2]}>
        <mesh position={[0, -0.42, 0]} castShadow><cylinderGeometry args={[0.045, 0.06, 1.05, 9]} /><meshStandardMaterial color="#5b3418" roughness={0.88} /></mesh>
        {[ -0.78, -0.3, 0.2, 0.62 ].map(y => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.05, 0.012, 6, 12]} /><meshStandardMaterial color="#d4a017" metalness={0.75} /></mesh>)}
        <mesh position={[0, 0.2, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><octahedronGeometry args={[0.18, 1]} /><meshStandardMaterial color={colors.accent} metalness={0.45} roughness={0.12} emissive={colors.accent} emissiveIntensity={0.9} /></mesh>
        <mesh position={[0, 0.2, 0]}><torusGeometry args={[0.19, 0.018, 8, 24]} /><meshStandardMaterial color="#d6b45a" metalness={0.85} /></mesh>
        {lights && <pointLight position={[0, 0.2, 0.1]} intensity={0.8} color={colors.accent} distance={3} />}
      </group>}
      {/* ARQUEIRO — arco recurvo de madeira, corda e grip */}
      {playerClass === "arqueiro" && <group position={[0, -0.5, 0.05]} rotation={[0, 0, -0.08]}>
        <mesh castShadow><torusGeometry args={[0.36, 0.038, 10, 24, Math.PI * 1.72]} /><meshStandardMaterial color="#8b5a2b" roughness={0.7} /></mesh>
        <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, 0.68, 5]} /><meshStandardMaterial color="#fef3c7" /></mesh>
        <mesh position={[0, -0.03, 0.02]}><cylinderGeometry args={[0.055, 0.055, 0.15, 8]} /><meshStandardMaterial color="#713f12" roughness={0.9} /></mesh>
        <mesh position={[0, 0.24, 0.02]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.06, 0.12, 0.035]} /><meshStandardMaterial color="#d6b45a" metalness={0.6} /></mesh>
      </group>}
      {/* BARDO — alaúde modelado com caixa, roseta, cordas e braço */}
      {playerClass === "bardo" && <group position={[0.05, -0.55, 0.08]} rotation={[0, 0, -0.4]}>
        <mesh position={[0, -0.22, 0]} castShadow><sphereGeometry args={[0.22, 16, 12]} /><meshStandardMaterial color="#a16207" roughness={0.62} /></mesh>
        <mesh position={[0, -0.22, 0.04]}><circleGeometry args={[0.105, 24]} /><meshStandardMaterial color="#451a03" /></mesh>
        <mesh position={[0, -0.22, 0.045]}><torusGeometry args={[0.095, 0.012, 6, 24]} /><meshStandardMaterial color="#fbbf24" metalness={0.6} /></mesh>
        <mesh position={[0.015, 0.1, 0]} castShadow><boxGeometry args={[0.07, 0.42, 0.06]} /><meshStandardMaterial color="#78350f" /></mesh>
        {[-0.025, -0.012, 0, 0.012, 0.025].map(x => <mesh key={x} position={[x, -0.1, 0.06]}><cylinderGeometry args={[0.003, 0.003, 0.4, 4]} /><meshStandardMaterial color="#fef3c7" /></mesh>)}
        {lights && <pointLight position={[0, -0.1, 0.2]} intensity={0.35} color="#fbbf24" distance={2} />}
      </group>}
      {/* PALADINO — martelo de guerra com cabeça prismática e runas */}
      {playerClass === "paladino" && <group position={[0, -0.55, 0.05]} rotation={[0, 0, -0.2]}>
        <mesh position={[0, -0.42, 0]} castShadow><cylinderGeometry args={[0.045, 0.05, 0.82, 10]} /><meshStandardMaterial color="#783f12" /></mesh>
        <mesh position={[0, 0.14, 0]} castShadow><boxGeometry args={[0.32, 0.24, 0.22]} /><meshStandardMaterial color="#9ca3af" metalness={0.82} roughness={0.24} /></mesh>
        <mesh position={[0, 0.14, 0.12]}><boxGeometry args={[0.2, 0.16, 0.012]} /><meshStandardMaterial color="#fbbf24" metalness={0.7} emissive="#ca8a04" emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 0.14, 0]}><torusGeometry args={[0.15, 0.018, 8, 16]} /><meshStandardMaterial color="#fcd34d" metalness={0.9} /></mesh>
        <mesh position={[0, -0.84, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color="#d4a017" metalness={0.75} /></mesh>
        {lights && <pointLight position={[0, 0.14, 0.2]} intensity={0.55} color="#fbbf24" distance={2.5} />}
      </group>}
      {/* ASSASSINO — adaga curva com guarda cruzada e cabo texturizado */}
      {playerClass === "assassino" && <group position={[0, -0.45, 0.05]} rotation={[0, 0, -0.42]}>
        <WeaponBlade color="#a7b3c4" length={0.52} width={0.12} curve={0.045} />
        <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.028, 0.03, 0.24, 8]} /><meshStandardMaterial color="#292524" roughness={0.8} /></mesh>
        {[-0.18, -0.13, -0.08, -0.03].map(y => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.03, 0.006, 6, 12]} /><meshStandardMaterial color="#b45309" metalness={0.7} /></mesh>)}
        <mesh position={[0, 0, 0]}><boxGeometry args={[0.22, 0.045, 0.06]} /><meshStandardMaterial color="#4b5563" metalness={0.7} /></mesh>
        <mesh position={[0, -0.28, 0]}><sphereGeometry args={[0.04, 10, 10]} /><meshStandardMaterial color="#b91c1c" /></mesh>
      </group>}
      {/* DRUIDA — cajado vivo com galhos, folhas e núcleo esmeralda */}
      {playerClass === "druida" && <group position={[0, -0.55, 0.05]} rotation={[0, 0, -0.15]}>
        <mesh position={[0, -0.42, 0]} castShadow><cylinderGeometry args={[0.055, 0.07, 1.0, 8]} /><meshStandardMaterial color="#5b3418" roughness={1} /></mesh>
        <mesh position={[-0.08, 0.08, 0]} rotation={[0, 0, 0.42]}><cylinderGeometry args={[0.025, 0.035, 0.34, 6]} /><meshStandardMaterial color="#654321" /></mesh>
        <mesh position={[0.08, 0.18, 0]} rotation={[0, 0, -0.45]}><cylinderGeometry args={[0.025, 0.035, 0.32, 6]} /><meshStandardMaterial color="#654321" /></mesh>
        <mesh position={[0, 0.28, 0]} castShadow><icosahedronGeometry args={[0.12, 1]} /><meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.6} metalness={0.2} /></mesh>
        <mesh position={[-0.16, 0.17, 0]} rotation={[0, 0, 0.55]}><sphereGeometry args={[0.095, 10, 8]} /><meshStandardMaterial color="#86efac" roughness={0.5} /></mesh>
        <mesh position={[0.17, 0.22, 0]} rotation={[0, 0, -0.6]}><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color="#4ade80" roughness={0.5} /></mesh>
        {lights && <pointLight position={[0, 0.28, 0.15]} intensity={0.7} color="#22c55e" distance={2.5} />}
      </group>}
      {/* GULOSÃO — microfone dourado 3D estilizado, com grade, aro e corpo */}
      {playerClass === "gulosao" && <group position={[0, -0.48, 0.1]} rotation={[0, 0, -0.18]}>
        <mesh position={[0, 0.18, 0]} castShadow><sphereGeometry args={[0.14, 16, 12]} /><meshStandardMaterial color="#f5c542" metalness={0.9} roughness={0.2} /></mesh>
        <mesh position={[0, 0.18, 0.02]}><sphereGeometry args={[0.112, 12, 10]} /><meshStandardMaterial color="#b8860b" metalness={0.85} roughness={0.25} /></mesh>
        {/* Grade do microfone como detalhes decorativos, sem função real */}
        {[-0.07,-0.035,0,0.035,0.07].map(x => <mesh key={`gx${x}`} position={[x,0.19,0.115]}><boxGeometry args={[0.009,0.12,0.006]} /><meshStandardMaterial color="#fff1a6" metalness={0.7} /></mesh>)}
        {[-0.055,-0.02,0.02,0.055].map(y => <mesh key={`gy${y}`} position={[0,0.18+y,0.116]}><boxGeometry args={[0.16,0.008,0.006]} /><meshStandardMaterial color="#fff1a6" metalness={0.7} /></mesh>)}
        <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.09,0.07,0.27,12]} /><meshStandardMaterial color="#d4a017" metalness={0.9} roughness={0.18} /></mesh>
        <mesh position={[0, -0.2, 0]} castShadow><cylinderGeometry args={[0.045,0.055,0.25,10]} /><meshStandardMaterial color="#9b7208" metalness={0.75} roughness={0.25} /></mesh>
        <mesh position={[0, -0.34, 0]}><torusGeometry args={[0.052,0.012,8,16]} /><meshStandardMaterial color="#fff1a6" metalness={0.9} /></mesh>
        <mesh position={[0, -0.43, 0]}><sphereGeometry args={[0.055,12,12]} /><meshStandardMaterial color="#facc15" metalness={0.9} /></mesh>
        {lights && <pointLight position={[0, 0.18, 0.15]} intensity={0.65} color="#ffd84d" distance={2.5} />}
      </group>}
      {/* LEONARDO SIM — Thompson estilizada como prop de jogo não funcional */}
      {playerClass === "leonardo_sim" && <group position={[0, -0.48, 0.08]} rotation={[0, 0, -0.22]}>
        <mesh position={[0, 0.12, 0]} castShadow><boxGeometry args={[0.22,0.46,0.12]} /><meshStandardMaterial color="#3b342b" metalness={0.35} roughness={0.55} /></mesh>
        <mesh position={[0, 0.18, 0.065]}><boxGeometry args={[0.19,0.36,0.012]} /><meshStandardMaterial color="#5a4a38" roughness={0.65} /></mesh>
        <mesh position={[0, 0.47, 0]} castShadow><cylinderGeometry args={[0.035,0.035,0.42,10]} /><meshStandardMaterial color="#4b5563" metalness={0.75} roughness={0.3} /></mesh>
        <mesh position={[0, 0.68, 0]}><torusGeometry args={[0.04,0.012,8,12]} /><meshStandardMaterial color="#9ca3af" metalness={0.85} /></mesh>
        <mesh position={[0, -0.2, 0]} castShadow><boxGeometry args={[0.12,0.22,0.1]} /><meshStandardMaterial color="#2f241b" roughness={0.75} /></mesh>
        <mesh position={[0.1, -0.02, 0]} castShadow><cylinderGeometry args={[0.08,0.08,0.16,12]} /><meshStandardMaterial color="#374151" metalness={0.65} roughness={0.35} /></mesh>
        <mesh position={[0, -0.34, 0]} castShadow><boxGeometry args={[0.09,0.16,0.08]} /><meshStandardMaterial color="#3b342b" metalness={0.25} roughness={0.6} /></mesh>
        <mesh position={[0, 0.06, 0.08]}><boxGeometry args={[0.045,0.24,0.012]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.25} /></mesh>
        {lights && <pointLight position={[0, 0.08, 0.15]} intensity={0.35} color="#22d3ee" distance={1.8} />}
      </group>}
      {/* LEONARDO NÃO — artefato cúbico vermelho (classe especial) */}
      {playerClass === "leonardo_nao" && <group position={[0, -0.45, 0.1]} rotation={[0.2, 0.4, 0.2]}>
        <mesh castShadow><octahedronGeometry args={[0.19, 1]} /><meshStandardMaterial color="#991b1b" emissive="#7f1d1d" emissiveIntensity={0.8} metalness={0.3} /></mesh>
        <mesh><torusGeometry args={[0.23, 0.018, 6, 18]} /><meshStandardMaterial color="#f87171" metalness={0.7} emissive="#ef4444" emissiveIntensity={0.35} /></mesh>
        {lights && <pointLight intensity={0.8} color="#ef4444" distance={2} />}
      </group>}
      {/* TAMAGOSHI — companheiro ovo encantado */}
      {playerClass === "tamagoshi" && <group position={[0, -0.45, 0.1]}>
        <mesh castShadow scale={[1, 1.25, 0.8]}><sphereGeometry args={[0.16, 16, 16]} /><meshStandardMaterial color="#f472b6" roughness={0.4} /></mesh>
        <mesh position={[0, 0.03, 0.11]}><boxGeometry args={[0.12, 0.1, 0.02]} /><meshStandardMaterial color="#bbf7d0" emissive="#4ade80" emissiveIntensity={0.5} /></mesh>
        {lights && <pointLight position={[0, 0, 0.2]} intensity={0.5} color="#f472b6" distance={2} />}
      </group>}
    </>
  );
}

function Player3D({
  playerClass,
  battlePhase,
  shake,
  playerRef,
  mobileControls,
  desktopControls,
  cameraAngles,
  moveVector,
  isCrouching = false,
  jumpSignal = 0,
  playerScale,
  teleport,
}: {
  playerClass: ClassKey | null;
  battlePhase: BattlePhase;
  shake: number;
  playerRef: { current: THREE.Group | null };
  mobileControls: boolean;
  desktopControls: boolean;
  cameraAngles: { current: DesktopCameraAngles };
  moveVector: JoystickVector;
  isCrouching?: boolean;
  jumpSignal?: number;
  playerScale: number;
  teleport?: { x: number; z: number; seq: number } | null;
}) {
  const groupRef = playerRef;
  const lastTeleport = useRef(teleport?.seq ?? 0);
  const lastJumpSignal = useRef(jumpSignal);
  const jumpStartedAt = useRef<number | null>(null);
  const worldPosition = useRef(new THREE.Vector3(0, 0, 0));
  const groundY = useRef(0.5);
  const bodyRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const legLRef = useRef<THREE.Group>(null);
  const legRRef = useRef<THREE.Group>(null);
  const armLRef = useRef<THREE.Group>(null);
  const shakeStart = useRef<number>(0);
  const lastShake = useRef<number>(0);

  useEffect(() => {
    if (shake !== lastShake.current) {
      lastShake.current = shake;
      shakeStart.current = performance.now();
    }
  }, [shake]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (jumpSignal !== lastJumpSignal.current) {
      lastJumpSignal.current = jumpSignal;
      if (battlePhase === "idle") jumpStartedAt.current = t;
    }
    let jumpOffset = 0;
    if (jumpStartedAt.current !== null) {
      const progress = (t - jumpStartedAt.current) / 0.68;
      if (progress >= 1) jumpStartedAt.current = null;
      else jumpOffset = Math.sin(progress * Math.PI) * 1.45;
    }
    // Co-op: o servidor mandou levar o jogador até o dono (ou entrar na sala dele)
    if (teleport && teleport.seq !== lastTeleport.current && groupRef.current) {
      lastTeleport.current = teleport.seq;
      worldPosition.current.set(teleport.x, 0, teleport.z);
      groundY.current = terrainHeightAt(teleport.x, teleport.z);
      groupRef.current.position.set(teleport.x, groundY.current, teleport.z);
    }
    if (groupRef.current) {
      const walking =
        (mobileControls || desktopControls) &&
        battlePhase === "idle" &&
        Math.hypot(moveVector.x, moveVector.y) > 0.08;
      if (walking) {
        const speed = 5.2;
        const inputLength = Math.hypot(moveVector.x, moveVector.y);
        const inputScale = inputLength > 1 ? 1 / inputLength : 1;
        const localX = moveVector.x * inputScale;
        const localY = moveVector.y * inputScale;
        let moveX = localX;
        let moveZ = localY;
        if (desktopControls) {
          const forward = -localY;
          const { yaw } = cameraAngles.current;
          moveX = localX * Math.cos(yaw) - forward * Math.sin(yaw);
          moveZ = -localX * Math.sin(yaw) - forward * Math.cos(yaw);
        }
        // Mundo semi-infinito: só um limite enorme (evita perder precisão de float)
        const WORLD_LIMIT = 30000;
        const nx = THREE.MathUtils.clamp(worldPosition.current.x + moveX * speed * delta, -WORLD_LIMIT, WORLD_LIMIT);
        const nz = THREE.MathUtils.clamp(worldPosition.current.z + moveZ * speed * delta, -WORLD_LIMIT, WORLD_LIMIT);
        // Colisão com casas, árvores, pedras e muros (desliza pelas paredes).
        // Se por acaso nasceu dentro de algo, deixa sair andando.
        const stuck = isBlocked(worldPosition.current.x, worldPosition.current.z, PLAYER_RADIUS);
        if (stuck || !isBlocked(nx, worldPosition.current.z, PLAYER_RADIUS)) worldPosition.current.x = nx;
        if (stuck || !isBlocked(worldPosition.current.x, nz, PLAYER_RADIUS)) worldPosition.current.z = nz;
        groupRef.current.rotation.y = Math.atan2(moveX, moveZ);
      }
      let targetX = 0;
      let targetZ = 0;
      if (battlePhase === "playerAttack") targetX = 1.6;
      if (battlePhase === "playerSkill") targetX = 1.4;
      if (battlePhase === "enemyAttack") targetX = -0.4;
      if (battlePhase === "victory") targetX = 0;

      const hasWorldMovement = mobileControls || desktopControls;
      const desiredX = hasWorldMovement ? worldPosition.current.x + targetX : targetX;
      const desiredZ = hasWorldMovement ? worldPosition.current.z + targetZ : targetZ;
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, desiredX, 0.18);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, desiredZ, 0.18);

      // bobbing
      const bob = Math.sin(t * 4) * 0.08;
      const groundTarget = hasWorldMovement
        ? terrainHeightAt(groupRef.current.position.x, groupRef.current.position.z)
        : 0;
      groundY.current += (groundTarget - groundY.current) * Math.min(1, delta * 14);
      groupRef.current.position.y = groundY.current + bob + jumpOffset;

      // shake on hit
      const elapsed = (performance.now() - shakeStart.current) / 350;
      if (elapsed < 1) {
        groupRef.current.rotation.z = Math.sin(elapsed * 25) * (1 - elapsed) * 0.25;
      } else {
        groupRef.current.rotation.z = 0;
      }
    }

    // caminhada: pernas e braços balançam em oposição
    const walkingNow =
      (mobileControls || desktopControls) &&
      battlePhase === "idle" &&
      Math.hypot(moveVector.x, moveVector.y) > 0.08;
    const gait = walkingNow ? Math.sin(t * 9) : 0;
    const k = Math.min(1, delta * 14);
    if (legLRef.current) legLRef.current.rotation.x += (gait * 0.75 - legLRef.current.rotation.x) * k;
    if (legRRef.current) legRRef.current.rotation.x += (-gait * 0.75 - legRRef.current.rotation.x) * k;
    if (armLRef.current) {
      const wantL = walkingNow ? -gait * 0.6 : battlePhase === "playerAttack" || battlePhase === "playerSkill" ? 0.3 : -Math.sin(t * 4) * 0.12;
      armLRef.current.rotation.x += (wantL - armLRef.current.rotation.x) * k;
    }
    // arm swing
    if (armRef.current) {
      let swing = 0;
      if (battlePhase === "playerAttack") {
        swing = Math.sin(t * 18) * 1.2;
      } else if (battlePhase === "playerSkill") {
        swing = Math.sin(t * 14) * 1.4;
      } else {
        swing = walkingNow ? gait * 0.6 : Math.sin(t * 4) * 0.2;
      }
      armRef.current.rotation.x = swing;
    }
  });

  const colors = CLASS_COLORS[playerClass ?? "guerreiro"] ?? CLASS_COLORS.guerreiro;
  const bodyScale = (mobileControls ? 1.2 : 1) * playerScale * (mobileControls || desktopControls ? WORLD_CHAR_SCALE : 1);

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={[bodyScale, bodyScale * (isCrouching ? 0.62 : 1), bodyScale]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.42, 14]} />
        <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {mobileControls && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[0.42, 0.58, 28]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.72} depthWrite={false} />
        </mesh>
      )}
      <group ref={bodyRef}>
        {playerClass === "maca_divina" ? (
          <GoldenApple rolling={() => battlePhase === "playerAttack" || battlePhase === "playerSkill"} castShadow />
        ) : (<>
        <HumanoidBody colors={colors} playerClass={playerClass} legL={legLRef} legR={legRRef} armL={armLRef} castShadow />

        {/* Right arm (animated, holds weapon) */}
        <group position={[0.4, 1.2, 0]} ref={armRef}>
          <HumanoidRightArm colors={colors} castShadow />

          <HeldWeapon playerClass={playerClass} colors={colors} lights />
        </group>
        </>)}
      </group>

      {/* Shadow blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <circleGeometry args={[0.5, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

function Enemy3D({
  enemy,
  battlePhase,
  shake,
  playerRef,
  mobileControls,
}: {
  enemy: SceneEnemy;
  battlePhase: BattlePhase;
  shake: number;
  playerRef: { current: THREE.Group | null };
  mobileControls: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const shakeStart = useRef<number>(0);
  const lastShake = useRef<number>(0);

  useEffect(() => {
    if (shake !== lastShake.current) {
      lastShake.current = shake;
      shakeStart.current = performance.now();
    }
  }, [shake]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      // entering: slide from far right (+X)
      let targetX = 3.5;
      if (battlePhase === "enemyAttack") targetX = 2.4;
      if (battlePhase === "fleeing") targetX = 12;
      if (battlePhase === "victory") targetX = 12;
      const baseX = mobileControls ? (playerRef.current?.position.x ?? 0) : 0;
      const baseZ = mobileControls ? (playerRef.current?.position.z ?? 0) : 0;

      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        baseX + targetX,
        battlePhase === "fleeing" || battlePhase === "victory" ? 0.05 : 0.12
      );
      if (mobileControls) groupRef.current.position.z = baseZ;

      const bob = Math.sin(t * 5) * 0.08;
      const enemyGround = mobileControls
        ? terrainHeightAt(groupRef.current.position.x, groupRef.current.position.z)
        : 0;
      groupRef.current.position.y = enemyGround + (enemy.kind === "morcego" || enemy.kind === "fantasma" ? 1.2 : 0) + bob;

      groupRef.current.rotation.y = -Math.PI / 2;

      const elapsed = (performance.now() - shakeStart.current) / 350;
      if (elapsed < 1) {
        groupRef.current.rotation.z = Math.sin(elapsed * 25) * (1 - elapsed) * 0.3;
      } else {
        groupRef.current.rotation.z = 0;
      }
    }
  });

  return (
    <group ref={groupRef} position={[6, 0, 0]}>
      <EnemyMesh enemy={enemy} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

function EnemyMesh({ enemy }: { enemy: SceneEnemy }) {
  const wingRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (wingRef.current && (enemy.kind === "morcego" || enemy.kind === "fantasma")) {
      wingRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 14) * 0.6;
    }
  });

  if (enemy.kind === "slime") {
    return (
      <group>
        <mesh position={[0, 0.5, 0]} castShadow>
          <sphereGeometry args={[0.6, 16, 16]} />
          <meshStandardMaterial color={enemy.bodyColor} roughness={0.4} />
        </mesh>
        <mesh position={[0.18, 0.7, 0.45]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.18, 0.7, 0.45]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.18, 0.7, 0.5]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        <mesh position={[-0.18, 0.7, 0.5]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
      </group>
    );
  }
  if (enemy.kind === "lobo") {
    return (
      <group>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.0, 0.45, 0.45]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        <mesh position={[0.55, 0.75, 0]} castShadow>
          <boxGeometry args={[0.4, 0.4, 0.4]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        <mesh position={[0.65, 0.95, 0.12]}>
          <coneGeometry args={[0.07, 0.18, 4]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
        <mesh position={[0.65, 0.95, -0.12]}>
          <coneGeometry args={[0.07, 0.18, 4]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
        <mesh position={[0.78, 0.78, 0.12]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.78, 0.78, -0.12]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={0.4} />
        </mesh>
        {/* Legs */}
        {[
          [0.35, 0.08],
          [-0.35, 0.08],
          [0.35, -0.08],
          [-0.35, -0.08],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.18, z]} castShadow>
            <boxGeometry args={[0.15, 0.4, 0.15]} />
            <meshStandardMaterial color={enemy.accentColor} />
          </mesh>
        ))}
        {/* Tail */}
        <mesh position={[-0.55, 0.6, 0]} rotation={[0, 0, 0.6]}>
          <coneGeometry args={[0.1, 0.5, 6]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
      </group>
    );
  }
  if (enemy.kind === "morcego") {
    return (
      <group ref={wingRef}>
        <mesh position={[0, 0, 0]} castShadow>
          <sphereGeometry args={[0.25, 12, 12]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <sphereGeometry args={[0.18, 12, 12]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
        <mesh position={[0.05, 0.27, 0.12]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-0.05, 0.27, 0.12]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0.5, 0.05, 0]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.7, 0.05, 0.4]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
        <mesh position={[-0.5, 0.05, 0]} rotation={[0, 0, -0.3]}>
          <boxGeometry args={[0.7, 0.05, 0.4]} />
          <meshStandardMaterial color={enemy.accentColor} />
        </mesh>
      </group>
    );
  }
  if (enemy.kind === "esqueleto") {
    return (
      <group>
        {/* Legs */}
        <mesh position={[-0.12, 0.35, 0]} castShadow>
          <boxGeometry args={[0.12, 0.6, 0.12]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        <mesh position={[0.12, 0.35, 0]} castShadow>
          <boxGeometry args={[0.12, 0.6, 0.12]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        {/* Ribcage */}
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[0.5, 0.55, 0.3]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        {/* Skull */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        {/* Eye sockets */}
        <mesh position={[0.1, 1.48, 0.23]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        <mesh position={[-0.1, 1.48, 0.23]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        {/* Arms */}
        <mesh position={[-0.34, 0.95, 0]} castShadow>
          <boxGeometry args={[0.12, 0.6, 0.12]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
        <mesh position={[0.34, 0.95, 0]} castShadow>
          <boxGeometry args={[0.12, 0.6, 0.12]} />
          <meshStandardMaterial color={enemy.bodyColor} />
        </mesh>
      </group>
    );
  }
  if (enemy.kind === "fantasma") {
    return (
      <group ref={wingRef}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <sphereGeometry args={[0.45, 16, 16]} />
          <meshStandardMaterial color={enemy.bodyColor} transparent opacity={0.75} emissive={enemy.accentColor} emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <coneGeometry args={[0.45, 0.6, 16]} />
          <meshStandardMaterial color={enemy.bodyColor} transparent opacity={0.55} />
        </mesh>
        <mesh position={[0.13, 0.28, 0.36]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
        <mesh position={[-0.13, 0.28, 0.36]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#000" />
        </mesh>
      </group>
    );
  }
  // zumbi
  return (
    <group>
      <mesh position={[-0.16, 0.3, 0]} castShadow>
        <boxGeometry args={[0.22, 0.6, 0.22]} />
        <meshStandardMaterial color={enemy.accentColor} />
      </mesh>
      <mesh position={[0.16, 0.3, 0]} castShadow>
        <boxGeometry args={[0.22, 0.6, 0.22]} />
        <meshStandardMaterial color={enemy.accentColor} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <boxGeometry args={[0.6, 0.7, 0.4]} />
        <meshStandardMaterial color={enemy.bodyColor} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[0.45, 0.45, 0.45]} />
        <meshStandardMaterial color={enemy.bodyColor} />
      </mesh>
      <mesh position={[0.1, 1.55, 0.23]}>
        <boxGeometry args={[0.07, 0.07, 0.02]} />
        <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[-0.1, 1.55, 0.23]}>
        <boxGeometry args={[0.07, 0.07, 0.02]} />
        <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.4} />
      </mesh>
      {/* Outstretched arms */}
      <mesh position={[-0.42, 1.0, 0.4]} rotation={[0.7, 0, 0]} castShadow>
        <boxGeometry args={[0.18, 0.7, 0.2]} />
        <meshStandardMaterial color={enemy.bodyColor} />
      </mesh>
      <mesh position={[0.42, 1.0, 0.4]} rotation={[0.7, 0, 0]} castShadow>
        <boxGeometry args={[0.18, 0.7, 0.2]} />
        <meshStandardMaterial color={enemy.bodyColor} />
      </mesh>
    </group>
  );
}

function AttackEffect({
  battlePhase,
  playerClass,
  playerRef,
  mobileControls,
}: {
  battlePhase: BattlePhase;
  playerClass: ClassKey | null;
  playerRef: { current: THREE.Group | null };
  mobileControls: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const startTime = useRef<number>(0);
  const active = battlePhase === "playerAttack" || battlePhase === "playerSkill";

  useEffect(() => {
    if (active) {
      startTime.current = performance.now();
      if (ref.current) ref.current.scale.set(0.1, 0.1, 0.1);
    }
  }, [active, battlePhase]);

  useFrame(() => {
    if (!ref.current) return;
    if (!active) {
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    const elapsed = (performance.now() - startTime.current) / (battlePhase === "playerSkill" ? 750 : 350);
    if (elapsed < 1) {
      const s = 0.2 + elapsed * 1.4;
      ref.current.scale.set(s, s, s);
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - elapsed);
      ref.current.position.x = (mobileControls ? playerRef.current?.position.x ?? 0 : 0) + 1.6 + elapsed * 1.4;
      ref.current.position.y = (mobileControls ? 0.7 : 1.0) + (mobileControls ? playerRef.current?.position.y ?? 0 : 0);
      if (mobileControls) ref.current.position.z = playerRef.current?.position.z ?? 0;
    } else {
      ref.current.visible = false;
    }
  });

  const color =
    playerClass === "mago" ? "#fb923c" : playerClass === "arqueiro" ? "#a3e635" : "#fde047";

  return (
    <mesh ref={ref} position={[1.6, 1.0, 0]}>
      <sphereGeometry args={[0.5, 12, 12]} />
      <meshBasicMaterial color={color} transparent opacity={0.8} />
    </mesh>
  );
}

function EnemyAttackEffect({
  battlePhase,
  playerRef,
  mobileControls,
}: {
  battlePhase: BattlePhase;
  playerRef: { current: THREE.Group | null };
  mobileControls: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const startTime = useRef<number>(0);
  const active = battlePhase === "enemyAttack";

  useEffect(() => {
    if (active) startTime.current = performance.now();
  }, [active]);

  useFrame(() => {
    if (!ref.current) return;
    if (!active) {
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    const elapsed = (performance.now() - startTime.current) / 400;
    if (elapsed < 1) {
      const s = 0.2 + elapsed * 1.2;
      ref.current.scale.set(s, s, s);
      const mat = ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.8 - elapsed * 0.8);
      ref.current.position.x = 0 - elapsed * 0.4;
      ref.current.position.y = (mobileControls ? 0.7 : 1.0) + (mobileControls ? playerRef.current?.position.y ?? 0 : 0);
      if (mobileControls) {
        ref.current.position.x += playerRef.current?.position.x ?? 0;
        ref.current.position.z = playerRef.current?.position.z ?? 0;
      }
    } else {
      ref.current.visible = false;
    }
  });

  return (
    <mesh ref={ref} position={[0, 1.0, 0]}>
      <sphereGeometry args={[0.4, 12, 12]} />
      <meshBasicMaterial color="#dc2626" transparent opacity={0.7} />
    </mesh>
  );
}

function SunMoon({ isNight }: { isNight: boolean }) {
  if (isNight) {
    return (
      <group position={[10, 14, -18]}>
        <mesh>
          <sphereGeometry args={[1.6, 24, 24]} />
          <meshBasicMaterial color="#fef9c3" />
        </mesh>
        <pointLight intensity={0.4} color="#dbeafe" distance={50} />
      </group>
    );
  }
  return (
    <group position={[10, 14, -18]}>
      <mesh>
        <sphereGeometry args={[1.8, 24, 24]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>
      <pointLight intensity={0.6} color="#fff7e0" distance={60} />
    </group>
  );
}

function Stars({ isNight }: { isNight: boolean }) {
  const positions = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < 80; i++) {
      const x = -40 + ((i * 17) % 80);
      const y = 8 + ((i * 7) % 12);
      const z = -25 - ((i * 5) % 8);
      arr.push([x, y, z]);
    }
    return arr;
  }, []);
  if (!isNight) return null;
  return (
    <group>
      {positions.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.06, 6, 6]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
    </group>
  );
}

// Mantém céu, estrelas e partículas sempre ao redor do jogador (o mundo é "infinito")
function FollowPlayer({
  enabled,
  playerRef,
  children,
}: {
  enabled: boolean;
  playerRef: { current: THREE.Group | null };
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const p = playerRef.current?.position;
    if (enabled && p && ref.current) {
      ref.current.position.x = p.x;
      ref.current.position.z = p.z;
    }
  });
  return <group ref={ref}>{children}</group>;
}

// ─── MODO CO-OP: jogadores e monstro no MESMO mundo ──────────────────────────
export interface CoopSceneProps {
  enemy: CoopEnemyView | null;
  localId: string;
  ownerId: string;
  players: CoopPlayerView[];
  remotePos: { current: Record<string, RemotePos> };
  teleport: { x: number; z: number; seq: number } | null;
  fx: CoopFx[];
  onLocalPosition: (x: number, z: number, ry: number, moving: boolean) => void;
}

/** Números que sobem e somem (dano, cura, esquiva) presos ao objeto pai */
function FloatFx({ fx, y, enemy }: { fx: CoopFx[]; y: number; enemy?: boolean }) {
  return (
    <>
      {fx.map((f) => {
        let text = "";
        let color = "text-red-400";
        if (f.k === "hit") { text = `-${f.v ?? 0}`; color = enemy ? "text-yellow-300" : "text-red-400"; }
        else if (f.k === "heal") { text = `+${f.v ?? 0}`; color = "text-green-400"; }
        else if (f.k === "miss") { text = "ESQUIVOU!"; color = "text-cyan-300"; }
        else { text = "☠️"; }
        return (
          <Html key={f.id} position={[0, y, 0]} center distanceFactor={8} zIndexRange={[20, 0]}>
            <div className={`coop-float pointer-events-none whitespace-nowrap font-mono text-base font-black drop-shadow-[0_0_4px_rgba(0,0,0,1)] ${color}`}>
              {text}
            </div>
          </Html>
        );
      })}
    </>
  );
}

/** Envia a posição do jogador local para a sala (~10x por segundo, só se mudou) */
function CoopReporter({
  playerRef,
  onLocalPosition,
}: {
  playerRef: { current: THREE.Group | null };
  onLocalPosition: (x: number, z: number, ry: number, moving: boolean) => void;
}) {
  const acc = useRef(0);
  const last = useRef({ x: NaN, z: NaN, sent: 0, mv: false });
  const cb = useRef(onLocalPosition);
  cb.current = onLocalPosition;
  useFrame((_, delta) => {
    acc.current += delta;
    if (acc.current < 0.1) return;
    acc.current = 0;
    const g = playerRef.current;
    if (!g) return;
    const { x, z } = g.position;
    const l = last.current;
    const first = Number.isNaN(l.x);
    const moved = !first && Math.hypot(x - l.x, z - l.z) > 0.03;
    const now = performance.now();
    if (first || moved || l.mv || now - l.sent > 1500) {
      cb.current(x, z, g.rotation.y, moved);
      l.x = x;
      l.z = z;
      l.sent = now;
      l.mv = moved;
    }
  });
  return null;
}

function LocalFx({ playerRef, fx }: { playerRef: { current: THREE.Group | null }; fx: CoopFx[] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const p = playerRef.current?.position;
    if (ref.current && p) ref.current.position.set(p.x, p.y, p.z);
  });
  return (
    <group ref={ref}>
      <FloatFx fx={fx} y={2.3} />
    </group>
  );
}

function RemoteAvatar({
  player,
  isOwner,
  posRef,
  fx,
  scale,
}: {
  player: CoopPlayerView;
  isOwner: boolean;
  posRef: { current: Record<string, RemotePos> };
  fx: CoopFx[];
  scale: number;
}) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const cur = useRef({ x: player.x, z: player.z, ry: player.ry });
  const groundY = useRef(0);
  const attackUntil = useRef(0);
  const lastAtkFx = useRef(0);
  const colors = CLASS_COLORS[player.playerClass as ClassKey] ?? CLASS_COLORS.guerreiro;
  const myFx = fx.filter((f) => f.t === player.id);

  useEffect(() => {
    const mine = fx.filter((f) => f.a === player.id && f.k === "hit");
    const newest = mine.length ? Math.max(...mine.map((f) => f.id)) : 0;
    if (newest > lastAtkFx.current) {
      lastAtkFx.current = newest;
      attackUntil.current = performance.now() + 550;
    }
  }, [fx, player.id]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const target = posRef.current[player.id];
    const c = cur.current;
    if (target) {
      const k = 1 - Math.exp(-delta * 12);
      if (Math.hypot(target.x - c.x, target.z - c.z) > 40) {
        c.x = target.x;
        c.z = target.z;
      } else {
        c.x += (target.x - c.x) * k;
        c.z += (target.z - c.z) * k;
      }
      const dr = Math.atan2(Math.sin(target.ry - c.ry), Math.cos(target.ry - c.ry));
      c.ry += dr * k;
    }
    const moving = !!target && target.mv && performance.now() - target.t < 600;
    const downed = player.hp <= 0;
    const gt = terrainHeightAt(c.x, c.z);
    groundY.current += (gt - groundY.current) * Math.min(1, delta * 14);
    g.position.set(c.x, groundY.current + (moving ? Math.abs(Math.sin(t * 9)) * 0.08 : Math.sin(t * 3) * 0.04), c.z);
    g.rotation.y = c.ry;
    if (body.current) {
      const want = downed ? Math.PI / 2 : 0;
      body.current.rotation.z += (want - body.current.rotation.z) * Math.min(1, delta * 8);
      body.current.position.y += ((downed ? 0.3 : 0) - body.current.position.y) * Math.min(1, delta * 8);
    }
    if (arm.current) {
      arm.current.rotation.x =
        performance.now() < attackUntil.current ? Math.sin(t * 18) * 1.2 : moving ? Math.sin(t * 9) * 0.6 : Math.sin(t * 4) * 0.2;
    }
    const gait = moving ? Math.sin(t * 9) : 0;
    const k2 = Math.min(1, delta * 14);
    if (legL.current) legL.current.rotation.x += (gait * 0.75 - legL.current.rotation.x) * k2;
    if (legR.current) legR.current.rotation.x += (-gait * 0.75 - legR.current.rotation.x) * k2;
    if (armL.current) armL.current.rotation.x += ((moving ? -gait * 0.6 : -Math.sin(t * 4) * 0.12) - armL.current.rotation.x) * k2;
  });

  const hpPct = player.hpMax > 0 ? Math.max(0, Math.min(100, (player.hp / player.hpMax) * 100)) : 0;

  return (
    <group ref={group} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.42, 14]} />
        <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.42, 0.58, 28]} />
        <meshBasicMaterial color={isOwner ? "#fbbf24" : "#a78bfa"} transparent opacity={0.72} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {player.playerClass === "maca_divina" ? (
          <GoldenApple rolling={() => performance.now() < attackUntil.current} />
        ) : (<>
        <HumanoidBody colors={colors} playerClass={player.playerClass} legL={legL} legR={legR} armL={armL} />
        <group position={[0.4, 1.2, 0]} ref={arm}>
          <HumanoidRightArm colors={colors} />
          <HeldWeapon playerClass={player.playerClass as ClassKey} colors={colors} />
        </group>
        </>)}
      </group>
      <Html position={[0, player.playerClass === "maca_divina" ? 1.7 : 2.35, 0]} center distanceFactor={9} zIndexRange={[10, 0]}>
        <div className="pointer-events-none flex flex-col items-center">
          <div className="whitespace-nowrap font-mono text-[10px] font-bold text-white drop-shadow-[0_0_3px_rgba(0,0,0,1)]">
            {isOwner ? "👑 " : ""}{player.name}{player.hp <= 0 ? " ☠️" : ""}{!player.online ? " (off)" : ""}
          </div>
          <div className="mt-0.5 h-1 w-14 overflow-hidden rounded-full border border-black/80 bg-black/60">
            <div className="h-full bg-green-400 transition-all duration-300" style={{ width: `${hpPct}%` }} />
          </div>
        </div>
      </Html>
      <FloatFx fx={myFx} y={2.0} />
    </group>
  );
}

function CoopEnemy3D({
  enemy,
  fx,
  playerRef,
}: {
  enemy: CoopEnemyView;
  fx: CoopFx[];
  playerRef: { current: THREE.Group | null };
}) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const born = useRef(performance.now());
  const shakeStart = useRef(0);
  const lastHit = useRef(0);
  const sceneScale = enemy.boss ? 1.7 : 1;
  const flying = enemy.kind === "morcego" || enemy.kind === "fantasma";
  const myFx = fx.filter((f) => f.t === "enemy");

  useEffect(() => {
    born.current = performance.now();
  }, [enemy.name, enemy.x, enemy.z]);

  useEffect(() => {
    const newest = myFx.length ? Math.max(...myFx.map((f) => f.id)) : 0;
    if (newest > lastHit.current) {
      lastHit.current = newest;
      shakeStart.current = performance.now();
    }
  }, [myFx]);

  useFrame((state) => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const t = state.clock.elapsedTime;
    const age = Math.min(1, (performance.now() - born.current) / 600);
    const ease = 1 - Math.pow(1 - age, 3);
    i.scale.setScalar(sceneScale * (0.15 + 0.85 * ease));
    o.position.set(
      enemy.x,
      terrainHeightAt(enemy.x, enemy.z) + (flying ? 1.2 : 0) + Math.sin(t * 5) * 0.08,
      enemy.z,
    );
    const p = playerRef.current?.position;
    if (p) i.rotation.y = Math.atan2(p.x - enemy.x, p.z - enemy.z);
    const el = (performance.now() - shakeStart.current) / 350;
    i.rotation.z = el < 1 ? Math.sin(el * 25) * (1 - el) * 0.3 : 0;
  });

  const pct = enemy.hpMax > 0 ? Math.max(0, Math.min(100, (enemy.hp / enemy.hpMax) * 100)) : 0;
  return (
    <group ref={outer} position={[enemy.x, 0, enemy.z]}>
      <group ref={inner}>
        <EnemyMesh enemy={enemy} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, flying ? -1.18 : 0.02, 0]}>
        <circleGeometry args={[0.55 * sceneScale, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <Html position={[0, 2.1 * sceneScale + 0.3, 0]} center distanceFactor={9} zIndexRange={[10, 0]}>
        <div className="pointer-events-none flex flex-col items-center">
          <div className="whitespace-nowrap font-mono text-[10px] font-bold text-white drop-shadow-[0_0_3px_rgba(0,0,0,1)]">
            {enemy.name}
          </div>
          <div className="mt-0.5 h-1.5 w-20 overflow-hidden rounded-full border border-black/80 bg-black/60">
            <div className="h-full bg-red-500 transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </Html>
      <FloatFx fx={myFx} y={1.8 * sceneScale} enemy />
    </group>
  );
}

function SceneContents(props: SceneContentsProps) {
  const enemyPresent = !!props.enemy && props.battlePhase !== "idle";
  const playerRef = useRef<THREE.Group>(null);
  const desktopCameraAngles = useRef<DesktopCameraAngles>({ yaw: 0, pitch: 0.24 });
  const hasWorldMovement = props.mobileControls || props.desktopControls;
  const baseY = hasWorldMovement ? playerRef.current?.position.y ?? 0 : 0;
  const skySun: [number, number, number] = props.isNight ? [-10, -4, 8] : [10, 12, -8];
  const sparkleColor =
    props.mapTheme === "meteoro" ? "#ff8b3d" :
    props.mapTheme === "nevada" ? "#dbeafe" :
    props.isNight ? "#818cf8" : "#fef3c7";
  return (
    <>
      {props.desktopControls && (
        <DesktopMouseControls
          enabled={!enemyPresent && props.battlePhase === "idle"}
          cameraAngles={desktopCameraAngles}
          onPointerLockChange={props.onPointerLockChange}
        />
      )}
      <CameraRig
        battlePhase={props.battlePhase}
        enemyPresent={enemyPresent}
        playerRef={playerRef}
        mobileControls={props.mobileControls}
        desktopControls={props.desktopControls}
        cameraAngles={desktopCameraAngles}
      />
      {(props.quality === "ultra" || props.quality === "high") && (
        <DreiSky
          distance={450000}
          sunPosition={skySun}
          turbidity={props.isNight ? 12 : 7}
          rayleigh={props.isNight ? 0.12 : 1.8}
          mieCoefficient={0.012}
          mieDirectionalG={0.82}
        />
      )}

      <ambientLight
        intensity={
          props.mapTheme === "meteoro" ? (props.isNight ? 0.62 : 0.86) :
          props.isNight ? 0.32 : 0.72
        }
        color={
          props.mapTheme === "meteoro" ? (props.isNight ? "#a14230" : "#ffe4c4") :
          props.mapTheme === "nevada"  ? (props.isNight ? "#5870c4" : "#f8f4ff") :
          props.isNight ? "#5560e0" : "#fff8ec"
        }
      />
      <directionalLight
        position={props.mapTheme === "meteoro" ? [8, 10, -6] : [10, 14, -8]}
        intensity={
          props.mapTheme === "meteoro" ? (props.isNight ? 0.72 : 1.4) :
          props.isNight ? 0.28 : 1.05
        }
        color={
          props.mapTheme === "meteoro" ? (props.isNight ? "#ff6447" : "#fff1d2") :
          props.mapTheme === "nevada"  ? (props.isNight ? "#8898d8" : "#f0f6ff") :
          props.isNight ? "#9daafe" : "#fff0c8"
        }
        castShadow={!hasWorldMovement && props.quality !== "low"}
      />
      <hemisphereLight
        args={[
          props.mapTheme === "meteoro" ? (props.isNight ? "#57232b" : "#f1a47c") :
          props.mapTheme === "nevada"  ? (props.isNight ? "#2a3870" : "#c8dcf4") :
          props.isNight ? "#38368a" : "#b8e0f8",

          props.mapTheme === "meteoro" ? (props.isNight ? "#120c14" : "#46261f") :
          props.mapTheme === "nevada"  ? (props.isNight ? "#080e20" : "#c0ccd8") :
          props.isNight ? "#080818" : "#366a36",

          props.mapTheme === "meteoro" ? 0.72 :
          props.isNight ? 0.28 : 0.52,
        ]}
      />

      <directionalLight
        position={[-6, 4, 7]}
        intensity={props.isNight ? 0.14 : 0.3}
        color={props.isNight ? "#8aa0ff" : "#cfe4ff"}
      />

      <FollowPlayer enabled={hasWorldMovement} playerRef={playerRef}>
        <SunMoon isNight={props.isNight} />
        <Stars isNight={props.isNight} />
      </FollowPlayer>
      {!hasWorldMovement && <Mountains isNight={props.isNight} mapTheme={props.mapTheme} />}

      <fog attach="fog" args={[
        props.mapTheme === "nevada"  ? (props.isNight ? "#0a0f20" : "#c8dff0") :
        props.mapTheme === "meteoro" ? (props.isNight ? "#18090d" : "#8a4b49") :
        props.isNight ? "#0f0c29" : "#a3c8e0",
        12, props.mapTheme === "meteoro" && !props.isNight ? 52 : 38
      ]} />

      {hasWorldMovement ? (
        <VoxelWorld playerRef={playerRef} theme={props.mapTheme} quality={props.quality} mobile={props.mobileControls} onEvent={props.onWorldEvent} />
      ) : (
        <>
          <Ground isNight={props.isNight} mapTheme={props.mapTheme} />
          <TerrainDetails isNight={props.isNight} mapTheme={props.mapTheme} />
        </>
      )}
      {!hasWorldMovement && <MovingScenery charPos={props.charPos} isNight={props.isNight} mapTheme={props.mapTheme} quality={props.quality} />}
      {!hasWorldMovement && (props.quality === "ultra" || props.quality === "high") && (
        <ContactShadows
          position={[0, 0.012, 0]}
          opacity={props.isNight ? 0.52 : 0.32}
          scale={12}
          blur={props.quality === "balanced" ? 2 : 2.8}
          far={6}
          resolution={props.quality === "ultra" ? 512 : 256}
          color="#050505"
        />
      )}
      <FollowPlayer enabled={hasWorldMovement} playerRef={playerRef}>
      <DreiSparkles
        count={
          props.quality === "low"
            ? 0
            : props.quality === "balanced"
              ? (props.isNight || props.mapTheme === "meteoro" ? 14 : 6)
              : props.quality === "high"
                ? (props.isNight || props.mapTheme === "meteoro" ? 42 : 18)
                : props.isNight || props.mapTheme === "meteoro" ? 64 : 28
        }
        scale={[32, 7, 20]}
        position={[0, 3.5, -4]}
        size={props.isNight ? 2.1 : 1.2}
        speed={0.18}
        noise={0.65}
        color={sparkleColor}
        opacity={props.isNight ? 0.55 : 0.2}
      />
      {(props.quality === "ultra" || props.quality === "high") && props.mapTheme === "nevada" && <SnowParticles />}
      {(props.quality === "ultra" || props.quality === "high") && props.mapTheme === "meteoro" && <MeteorParticles />}
      </FollowPlayer>

      <PetCompanions playerRef={playerRef} isNight={props.isNight} ownedPets={props.ownedPets} />
      <Player3D
        playerClass={props.playerClass}
        battlePhase={props.battlePhase}
        shake={props.playerShake}
        playerRef={playerRef}
        mobileControls={props.mobileControls}
        desktopControls={props.desktopControls}
        cameraAngles={desktopCameraAngles}
        moveVector={props.moveVector}
        isCrouching={props.isCrouching}
        jumpSignal={props.jumpSignal}
        playerScale={props.playerScale ?? 1}
        teleport={props.coop?.teleport ?? null}
      />

      {props.coop && hasWorldMovement && (
        <>
          <CoopReporter playerRef={playerRef} onLocalPosition={props.coop.onLocalPosition} />
          {props.coop.players
            .filter((p) => p.id !== props.coop!.localId)
            .map((p) => (
              <RemoteAvatar
                key={p.id}
                player={p}
                isOwner={p.id === props.coop!.ownerId}
                posRef={props.coop!.remotePos}
                fx={props.coop!.fx}
                scale={(props.mobileControls ? 1.2 : 1) * WORLD_CHAR_SCALE}
              />
            ))}
          {props.coop.enemy && <CoopEnemy3D enemy={props.coop.enemy} fx={props.coop.fx} playerRef={playerRef} />}
          <LocalFx playerRef={playerRef} fx={props.coop.fx.filter((f) => f.t === props.coop!.localId)} />
        </>
      )}

      <AttackEffect
        battlePhase={props.battlePhase}
        playerClass={props.playerClass}
        playerRef={playerRef}
        mobileControls={hasWorldMovement}
      />
      <EnemyAttackEffect
        battlePhase={props.battlePhase}
        playerRef={playerRef}
        mobileControls={hasWorldMovement}
      />

      {props.enemy && (
        <Enemy3D
          enemy={props.enemy}
          battlePhase={props.battlePhase}
          shake={props.enemyShake}
          playerRef={playerRef}
          mobileControls={hasWorldMovement}
        />
      )}

      {/* Floating damage on player */}
      {props.floatingDamage && props.floatingDamage.target === "player" && (
        <Html
          key={`fd-p-${props.floatingDamage.id}`}
          position={[
          hasWorldMovement ? playerRef.current?.position.x ?? 0 : 0,
            baseY + (hasWorldMovement ? 2.4 * (0.35 + WORLD_CHAR_SCALE * 0.65) : 2.4),
          hasWorldMovement ? playerRef.current?.position.z ?? 0 : 0,
          ]}
          center
          distanceFactor={8}
        >
          <div className="text-red-400 font-bold text-base font-mono drop-shadow-[0_0_4px_rgba(0,0,0,1)] pointer-events-none animate-pulse">
            -{props.floatingDamage.value >= Number.MAX_SAFE_INTEGER ? "∞" : props.floatingDamage.value}
          </div>
        </Html>
      )}

      {/* Floating damage on enemy */}
      {props.floatingDamage && props.floatingDamage.target === "enemy" && props.enemy && (
        <Html
          key={`fd-e-${props.floatingDamage.id}`}
          position={[
            (hasWorldMovement ? playerRef.current?.position.x ?? 0 : 0) + 3.5,
            baseY + 2.4,
            hasWorldMovement ? playerRef.current?.position.z ?? 0 : 0,
          ]}
          center
          distanceFactor={8}
        >
          <div className="text-yellow-300 font-bold text-base font-mono drop-shadow-[0_0_4px_rgba(0,0,0,1)] pointer-events-none animate-pulse">
            -{props.floatingDamage.value >= Number.MAX_SAFE_INTEGER ? "∞" : props.floatingDamage.value}
          </div>
        </Html>
      )}

      {/* Enemy nameplate + HP bar */}
      {props.enemy && (
        <Html
          position={[
            (hasWorldMovement ? playerRef.current?.position.x ?? 0 : 0) + 3.5,
            baseY + 2.0,
            hasWorldMovement ? playerRef.current?.position.z ?? 0 : 0,
          ]}
          center
          distanceFactor={9}
        >
          <div className="pointer-events-none flex flex-col items-center">
            <div className="text-[10px] font-mono font-bold text-white drop-shadow-[0_0_3px_rgba(0,0,0,1)] whitespace-nowrap">
              {props.enemy.name}
            </div>
            <div className="h-1 w-16 bg-black/60 rounded-full overflow-hidden border border-black/80 mt-0.5">
              <div
                className="h-full bg-red-500 transition-all duration-300"
                style={{ width: `${(props.enemy.hp / props.enemy.hpMax) * 100}%` }}
              />
            </div>
          </div>
        </Html>
      )}
    </>
  );
}

// FLUIDEZ/ESTABILIDADE: o teste de WebGL rodava a CADA atualização da tela e criava um
// contexto de GPU novo toda vez. O navegador limita os contextos (~16) e derruba os mais
// antigos, inclusive o do jogo (mundo sumindo, travadas e "Aw, Snap!"). Agora testa uma
// única vez e libera o contexto de teste na hora.
let webglSupport: boolean | null = null;
function hasWebGL(): boolean {
  if (webglSupport !== null) return webglSupport;
  try {
    const canvas = document.createElement("canvas");
    const ctx = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as
      | WebGL2RenderingContext
      | WebGLRenderingContext
      | null;
    webglSupport = !!(window.WebGLRenderingContext && ctx);
    ctx?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

export default function Scene3D(props: Scene3DProps) {
  const [pointerLocked, setPointerLocked] = useState(false);
  // Se o navegador derrubar o contexto WebGL (pouca memória/GPU), recria o Canvas
  const [glKey, setGlKey] = useState(0);
  const lostHandledRef = useRef(new WeakSet<HTMLCanvasElement>());
  const lastRemountRef = useRef(0);
  const skyColor =
    props.mapTheme === "nevada"  ? (props.isNight ? "#0a0f20" : "#c8dff0") :
    props.mapTheme === "meteoro" ? (props.isNight ? "#18090d" : "#8a4b49") :
    props.isNight ? "#0f0c29" : "#7cb6e8";
  const groundColor =
    props.mapTheme === "nevada"  ? (props.isNight ? "#8aa8c4" : "#d8eaf8") :
    props.mapTheme === "meteoro" ? (props.isNight ? "#301115" : "#672f2b") :
    props.isNight ? "#0e3a23" : "#3a8a3a";
  const supported = typeof window !== "undefined" && hasWebGL();

  // O preset LEVE usa a cena 2D vetorial. Isso elimina de verdade o custo
  // de WebGL/Three.js em aparelhos modestos, em vez de apenas reduzir efeitos.
  if (!supported || props.quality === "low") {
    return (
      <div className={`relative flex ${props.landscapeMobile ? "h-0 min-h-0" : "h-full min-h-0"} flex-1 flex-col overflow-hidden border-b border-white/5`} style={{ background: skyColor }}>
        <Scene2D {...props} />
      </div>
    );
  }

  // Overlay atmosférico CSS — transição suave dia/noite por tema
  const overlayBg =
    props.mapTheme === "meteoro" ? (props.isNight ? "rgba(20, 4, 8, 0.32)" : "rgba(35, 4, 4, 0.18)") :
    props.mapTheme === "nevada"  && props.isNight ? "rgba(4, 10, 32, 0.30)" :
    props.mapTheme === "nevada"  ? "rgba(180, 210, 240, 0.06)" :
    props.isNight ? "rgba(4, 6, 28, 0.30)" :
    "rgba(255, 148, 20, 0.04)";

  // Glow no horizonte — nascer/pôr do sol vs lua
  const horizonGlow =
    props.mapTheme === "meteoro" ? "rgba(210, 82, 45, 0.32)" :
    props.mapTheme === "nevada"  && props.isNight ? "rgba(60, 80, 180, 0.22)" :
    props.mapTheme === "nevada"  ? "rgba(200, 225, 255, 0.28)" :
    props.isNight ? "rgba(60, 80, 200, 0.18)" :
    "rgba(255, 160, 40, 0.28)";

  return (
    <div
      className={`relative ${props.landscapeMobile ? "h-0 min-h-0" : props.mobileControls ? "h-[38vh] min-h-[240px]" : "h-full min-h-[300px]"} flex-1 w-full overflow-hidden border-b border-white/5 ${props.landscapeMobile ? "" : "shrink-0"}`}
      style={{ background: skyColor, transition: "background 3s ease" }}
    >
      <Canvas
        key={glKey}
        shadows={props.quality === "ultra" || props.quality === "high"}
        // Limites conservadores de pixel ratio: renderizar 2x pixels custa
        // aproximadamente 4x mais. Em celulares o teto é ainda menor.
        dpr={
          props.mobileControls
            ? props.quality === "ultra" ? [0.9, 1.2] : props.quality === "high" ? [0.8, 1.05] : [0.7, 0.9]
            : props.quality === "ultra" ? [1, 1.35] : props.quality === "high" ? [0.9, 1.15] : [0.75, 1]
        }
        camera={{ position: [-3.2, 3.2, 6.5], fov: 43, near: 0.1, far: 100 }}
        gl={{
          antialias: props.quality === "ultra" || props.quality === "high",
          failIfMajorPerformanceCaveat: false,
          powerPreference: props.quality === "low" ? "low-power" : "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
          // Só recria o 3D se o navegador REALMENTE derrubou o WebGL (pouca memória/GPU).
          // Ao trocar o gráfico o Canvas antigo também "perde o contexto" ao ser desmontado:
          // sem estas travas isso virava um loop de recriação (mundo sumia e travava).
          const el = gl.domElement;
          el.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            if (!el.isConnected || lostHandledRef.current.has(el)) return;
            const now = performance.now();
            if (now - lastRemountRef.current < 8000) return;
            lostHandledRef.current.add(el);
            lastRemountRef.current = now;
            window.setTimeout(() => setGlKey((k) => k + 1), 400);
          });
        }}
      >
        <SceneContents {...props} onPointerLockChange={setPointerLocked} />
      </Canvas>

      {props.desktopControls && !pointerLocked && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-cyan-200/20 bg-slate-950/75 px-3 py-2 text-center font-mono text-[10px] text-cyan-100/80 shadow-lg">
          CLIQUE E ARRASTE PARA OLHAR · WASD PARA ANDAR · ESC SOLTA O CURSOR
        </div>
      )}

      {/* Glow do horizonte — faixa atmosférica na base */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        height: "55%", pointerEvents: "none",
        background: `radial-gradient(ellipse 100% 80% at 50% 100%, ${horizonGlow}, transparent)`,
        transition: "background 3s ease",
      }} />

      {/* Overlay de tom dia/noite */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: overlayBg,
        transition: "background 3s ease",
      }} />
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.32) 100%)",
      }} />
    </div>
  );
}
