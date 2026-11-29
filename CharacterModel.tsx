import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Modelo 3D dos personagens (suave, articulado) — substitui os blocos.
 * Tudo é montado com geometrias lisas (torno/lathe, cápsulas, esferas), sem arquivos externos.
 * Pivôs prontos para animar: pernas (quadril) e braços (ombro).
 */

export type CharColors = { body: string; head: string; accent: string };
type GroupRef = { current: THREE.Group | null };

const shade = (hex: string, f: number) => `#${new THREE.Color(hex).multiplyScalar(f).getHexString()}`;

// Cor do cabelo por classe (quando não há, usa o detalhe da classe)
const HAIR: Record<string, string> = {
  guerreiro: "#5b3a1e",
  mago: "#e5e7eb",
  arqueiro: "#7c5e3a",
  bardo: "#8b4513",
  paladino: "#f2c94c",
  assassino: "#111827",
  druida: "#365314",
  sukuna: "#fda4af",
  advogado: "#18181b",
  tamagoshi: "#22d3ee",
  gulosao: "#facc15",
  leonardo_sim: "#a855f7",
  leonardo_nao: "#ef4444",
};
const PANTS: Record<string, string> = { assassino: "#0c0a09", mago: "#312e81", paladino: "#1e3a5f" };
const ROBE = new Set(["mago", "druida"]);

