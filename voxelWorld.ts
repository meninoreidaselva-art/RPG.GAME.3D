/**
 * Mundo procedural em blocos (estilo Minecraft), semi-infinito e LEVE.
 *
 * - O mundo é gerado por "chunks" de 16x16 colunas, determinístico (mesma seed = mesmo mundo).
 * - Só os chunks perto do jogador existem; os outros são descartados.
 * - Cada chunk vira UMA malha (um draw call) com cores por vértice: terreno, árvores,
 *   pedras, casas das vilas e masmorras são todos "colados" na mesma geometria.
 * - Este arquivo não depende de React/Three: só gera arrays e responde perguntas
 *   (altura do chão, colisão, estruturas), então dá para testar em Node.
 */

export const CHUNK = 16; // colunas por lado de um chunk
export const STEP = 0.5; // altura de cada "degrau" do terreno
export const REGION = 96; // lado de uma região (6x6 chunks): no máximo 1 vila + 1 masmorra
const MAX_LEVEL = 6;

export type VoxelTheme = "floresta" | "nevada" | "meteoro";
export type StructureKind = "vila" | "masmorra";

export interface Structure {
  id: string;
  kind: StructureKind;
  cx: number; // centro (mundo)
  cz: number;
  radius: number; // zona plana ao redor
  level: number; // altura (em degraus) da zona plana
  trigger: { x: number; z: number; r: number }; // onde "entrar" dispara o evento
}

export interface AABB {
  x0: number; z0: number; x1: number; z1: number;
}

export interface ChunkGeometry {
  positions: Float32Array; // relativas à origem do chunk (cx*CHUNK, 0, cz*CHUNK)
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint16Array;
  colliders: AABB[]; // em coordenadas de mundo
  props: PropInstance[]; // árvores e cogumelos (modelos 3D), em coordenadas de mundo
}

// ─── Árvores e cogumelos (modelos OBJ em /public/models) ────────────────────
export type PropModel =
  | "apple-tree"
  | "birch-tree"
  | "jungle-tree"
  | "palm-tree"
  | "spruce-tree"
  | "christmas-tree"
  | "bounce-mushroom";

export interface PropInstance {
  model: PropModel;
  x: number;
  y: number; // altura do chão onde o modelo fica
  z: number;
  rot: number; // giro (radianos) em torno do eixo Y
  scale: number; // variação de tamanho (1 = tamanho padrão do modelo)
}

export interface PropMeta {
  folder: string; // pasta em /public/models
  rawHeight: number; // altura original do arquivo .obj
  height: number; // altura final no jogo (unidades de mundo; o personagem tem ~1)
  trunk: number; // raio do tronco/pé (unidades de mundo) usado na colisão
}

// Para deixar tudo MAIOR ou MENOR, mude só o campo "height" daqui.
export const PROP_META: Record<PropModel, PropMeta> = {
  "apple-tree": { folder: "apple-tree-obj", rawHeight: 4.02, height: 3.2, trunk: 0.18 },
  "birch-tree": { folder: "birch-tree-obj", rawHeight: 6.64, height: 4.4, trunk: 0.15 },
  "jungle-tree": { folder: "jungle-tree-obj", rawHeight: 10.14, height: 6.0, trunk: 0.5 },
  "palm-tree": { folder: "palm-tree-obj", rawHeight: 5.09, height: 4.2, trunk: 0.29 },
  "spruce-tree": { folder: "spruce-tree-obj", rawHeight: 7.79, height: 5.0, trunk: 0.21 },
  "christmas-tree": { folder: "christmas-tree-obj", rawHeight: 2.62, height: 2.8, trunk: 0.3 },
  "bounce-mushroom": { folder: "bounce-mushroom-obj", rawHeight: 1.63, height: 1.0, trunk: 0.28 },
};

const TREE_MIX: Record<VoxelTheme, [PropModel, number][]> = {
  floresta: [["apple-tree", 3], ["birch-tree", 3], ["jungle-tree", 1], ["spruce-tree", 2], ["palm-tree", 1]],
  nevada: [["spruce-tree", 4], ["christmas-tree", 3], ["birch-tree", 1]],
  meteoro: [["palm-tree", 2], ["spruce-tree", 2], ["birch-tree", 1]],
};

