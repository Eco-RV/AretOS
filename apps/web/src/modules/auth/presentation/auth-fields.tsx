"use client";

import { useState } from "react";
import { field, focusRing } from "@/shared/presentation/app-shell";
import { Logotype, LogoTile } from "@/shared/presentation/logo";
import { minPassword } from "../application/auth";

export const textButton = `min-h-11 rounded text-[15px] font-medium underline underline-offset-4 ${focusRing}`;

export function PasswordField({ value, onChange, isNew = false, label = "Contraseña" }: { value: string; onChange: (value: string) => void; isNew?: boolean; label?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-2 text-sm font-medium">
      <label htmlFor="contrasena">{label}</label>
      <div className="relative">
        <input
          id="contrasena"
          name="password"
          type={visible ? "text" : "password"}
          required
          autoComplete={isNew ? "new-password" : "current-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={isNew ? "contrasena-ayuda" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${field} pr-24`}
        />
        <button type="button" aria-pressed={visible} aria-label="Mostrar la contraseña" onClick={() => setVisible((v) => !v)} className={`absolute inset-y-0 right-1 min-w-20 rounded-2xl px-3 text-[14px] text-muted-foreground hover:text-foreground ${focusRing}`}>
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {isNew ? <p id="contrasena-ayuda" className="text-[14px] font-normal text-muted-foreground">Al menos {minPassword} caracteres. Puede ser una frase que recuerdes.</p> : null}
    </div>
  );
}

export function FormError({ children }: { children: string | null }) {
  return children ? <p role="alert" className="text-[15px] text-destructive">{children}</p> : null;
}

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] rounded-3xl bg-card p-7 shadow-card">
        <div className="mb-7 flex items-center gap-3">
          <LogoTile className="size-11" />
          <Logotype />
        </div>
        {children}
      </div>
    </main>
  );
}