function Face({ skin, cs }: { skin: string; cs: boolean }) {
  const dark = shade(skin, 0.88);
  const eyes = [-1, 1];
  return (
    <group>
      {eyes.map((s) => (
        <group key={s}>
          <mesh position={[s * 0.105, 1.575, 0.232]} scale={[1, 1.15, 0.55]}>
            <sphereGeometry args={[0.06, 16, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
          <mesh position={[s * 0.105, 1.572, 0.262]} scale={[1, 1.1, 0.6]}>
            <sphereGeometry args={[0.036, 14, 10]} />
            <meshStandardMaterial color="#111827" roughness={0.2} />
          </mesh>
          <mesh position={[s * 0.096, 1.588, 0.283]}>
            <sphereGeometry args={[0.011, 8, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[s * 0.105, 1.655, 0.24]} rotation={[0, 0, s * 0.14]}>
            <boxGeometry args={[0.09, 0.02, 0.02]} />
            <meshStandardMaterial color="#3b2a1a" roughness={0.9} />
          </mesh>
          <mesh position={[s * 0.175, 1.505, 0.215]} scale={[1, 0.6, 0.3]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color="#f9a8a8" transparent opacity={0.45} roughness={1} />
          </mesh>
          <mesh position={[s * 0.283, 1.55, -0.005]} scale={[0.55, 1, 0.8]} castShadow={cs}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color={skin} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.515, 0.272]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <meshStandardMaterial color={dark} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.462, 0.255]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.05, 0.009, 6, 14, Math.PI]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.7} />
      </mesh>
    </group>
  );
}

function Hair({ playerClass, color, cs }: { playerClass: string; color: string; cs: boolean }) {
  return (
    <group>
      <mesh position={[0, 1.565, -0.02]} rotation={[-0.35, 0, 0]} scale={[1.06, 1.02, 1.06]} castShadow={cs}>
        <sphereGeometry args={[0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial color={color} roughness={0.6} metalness={0.08} />
      </mesh>
      <mesh position={[0, 1.5, -0.17]} scale={[1, 1.1, 0.7]} castShadow={cs}>
        <sphereGeometry args={[0.27, 12, 8]} />
        <meshStandardMaterial color={color} roughness={0.6} metalness={0.08} />
      </mesh>
      {playerClass !== "mago" && (
        <>
          {[-0.1, 0, 0.1].map((x, i) => (
            <mesh key={x} position={[x, 1.675 - (i === 1 ? -0.015 : 0), 0.2 + (i === 1 ? 0.03 : 0)]} scale={[1, 0.8, 0.9]}>
              <sphereGeometry args={[0.07, 10, 8]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

function HeadGear({ playerClass, colors, cs }: { playerClass: string; colors: CharColors; cs: boolean }) {
  switch (playerClass) {
    case "mago":
      return (
        <group>
          <mesh position={[0, 1.77, 0]} castShadow={cs}>
            <cylinderGeometry args={[0.43, 0.43, 0.035, 28]} />
            <meshStandardMaterial color={shade(colors.body, 0.85)} roughness={0.7} />
          </mesh>
          <mesh position={[0, 2.06, -0.03]} rotation={[-0.18, 0, 0]} castShadow={cs}>
            <coneGeometry args={[0.31, 0.62, 24]} />
            <meshStandardMaterial color={colors.body} roughness={0.65} />
          </mesh>
          <mesh position={[0, 1.8, 0]}>
            <torusGeometry args={[0.3, 0.03, 8, 28]} />
            <meshStandardMaterial color={colors.accent} metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      );
    case "paladino":
      return (
        <mesh position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.022, 8, 32]} />
          <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.9} />
        </mesh>
      );
    case "guerreiro":
      return (
        <mesh position={[0, 1.68, 0]} rotation={[Math.PI / 2 - 0.1, 0, 0]}>
          <torusGeometry args={[0.285, 0.032, 8, 28]} />
          <meshStandardMaterial color={colors.body} roughness={0.7} />
        </mesh>
      );
    case "assassino":
      return (
        <group>
          <mesh position={[0, 1.55, 0]}>
            <sphereGeometry args={[0.288, 22, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.74, -0.04]} rotation={[-0.4, 0, 0]} scale={[1.08, 0.9, 1.1]} castShadow={cs}>
            <sphereGeometry args={[0.3, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
        </group>
      );
    case "druida":
      return (
        <group position={[0, 1.8, 0]}>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.2, 0.02, Math.cos(a) * 0.2]} rotation={[Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]}>
                <coneGeometry args={[0.055, 0.2, 6]} />
                <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.35} roughness={0.7} />
              </mesh>
            );
          })}
        </group>
      );
    case "arqueiro":
      return (
        <group>
          <mesh position={[0, 1.7, 0]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
            <torusGeometry args={[0.285, 0.03, 8, 28]} />
            <meshStandardMaterial color="#5a3a1a" roughness={0.9} />
          </mesh>
          <mesh position={[0.23, 1.8, -0.02]} rotation={[0, 0, -0.5]}>
            <capsuleGeometry args={[0.018, 0.26, 4, 8]} />
            <meshStandardMaterial color="#ef4444" roughness={0.8} />
          </mesh>
        </group>
      );
    case "bardo":
      return (
        <group>
          <mesh position={[0, 1.78, 0]} scale={[1, 0.42, 1]} castShadow={cs}>
            <sphereGeometry args={[0.33, 22, 14]} />
            <meshStandardMaterial color={shade(colors.body, 0.9)} roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.72, 0]}>
            <cylinderGeometry args={[0.4, 0.4, 0.03, 26]} />
            <meshStandardMaterial color={shade(colors.body, 0.8)} roughness={0.75} />
          </mesh>
          <mesh position={[0.25, 1.9, -0.02]} rotation={[0, 0, -0.6]}>
            <capsuleGeometry args={[0.018, 0.3, 4, 8]} />
            <meshStandardMaterial color="#fde68a" roughness={0.8} />
          </mesh>
        </group>
      );
    case "advogado":
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.15, 1.86, 0.02]} rotation={[0, 0, -s * 0.35]}>
              <coneGeometry args={[0.05, 0.24, 10]} />
              <meshStandardMaterial color="#ef4444" roughness={0.4} emissive="#7f1d1d" emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
      );
    default:
      return null;
  }
}

/** Corpo completo: pernas, tronco, cabeça, rosto, cabelo e braço esquerdo. */
export function HumanoidBody({
  colors,
  playerClass,
  legL,
  legR,
  armL,
  castShadow = false,
}: {
  colors: CharColors;
  playerClass: string | null;
  legL: GroupRef;
  legR: GroupRef;
  armL: GroupRef;
  castShadow?: boolean;
}) {
  const cls = playerClass ?? "guerreiro";
  const cs = castShadow;
  const pants = PANTS[cls] ?? "#1f2937";
  const hair = HAIR[cls] ?? colors.accent;
  const boots = "#3b2a1a";
  const cloth = ROBE.has(cls) ? shade(colors.body, 0.78) : shade(colors.body, 0.88);
  const leather = cls === "assassino" || cls === "arqueiro" ? "#2b2118" : "#493324";
  const metal = cls === "paladino" || cls === "guerreiro" ? "#c7b58a" : colors.accent;
  const torso = useMemo(
    () =>
      [
        [0.0, 0.58], [0.2, 0.58], [0.265, 0.66], [0.3, 0.82], [0.335, 1.0], [0.34, 1.14],
        [0.3, 1.28], [0.2, 1.37], [0.1, 1.41], [0.0, 1.42],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    [],
  );
  return (
    <group>
      {/* Pernas (pivô no quadril) */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.15, 0.66, 0]} ref={s < 0 ? legL : legR}>
          <mesh position={[0, -0.28, 0]} castShadow={cs}>
            <capsuleGeometry args={[0.105, 0.34, 4, 8]} />
            <meshStandardMaterial color={pants} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.57, 0.035]} scale={[1, 0.62, 1.55]} castShadow={cs}>
            <icosahedronGeometry args={[0.125, 1]} />
            <meshStandardMaterial color={boots} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <torusGeometry args={[0.108, 0.02, 6, 16]} />
            <meshStandardMaterial color={shade(boots, 1.25)} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Saia / túnica longa para classes de robe */}
      {ROBE.has(cls) && (
        <mesh position={[0, 0.5, 0]} castShadow={cs}>
          <cylinderGeometry args={[0.29, 0.41, 0.5, 28]} />
          <meshStandardMaterial color={shade(colors.body, 0.92)} roughness={0.75} />
        </mesh>
      )}

      {/* Tronco suave (torno) */}
      <mesh castShadow={cs}>
        <latheGeometry args={[torso, 12]} />
        <meshStandardMaterial color={colors.body} roughness={0.62} metalness={0.06} />
      </mesh>
      {/* Camadas de roupa: peitoral, tecido, costuras e painéis por classe */}
      <mesh position={[0, 1.05, 0.245]} scale={[0.82, 0.56, 0.36]} castShadow={cs}>
        <icosahedronGeometry args={[0.34, 2]} />
        <meshStandardMaterial color={cls === "paladino" || cls === "guerreiro" ? shade(colors.body, 0.72) : cloth} roughness={0.72} metalness={cls === "paladino" ? 0.18 : 0.02} />
      </mesh>
      {cls !== "mago" && cls !== "druida" && cls !== "assassino" && cls !== "arqueiro" && (
        <mesh position={[0, 1.08, 0.29]} scale={[0.64, 0.44, 0.22]} castShadow={cs}>
          <icosahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial color={metal} roughness={0.42} metalness={0.55} />
        </mesh>
      )}
      {/* Painéis de túnica / casaco */}
      {(cls === "mago" || cls === "druida" || cls === "assassino" || cls === "arqueiro") && [-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.14, 0.48, 0.205]} rotation={[0, 0, side * -0.04]} castShadow={cs}>
          <boxGeometry args={[0.19, 0.58, 0.045]} />
          <meshStandardMaterial color={cls === "druida" ? "#365314" : cloth} roughness={0.88} />
        </mesh>
      ))}
      {/* Costuras e tiras cruzadas */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.115, 1.06, 0.325]} rotation={[0, 0, side * 0.12]} castShadow={cs}>
          <boxGeometry args={[0.035, 0.39, 0.018]} />
          <meshStandardMaterial color={shade(colors.accent, 0.9)} roughness={0.5} metalness={0.25} />
        </mesh>
      ))}
      {/* Cinto e fivela */}
      <mesh position={[0, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.268, 0.035, 8, 28]} />
        <meshStandardMaterial color="#3b2a1a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.7, 0.285]} scale={[1.2, 1, 0.6]}>
        <sphereGeometry args={[0.04, 10, 8]} />
        <meshStandardMaterial color={colors.accent} metalness={0.8} roughness={0.25} />
      </mesh>
      {/* Gola */}
      <mesh position={[0, 1.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.18, 0.05, 8, 24]} />
        <meshStandardMaterial color={shade(colors.body, 1.2)} roughness={0.6} />
      </mesh>
      {cls === "advogado" && (
        <mesh position={[0, 1.12, 0.322]}>
          <boxGeometry args={[0.07, 0.32, 0.02]} />
          <meshStandardMaterial color="#ef4444" roughness={0.5} />
        </mesh>
      )}

      {/* Cabeça */}
      <mesh position={[0, 1.55, 0]} scale={[1, 1.04, 1]} castShadow={cs}>
        <icosahedronGeometry args={[0.28, 2]} />
        <meshStandardMaterial color={colors.head} roughness={0.78} />
      </mesh>
      <Face skin={colors.head} cs={cs} />
      <Hair playerClass={cls} color={hair} cs={cs} />
      <HeadGear playerClass={cls} colors={colors} cs={cs} />

      {/* Ombreiras com placa externa, rebites e contorno */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.37, 1.2, 0]}>
          <mesh scale={[1.08, 0.88, 1.08]} castShadow={cs}>
            <icosahedronGeometry args={[0.15, 1]} />
            <meshStandardMaterial color={colors.accent} roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[s * 0.015, 0.015, 0.09]} scale={[0.8, 0.62, 0.55]} castShadow={cs}>
            <icosahedronGeometry args={[0.15, 1]} />
            <meshStandardMaterial color={shade(colors.accent, 0.72)} roughness={0.42} metalness={0.48} />
          </mesh>
          <mesh position={[s * 0.055, 0.05, 0.16]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* Joelheiras, caneleiras e detalhes das botas */}
      {[-1, 1].map((s) => (
        <group key={`leg-detail-${s}`} position={[s * 0.15, 0.3, 0.08]}>
          <mesh position={[0, 0.12, 0.06]} scale={[0.92, 0.75, 0.55]} castShadow={cs}>
            <icosahedronGeometry args={[0.11, 1]} />
            <meshStandardMaterial color={cls === "paladino" ? "#d6c58e" : leather} roughness={0.65} metalness={0.18} />
          </mesh>
          <mesh position={[0, -0.43, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.105, 0.014, 6, 14]} />
            <meshStandardMaterial color={colors.accent} metalness={0.55} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Braço esquerdo (pivô no ombro) */}
      <group position={[-0.4, 1.2, 0]} ref={armL}>
        <ArmMesh colors={colors} cs={cs} />
      </group>
    </group>
  );
}

