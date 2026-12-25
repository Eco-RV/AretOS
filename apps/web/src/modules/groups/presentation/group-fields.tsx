"use client";

import { accentPresets } from "@/modules/profile/domain/profile";
import { chip, field, focusRing } from "@/shared/presentation/app-shell";
import { groupKinds, type GroupDraft } from "../domain/group";

/** Nombre, tipo y color: lo mismo al crear un grupo que al editarlo. */
export function GroupFields({ value, onChange }: { value: GroupDraft; onChange: (value: GroupDraft) => void }) {
  return (
    <>
      <input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="Ej. Familia Reid" aria-label="Nombre del grupo" className={field} maxLength={60} />
      <div className="flex flex-wrap gap-2">
        {groupKinds.map((k) => (
          <button key={k.value} type="button" aria-pressed={value.kind === k.value} onClick={() => onChange({ ...value, kind: k.value })} className={chip}>
            {k.icon} {k.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
        {accentPresets.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value.color === c}
            aria-label={c}
            onClick={() => onChange({ ...value, color: c })}
            className={`size-7 rounded-full ring-offset-2 ring-offset-card aria-checked:ring-2 aria-checked:ring-foreground ${focusRing}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </>
  );
}
