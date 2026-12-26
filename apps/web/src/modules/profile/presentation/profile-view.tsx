"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Gamepad2, Link2, Settings } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { GoalCard } from "@/modules/goals/presentation/goals-view";
import type { Goal } from "@/modules/goals/domain/goal";
import { supabaseGoalRepository } from "@/modules/goals/infrastructure/supabase-goal-repository";
import { goingOn, longDate, sortTrips, type Trip } from "@/modules/trips/domain/trip";
import { supabaseTripRepository } from "@/modules/trips/infrastructure/supabase-trip-repository";
import { toLocalDate } from "@/shared/domain/local-date";
import { Avatar } from "@/shared/presentation/avatar";
import { card, focusRing, ghostButton } from "@/shared/presentation/app-shell";
import { gamePlatforms, linkKinds, profileLink, type Banner, type FavoriteGame, type Profile } from "../domain/profile";
import { profileRepository } from "../infrastructure/supabase-profile-repository";

export function bannerStyle(banner: Banner, accent: string): React.CSSProperties {
  switch (banner) {
    case "aurora":
      return { background: `radial-gradient(120% 140% at 10% 0%, ${accent}aa, transparent 55%), radial-gradient(90% 120% at 90% 100%, #7c3aed88, transparent 60%), #050507` };
    case "grid":
      return {
        backgroundColor: "#070708",
        backgroundImage: `linear-gradient(${accent}33 1px, transparent 1px), linear-gradient(90deg, ${accent}33 1px, transparent 1px)`,
        backgroundSize: "28px 28px",
      };
    case "plain":
      return { background: `color-mix(in oklab, ${accent} 30%, #0e0e10)` };
    default:
      return { background: `linear-gradient(100deg, transparent 0%, ${accent}22 35%, ${accent}88 70%, transparent 100%), #050507` };
  }
}

export function ProfileView() {
  const { handle } = useParams<{ handle: string }>();
  const { userId, profile: session } = useSession();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [games, setGames] = useState<FavoriteGame[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);

  useEffect(() => {
    let alive = true;
    profileRepository.byHandle(handle).then(async (p) => {
      if (!alive) return;
      setProfile(p);
      if (!p) return;
      const [g, gl, ts] = await Promise.all([profileRepository.games(p.id), supabaseGoalRepository.byOwner(p.id), supabaseTripRepository.mine()]);
      if (!alive) return;
      setGames(g);
      // Son los de mis grupos: de otra persona salen solo los que compartimos.
      setTrips(ts.filter((t) => goingOn(t).includes(p.id)));
      // La RLS ya filtra: de otra persona solo llegan las metas que comparte.
      setGoals(gl.filter((x) => x.status === "active" || x.status === "done"));
    });
    return () => {
      alive = false;
    };
  }, [handle]);

  if (profile === undefined) return <div className={`${card} h-72 animate-pulse`} />;
  if (profile === null)
    return (
      <div className={`${card} p-10 text-center`}>
        <p className="text-lg font-semibold">No encontramos a @{handle}</p>
      </div>
    );

  const me = profile.id === userId;
  const { upcoming, past } = sortTrips(trips, toLocalDate(new Date(), session.timezone));
  // Los guardados antes de validar pueden venir sin https:// o no servir.
  const links = linkKinds.flatMap(({ key, label }) => {
    const link = profileLink(key, profile.links[key] ?? "");
    return link.ok && link.value ? [{ label, href: link.value }] : [];
  });

  return (
    <div className="mx-auto max-w-[920px]">
      <section className={`${card} overflow-hidden`}>
        <div className="h-36 sm:h-48" style={bannerStyle(profile.banner, profile.accent)} />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex items-end justify-between gap-4">
            <Avatar profile={profile} size="lg" className="ring-4 ring-card" />
            {me ? (
              <Link href="/ajustes" className={`${ghostButton} h-9 text-[14px]`}>
                <Settings className="size-4" /> Editar perfil
              </Link>
            ) : null}
          </div>
          <h1 className="mt-3 text-2xl font-semibold">{profile.displayName || profile.handle}</h1>
          <p className="text-muted-foreground">@{profile.handle}</p>
          {profile.headline ? <p className="mt-2 text-[15px] font-medium">{profile.headline}</p> : null}
          {profile.bio ? <p className="mt-3 max-w-prose text-[15px] whitespace-pre-line">{profile.bio}</p> : null}
          {links.length ? (
            <ul className="mt-4 flex flex-wrap gap-3">
              {links.map(({ label, href }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[14px] font-medium hover:underline">
                    <Link2 className="size-3.5" /> {label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {profile.skills.length ? (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Habilidades">
              {profile.skills.map((s) => (
                <li key={s} className="rounded-full bg-secondary px-3 py-1 text-[13px]">
                  {s}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-6">
        <section aria-labelledby="paseos">
          <h2 id="paseos" className="mb-3 text-lg font-semibold">
            {me ? "Tus paseos" : "Paseos con tus grupos"}
          </h2>
          {trips.length ? (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {[...upcoming, ...past].map((t) => (
                <li key={t.id}>
                  <Link href={`/paseos/${t.id}`} className={`flex flex-wrap items-baseline justify-between gap-x-4 p-4 hover:bg-secondary ${focusRing}`}>
                    <span className="font-semibold break-words">{t.destination}</span>
                    <span className="text-[14px] text-muted-foreground">{t.startsOn ? longDate(t.startsOn) : "Sin fecha"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${card} p-6 text-[14px] text-muted-foreground`}>{me ? "Todavía no vas a ninguno." : "Todavía ninguno."}</p>
          )}
        </section>
        {goals.length ? (
        <section aria-label="Metas">
          <h2 className="mb-3 text-lg font-semibold">Metas {me ? "" : "compartidas"}</h2>
          <div className="flex flex-col gap-4">
            {goals.map((g) => (
              <GoalCard key={g.id} goal={g} editable={false} />
            ))}
          </div>
        </section>
        ) : null}
        </div>
        <section className={`${card} p-5`} aria-label="Juegos favoritos">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <Gamepad2 className="size-5 text-brand" /> Juegos favoritos
          </h2>
          {games.length ? (
            <ul className="flex flex-col gap-2">
              {games.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2">
                  <span className="truncate text-[15px]">{g.name}</span>
                  <span className="shrink-0 text-[12px] text-muted-foreground">{gamePlatforms.find((p) => p.value === g.platform)?.label}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-muted-foreground">{me ? "Agregalos en Editar perfil." : "Ninguno todavía."}</p>
          )}
        </section>
      </div>
    </div>
  );
}
