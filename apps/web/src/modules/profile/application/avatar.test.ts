import { describe, expect, it } from "vitest";
import { changeAvatar, type AvatarStore } from "./avatar";

function setup(failing = false) {
  const log: string[] = [];
  const store: AvatarStore = {
    async upload(path) {
      log.push(`upload ${path}`);
      return `https://x.test/public/avatars/${path}`;
    },
    async setUrl(_, url) {
      if (failing) throw new Error("sin conexión");
      log.push(`url ${url}`);
    },
    async remove(path) {
      log.push(`remove ${path}`);
    },
  };
  return { log, store };
}
const photo = new Blob(["x"]);
const old = "https://x.test/public/avatars/ana/avatar-1.png";

describe("changeAvatar", () => {
  it("borra la foto anterior solo después de guardar la nueva", async () => {
    const { log, store } = setup();
    await changeAvatar(store, "ana", photo, old, 2);
    expect(log).toEqual(["upload ana/avatar-2.jpg", "url https://x.test/public/avatars/ana/avatar-2.jpg", "remove ana/avatar-1.png"]);
  });

  it("quitarla deja el perfil sin foto y borra el archivo", async () => {
    const { log, store } = setup();
    await changeAvatar(store, "ana", null, old);
    expect(log).toEqual(["url null", "remove ana/avatar-1.png"]);
  });

  it("si no se guarda, conserva la anterior y no deja la nueva huérfana", async () => {
    const { log, store } = setup(true);
    await expect(changeAvatar(store, "ana", photo, old, 2)).rejects.toThrow("sin conexión");
    expect(log).toEqual(["upload ana/avatar-2.jpg", "remove ana/avatar-2.jpg"]);
  });

  it("no intenta borrar un archivo ajeno", async () => {
    const { log, store } = setup();
    await changeAvatar(store, "ana", null, "https://x.test/public/avatars/beto/avatar-1.png");
    expect(log).toEqual(["url null"]);
  });
});
