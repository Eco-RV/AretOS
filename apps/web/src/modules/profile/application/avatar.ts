export type AvatarStore = {
  /** Devuelve la dirección pública. */
  upload(path: string, photo: Blob): Promise<string>;
  setUrl(userId: string, url: string | null): Promise<void>;
  remove(path: string): Promise<void>;
};

/** Ruta en el almacenamiento de un avatar propio. Null si la dirección es de otro lado. */
export function avatarPath(url: string | null, userId: string): string | null {
  const path = url?.split("/avatars/")[1]?.split("?")[0];
  return path?.startsWith(`${userId}/`) ? path : null;
}

/** Cambia la foto, o la quita con `photo` null. La anterior se borra: el bucket es público. */
export async function changeAvatar(store: AvatarStore, userId: string, photo: Blob | null, current: string | null, now = Date.now()): Promise<void> {
  const path = `${userId}/avatar-${now}.jpg`;
  const url = photo ? await store.upload(path, photo) : null;
  try {
    await store.setUrl(userId, url);
  } catch (e) {
    if (photo) await store.remove(path).catch(() => {});
    throw e;
  }
  const previous = avatarPath(current, userId);
  if (previous) await store.remove(previous).catch(() => {});
}
