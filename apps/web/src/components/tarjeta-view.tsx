"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Download, Link2 } from "lucide-react";
import { Shell } from "@/components/shell";
import { encodeCard, type CardData } from "@/lib/card";
import { useGithubActivity, useGithubLogin } from "@/lib/github";
import { isoDate, sampleWeek } from "@/lib/sample";
import { useWorkouts } from "@/lib/workouts";

const pill =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

export function TarjetaView() {
  const login = useGithubLogin();
  const gh = useGithubActivity(login);
  const logged = useWorkouts();
  const [today] = useState(() => isoDate(new Date()));
  const [copied, setCopied] = useState(false);

  const card: CardData | null = useMemo(() => {
    if (!gh.data) return null;
    const counts = new Map(gh.data.last_7_days.map((d) => [d.date, d.count]));
    const week = sampleWeek(today, login).map((d) => ({
      commits: counts.get(d.date) ?? 0,
      minutes: [...d.workouts, ...logged.filter((w) => w.date === d.date)].reduce((s, w) => s + w.minutes, 0),
    }));
    return {
      login: gh.data.login,
      streak: gh.data.streak,
      best: gh.data.best_streak,
      commits: week.map((d) => d.commits),
      minutes: week.map((d) => d.minutes),
    };
  }, [gh.data, logged, today, login]);

  const query = card ? encodeCard(card) : "";
  const imageUrl = `/labs/tarjeta/imagen?${query}`;
  const shareUrl = typeof window !== "undefined" && card ? `${window.location.origin}/labs/tarjeta/compartir?${query}` : "";
  const tweet = card
    ? `https://x.com/intent/post?text=${encodeURIComponent(`Mi semana en Aret: ${card.streak} ${card.streak === 1 ? "día" : "días"} de racha de commits y ${card.minutes.reduce((a, b) => a + b, 0)} minutos de movimiento.`)}&url=${encodeURIComponent(shareUrl)}`
    : "";

  return (
    <Shell active="/labs/tarjeta" title="Tarjeta">
      <section className="px-4 py-5">
        {!login ? (
          <p className="text-[15px] text-muted-foreground">
            <Link href="/labs" className="text-brand hover:underline">
              Conectá tu GitHub
            </Link>{" "}
            para armar tu tarjeta de la semana.
          </p>
        ) : !card ? (
          <p className="text-[15px] text-muted-foreground">{gh.status === "error" ? gh.error : "Armando tu tarjeta…"}</p>
        ) : (
          <div className="flex flex-col gap-5">
            <p className="text-[15px] text-muted-foreground">Tu semana en una imagen, lista para compartir.</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen generada por la ruta /tarjeta/imagen */}
            <img
              src={imageUrl}
              alt={`Tarjeta de @${card.login}: racha de ${card.streak} días`}
              width={1200}
              height={630}
              className="h-auto w-full rounded-2xl border border-border shadow-[0_0_60px_-20px_var(--brand)]"
            />
            <div className="flex flex-wrap gap-3">
              <a href={tweet} target="_blank" rel="noreferrer" className={`${pill} bg-foreground text-background`}>
                Compartir en X
              </a>
              <a href={imageUrl} download={`aret-${card.login}.png`} className={`${pill} border border-border hover:bg-accent`}>
                <Download className="size-4" /> Descargar imagen
              </a>
              <button
                className={`${pill} border border-border hover:bg-accent`}
                onClick={async () => {
                  await navigator.clipboard.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check className="size-4 text-brand" /> : <Link2 className="size-4" />}
                {copied ? "Enlace copiado" : "Copiar enlace"}
              </button>
            </div>
          </div>
        )}
      </section>
    </Shell>
  );
}
