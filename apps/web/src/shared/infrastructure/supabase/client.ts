"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente del navegador. La seguridad la pone la RLS de Postgres: este cliente
// solo lleva la llave pública y la sesión del usuario.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseConfigured) {
    throw new Error("Falta configurar Supabase (NEXT_PUBLIC_SUPABASE_URL y la llave pública).");
  }
  client ??= createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  return client;
}

/** Convierte el error de Supabase en un mensaje para la persona. */
export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(friendly(res.error.message));
  return res.data as T;
}

export function friendly(message: string): string {
  if (/invitaci[oó]n/i.test(message)) return message.replace(/^.*?(Aret es solo)/, "$1");
  if (/Database error saving new user/i.test(message)) return "Aret es solo por invitación: código inválido o vencido.";
  if (/row-level security/i.test(message)) return "No tenés permiso para hacer eso.";
  if (/duplicate key.*handle/i.test(message)) return "Ese nombre de usuario ya está tomado.";
  if (/rate limit/i.test(message)) return "Demasiados intentos. Esperá un momento.";
  return message;
}
