"use client";

import { supabase } from "@/shared/infrastructure/supabase/client";
import type { PhotoStorage } from "../application/feed";

const BUCKET = "post-photos";
/** Segundos que vive el enlace firmado de una foto. */
const LINK_TTL = 3600;

export const supabasePhotos: PhotoStorage = {
  async upload(path, photo) {
    const { error } = await supabase().storage.from(BUCKET).upload(path, photo, { contentType: "image/jpeg" });
    if (error) throw new Error("No pudimos subir la foto. Probá de nuevo.");
  },
  async remove(path) {
    const { error } = await supabase().storage.from(BUCKET).remove([path]);
    if (error) throw new Error(error.message);
  },
};

/** Enlaces temporales por ruta. Una foto que no se puede firmar queda fuera del mapa. */
export async function photoLinks(paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const { data } = await supabase().storage.from(BUCKET).createSignedUrls(paths, LINK_TTL);
  return new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}
