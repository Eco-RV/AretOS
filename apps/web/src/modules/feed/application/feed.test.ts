import { describe, expect, it } from "vitest";
import type { ActivityItem } from "../domain/activity";
import { addComment, publishPost, removePost, type CommentRepository, type FeedRepository, type PhotoStorage } from "./feed";

function setup(failing: "post" | "removePhoto" | null = null) {
  const log: string[] = [];
  const repo = {
    async post(p) {
      if (failing === "post") throw new Error("sin conexión");
      log.push(`post ${p.photoPath}`);
    },
    async remove(id) {
      log.push(`remove ${id}`);
    },
  } as Partial<FeedRepository> as FeedRepository;
  const photos: PhotoStorage = {
    async upload(path) {
      log.push(`upload ${path}`);
    },
    async remove(path) {
      if (failing === "removePhoto") throw new Error("sin conexión");
      log.push(`removePhoto ${path}`);
    },
  };
  return { log, deps: { repo, photos } };
}

const draft = { id: "p1", actor: "ana", body: "hola", visibility: "circle" as const, photo: null };
const photo = new Blob(["x"]);
const path = "ana/p1/foto.jpg";

describe("publishPost", () => {
  it("sube la foto antes de publicar", async () => {
    const { log, deps } = setup();
    expect((await publishPost(deps, { ...draft, photo })).ok).toBe(true);
    expect(log).toEqual([`upload ${path}`, `post ${path}`]);
  });

  it("acepta foto sin texto, pero no una publicación vacía", async () => {
    const { log, deps } = setup();
    expect((await publishPost(deps, { ...draft, body: " " })).ok).toBe(false);
    expect(log).toEqual([]);
    expect((await publishPost(deps, { ...draft, body: " ", photo })).ok).toBe(true);
  });

  it("si no se pudo publicar, no deja la foto huérfana", async () => {
    const { log, deps } = setup("post");
    expect(await publishPost(deps, { ...draft, photo })).toEqual({ ok: false, error: "sin conexión" });
    expect(log).toEqual([`upload ${path}`, `removePhoto ${path}`]);
  });
});

describe("removePost", () => {
  const item = { id: "p1", photo: { path, url: null } } as ActivityItem;

  it("borra la publicación y después la foto", async () => {
    const { log, deps } = setup();
    await removePost(deps, item);
    expect(log).toEqual(["remove p1", `removePhoto ${path}`]);
  });

  it("si la foto no se borra, la publicación igual queda borrada", async () => {
    const { log, deps } = setup("removePhoto");
    await removePost(deps, item);
    expect(log).toEqual(["remove p1"]);
  });
});

describe("addComment", () => {
  const repo = {
    async add(activityId, body) {
      if (activityId === "ajena") throw new Error("No tenés permiso para hacer eso.");
      return { id: "c1", author: "ana", body, createdAt: "2026-12-25T00:00:00Z" };
    },
  } as Partial<CommentRepository> as CommentRepository;

  it("guarda el texto sin espacios de más y devuelve el comentario", async () => {
    expect(await addComment(repo, "p1", "  ¡Vamos! ")).toMatchObject({ ok: true, value: { body: "¡Vamos!" } });
  });

  it("no manda comentarios vacíos ni de más de 500 caracteres", async () => {
    expect((await addComment(repo, "p1", "  ")).ok).toBe(false);
    expect((await addComment(repo, "p1", "a".repeat(501))).ok).toBe(false);
  });

  it("devuelve el error de la base", async () => {
    expect(await addComment(repo, "ajena", "hola")).toEqual({ ok: false, error: "No tenés permiso para hacer eso." });
  });
});
