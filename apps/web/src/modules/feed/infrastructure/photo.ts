"use client";

import { supabase } from "@/shared/infrastructure/supabase/client";
import type { PhotoStorage } from "../application/feed";

const BUCKET = "post-photos";
const MAX_SIDE = 1600;
/** Segundos que vive el enlace firmado de una foto. */
const LINK_TTL = 3600;

/** Reduce la foto y la vuelve a codificar: así no se sube la ubicación que guardan los teléfonos. */
export async function preparePhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No pudimos leer esa foto. Probá con un JPG o PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No pudimos preparar la foto.");
  // JPEG no tiene transparencia: sin fondo, lo transparente queda negro.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No pudimos preparar la foto."))), "image/jpeg", 0.85),
  );
}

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
