"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Luggage, Moon, PartyPopper, Sun, Users } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { Avatar } from "./avatar";
import { Logotype, LogoTile } from "./logo";
import { toggleTheme } from "./theme";

const nav = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/paseos", label: "Paseos", icon: Luggage },
  { href: "/planes", label: "Planes", icon: PartyPopper },
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/grupos", label: "Grupos", icon: Users },
];

export const focusRing = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Wordmark() {
  return (
    <Link href="/" className={`flex items-center gap-2.5 rounded-xl pr-2 ${focusRing}`}>
      <LogoTile />
      <Logotype />
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile } = useSession();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[60px] max-w-[1152px] items-center gap-3 px-4">
          <Wordmark />
          <nav aria-label="Principal" className="ml-2 hidden items-center gap-0.5 rounded-full bg-secondary p-1 md:flex">
            {nav.map(({ href, label }) => {
              const current = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`rounded-full px-4 py-1.5 text-[15px] transition-colors ${focusRing} ${
                    current ? "bg-card font-medium text-foreground shadow-card dark:bg-background" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            aria-label="Cambiar entre tema claro y oscuro"
            onClick={toggleTheme}
            className={`ml-auto flex size-10 items-center justify-center rounded-full bg-secondary ${focusRing}`}
          >
            <Sun className="hidden size-5 dark:block" />
            <Moon className="size-5 dark:hidden" />
          </button>
          <Link href={`/u/${profile.handle}`} className={`rounded-full ${focusRing}`} aria-label="Mi perfil">
            <Avatar profile={profile} />
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1152px] px-4 pt-4 pb-28 sm:pt-7 md:pb-14">{children}</div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const current = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl text-[12px] ${focusRing} ${current ? "font-semibold text-foreground" : "text-muted-foreground"}`}
            >
              <span className={`rounded-full px-4 py-1 ${current ? "bg-secondary" : ""}`}>
                <Icon className="size-5" />
              </span>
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
        <h1 className="text-[34px] leading-tight font-semibold sm:text-[44px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export const card = "rounded-3xl bg-card shadow-card";
const button = `inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 font-heading text-[16px] font-semibold transition-colors disabled:opacity-50 ${focusRing}`;
export const pillButton = `${button} bg-primary text-primary-foreground hover:bg-primary/85`;
export const ghostButton = `${button} bg-secondary text-foreground hover:bg-secondary/70`;
export const chip = `rounded-full bg-secondary px-3 py-1.5 text-[14px] transition-colors hover:bg-secondary/70 aria-pressed:bg-primary aria-pressed:text-primary-foreground ${focusRing}`;
export const field =
  "h-12 w-full rounded-2xl border border-input bg-card px-4 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";
