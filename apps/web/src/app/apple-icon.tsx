import { ImageResponse } from "next/og";
import { ronda } from "@/shared/presentation/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a" }}>
        <svg viewBox="0 0 32 32" width="140" height="140">
          {ronda.map((p) => (
            <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r="3.5" fill="#fafafa" opacity={p.opacity} />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
