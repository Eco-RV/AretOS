import { fail, ok, type Result } from "@/shared/domain/visibility";

/** Enlace opcional. Solo web: termina en un href que abren los demás. */
export function cleanLink(value: string): Result<string> {
  const text = value.trim();
  if (!text) return ok("");
  const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(full) || !/^https?:$/.test(new URL(full).protocol)) return fail("Ese enlace no es válido");
  const href = new URL(full).href;
  return href.length > 500 ? fail("Ese enlace es muy largo") : ok(href);
}

export function linkHost(link: string): string {
  return new URL(link).hostname.replace(/^www\./, "");
}
