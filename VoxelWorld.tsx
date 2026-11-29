import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CHUNK,
  configureWorld,
  directionName,
  getChunk,
  propModelsForTheme,
  structuresAround,
  type StructureKind,
  type VoxelTheme,
} from "@/lib/voxelWorld";
import { loadPropModel, type PropLod } from "@/lib/propModels";
import type { RenderQuality } from "@/lib/graphics";

export interface WorldEvent {
  type: "sight" | "enter";
  kind: StructureKind;
  id: string;
  dir: string;
  dist: number;
}

interface ChunkRef {
  cx: number;
  cz: number;
  key: string;
}

// Estruturas já avistadas (vale para a sessão inteira, mesmo se a cena for remontada)
const sighted = new Set<string>();

const ChunkMesh = memo(function ChunkMesh({
  cx, cz, theme, density, material,
}: {
  cx: number; cz: number; theme: VoxelTheme; density: number; material: THREE.Material;
}) {
  const geometry = useMemo(() => {
    const g = getChunk(cx, cz, theme, density);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(g.positions, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(g.normals, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(g.colors, 3));
    geo.setIndex(new THREE.BufferAttribute(g.indices, 1));
    geo.computeBoundingSphere();
    return geo;
  }, [cx, cz, theme, density]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh geometry={geometry} material={material} position={[cx * CHUNK, 0, cz * CHUNK]} />;
});

// ─── Árvores e cogumelos (modelos 3D) ───────────────────────────────────────
const HI_CAP = 48; // máx. de cópias detalhadas de cada modelo
const LO_CAP = 220; // máx. de cópias leves de cada modelo
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Desenha as árvores e os cogumelos de todos os chunks perto do jogador.
 * Cada modelo vira uma "InstancedMesh" (todas as cópias num único desenho).
 * Perto do jogador usa o modelo original; mais longe, a versão leve.
 */
function PropsLayer({
  chunks, theme, density, quality, mobile, radius, playerRef,
}: {
  chunks: ChunkRef[];
  theme: VoxelTheme;
  density: number;
  quality: RenderQuality;
  mobile: boolean;
  radius: number;
  playerRef: { current: THREE.Group | null };
}) {
  const groupRef = useRef<THREE.Group>(null);
  const slots = useRef(new Map<string, THREE.InstancedMesh[]>());
  const dirty = useRef(true);
  const last = useRef<{ x: number; z: number; chunks: ChunkRef[] | null }>({ x: Number.NaN, z: Number.NaN, chunks: null });
  const chunksRef = useRef(chunks);
  chunksRef.current = chunks;

  // distância até onde se usa o modelo detalhado (0 = só a versão leve)
  const hiD =
    quality === "ultra" ? (mobile ? 12 : 20) :
    quality === "high" ? (mobile ? 10 : 15) :
    quality === "balanced" && !mobile ? 9 : 0;
  const texSize = mobile || quality === "low" || quality === "balanced" ? 512 : 1024;
  const maxDist = radius * CHUNK + 4;

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    let cancelled = false;
    const built: THREE.InstancedMesh[] = [];
    const models = propModelsForTheme(theme);

    const add = (model: string, lod: PropLod, parts: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }[]) => {
      const cap = lod === "hi" ? HI_CAP : LO_CAP;
      const list = parts.map((part) => {
        const im = new THREE.InstancedMesh(part.geometry, part.material, cap);
        im.frustumCulled = false;
        im.count = 0;
        im.visible = false;
        group.add(im);
        built.push(im);
        return im;
      });
      slots.current.set(`${model}:${lod}`, list);
      dirty.current = true;
    };

    (async () => {
      // 1) versão leve de todos (aparece rápido)
      await Promise.all(
        models.map((m) =>
          loadPropModel(m, "lo", theme, texSize)
            .then((a) => { if (!cancelled) add(m, "lo", a.parts); })
            .catch((e) => console.warn("modelo leve falhou:", m, e)),
        ),
      );
      // 2) modelos originais, um por vez, para não travar o aparelho
      if (hiD > 0) {
        for (const m of models) {
          if (cancelled) return;
          await sleep(80);
          try {
            const a = await loadPropModel(m, "hi", theme, texSize);
            if (!cancelled) add(m, "hi", a.parts);
          } catch (e) {
            console.warn("modelo detalhado falhou:", m, e);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      for (const im of built) {
        group.remove(im);
        im.dispose();
      }
      slots.current.clear();
    };
  }, [theme, texSize, hiD]);

  const scratch = useMemo(
    () => ({ m: new THREE.Matrix4(), pos: new THREE.Vector3(), q: new THREE.Quaternion(), sc: new THREE.Vector3() }),
    [],
  );

  useFrame(() => {
    const p = playerRef.current?.position;
    if (!p || slots.current.size === 0) return;
    const st = last.current;
    const moved = Math.abs(p.x - st.x) + Math.abs(p.z - st.z) > 0.5;
    if (!moved && !dirty.current && st.chunks === chunksRef.current) return;
    st.x = p.x;
    st.z = p.z;
    st.chunks = chunksRef.current;
    dirty.current = false;

    const maxD2 = maxDist * maxDist;
    const hiD2 = hiD * hiD;
    const counts = new Map<string, number>();
    for (const key of slots.current.keys()) counts.set(key, 0);
    const { m, pos, q, sc } = scratch;

    for (const c of chunksRef.current) {
      const g = getChunk(c.cx, c.cz, theme, density);
      for (const pr of g.props) {
        const dx = pr.x - p.x;
        const dz = pr.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > maxD2) continue;
        let key = `${pr.model}:${d2 < hiD2 ? "hi" : "lo"}`;
        if (!slots.current.has(key)) key = `${pr.model}:lo`; // detalhado ainda carregando
        const list = slots.current.get(key);
        if (!list) continue;
        const n = counts.get(key) ?? 0;
        if (n >= (key.endsWith(":hi") ? HI_CAP : LO_CAP)) continue;
        pos.set(pr.x, pr.y, pr.z);
        q.setFromAxisAngle(Y_AXIS, pr.rot);
        sc.setScalar(pr.scale);
        m.compose(pos, q, sc);
        for (const im of list) im.setMatrixAt(n, m);
        counts.set(key, n + 1);
      }
    }
    for (const [key, list] of slots.current) {
      const n = counts.get(key) ?? 0;
      for (const im of list) {
        im.count = n;
        im.visible = n > 0;
        im.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return <group ref={groupRef} />;
}

/**
 * Mundo em blocos semi-infinito. Só existem os chunks perto do jogador
 * (raio pequeno, e o resto some na névoa), cada chunk é uma única malha.
 */
export default function VoxelWorld({
  playerRef,
  theme,
  quality,
  mobile = false,
  onEvent,
}: {
  playerRef: { current: THREE.Group | null };
  theme: VoxelTheme;
  quality: RenderQuality;
  mobile?: boolean;
  onEvent?: (e: WorldEvent) => void;
}) {
  // Celular: raio 2 (a névoa já esconde o resto) = bem menos chunks para gerar e guardar.
  const radius = (!mobile && (quality === "ultra" || quality === "high")) || theme === "meteoro" ? 3 : 2;
  const density = quality === "ultra" ? 1.3 : quality === "high" ? 1 : 0.6;
  configureWorld(theme, density, radius);

  const material = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useEffect(() => () => material.dispose(), [material]);

  const [list, setList] = useState<ChunkRef[]>([]);
  const listRef = useRef<ChunkRef[]>([]);
  const centerRef = useRef<{ cx: number; cz: number } | null>(null);
  const desiredRef = useRef<ChunkRef[]>([]);
  const wantedRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef(true); // ainda falta montar algum chunk?
  const eventRef = useRef(onEvent);
  eventRef.current = onEvent;
  const evt = useRef<{ t: number; inside: string | null }>({ t: 0, inside: null });

  // tema/qualidade mudou: recomeça do zero
  useEffect(() => {
    centerRef.current = null;
    listRef.current = [];
    pendingRef.current = true;
    setList([]);
  }, [theme, density, radius]);

  useFrame((_, delta) => {
    const p = playerRef.current?.position;
    if (!p) return;

    const ccx = Math.floor(p.x / CHUNK);
    const ccz = Math.floor(p.z / CHUNK);
    if (!centerRef.current || centerRef.current.cx !== ccx || centerRef.current.cz !== ccz) {
      centerRef.current = { cx: ccx, cz: ccz };
      const next: ChunkRef[] = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          next.push({ cx: ccx + dx, cz: ccz + dz, key: `${theme}:${density}:${ccx + dx}:${ccz + dz}` });
        }
      }
      next.sort((a, b) => Math.hypot(a.cx - ccx, a.cz - ccz) - Math.hypot(b.cx - ccx, b.cz - ccz));
      desiredRef.current = next;
      wantedRef.current = new Set(next.map((c) => c.key));
      pendingRef.current = true;
    }

    // FLUIDEZ: gera os chunks que faltam aos poucos, com limite de tempo por quadro
    // (antes eram até 9 de uma vez, o que travava ao trocar o gráfico e ao andar muito).
    // Quando tudo já está montado, este bloco não faz nada.
    if (pendingRef.current) {
      const desired = desiredRef.current;
      const wanted = wantedRef.current;
      const have = listRef.current;
      const kept = have.filter((c) => wanted.has(c.key));
      let changed = kept.length !== have.length;
      const keptKeys = new Set(kept.map((c) => c.key));
      const maxPerFrame = kept.length < 9 ? 3 : 1;
      const t0 = performance.now();
      let added = 0;
      let missing = false;
      for (const c of desired) {
        if (keptKeys.has(c.key)) continue;
        if (added >= maxPerFrame || (added > 0 && performance.now() - t0 > 6)) {
          missing = true;
          break;
        }
        getChunk(c.cx, c.cz, theme, density); // gera agora e guarda no cache
        kept.push(c);
        keptKeys.add(c.key);
        added++;
        changed = true;
      }
      pendingRef.current = missing;
      if (changed) {
        listRef.current = kept;
        setList(kept);
      }
    }

    // Avistar / entrar em vilas e masmorras (a cada ~0,3 s)
    evt.current.t += delta;
    if (evt.current.t < 0.3) return;
    evt.current.t = 0;
    let inside: string | null = null;
    for (const s of structuresAround(p.x, p.z)) {
      const d = Math.hypot(s.cx - p.x, s.cz - p.z);
      if (d < 36 && !sighted.has(s.id)) {
        sighted.add(s.id);
        eventRef.current?.({ type: "sight", kind: s.kind, id: s.id, dir: directionName(p.x, p.z, s.cx, s.cz), dist: Math.round(d) });
      }
      if (Math.hypot(p.x - s.trigger.x, p.z - s.trigger.z) <= s.trigger.r) inside = s.id;
    }
    if (inside && evt.current.inside !== inside) {
      const s = structuresAround(p.x, p.z).find((x) => x.id === inside);
      if (s) eventRef.current?.({ type: "enter", kind: s.kind, id: s.id, dir: "", dist: 0 });
    }
    evt.current.inside = inside;
  });

  return (
    <group>
      {list.map((c) => (
        <ChunkMesh key={c.key} cx={c.cx} cz={c.cz} theme={theme} density={density} material={material} />
      ))}
      <PropsLayer
        chunks={list}
        theme={theme}
        density={density}
        quality={quality}
        mobile={mobile}
        radius={radius}
        playerRef={playerRef}
      />
    </group>
  );
}
