import { useState } from "react";
import { Crosshair } from "lucide-react";

export type JoystickVector = { x: number; y: number };

const NEUTRAL: JoystickVector = { x: 0, y: 0 };

export default function VirtualJoystick({
  disabled = false,
  onMove,
}: {
  disabled?: boolean;
  onMove: (vector: JoystickVector) => void;
}) {
  const [knob, setKnob] = useState(NEUTRAL);
  const radius = 42;

  const updateFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const length = Math.hypot(dx, dy);
    if (length > radius) {
      dx = (dx / length) * radius;
      dy = (dy / length) * radius;
    }
    const vector = { x: dx / radius, y: dy / radius };
    setKnob({ x: dx, y: dy });
    onMove(vector);
  };

  const reset = () => {
    setKnob(NEUTRAL);
    onMove(NEUTRAL);
  };

  return (
    <div
      role="application"
      aria-label="Joystick para andar pelo mundo 3D"
      className={`absolute bottom-3 left-3 z-30 flex h-[108px] w-[108px] touch-none select-none items-center justify-center rounded-full border border-white/25 bg-slate-950/45 shadow-xl sm:bottom-5 sm:left-5 sm:h-[124px] sm:w-[124px] ${
        disabled ? "pointer-events-none opacity-40" : "opacity-90"
      }`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      <span className="pointer-events-none absolute h-[76%] w-[76%] rounded-full border border-dashed border-white/20" />
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[8px] font-mono font-bold uppercase tracking-widest text-white/45">
        andar
      </span>
      <span
        className="pointer-events-none absolute flex h-11 w-11 items-center justify-center rounded-full border border-cyan-200/80 bg-cyan-500/75 text-white shadow-[0_0_24px_rgba(34,211,238,0.35)]"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      >
        <Crosshair className="h-4 w-4" />
      </span>
    </div>
  );
}
