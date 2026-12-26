"use client";

import { inkOn } from "@/shared/domain/color";
import { Avatar } from "@/shared/presentation/avatar";
import { focusRing } from "@/shared/presentation/app-shell";
import { accentPresets, type Profile } from "../domain/profile";

/** Así sale una persona en paseos y planes. */
export function PersonBar({ profile }: { profile: Pick<Profile, "avatarUrl" | "displayName" | "handle" | "accent"> }) {
  return (
    <div className="flex h-[46px] items-center gap-2.5 overflow-hidden rounded-full pr-4 pl-[7px] font-semibold" style={{ background: profile.accent, color: inkOn(profile.accent) }}>
      <Avatar profile={profile} size="sm" plain />
      <span className="truncate">{profile.displayName || profile.handle}</span>
    </div>
  );
}

const names = ["Turquesa", "Celeste", "Violeta", "Rosado", "Naranja", "Amarillo", "Verde", "Rojo"];

export function AccentPicker({ value, onChange }: { value: string; onChange: (accent: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Tu color</legend>
      <div className="flex flex-wrap items-center gap-2.5">
        {accentPresets.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-pressed={value.toUpperCase() === c}
            aria-label={names[i]}
            onClick={() => onChange(c)}
            className={`size-9 rounded-full ring-offset-2 ring-offset-card aria-pressed:ring-2 aria-pressed:ring-foreground ${focusRing}`}
            style={{ background: c }}
          />
        ))}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className={`size-9 cursor-pointer rounded-full bg-transparent ${focusRing}`} aria-label="Otro color" />
      </div>
    </fieldset>
  );
}
