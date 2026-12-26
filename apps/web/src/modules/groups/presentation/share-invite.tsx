"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, UserPlus } from "lucide-react";
import { ghostButton } from "@/shared/presentation/app-shell";
import { joinLink } from "../domain/group";
import { supabaseGroupRepository as repo } from "../infrastructure/supabase-group-repository";

/** Invitar con un solo enlace. El código se pide al tocar, para no crear invitaciones que nadie manda. */
export function ShareInvite({ groupId, groupName, path, message }: { groupId: string; groupName: string; path?: string; message: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function prepare() {
    setBusy(true);
    try {
      setLink(joinLink(location.origin, await repo.invite(groupId), path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!link) {
    return (
      <>
        <button type="button" disabled={busy} onClick={prepare} className={ghostButton}>
          <UserPlus className="size-4" /> Invitar
        </button>
        {error ? <p role="alert" className="w-full text-sm text-destructive">{error}</p> : null}
      </>
    );
  }
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-[14px] text-muted-foreground">Quien abra este enlace entra a “{groupName}”, aunque no tenga cuenta. Vence en 14 días o menos.</p>
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${message}: ${link}`)}`} target="_blank" rel="noopener noreferrer" className={ghostButton}>
          <MessageCircle className="size-4" /> WhatsApp
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className={ghostButton}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar enlace"}
        </button>
      </div>
    </div>
  );
}