/** Quais modelos o tema usa (para o jogo carregar só esses). */
export function propModelsForTheme(theme: VoxelTheme): PropModel[] {
  return [...TREE_MIX[theme].map(([m]) => m), "bounce-mushroom"];
}

function pickTree(theme: VoxelTheme, r: number): PropModel {
  const mix = TREE_MIX[theme];
  let total = 0;
  for (const [, w] of mix) total += w;
  let t = r * total;
  for (const [m, w] of mix) {
    if (t < w) return m;
    t -= w;
  }
  return mix[0]![0];
}

type RGB = [number, number, number];

// ─── Ruído determinístico ───────────────────────────────────────────────────
function hash(ix: number, iz: number, salt: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, z: number, salt: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash(x0, z0, salt);
  const b = hash(x0 + 1, z0, salt);
  const c = hash(x0, z0 + 1, salt);
  const d = hash(x0 + 1, z0 + 1, salt);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function naturalLevelRaw(ix: number, iz: number): number {
  const n =
    0.55 * valueNoise(ix / 48, iz / 48, 1) +
    0.3 * valueNoise(ix / 20, iz / 20, 2) +
    0.15 * valueNoise(ix / 8, iz / 8, 3);
  return Math.max(0, Math.min(MAX_LEVEL, Math.round((n - 0.32) * 13)));
}

function naturalLevel(ix: number, iz: number): number {
  // Área de início (0,0) sempre plana
  if (ix * ix + iz * iz < 16 * 16) return 1;
  return naturalLevelRaw(ix, iz);
}

// ─── Estruturas (vilas e masmorras) ─────────────────────────────────────────
const regionCache = new Map<string, Structure[]>();

function makeVillage(rx: number, rz: number, cx: number, cz: number): Structure {
  const level = Math.max(1, Math.min(3, naturalLevelRaw(cx, cz)));
  return { id: `vila:${rx}:${rz}`, kind: "vila", cx, cz, radius: 15, level, trigger: { x: cx, z: cz, r: 11 } };
}

function makeDungeon(rx: number, rz: number, cx: number, cz: number): Structure {
  const level = Math.max(1, Math.min(3, naturalLevelRaw(cx, cz)));
  return {
    id: `masmorra:${rx}:${rz}`, kind: "masmorra", cx, cz, radius: 9, level,
    trigger: { x: cx, z: cz + 4.6, r: 2.6 }, // a "porta" fica virada para +z
  };
}

export function structuresInRegion(rx: number, rz: number): Structure[] {
  const key = `${rx}:${rz}`;
  const cached = regionCache.get(key);
  if (cached) return cached;
  const out: Structure[] = [];
  const pos = (salt: number) => ({
    x: rx * REGION + 22 + Math.floor(hash(rx, rz, salt) * (REGION - 44)),
    z: rz * REGION + 22 + Math.floor(hash(rx, rz, salt + 1) * (REGION - 44)),
  });

  // Regiões perto do início têm estruturas garantidas (jogador começa olhando para -z, o "norte")
  if (key === "0:-1") out.push(makeVillage(rx, rz, 28, -30));
  else if (key === "-1:0") out.push(makeDungeon(rx, rz, -34, 24));
  else {
    let village: Structure | null = null;
    if (hash(rx, rz, 11) < 0.6) {
      const p = pos(12);
      village = makeVillage(rx, rz, p.x, p.z);
      out.push(village);
    }
    if (hash(rx, rz, 21) < 0.55) {
      const p = pos(22);
      const far = !village || Math.hypot(p.x - village.cx, p.z - village.cz) >= 36;
      if (far) out.push(makeDungeon(rx, rz, p.x, p.z));
    }
  }
  regionCache.set(key, out);
  return out;
}

function structureCovering(ix: number, iz: number, extra = 0): Structure | null {
  const rx = Math.floor(ix / REGION);
  const rz = Math.floor(iz / REGION);
  const list = structuresInRegion(rx, rz);
  for (const s of list) {
    const r = s.radius + extra;
    const dx = ix + 0.5 - s.cx;
    const dz = iz + 0.5 - s.cz;
    if (dx * dx + dz * dz <= r * r) return s;
  }
  return null;
}

/** Estruturas nas regiões ao redor de um ponto (para avistar / entrar). */
export function structuresAround(x: number, z: number): Structure[] {
  const rx = Math.floor(x / REGION);
  const rz = Math.floor(z / REGION);
  const out: Structure[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      out.push(...structuresInRegion(rx + dx, rz + dz));
    }
  }
  return out;
}

