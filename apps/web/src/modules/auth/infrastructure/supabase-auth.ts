"use client";

import { friendly, supabase } from "@/shared/infrastructure/supabase/client";
import { PasswordNotSaved, type AuthPort } from "../application/auth";

/** La contraseña que se acaba de escribir ya era la de la cuenta: no hay nada que cambiar. */
const samePassword = (code?: string) => code === "same_password";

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

  async verifyCode(email, code, password) {
    const { error } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) throw new Error(/expired|invalid/i.test(error.message) ? "Código inválido o vencido." : friendly(error.message));
    if (!password) return;
    // Si el alta se pidió dos veces, Supabase conserva la primera contraseña: vale la de quien confirmó el correo.
    const { error: failed } = await supabase().auth.updateUser({ password });
    if (failed && !samePassword(failed.code)) throw new PasswordNotSaved();
  },

  async signIn(email, password, redirectTo) {
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    if (!error) return "ok";
    if (error.code === "email_not_confirmed") {
      const { error: failed } = await supabase().auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } });
      if (failed) throw new Error(friendly(failed.message));
      return "unconfirmed";
    }
    if (error.code === "invalid_credentials") {
      throw new Error("El correo o la contraseña no coinciden. Si nunca pusiste una contraseña, tocá “Olvidé mi contraseña”.");
    }
    throw new Error(friendly(error.message));
  },

  async signUp(email, password, inviteCode, redirectTo) {
    const { data, error } = await supabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectTo, data: { invite_code: inviteCode } },
    });
    if (error?.code === "user_already_exists") return "exists";
    if (error) throw new Error(friendly(error.message));
    if (data.session) return "ok";
    // Para un correo ya registrado, Supabase responde sin error, sin identidades y sin mandar nada.
    return data.user?.identities?.length === 0 ? "exists" : "code";
  },

  async setPassword(password) {
    const { error } = await supabase().auth.updateUser({ password });
    if (!error || samePassword(error.code)) return "ok";
    if (/reauthentication|current_password/.test(error.code ?? "")) return "verify";
    throw new Error(friendly(error.message));
  },

  async signOut() {
    await supabase().auth.signOut();
  },
};
