"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, PartyPopper, Target, Users } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { Avatar } from "./avatar";

const nav = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/planes", label: "Planes", icon: PartyPopper },
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/grupos", label: "Grupos", icon: Users },
  { href: "/metas", label: "Metas", icon: Target },
];

export const focusRing = "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Wordmark() {
  return (
    <Link href="/" className={`flex items-center gap-2 rounded-full pr-2 ${focusRing}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <path d="M3 27 L13 9 L17 15 L20 11 L29 27 Z" fill="currentColor" />
        <circle cx="20" cy="6" r="2.4" fill="var(--brand)" />
      </svg>
      <span className="text-xl font-semibold tracking-tight [font-stretch:110%]">Aret</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile } = useSession();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-4 sm:px-6">
          <Wordmark />
          <nav aria-label="Principal" className="mx-auto hidden items-center gap-1 rounded-full bg-secondary p-1 md:flex">
            {nav.map(({ href, label, icon: Icon }) => {
              const current = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-[15px] transition-colors ${focusRing} ${
                    current ? "bg-accent font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className={`size-[18px] ${current ? "text-brand" : ""}`} strokeWidth={current ? 2.2 : 1.8} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <Link
            href={`/u/${profile.handle}`}
            className={`ml-auto flex items-center gap-2 rounded-full p-0.5 pr-1 md:ml-0 ${focusRing}`}
            aria-label="Mi perfil"
          >
            <Avatar profile={profile} size="sm" />
            <span className="hidden max-w-[140px] truncate text-[14px] text-muted-foreground lg:inline">@{profile.handle}</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-12">{children}</div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-full border border-border bg-background/85 py-1.5 backdrop-blur-xl md:hidden"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const current = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[11px] ${focusRing} ${current ? "text-foreground" : "text-muted-foreground"}`}
            >
              <Icon className={`size-5 ${current ? "text-brand" : ""}`} strokeWidth={current ? 2.2 : 1.8} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Encabezado de página con acción opcional a la derecha. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight sm:text-[32px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export const card = "rounded-3xl border border-border bg-card";
export const pillButton = `inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-[15px] font-semibold text-background shadow-[0_0_24px_-6px_var(--brand)] transition-shadow hover:shadow-[0_0_30px_-4px_var(--brand)] disabled:opacity-50 ${focusRing}`;
export const ghostButton = `inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-[15px] transition-colors hover:bg-accent disabled:opacity-50 ${focusRing}`;
export const chip = `rounded-full border border-border px-3 py-1.5 text-[14px] transition-colors hover:bg-accent aria-pressed:border-brand aria-pressed:bg-brand/15 aria-pressed:text-brand ${focusRing}`;
export const field =
  "h-11 w-full rounded-xl border border-input bg-input/30 px-3 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/40";
