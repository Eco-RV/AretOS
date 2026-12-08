import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#000" }}>
        <svg viewBox="0 0 32 32" width="132" height="132">
          <path d="M3 27 L13 9 L17 15 L20 11 L29 27 Z" fill="#ededee" />
          <circle cx="20" cy="6" r="2.4" fill="#2dd4bf" />
        </svg>
      </div>
    ),
    size,
  );
}
