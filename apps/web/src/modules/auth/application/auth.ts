// Puerto de autenticación: la presentación no sabe que detrás hay Supabase.
export type AuthPort = {
  /** Envía un código de 6 dígitos (y un enlace) al correo. `inviteCode` solo hace falta para cuentas nuevas. */
  requestCode(email: string, inviteCode: string | null, redirectTo: string): Promise<void>;
  /** Verifica el código. `password` queda como contraseña de la cuenta (alta con contraseña). */
  verifyCode(email: string, code: string, password?: string): Promise<void>;
  /** `unconfirmed`: la contraseña es correcta pero falta confirmar el correo; ya se mandó otro código. */
  signIn(email: string, password: string, redirectTo: string): Promise<"ok" | "unconfirmed">;
  /** `code`: falta el código del correo. `exists`: ese correo ya tiene cuenta. */
  signUp(email: string, password: string, inviteCode: string, redirectTo: string): Promise<"ok" | "code" | "exists">;
  /** `verify`: por seguridad hay que confirmar antes con un código al correo. */
  setPassword(password: string): Promise<"ok" | "verify">;
  signOut(): Promise<void>;
};

/** El código sirvió y la persona ya entró, pero la contraseña no quedó guardada. */
export class PasswordNotSaved extends Error {}

/** Pantalla para poner o cambiar la contraseña. Necesita sesión. */
export function passwordPath(next: string): string {
  return `/contrasena?siguiente=${encodeURIComponent(next)}`;
}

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

export const minPassword = 8;

/** Problema de una contraseña nueva, o null si sirve. El tope es el de bcrypt: 72 bytes. */
export function passwordProblem(password: string): string | null {
  if (password.length < minPassword) return `La contraseña necesita al menos ${minPassword} caracteres.`;
  if (new TextEncoder().encode(password).length > 72) return "La contraseña es demasiado larga.";
  return null;
}

export function normalizeInvite(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
