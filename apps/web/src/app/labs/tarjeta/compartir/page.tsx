import type { Metadata } from "next";
import Link from "next/link";
import { cardSummary, decodeCard, encodeCard } from "@/lib/card";

// La página depende de la URL compartida: se arma en cada visita.
export const instant = false;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function toParams(sp: Record<string, string | string[] | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") p.set(k, v);
  return p;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const card = decodeCard(toParams(await searchParams));
  const { headline } = cardSummary(card);
  const image = `/labs/tarjeta/imagen?${encodeCard(card)}`;
  return {
    title: `@${card.login} en Aret`,
    description: headline,
    openGraph: { title: `@${card.login} en Aret`, description: headline, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

// Página pública de la tarjeta: es lo que ven quienes abren el enlace compartido.
export default async function Compartir({ searchParams }: Props) {
  const card = decodeCard(toParams(await searchParams));
  return (
    <main className="mx-auto flex min-h-dvh max-w-[760px] flex-col justify-center gap-6 px-4 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen generada por la ruta /tarjeta/imagen */}
      <img
        src={`/labs/tarjeta/imagen?${encodeCard(card)}`}
        alt={`Tarjeta de @${card.login}`}
        width={1200}
        height={630}
        className="h-auto w-full rounded-2xl border border-border shadow-[0_0_60px_-20px_var(--brand)]"
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[15px] text-muted-foreground">Aret junta tus commits y tus entrenos, y paga retos en Stellar.</p>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-[15px] font-semibold text-background shadow-[0_0_24px_-6px_var(--brand)]"
        >
          Armá tu semana
        </Link>
      </div>
    </main>
  );
}
