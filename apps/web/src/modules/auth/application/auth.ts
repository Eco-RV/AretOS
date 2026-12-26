// Puerto de autenticación: la presentación no sabe que detrás hay Supabase.
export type AuthPort = {
  /** Envía un código de 6 dígitos (y un enlace) al correo. `inviteCode` solo hace falta para cuentas nuevas. */
  requestCode(email: string, inviteCode: string | null, redirectTo: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
};

/** Ruta de ingreso que recuerda a dónde iba la persona, con sus parámetros (p. ej. el código de un grupo). */
export function signInPath(pathname: string, search = ""): string {
  return `/entrar?siguiente=${encodeURIComponent(pathname + search)}`;
}

/** Destino después de entrar. Solo rutas de Aret: el navegador lee `//` y `/\\` como otro sitio. */
export function safeNext(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) && !/[\t\r\n]/.test(value) ? value : "/";
}

const JOIN = /^\/unirme\/([A-Za-z0-9]{6,16})(?=$|[?#])/;

/** Código del enlace de invitación al que iba la persona. Con él no hace falta pedírselo. */
export function inviteInPath(next: string): string | null {
  return JOIN.exec(next)?.[1].toUpperCase() ?? null;
}

export function normalizeEmail(email: string): string | null {
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

export function normalizeInvite(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
