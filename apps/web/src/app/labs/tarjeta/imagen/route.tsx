import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { smoothPath } from "@/components/week-trail";
import { cardSummary, decodeCard } from "@/lib/card";

const BRAND = "#2dd4bf";
const W = 1200;
const H = 630;

export async function GET(req: NextRequest) {
  const card = decodeCard(req.nextUrl.searchParams);
  const { commits, minutes, sessions, headline } = cardSummary(card);

  // Misma estela que en "Mi semana": commits + minutos/10 por día.
  const scores = card.commits.map((c, i) => c + card.minutes[i] / 10);
  const max = Math.max(...scores, 1);
  const tw = 1040;
  const th = 190;
  const points = scores.map((s, i) => [20 + (i * (tw - 40)) / 6, 20 + (1 - s / max) * (th - 40)] as [number, number]);
  const line = smoothPath(points);
  const last = points[6];

  const stat = (value: string, label: string) => (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: 44, fontWeight: 700, color: "#e7e9ea" }}>{value}</div>
      <div style={{ fontSize: 24, color: "#71767b", marginTop: 4 }}>{label}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000",
          padding: "56px 80px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -160,
            top: -200,
            width: 620,
            height: 620,
            borderRadius: 620,
            background: `radial-gradient(circle, ${BRAND}40 0%, #00000000 65%)`,
            display: "flex",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 30, color: "#71767b", display: "flex" }}>@{card.login}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <svg viewBox="0 0 32 32" width="44" height="44">
              <path d="M3 27 L13 9 L17 15 L20 11 L29 27 Z" fill="#e7e9ea" />
              <circle cx="20" cy="6" r="2.4" fill={BRAND} />
            </svg>
            <div style={{ fontSize: 34, fontWeight: 700, color: "#e7e9ea", display: "flex", letterSpacing: -1 }}>Aret</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 66, fontWeight: 700, color: "#e7e9ea", letterSpacing: -2, lineHeight: 1.05, display: "flex" }}>{headline}</div>
          <svg width={tw} height={th} viewBox={`0 0 ${tw} ${th}`} style={{ marginTop: 28 }}>
            <defs>
              <linearGradient id="g" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor={BRAND} stopOpacity="0" />
                <stop offset="0.4" stopColor={BRAND} stopOpacity="0.4" />
                <stop offset="1" stopColor={BRAND} stopOpacity="1" />
              </linearGradient>
            </defs>
            <path d={line} fill="none" stroke="url(#g)" strokeWidth="18" strokeLinecap="round" opacity="0.25" />
            <path d={line} fill="none" stroke="url(#g)" strokeWidth="5" strokeLinecap="round" />
            <circle cx={last[0]} cy={last[1]} r="22" fill={BRAND} opacity="0.2" />
            <circle cx={last[0]} cy={last[1]} r="9" fill={BRAND} />
          </svg>
        </div>

        <div style={{ display: "flex", gap: 72, alignItems: "flex-end" }}>
          {stat(String(commits), "contribuciones esta semana")}
          {stat(`${minutes} min`, `de movimiento en ${sessions} ${sessions === 1 ? "entreno" : "entrenos"}`)}
          {stat(String(card.best), "mejor racha del año")}
        </div>
      </div>
    ),
    { width: W, height: H, headers: { "cache-control": "public, max-age=300" } },
  );
}
