// Puerto de autenticación: la presentación no sabe que detrás hay Supabase.
export type AuthPort = {
  /** Envía un código de 6 dígitos (y un enlace) al correo. `inviteCode` solo hace falta para cuentas nuevas. */
  requestCode(email: string, inviteCode: string | null, redirectTo: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
};

export function normalizeEmail(email: string): string | null {
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

export function normalizeInvite(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