function ArmMesh({ colors, cs }: { colors: CharColors; cs: boolean }) {
  return (
    <group>
      <mesh position={[0, -0.3, 0]} castShadow={cs}>
        <capsuleGeometry args={[0.085, 0.36, 4, 10]} />
        <meshStandardMaterial color={colors.body} roughness={0.65} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.31, 0.015]} rotation={[0, 0, Math.PI]} castShadow={cs}>
        <cylinderGeometry args={[0.071, 0.09, 0.26, 14]} />
        <meshStandardMaterial color={shade(colors.body, 0.82)} roughness={0.7} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.48, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.09, 0.026, 8, 18]} />
        <meshStandardMaterial color={colors.accent} metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.088, 0.02, 6, 14]} />
        <meshStandardMaterial color={colors.accent} metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.6, 0]} castShadow={cs}>
        <icosahedronGeometry args={[0.09, 1]} />
        <meshStandardMaterial color={colors.head} roughness={0.78} />
      </mesh>
    </group>
  );
}

/** Braço direito: vai DENTRO do pivô do ombro (a arma é filha do mesmo pivô). */
export function HumanoidRightArm({ colors, castShadow = false }: { colors: CharColors; castShadow?: boolean }) {
  return <ArmMesh colors={colors} cs={castShadow} />;
}