// ─── Altura ─────────────────────────────────────────────────────────────────
export function levelAt(ix: number, iz: number): number {
  const s = structureCovering(ix, iz);
  return s ? s.level : naturalLevel(ix, iz);
}

/** Altura (em unidades de mundo) do chão onde o jogador está. */
export function terrainHeightAt(x: number, z: number): number {
  return levelAt(Math.floor(x), Math.floor(z)) * STEP;
}

// ─── Cores ──────────────────────────────────────────────────────────────────
function lin(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function rgb(r: number, g: number, b: number): RGB {
  return [lin(r), lin(g), lin(b)];
}
function vary(c: RGB, amount: number): RGB {
  const k = 1 + amount;
  return [c[0] * k, c[1] * k, c[2] * k];
}

const C = {
  stone: rgb(0.5, 0.5, 0.52),
  stoneDark: rgb(0.36, 0.36, 0.39),
  stoneTop: rgb(0.42, 0.42, 0.45),
  path: rgb(0.66, 0.54, 0.34),
  wood: rgb(0.42, 0.28, 0.14),
  woodLight: rgb(0.72, 0.55, 0.33),
  plaster: rgb(0.86, 0.82, 0.72),
  roof: rgb(0.6, 0.22, 0.17),
  roofAsh: rgb(0.3, 0.27, 0.27),
  door: rgb(0.3, 0.19, 0.09),
  glass: rgb(0.62, 0.82, 0.96),
  water: rgb(0.2, 0.45, 0.85),
  lamp: rgb(1, 0.9, 0.5),
  flame: rgb(1, 0.72, 0.18),
  dark: rgb(0.02, 0.02, 0.03),
  leaf: rgb(0.18, 0.5, 0.2),
  leafSnow: rgb(0.2, 0.38, 0.3),
  snowCap: rgb(0.95, 0.98, 1),
  trunk: rgb(0.4, 0.27, 0.15),
  deadTrunk: rgb(0.16, 0.1, 0.09),
  rock: rgb(0.52, 0.52, 0.54),
  rockAsh: rgb(0.28, 0.22, 0.22),
  moss: rgb(0.3, 0.42, 0.28),
};

function terrainTop(theme: VoxelTheme, level: number, ix: number, iz: number): RGB {
  const v = (hash(ix, iz, 7) - 0.5) * 0.14;
  if (theme === "nevada") {
    if (level >= 5) return vary(rgb(0.6, 0.66, 0.72), v);
    return vary(rgb(0.93, 0.96, 0.98), v * 0.5);
  }
  if (theme === "meteoro") {
    if (level <= 1 && hash(ix, iz, 9) > 0.93) return rgb(0.95, 0.35, 0.1); // lava (só visual)
    if (level >= 5) return vary(rgb(0.22, 0.16, 0.17), v);
    return vary(rgb(0.36, 0.2, 0.18), v);
  }
  if (level >= 5) return vary(rgb(0.55, 0.55, 0.57), v);
  if (level === 0) return vary(rgb(0.82, 0.76, 0.5), v);
  return vary(rgb(0.31, 0.62, 0.23), v + (level - 2) * 0.03);
}

function terrainSide(theme: VoxelTheme, level: number): RGB {
  if (theme === "nevada") return level >= 5 ? rgb(0.46, 0.5, 0.56) : rgb(0.62, 0.74, 0.84);
  if (theme === "meteoro") return rgb(0.24, 0.12, 0.11);
  return level >= 5 ? rgb(0.4, 0.4, 0.42) : rgb(0.48, 0.35, 0.22);
}

// ─── Construtor de malha ────────────────────────────────────────────────────
class MeshBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  n = 0;

  quad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    nx: number, ny: number, nz: number,
    color: RGB,
  ) {
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    for (let i = 0; i < 4; i++) {
      this.nor.push(nx, ny, nz);
      this.col.push(color[0], color[1], color[2]);
    }
    this.idx.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3);
    this.n += 4;
  }

  /** Caixa sem a face de baixo. Coordenadas locais ao chunk. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: RGB, top?: RGB) {
    this.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 1, 0, top ?? color);
    this.quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1, color);
    this.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1, color);
    this.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0, color);
    this.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0, color);
  }
}

// ─── Caixas das estruturas (coordenadas de mundo) ───────────────────────────
interface WBox {
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  color: RGB; top?: RGB; solid?: boolean;
}

const boxCache = new Map<string, WBox[]>();

function villageBoxes(s: Structure, theme: VoxelTheme): WBox[] {
  const out: WBox[] = [];
  const y = s.level * STEP;
  const { cx, cz } = s;
  const roof = theme === "meteoro" ? C.roofAsh : C.roof;

  // Poço no centro
  out.push({ x0: cx - 1, y0: y - 1, z0: cz - 1, x1: cx + 1, y1: y + 0.8, z1: cz + 1, color: C.stone, top: C.water, solid: true });
  for (const [px, pz] of [[-1, -1], [0.85, -1], [-1, 0.85], [0.85, 0.85]] as const) {
    out.push({ x0: cx + px, y0: y + 0.8, z0: cz + pz, x1: cx + px + 0.15, y1: y + 2.1, z1: cz + pz + 0.15, color: C.wood });
  }
  out.push({ x0: cx - 1.3, y0: y + 2.1, z0: cz - 1.3, x1: cx + 1.3, y1: y + 2.35, z1: cz + 1.3, color: roof });

  // Postes de luz
  for (const [lx, lz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]] as const) {
    out.push({ x0: cx + lx, y0: y, z0: cz + lz, x1: cx + lx + 0.18, y1: y + 2, z1: cz + lz + 0.18, color: C.wood });
    out.push({ x0: cx + lx - 0.1, y0: y + 2, z0: cz + lz - 0.1, x1: cx + lx + 0.28, y1: y + 2.4, z1: cz + lz + 0.28, color: C.lamp });
  }

  // Casas
  const slots: [number, number][] = [[-9, -8], [9, -8], [-9, 5], [9, 5], [0, 10], [0, -11], [-12, -1], [12, -1]];
  const count = 5 + Math.floor(hash(s.cx, s.cz, 31) * 4); // 5..8
  for (let i = 0; i < count && i < slots.length; i++) {
    const [ox, oz] = slots[i]!;
    const w = 5 + Math.floor(hash(s.cx + i, s.cz, 32) * 2); // 5..6
    const d = 5;
    const hx = cx + ox;
    const hz = cz + oz;
    const x0 = Math.floor(hx - w / 2);
    const x1 = x0 + w;
    const z0 = Math.floor(hz - d / 2);
    const z1 = z0 + d;
    const wall = hash(s.cx + i, s.cz, 33) > 0.5 ? C.woodLight : C.plaster;
    const h = 2.6;
    out.push({ x0, y0: y - 1, z0, x1, y1: y + h, z1, color: wall, top: wall, solid: true });
    // telhado em degraus
    out.push({ x0: x0 - 0.5, y0: y + h, z0: z0 - 0.5, x1: x1 + 0.5, y1: y + h + 0.4, z1: z1 + 0.5, color: roof });
    out.push({ x0: x0 + 0.6, y0: y + h + 0.4, z0: z0 + 0.1, x1: x1 - 0.6, y1: y + h + 0.9, z1: z1 - 0.1, color: roof });
    // porta virada para o centro da vila
    const facingX = Math.abs(ox) > Math.abs(oz);
    if (facingX) {
      const dx = ox > 0 ? x0 - 0.1 : x1;
      out.push({ x0: dx, y0: y, z0: hz - 0.5, x1: dx + 0.1, y1: y + 1.8, z1: hz + 0.5, color: C.door });
      out.push({ x0: dx, y0: y + 1.2, z0: z0 + 0.5, x1: dx + 0.1, y1: y + 2, z1: z0 + 1.4, color: C.glass });
    } else {
      const dz = oz > 0 ? z0 - 0.1 : z1;
      out.push({ x0: hx - 0.5, y0: y, z0: dz, x1: hx + 0.5, y1: y + 1.8, z1: dz + 0.1, color: C.door });
      out.push({ x0: x0 + 0.5, y0: y + 1.2, z0: dz, x1: x0 + 1.4, y1: y + 2, z1: dz + 0.1, color: C.glass });
    }
  }
  return out;
}

function dungeonBoxes(s: Structure): WBox[] {
  const out: WBox[] = [];
  const y = s.level * STEP;
  const { cx, cz } = s;
  // construção principal
  out.push({ x0: cx - 4, y0: y - 1, z0: cz - 5, x1: cx + 4, y1: y + 4, z1: cz + 3, color: C.stone, top: C.stoneTop, solid: true });
  // ameias nos cantos
  for (const [ox, oz] of [[-4, -5], [3, -5], [-4, 2], [3, 2]] as const) {
    out.push({ x0: cx + ox, y0: y + 4, z0: cz + oz, x1: cx + ox + 1, y1: y + 4.8, z1: cz + oz + 1, color: C.stoneDark });
  }
  // abertura escura + moldura
  out.push({ x0: cx - 1.4, y0: y, z0: cz + 3, x1: cx + 1.4, y1: y + 2.7, z1: cz + 3.1, color: C.dark });
  out.push({ x0: cx - 2.3, y0: y, z0: cz + 3, x1: cx - 1.4, y1: y + 3.4, z1: cz + 3.9, color: C.stoneDark, solid: true });
  out.push({ x0: cx + 1.4, y0: y, z0: cz + 3, x1: cx + 2.3, y1: y + 3.4, z1: cz + 3.9, color: C.stoneDark, solid: true });
  out.push({ x0: cx - 2.3, y0: y + 2.7, z0: cz + 3, x1: cx + 2.3, y1: y + 3.4, z1: cz + 3.9, color: C.stoneDark });
  // degraus
  out.push({ x0: cx - 1.6, y0: y - 0.5, z0: cz + 3.9, x1: cx + 1.6, y1: y + 0.2, z1: cz + 5, color: C.stoneTop });
  // tochas
  for (const sx of [-3, 2.8]) {
    out.push({ x0: cx + sx, y0: y, z0: cz + 3.6, x1: cx + sx + 0.18, y1: y + 1.4, z1: cz + 3.78, color: C.wood });
    out.push({ x0: cx + sx - 0.07, y0: y + 1.4, z0: cz + 3.53, x1: cx + sx + 0.25, y1: y + 1.8, z1: cz + 3.85, color: C.flame });
  }
  // ruínas espalhadas
  for (let i = 0; i < 5; i++) {
    const a = hash(cx, cz, 40 + i) * Math.PI * 2;
    const dist = 6 + hash(cx, cz, 50 + i) * 2;
    const bx = Math.floor(cx + Math.cos(a) * dist);
    const bz = Math.floor(cz + Math.sin(a) * dist);
    if (bz > cz + 2 && Math.abs(bx - cx) < 4) continue; // não bloqueia a entrada
    const hh = 0.6 + hash(cx, cz, 60 + i) * 1.2;
    out.push({ x0: bx, y0: y - 0.5, z0: bz, x1: bx + 1, y1: y + hh, z1: bz + 1, color: i % 2 ? C.moss : C.stoneDark, solid: true });
  }
  return out;
}

function structureBoxes(s: Structure, theme: VoxelTheme): WBox[] {
  const key = `${s.id}:${theme}`;
  let b = boxCache.get(key);
  if (!b) {
    b = s.kind === "vila" ? villageBoxes(s, theme) : dungeonBoxes(s);
    boxCache.set(key, b);
    if (boxCache.size > 64) boxCache.delete(boxCache.keys().next().value as string);
  }
  return b;
}

// ─── Chunk ──────────────────────────────────────────────────────────────────
export function generateChunk(cx: number, cz: number, theme: VoxelTheme, density: number): ChunkGeometry {
  const mb = new MeshBuilder();
  const colliders: AABB[] = [];
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;

  // alturas com 1 de borda (para saber quais lados ficam expostos)
  const W = CHUNK + 2;
  const lv = new Uint8Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) lv[j * W + i] = levelAt(ox + i - 1, oz + j - 1);
  }
  const L = (i: number, j: number) => lv[(j + 1) * W + (i + 1)]!;

  // terreno
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const ix = ox + i;
      const iz = oz + j;
      const level = L(i, j);
      const y = level * STEP;
      const s = structureCovering(ix, iz);
      let top = terrainTop(theme, level, ix, iz);
      if (s) {
        const dx = Math.abs(ix + 0.5 - s.cx);
        const dz = Math.abs(iz + 0.5 - s.cz);
        if (s.kind === "vila") {
          if (dx < 1.3 || dz < 1.3 || dx * dx + dz * dz < 12) top = vary(C.path, (hash(ix, iz, 8) - 0.5) * 0.1);
        } else if (dx * dx + dz * dz < 64) {
          top = vary(C.stoneTop, (hash(ix, iz, 8) - 0.5) * 0.14);
        }
      }
      mb.quad(i, y, j + 1, i + 1, y, j + 1, i + 1, y, j, i, y, j, 0, 1, 0, top);

      const side = terrainSide(theme, level);
      const nPx = L(i + 1, j);
      const nMx = L(i - 1, j);
      const nPz = L(i, j + 1);
      const nMz = L(i, j - 1);
      if (nPx < level) { const y0 = nPx * STEP; mb.quad(i + 1, y0, j + 1, i + 1, y0, j, i + 1, y, j, i + 1, y, j + 1, 1, 0, 0, side); }
      if (nMx < level) { const y0 = nMx * STEP; mb.quad(i, y0, j, i, y0, j + 1, i, y, j + 1, i, y, j, -1, 0, 0, side); }
      if (nPz < level) { const y0 = nPz * STEP; mb.quad(i, y0, j + 1, i + 1, y0, j + 1, i + 1, y, j + 1, i, y, j + 1, 0, 0, 1, side); }
      if (nMz < level) { const y0 = nMz * STEP; mb.quad(i + 1, y0, j, i, y0, j, i, y, j, i + 1, y, j, 0, 0, -1, side); }
    }
  }

  // decoração natural: árvores e cogumelos (modelos 3D no lugar dos blocos).
  // O chunk é dividido em células de 4x4; cada célula tem no máximo 1 árvore OU 1 cogumelo,
  // num ponto sorteado dentro dela (assim nada fica um em cima do outro).
  const props: PropInstance[] = [];
  const CELL = 4;
  const treeChance = (theme === "meteoro" ? 0.075 : 0.13) * density;
  const mushChance = 0.05 * density;
  for (let cj = 0; cj < CHUNK / CELL; cj++) {
    for (let ci = 0; ci < CHUNK / CELL; ci++) {
      const gx = ox / CELL + ci;
      const gz = oz / CELL + cj;
      const r = hash(gx, gz, 200);
      if (r >= treeChance + mushChance) continue;
      const px = ox + ci * CELL + 0.7 + hash(gx, gz, 201) * (CELL - 1.4);
      const pz = oz + cj * CELL + 0.7 + hash(gx, gz, 203) * (CELL - 1.4);
      const ix = Math.floor(px);
      const iz = Math.floor(pz);
      if (px * px + pz * pz < 110) continue; // área de início limpa
      if (structureCovering(ix, iz, 3)) continue; // afasta das estruturas
      const level = L(ix - ox, iz - oz);
      let model: PropModel;
      if (r < treeChance) {
        model = pickTree(theme, hash(gx, gz, 202));
        if (model === "palm-tree") {
          if (level > 2) model = "apple-tree"; // palmeiras só perto da areia
        } else if (level < 1) continue;
        if (level > 4) continue; // nada de árvore nas montanhas de pedra
        if (model === "apple-tree" && theme !== "floresta") model = "birch-tree";
      } else {
        if (level < 1 || level > 5) continue;
        model = "bounce-mushroom";
      }
      const scale = 0.85 + hash(gx, gz, 204) * 0.35;
      const rot = hash(gx, gz, 205) * Math.PI * 2;
      props.push({ model, x: px, y: level * STEP, z: pz, rot, scale });
      const rr = PROP_META[model].trunk * scale + 0.05;
      colliders.push({ x0: px - rr, z0: pz - rr, x1: px + rr, z1: pz + rr });
    }
  }

  // estruturas: cada caixa pertence ao chunk onde está o seu centro
  const rx = Math.floor((ox + CHUNK / 2) / REGION);
  const rz = Math.floor((oz + CHUNK / 2) / REGION);
  for (const s of structuresInRegion(rx, rz)) {
    for (const b of structureBoxes(s, theme)) {
      const mx = Math.floor((b.x0 + b.x1) / 2 / CHUNK);
      const mz = Math.floor((b.z0 + b.z1) / 2 / CHUNK);
      if (mx !== cx || mz !== cz) continue;
      mb.box(b.x0 - ox, b.y0, b.z0 - oz, b.x1 - ox, b.y1, b.z1 - oz, b.color, b.top);
      if (b.solid) colliders.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 });
    }
  }

  return {
    positions: new Float32Array(mb.pos),
    normals: new Float32Array(mb.nor),
    colors: new Float32Array(mb.col),
    indices: new Uint16Array(mb.idx),
    colliders,
    props,
  };
}

// ─── Cache e colisão ────────────────────────────────────────────────────────
const chunkCache = new Map<string, ChunkGeometry>();
let cacheLimit = 40;
let activeTheme: VoxelTheme = "floresta";
let activeDensity = 1;

export function configureWorld(theme: VoxelTheme, density: number, radius: number) {
  activeTheme = theme;
  activeDensity = density;
  cacheLimit = (2 * radius + 1) * (2 * radius + 1) + 14;
}

export function getChunk(cx: number, cz: number, theme: VoxelTheme = activeTheme, density: number = activeDensity): ChunkGeometry {
  const key = `${theme}:${density}:${cx}:${cz}`;
  const hit = chunkCache.get(key);
  if (hit) {
    chunkCache.delete(key); // marca como usado recentemente
    chunkCache.set(key, hit);
    return hit;
  }
  const g = generateChunk(cx, cz, theme, density);
  chunkCache.set(key, g);
  while (chunkCache.size > cacheLimit) chunkCache.delete(chunkCache.keys().next().value as string);
  return g;
}

/** Algum bloco sólido (casa, árvore, pedra, muro) bloqueia este ponto? */
// FLUIDEZ: isBlocked roda várias vezes por quadro. Antes, cada chamada montava a chave
// de texto e mexia no cache de 9 chunks (muito lixo para o coletor de memória). Agora os
// 9 chunks vizinhos ficam guardados e só são refeitos ao trocar de chunk/tema/qualidade.
let nearCx = Number.NaN;
let nearCz = Number.NaN;
let nearTheme: VoxelTheme | null = null;
let nearDensity = Number.NaN;
let nearChunks: ChunkGeometry[] = [];

export function isBlocked(x: number, z: number, r = 0.35): boolean {
  const ccx = Math.floor(x / CHUNK);
  const ccz = Math.floor(z / CHUNK);
  if (ccx !== nearCx || ccz !== nearCz || nearTheme !== activeTheme || nearDensity !== activeDensity) {
    nearChunks = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) nearChunks.push(getChunk(ccx + dx, ccz + dz));
    }
    nearCx = ccx;
    nearCz = ccz;
    nearTheme = activeTheme;
    nearDensity = activeDensity;
  }
  for (const g of nearChunks) {
    for (const b of g.colliders) {
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
    }
  }
  return false;
}

/** Nome da direção (o jogador começa olhando para -z, o "norte"). */
export function directionName(fromX: number, fromZ: number, toX: number, toZ: number): string {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  if (Math.abs(dz) >= Math.abs(dx)) return dz < 0 ? "norte" : "sul";
  return dx > 0 ? "leste" : "oeste";
}
