"use client";

import Link from "next/link";
import { CalendarDays, IdCard, Plus, Trophy } from "lucide-react";
import { useGithubLogin } from "@/lib/github";

const nav = [
  { href: "/", label: "Mi semana", icon: CalendarDays },
  { href: "/retos", label: "Retos", icon: Trophy },
  { href: "/tarjeta", label: "Tarjeta", icon: IdCard },
];

function Wordmark() {
  return (
    <Link href="/" className="group flex items-center gap-2 rounded-full px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-brand">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <path d="M4 26 C 12 24, 16 10, 28 6" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        <path d="M10 26 L16 6 L22 26 M12.5 19 H19.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-xl font-semibold tracking-tight [font-stretch:110%]">Aret</span>
    </Link>
  );
}

export function Shell({
  active,
  title,
  aside,
  children,
}: {
  active: string;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const login = useGithubLogin();
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1265px] justify-center">
      {/* Navegación lateral (escritorio) */}
      <header className="sticky top-0 hidden h-dvh w-[88px] shrink-0 flex-col justify-between px-2 py-3 sm:flex xl:w-[275px]">
        <div className="flex flex-col gap-1">
          <Wordmark />
          <nav className="mt-2 flex flex-col gap-1" aria-label="Principal">
            {nav.map(({ href, label, icon: Icon }) => {
              const current = active === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className="flex w-fit items-center gap-4 rounded-full px-3 py-3 text-xl transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  <Icon className="size-[26px]" strokeWidth={current ? 2.4 : 1.8} />
                  <span className={`hidden xl:inline ${current ? "font-semibold" : ""}`}>{label}</span>
                </Link>
              );
            })}
          </nav>
          <Link
            href="/?entreno=nuevo"
            className="mt-4 flex h-[52px] items-center justify-center rounded-full bg-foreground text-[17px] font-semibold text-background shadow-[0_0_24px_-4px_var(--brand)] transition-shadow hover:shadow-[0_0_32px_-2px_var(--brand)] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none xl:w-[234px]"
          >
            <Plus className="size-6 xl:hidden" aria-label="Registrar entreno" />
            <span className="hidden xl:inline">Registrar entreno</span>
          </Link>
        </div>
        <div className="flex items-center gap-3 rounded-full p-3">
          {login ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar público de GitHub
            <img src={`https://github.com/${login}.png?size=80`} alt="" className="size-10 shrink-0 rounded-full ring-1 ring-brand/40" />
          ) : (
            <div className="size-10 shrink-0 rounded-full bg-card ring-1 ring-border" />
          )}
          <div className="hidden min-w-0 xl:block">
            <p className="truncate text-[15px] font-semibold">{login ?? "Sin GitHub"}</p>
            <p className="truncate text-[15px] text-muted-foreground">{login ? `@${login}` : "Conectalo en Mi semana"}</p>
          </div>
        </div>
      </header>

      {/* Columna central */}
      <main className="min-h-dvh w-full max-w-[600px] border-x border-border pb-20 sm:pb-0">
        <div className="sticky top-0 z-10 border-b border-border bg-background/70 px-4 py-3 backdrop-blur-md">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </div>
        {children}
      </main>

      {/* Columna derecha */}
      {aside ? <aside className="sticky top-0 hidden h-dvh w-[350px] shrink-0 overflow-y-auto px-6 py-3 lg:block">{aside}</aside> : null}

      {/* Barra inferior (móvil) */}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-border bg-background/90 py-2 backdrop-blur-md sm:hidden">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-label={label} aria-current={active === href ? "page" : undefined} className="p-3">
            <Icon className="size-6" strokeWidth={active === href ? 2.4 : 1.8} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