/**
 * Maçã Divina (classe secreta do Gabriel): uma maçã dourada literal, sem pés, rosto ou bochechas,
 * só com aura. Ataca rolando — `rolling()` diz se ela deve estar rolando agora.
 */
export function GoldenApple({ rolling, castShadow = false }: { rolling: () => boolean; castShadow?: boolean }) {
  const roll = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Group>(null);
  const angle = useRef(0);
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI; // 0 = base, PI = topo
      const x = Math.sin(a) * 0.5 * (1 + 0.1 * Math.cos(a));
      let y = -Math.cos(a) * 0.46;
      y -= 0.1 * Math.pow(Math.max(0, (a - 2.5) / (Math.PI - 2.5)), 2); // covinha do topo
      y += 0.05 * Math.pow(Math.max(0, (0.5 - a) / 0.5), 2); // covinha da base
      pts.push(new THREE.Vector2(Math.max(0.001, x), y));
    }
    return new THREE.LatheGeometry(pts, 36);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (roll.current) {
      if (rolling()) angle.current += delta * 16;
      else {
        const target = Math.round(angle.current / (Math.PI * 2)) * Math.PI * 2;
        angle.current += (target - angle.current) * Math.min(1, delta * 8);
      }
      roll.current.rotation.x = angle.current;
      roll.current.position.y = 0.5 + Math.sin(t * 2.2) * 0.03;
    }
    if (aura.current) aura.current.rotation.y = t * 1.2;
  });

  return (
    <group>
      <group ref={roll} position={[0, 0.5, 0]}>
        <mesh geometry={geo} castShadow={castShadow}>
          <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.25} emissive="#b45309" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0.02, 0.5, 0]} rotation={[0, 0, 0.25]}>
          <cylinderGeometry args={[0.03, 0.04, 0.2, 8]} />
          <meshStandardMaterial color="#7c3f00" roughness={0.8} />
        </mesh>
        <mesh position={[0.12, 0.54, 0]} rotation={[0, 0, -0.6]} scale={[1, 0.25, 0.55]}>
          <sphereGeometry args={[0.13, 12, 8]} />
          <meshStandardMaterial color="#a3e635" metalness={0.4} roughness={0.4} emissive="#4d7c0f" emissiveIntensity={0.25} />
        </mesh>
      </group>
      {/* aura divina */}
      <group ref={aura} position={[0, 0.5, 0]}>
        <mesh>
          <sphereGeometry args={[0.72, 20, 16]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh position={[0, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.025, 8, 28]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.9} />
        </mesh>
      </group>
      <pointLight position={[0, 0.6, 0]} color="#fde047" intensity={0.7} distance={3.5} />
    </group>
  );
}
