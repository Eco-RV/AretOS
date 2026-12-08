"use client";

import Link from "next/link";
import { CalendarDays, IdCard, Plus, Trophy } from "lucide-react";
import { useGithubLogin } from "@/lib/github";

const nav = [
  { href: "/", label: "Mi semana", icon: CalendarDays },
  { href: "/retos", label: "Retos", icon: Trophy },
  { href: "/tarjeta", label: "Tarjeta", icon: IdCard },
];

const focus = "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

function Wordmark() {
  return (
    <Link href="/" className={`flex items-center gap-2 rounded-full pr-2 ${focus}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <path d="M4 26 C 12 24, 16 10, 28 6" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" opacity="0.4" />
        <path d="M10 26 L16 6 L22 26 M12.5 19 H19.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-xl font-semibold tracking-tight [font-stretch:110%]">Aret</span>
    </Link>
  );
}

function Avatar({ login }: { login: string | null }) {
  return login ? (
    // eslint-disable-next-line @next/next/no-img-element -- avatar público de GitHub
    <img src={`https://github.com/${login}.png?size=80`} alt={`@${login}`} className="size-9 shrink-0 rounded-full ring-1 ring-brand/40" />
  ) : (
    <div className="size-9 shrink-0 rounded-full bg-secondary ring-1 ring-border" aria-hidden />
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
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-4 sm:px-6">
          <Wordmark />

          <nav aria-label="Principal" className="mx-auto hidden items-center gap-1 rounded-full bg-secondary p-1 sm:flex">
            {nav.map(({ href, label, icon: Icon }) => {
              const current = active === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-[15px] transition-colors ${focus} ${
                    current ? "bg-accent font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className={`size-[18px] ${current ? "text-brand" : ""}`} strokeWidth={current ? 2.2 : 1.8} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3 sm:ml-0">
            <Link
              href="/?entreno=nuevo"
              className={`hidden h-10 items-center gap-2 rounded-full bg-foreground px-4 text-[15px] font-semibold text-background shadow-[0_0_24px_-6px_var(--brand)] transition-shadow hover:shadow-[0_0_30px_-4px_var(--brand)] md:flex ${focus}`}
            >
              <Plus className="size-[18px]" />
              Registrar entreno
            </Link>
            <Link
              href="/?entreno=nuevo"
              aria-label="Registrar entreno"
              className={`flex size-10 items-center justify-center rounded-full bg-foreground text-background md:hidden ${focus}`}
            >
              <Plus className="size-5" />
            </Link>
            <div className="flex items-center gap-2">
              <Avatar login={login} />
              <span className="hidden max-w-[140px] truncate text-[14px] text-muted-foreground lg:inline">{login ? `@${login}` : "Sin GitHub"}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-28 sm:px-6 sm:pt-8 sm:pb-12">
        <h1 className="mb-5 text-[28px] leading-tight font-semibold tracking-tight sm:text-[32px]">{title}</h1>
        <div className={aside ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]" : "max-w-[920px]"}>
          <main className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card">{children}</main>
          {aside ? <aside className="flex flex-col gap-4 lg:sticky lg:top-24">{aside}</aside> : null}
        </div>
      </div>

      {/* Barra inferior (móvil) */}
      <nav aria-label="Principal" className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-full border border-border bg-background/85 py-1.5 backdrop-blur-xl sm:hidden">
        {nav.map(({ href, label, icon: Icon }) => {
          const current = active === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-full px-4 py-1.5 text-[11px] ${focus} ${current ? "text-foreground" : "text-muted-foreground"}`}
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
