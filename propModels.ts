/**
 * Carrega os modelos .obj das árvores e dos cogumelos (public/models) e deixa
 * tudo pronto para o mundo desenhar com instâncias (muitas cópias = poucos draw calls).
 *
 * Cada modelo existe em 2 níveis de detalhe:
 *  - "hi": o .obj original (~22 mil triângulos) — só para o que está perto do jogador;
 *  - "lo": versão leve (~7 mil triângulos, `<nome>-low.obj`) — para o resto.
 * As texturas (2048x2048) são reduzidas na hora para poupar memória do aparelho.
 */
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { PROP_META, type PropModel, type VoxelTheme } from "./voxelWorld";

export type PropLod = "hi" | "lo";

export interface PropPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

export interface PropAsset {
  parts: PropPart[];
}

const METEOR_TINT = 0x9c7b73; // árvores "queimadas" no tema meteoro

interface MtlInfo {
  kd?: [number, number, number];
  map?: string;
}

function parseMtl(text: string): Map<string, MtlInfo> {
  const out = new Map<string, MtlInfo>();
  let cur: MtlInfo | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s+/);
    const key = parts[0]!.toLowerCase();
    if (key === "newmtl") {
      cur = {};
      out.set(parts.slice(1).join(" "), cur);
    } else if (cur && key === "kd" && parts.length >= 4) {
      cur.kd = [parseFloat(parts[1]!), parseFloat(parts[2]!), parseFloat(parts[3]!)];
    } else if (cur && key === "map_kd") {
      cur.map = parts[parts.length - 1];
    }
  }
  return out;
}

// ─── Texturas (reduzidas) ───────────────────────────────────────────────────
const textureCache = new Map<string, Promise<THREE.Texture>>();

function loadTexture(url: string, size: number): Promise<THREE.Texture> {
  const key = `${url}@${size}`;
  let p = textureCache.get(key);
  if (!p) {
    p = new Promise<THREE.Texture>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        let tex: THREE.Texture;
        if (img.naturalWidth > size) {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, size, size);
          }
          tex = new THREE.CanvasTexture(canvas);
        } else {
          tex = new THREE.Texture(img);
          tex.needsUpdate = true;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 2;
        resolve(tex);
      };
      img.onerror = () => reject(new Error(`Falha ao carregar a textura ${url}`));
      img.src = url;
    });
    textureCache.set(key, p);
    p.catch(() => textureCache.delete(key));
  }
  return p;
}

// ─── Materiais ──────────────────────────────────────────────────────────────
const materialCache = new Map<string, Promise<Map<string, THREE.Material>>>();

function loadMaterials(
  folder: string,
  base: string,
  lod: PropLod,
  tint: number,
  texSize: number,
): Promise<Map<string, THREE.Material>> {
  const key = `${folder}:${lod}:${tint}:${texSize}`;
  let p = materialCache.get(key);
  if (!p) {
    p = (async () => {
      const dir = `/models/${folder}`;
      const res = await fetch(`${dir}/${base}.mtl`);
      if (!res.ok) throw new Error(`mtl ${res.status}`);
      const info = parseMtl(await res.text());
      const out = new Map<string, THREE.Material>();
      for (const [name, m] of info) {
        const map = m.map ? await loadTexture(`${dir}/${m.map}`, texSize) : null;
        const color = new THREE.Color(0xffffff);
        if (!map && m.kd) color.setRGB(m.kd[0], m.kd[1], m.kd[2], THREE.SRGBColorSpace);
        color.multiply(new THREE.Color(tint));
        out.set(
          name,
          new THREE.MeshLambertMaterial({
            map,
            color,
            // a versão leve pode ter pequenos furos: desenha os dois lados
            side: lod === "lo" ? THREE.DoubleSide : THREE.FrontSide,
          }),
        );
      }
      return out;
    })();
    materialCache.set(key, p);
    p.catch(() => materialCache.delete(key));
  }
  return p;
}

// ─── Modelos ────────────────────────────────────────────────────────────────
const assetCache = new Map<string, Promise<PropAsset>>();

export function loadPropModel(model: PropModel, lod: PropLod, theme: VoxelTheme, texSize: number): Promise<PropAsset> {
  const tint = theme === "meteoro" && model !== "bounce-mushroom" ? METEOR_TINT : 0xffffff;
  const key = `${model}:${lod}:${tint}:${texSize}`;
  let p = assetCache.get(key);
  if (!p) {
    p = (async () => {
      const meta = PROP_META[model];
      const dir = `/models/${meta.folder}`;
      const [materials, objRes] = await Promise.all([
        loadMaterials(meta.folder, model, lod, tint, texSize),
        fetch(`${dir}/${model}${lod === "lo" ? "-low" : ""}.obj`),
      ]);
      if (!objRes.ok) throw new Error(`obj ${objRes.status}`);
      const group = new OBJLoader().parse(await objRes.text());
      const factor = meta.height / meta.rawHeight; // mesma escala nos dois níveis de detalhe
      const fallback = materials.values().next().value as THREE.Material | undefined;
      const pick = (m: THREE.Material) => materials.get(m.name) ?? fallback ?? m;
      const parts: PropPart[] = [];
      group.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const geometry = mesh.geometry as THREE.BufferGeometry;
        geometry.scale(factor, factor, factor);
        geometry.computeBoundingSphere();
        const material = Array.isArray(mesh.material) ? mesh.material.map(pick) : pick(mesh.material);
        parts.push({ geometry, material });
      });
      return { parts };
    })();
    assetCache.set(key, p);
    p.catch(() => assetCache.delete(key));
  }
  return p;
}
