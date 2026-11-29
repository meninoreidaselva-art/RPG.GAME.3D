export type GraphicsQuality = "auto" | "ultra" | "high" | "balanced" | "low";
export type RenderQuality = Exclude<GraphicsQuality, "auto">;
export type DeviceType = "computador" | "celular";

export const GRAPHICS_OPTIONS: Array<{
  value: GraphicsQuality;
  label: string;
  description: string;
}> = [
  {
    value: "auto",
    label: "AUTO ADAPTATIVO",
    description: "Escolhe automaticamente o melhor equilíbrio para o aparelho.",
  },
  {
    value: "ultra",
    label: "ULTRA",
    description: "Qualidade máxima, sombras e efeitos completos; maior consumo.",
  },
  {
    value: "high",
    label: "ALTO 3D",
    description: "3D detalhado com sombras e resolução moderada.",
  },
  {
    value: "balanced",
    label: "2D/3D BALANCEADO",
    description: "3D simplificado, sem sombras pesadas e com menos partículas.",
  },
  {
    value: "low",
    label: "CELULAR FRACO",
    description: "Modo 2D econômico: desliga o renderizador 3D para priorizar FPS e bateria.",
  },
];

function getDeviceCapability() {
  if (typeof navigator === "undefined") {
    return { memory: 4, cores: 4, reducedMotion: false };
  }

  const device = navigator as Navigator & { deviceMemory?: number };
  return {
    memory: device.deviceMemory ?? 4,
    cores: navigator.hardwareConcurrency ?? 4,
    reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  };
}

export function resolveGraphicsQuality(
  requested: GraphicsQuality,
  deviceType: DeviceType,
): RenderQuality {
  if (requested !== "auto") return requested;

  const { memory, cores, reducedMotion } = getDeviceCapability();
  if (reducedMotion || (deviceType === "celular" && (memory <= 4 || cores <= 4))) return "low";
  // Em celulares, AUTO evita ULTRA: telas de alta densidade tornam o custo
  // de renderização desproporcional ao ganho visual.
  if (deviceType === "celular") return memory >= 8 && cores >= 8 ? "high" : "balanced";
  if (memory >= 8 && cores >= 8) return "ultra";
  if (memory >= 6 && cores >= 6) return "high";
  return "balanced";
}

export function qualityLabel(quality: GraphicsQuality, resolved: RenderQuality) {
  if (quality === "auto") return `AUTO · ${resolved.toUpperCase()}`;
  return GRAPHICS_OPTIONS.find((option) => option.value === quality)?.label ?? quality.toUpperCase();
}