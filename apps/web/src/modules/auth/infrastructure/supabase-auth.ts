"use client";

import { friendly, supabase } from "@/shared/infrastructure/supabase/client";
import type { AuthPort } from "../application/auth";

export const supabaseAuth: AuthPort = {
  async requestCode(email, inviteCode, redirectTo) {
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo,
        // El trigger enforce_invite lee el código desde la metadata del usuario nuevo.
        data: inviteCode ? { invite_code: inviteCode } : undefined,
        shouldCreateUser: Boolean(inviteCode),
      },
    });
    if (error) {
      if (/signups not allowed|user not found/i.test(error.message)) {
        throw new Error("Ese correo todavía no tiene cuenta. Agregá tu código de invitación.");
      }
      throw new Error(friendly(error.message));
    }
  },

  async verifyCode(email, code) {
    const { error } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) throw new Error(/expired|invalid/i.test(error.message) ? "Código inválido o vencido." : friendly(error.message));
  },

  async signOut() {
    await supabase().auth.signOut();
  },
};
