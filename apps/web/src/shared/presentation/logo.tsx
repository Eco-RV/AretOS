// Ronda: gente alrededor de un encuentro. Lienzo de 32, piezas de 7 y opacidades .38, .6 y 1, como Finance OS y Habit OS.
// Las mismas medidas están en app/icon.svg y app/apple-icon.tsx.
export const ronda = [
  { x: 16, y: 5.4, opacity: 0.6 },
  { x: 25.18, y: 10.7, opacity: 0.6 },
  { x: 25.18, y: 21.3, opacity: 0.6 },
  { x: 16, y: 26.6, opacity: 0.38 },
  { x: 6.82, y: 21.3, opacity: 0.38 },
  { x: 6.82, y: 10.7, opacity: 0.38 },
  { x: 16, y: 16, opacity: 1 },
];

export function LogoTile({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="112" className="fill-primary" />
      <g transform="translate(56 56) scale(12.5)" className="fill-primary-foreground">
        {ronda.map((p) => (
          <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r="3.5" opacity={p.opacity} />
        ))}
      </g>
    </svg>
  );
}

/** "Aret OS", con "OS" en gris. */
export function Logotype() {
  return (
    <span className="font-heading text-xl font-semibold">
      Aret <span className="text-muted-foreground">OS</span>
    </span>
  );
}
