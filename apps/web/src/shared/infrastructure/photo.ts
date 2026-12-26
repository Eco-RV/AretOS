"use client";

/** Reduce la foto y la vuelve a codificar: así no se sube la ubicación que guardan los teléfonos. `square` recorta al centro. */
export async function preparePhoto(file: File, { maxSide = 1600, square = false } = {}): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("No pudimos leer esa foto. Probá con un JPG o PNG.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const width = square ? side : bitmap.width;
  const height = square ? side : bitmap.height;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No pudimos preparar la foto.");
  // JPEG no tiene transparencia: sin fondo, lo transparente queda negro.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, (bitmap.width - width) / 2, (bitmap.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No pudimos preparar la foto."))), "image/jpeg", 0.85),
  );
}
