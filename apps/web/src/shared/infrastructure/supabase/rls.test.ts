// Pruebas de las migraciones de supabase/ contra un Postgres en memoria (PGlite).
// Los esquemas auth, storage y extensions son dobles mínimos: esto prueba el SQL
// del repo, no reemplaza la prueba con dos cuentas en el proyecto real.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const migrations = fileURLToPath(new URL("../../../../../../supabase/migrations/", import.meta.url));

const ANA = "00000000-0000-0000-0000-00000000000a"; // funda la red
const BETO = "00000000-0000-0000-0000-00000000000b"; // comparte grupo con Ana
const CARO = "00000000-0000-0000-0000-00000000000c"; // está en la red, sin grupos

const STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema extensions;
  create schema auth;
  create schema storage;
  grant usage on schema public, extensions, auth, storage to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`;

// Supabase dejó de exponer solas las tablas nuevas de public. Las migraciones
// tienen que dar el mismo resultado en un proyecto con cualquiera de los dos valores.
const OPEN_DEFAULTS = "alter default privileges in schema public grant all on tables to anon, authenticated, service_role;";

describe.each([
  ["tablas expuestas por defecto", true],
  ["tablas cerradas por defecto", false],
])("RLS · %s", (_name, open) => {
  let db: PGlite;

  const signUp = (id: string, email: string, meta: object = {}) =>
    db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [id, email, JSON.stringify(meta)]);

  async function as(user: string | null) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : ""]);
    await db.exec(`set local role ${user ? "authenticated" : "anon"}`);
  }

  async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await db.query<T>(sql, params)).rows;
  }

  async function id(sql: string, params: unknown[] = []): Promise<string> {
    return (await rows<{ id: string }>(sql, params))[0].id;
  }

  /** Corre algo que tiene que fallar, sin perder la transacción de la prueba. */
  async function rejects(run: () => Promise<unknown>, message: RegExp) {
    await db.exec("savepoint s");
    await expect(run()).rejects.toThrow(message);
    await db.exec("rollback to savepoint s");
  }

  const RLS = /row-level security/;

  beforeAll(async () => {
    db = await PGlite.create({ extensions: { pgcrypto } });
    await db.exec(STUBS);
    if (open) await db.exec(OPEN_DEFAULTS);
    for (const f of readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) {
      await db.exec(readFileSync(migrations + f, "utf8"));
    }
    await signUp(ANA, "ana@example.com");
    await db.query("insert into public.invites (code, created_by, max_uses) values ('RED', $1, 2)", [ANA]);
    await signUp(BETO, "beto@example.com", { invite_code: "red" });
    await signUp(CARO, "caro@example.com", { invite_code: "RED" });
    await db.query("insert into public.groups (name, owner, invite_code) values ('Familia', $1, 'FAMILIA')", [ANA]);
    await db.query("insert into public.group_members (group_id, user_id) select id, $1 from public.groups", [BETO]);
  }, 60_000);

  afterAll(() => db?.close());
  beforeEach(() => db.exec("begin"));
  afterEach(() => db.exec("rollback"));

  describe("registro por invitación", () => {
    const NEW = "00000000-0000-0000-0000-0000000000ff";
    const INVALID = /solo por invitación/;

    it("rechaza sin código, con código inventado, vencido o agotado", async () => {
      await db.exec("insert into public.invites (code, expires_at) values ('VIEJO', now() - interval '1 minute')");
      await rejects(() => signUp(NEW, "x@example.com"), INVALID);
      await rejects(() => signUp(NEW, "x@example.com", { invite_code: "NOEXISTE" }), INVALID);
      await rejects(() => signUp(NEW, "x@example.com", { invite_code: "VIEJO" }), INVALID);
      await rejects(() => signUp(NEW, "x@example.com", { invite_code: "RED" }), INVALID); // 2 de 2 usos
    });

    it("acepta un código creado por un miembro y crea el perfil", async () => {
      await as(BETO);
      const [{ code }] = await rows<{ code: string }>("select code from public.create_invite()");
      await db.exec("reset role");
      await signUp(NEW, "nuevo@example.com", { invite_code: code });
      expect(await rows("select handle from public.profiles where id = $1", [NEW])).toEqual([{ handle: "nuevo" }]);
    });

    it("las invitaciones solo las ve su dueño y no se insertan a mano", async () => {
      await as(ANA);
      expect(await rows("select code from public.invites")).toHaveLength(1);
      await as(BETO);
      expect(await rows("select code from public.invites")).toHaveLength(0);
      await rejects(() => db.exec("insert into public.invites (code) values ('TRUCHO')"), /permission denied|row-level security/);
    });
  });

  it("sin sesión no se lee ninguna tabla", async () => {
    const tables = await rows<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    expect(tables.length).toBeGreaterThanOrEqual(15);
    await as(null);
    for (const { tablename } of tables) {
      await rejects(() => db.exec(`select * from public.${tablename}`), /permission denied for table/);
    }
  });

  describe("hábitos y medicamentos", () => {
    it("un medicamento y sus check-ins solo los ve su dueño", async () => {
      await as(ANA);
      const med = await id("insert into public.habits (title, kind) values ('Pastilla', 'medication') returning id");
      const walk = await id("insert into public.habits (title, visibility) values ('Caminar', 'circle') returning id");
      await db.query("insert into public.checkins (habit_id, local_date) values ($1, '2026-12-25'), ($2, '2026-12-25')", [med, walk]);
      expect(await rows("select id from public.checkins")).toHaveLength(2);
      await as(BETO);
      expect(await rows("select id from public.habits")).toEqual([{ id: walk }]);
      expect(await rows("select habit_id from public.checkins")).toEqual([{ habit_id: walk }]);
      await as(CARO);
      expect(await rows("select id from public.habits")).toEqual([]);
    });

    it("un medicamento no se puede compartir, ni al crearlo ni después", async () => {
      await as(ANA);
      const med = await id("insert into public.habits (title, kind) values ('Pastilla', 'medication') returning id");
      const care = await id("insert into public.habits (title, kind, visibility) values ('Crema', 'care', 'members') returning id");
      const c = /medication_is_private/;
      await rejects(() => db.exec("insert into public.habits (title, kind, visibility) values ('X', 'medication', 'circle')"), c);
      await rejects(() => db.query("update public.habits set visibility = 'members' where id = $1", [med]), c);
      await rejects(() => db.query("update public.habits set kind = 'medication' where id = $1", [care]), c);
    });

    it("nadie marca ni mueve un check-in al hábito de otra persona", async () => {
      await as(ANA);
      const hers = await id("insert into public.habits (title, visibility) values ('Leer', 'circle') returning id");
      await as(BETO);
      const his = await id("insert into public.habits (title) values ('Correr') returning id");
      await rejects(() => db.query("insert into public.checkins (habit_id, local_date) values ($1, '2026-12-25')", [hers]), RLS);
      await db.query("insert into public.checkins (habit_id, local_date) values ($1, '2026-12-25')", [his]);
      await rejects(() => db.query("update public.checkins set habit_id = $1 where habit_id = $2", [hers, his]), RLS);
    });

    it("marcar dos veces el mismo día funciona (upsert de la app)", async () => {
      await as(ANA);
      const h = await id("insert into public.habits (title) values ('Leer') returning id");
      for (let i = 0; i < 2; i++) {
        await db.query(
          "insert into public.checkins (habit_id, local_date) values ($1, '2026-12-25') on conflict (habit_id, local_date) do update set habit_id = excluded.habit_id, local_date = excluded.local_date",
          [h],
        );
      }
      expect(await rows("select id from public.checkins")).toHaveLength(1);
    });
  });

  describe("eventos", () => {
    const event = (title: string, visibility: string) =>
      id(
        `insert into public.events (title, starts_at, visibility, group_id)
         values ($1, now(), $2, case when $2 = 'group' then (select id from public.groups) end) returning id`,
        [title, visibility],
      );
    const titles = async () => (await rows<{ title: string }>("select title from public.events order by title")).map((r) => r.title);
    const feed = async () => (await rows<{ body: string }>("select body from public.activity order by body")).map((r) => r.body);

    it("cada quien ve solo lo que le toca", async () => {
      await as(ANA);
      for (const v of ["private", "group", "circle", "members"]) await event(v, v);
      expect(await titles()).toEqual(["circle", "group", "members", "private"]);
      await as(BETO);
      expect(await titles()).toEqual(["circle", "group", "members"]);
      expect(await feed()).toEqual(["circle", "members"]);
      await as(CARO);
      expect(await titles()).toEqual(["members"]);
      expect(await feed()).toEqual(["members"]);
    });

    it.each(["private", "group"])("al pasarlo a %s, su título sale del feed", async (visibility) => {
      await as(ANA);
      const e = await event("Cita médica", "circle");
      await as(BETO);
      expect(await feed()).toEqual(["Cita médica"]);
      await as(ANA);
      await db.query("update public.events set visibility = $2, group_id = (select id from public.groups) where id = $1", [e, visibility]);
      await as(BETO);
      expect(await feed()).toEqual([]);
    });

    it("el feed sigue el título y la visibilidad del evento", async () => {
      await as(ANA);
      const e = await event("Asado", "members");
      await db.query("update public.events set title = 'Cena', visibility = 'circle' where id = $1", [e]);
      await as(CARO);
      expect(await feed()).toEqual([]);
      await as(BETO);
      expect(await feed()).toEqual(["Cena"]);
    });

    it("al borrarlo, sale del feed", async () => {
      await as(ANA);
      const e = await event("Asado", "circle");
      await db.query("delete from public.events where id = $1", [e]);
      expect(await feed()).toEqual([]);
    });

    it("solo se responde a eventos visibles", async () => {
      await as(ANA);
      const hidden = await event("Sorpresa", "private");
      const shown = await event("Asado", "circle");
      const upsert = "insert into public.event_rsvps (event_id, user_id, status) values ($1, $2, $3) on conflict (event_id, user_id) do update set status = excluded.status";
      await as(BETO);
      await rejects(() => db.query(upsert, [hidden, BETO, "going"]), RLS);
      await db.query(upsert, [shown, BETO, "going"]);
      await db.query(upsert, [shown, BETO, "no"]);
      expect(await rows("select status from public.event_rsvps")).toEqual([{ status: "no" }]);
      await rejects(() => db.query("update public.event_rsvps set event_id = $1 where event_id = $2", [hidden, shown]), RLS);
      await rejects(() => db.query("update public.event_rsvps set event_id = $1", [hidden]), RLS);
    });
  });

  describe("metas", () => {
    it("una meta cumplida sale del feed al hacerla privada o borrarla", async () => {
      await as(ANA);
      const g = "insert into public.goals (title, visibility) values ($1, 'members') returning id";
      const a = await id(g, ["Deudas"]);
      const b = await id(g, ["Terapia"]);
      await db.exec("update public.goals set status = 'done'");
      await as(CARO);
      expect(await rows("select id from public.activity where kind = 'goal_done'")).toHaveLength(2);
      await as(ANA);
      await db.query("update public.goals set visibility = 'private' where id = $1", [a]);
      await db.query("delete from public.goals where id = $1", [b]);
      await as(CARO);
      expect(await rows("select id from public.activity")).toEqual([]);
    });

    it("los pasos siguen la visibilidad de la meta y solo los edita su dueño", async () => {
      await as(ANA);
      const g = await id("insert into public.goals (title, visibility) values ('Leer más', 'circle') returning id");
      await db.query("insert into public.goal_steps (goal_id, title) values ($1, 'Elegir libro')", [g]);
      await as(BETO);
      expect(await rows("select title from public.goal_steps")).toHaveLength(1);
      expect(await rows("update public.goal_steps set done = true returning id")).toEqual([]);
      await as(CARO);
      expect(await rows("select title from public.goal_steps")).toEqual([]);
    });
  });

  it("nadie marca verified en sus cuentas", async () => {
    await as(ANA);
    await rejects(() => db.exec("insert into public.linked_accounts (provider, external_id, verified) values ('steam', 'ana', true)"), RLS);
    await db.exec("insert into public.linked_accounts (provider, external_id) values ('steam', 'ana')");
    await rejects(() => db.exec("update public.linked_accounts set verified = true"), RLS);
    await db.exec("update public.linked_accounts set external_id = 'ana2'");
    expect(await rows("select external_id, verified from public.linked_accounts")).toEqual([{ external_id: "ana2", verified: false }]);
  });

  it("a mano solo se publica lo que publica la app, y como uno mismo", async () => {
    await as(BETO);
    for (const kind of ["post", "day_complete", "streak"]) {
      await db.query("insert into public.activity (kind, body) values ($1, 'x')", [kind]);
    }
    for (const kind of ["goal_done", "event_new", "joined"]) {
      await rejects(() => db.query("insert into public.activity (kind, body) values ($1, 'x')", [kind]), RLS);
    }
    await rejects(() => db.query("insert into public.activity (actor, kind) values ($1, 'post')", [ANA]), RLS);
  });

  describe("fotos del feed", () => {
    const POST = "10000000-0000-0000-0000-000000000001";
    const path = `${ANA}/${POST}/foto.jpg`;
    const upload = (name: string, bucket = "post-photos") => db.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
    const publish = (postId: string, photo: string, visibility = "circle", kind = "post") =>
      db.query("insert into public.activity (id, kind, visibility, photo_path) values ($1, $2, $3, $4)", [postId, kind, visibility, photo]);
    const seen = async () => (await rows<{ name: string }>("select name from storage.objects where bucket_id = 'post-photos'")).map((r) => r.name);

    it("el bucket es privado", async () => {
      expect(await rows("select public from storage.buckets where id = 'post-photos'")).toEqual([{ public: false }]);
    });

    it("una foto de mis grupos la ve el grupo, no el resto ni quien no entró", async () => {
      await as(ANA);
      await upload(path);
      await publish(POST, path);
      await as(BETO);
      expect(await seen()).toEqual([path]);
      await as(CARO);
      expect(await seen()).toEqual([]);
      await as(null);
      expect(await seen()).toEqual([]);
    });

    it("una foto para toda la red la ve cualquier miembro", async () => {
      await as(ANA);
      await upload(path);
      await publish(POST, path, "members");
      await as(CARO);
      expect(await seen()).toEqual([path]);
    });

    it("sin publicar o con la publicación borrada, solo la ve su dueño", async () => {
      await as(ANA);
      await upload(path);
      await as(BETO);
      expect(await seen()).toEqual([]);
      await as(ANA);
      await publish(POST, path);
      await db.query("delete from public.activity where id = $1", [POST]);
      expect(await seen()).toEqual([path]);
      await as(BETO);
      expect(await seen()).toEqual([]);
    });

    it("no se puede publicar la foto de otra persona para llegar a verla", async () => {
      await as(ANA);
      await upload(path);
      await as(BETO);
      const c = /photo_belongs_to_post/;
      await rejects(() => publish("20000000-0000-0000-0000-000000000002", path), c);
      await rejects(() => publish("20000000-0000-0000-0000-000000000002", `${BETO}/${POST}/foto.jpg`), c);
      await rejects(() => publish("20000000-0000-0000-0000-000000000002", `${BETO}/20000000-0000-0000-0000-000000000002/x.jpg`, "circle", "streak"), c);
    });

    it("cada quien sube y borra solo en su carpeta", async () => {
      await as(ANA);
      await upload(path);
      await publish(POST, path);
      await as(BETO);
      await rejects(() => upload(`${ANA}/${POST}/otra.jpg`), RLS);
      await rejects(() => upload("suelta.jpg"), RLS);
      expect(await rows("delete from storage.objects returning id")).toEqual([]);
      await as(ANA);
      expect(await rows("delete from storage.objects returning name")).toEqual([{ name: path }]);
    });
  });

  describe("comentarios", () => {
    const publish = (visibility: string) => id("insert into public.activity (kind, body, visibility) values ('post', 'hola', $1) returning id", [visibility]);
    const comment = (post: string, body = "¡Vamos!") => id("insert into public.comments (activity_id, body) values ($1, $2) returning id", [post, body]);
    const seen = () => rows<{ id: string }>("select id from public.comments");
    const remove = (c: string) => rows("delete from public.comments where id = $1 returning id", [c]);

    it("se ven y se escriben solo donde se ve la publicación", async () => {
      await as(ANA);
      const post = await publish("circle");
      await as(BETO);
      const c = await comment(post);
      expect(await seen()).toEqual([{ id: c }]);
      await as(CARO);
      expect(await seen()).toEqual([]);
      await rejects(() => comment(post), RLS);
    });

    it("autor y fecha los pone la base, y no se editan", async () => {
      await as(ANA);
      const post = await publish("members");
      const denied = /permission denied/;
      await rejects(() => db.query("insert into public.comments (activity_id, body, author) values ($1, 'x', $2)", [post, BETO]), denied);
      await rejects(() => db.query("insert into public.comments (activity_id, body, created_at) values ($1, 'x', '2020-01-01')", [post]), denied);
      const c = await comment(post);
      expect(await rows("select author from public.comments")).toEqual([{ author: ANA }]);
      await rejects(() => db.query("update public.comments set body = 'y' where id = $1", [c]), denied);
    });

    it("no se guardan vacíos ni de más de 500 caracteres", async () => {
      await as(ANA);
      const post = await publish("circle");
      await rejects(() => comment(post, "  "), /check constraint/);
      await rejects(() => comment(post, "a".repeat(501)), /check constraint/);
    });

    it("los borra quien comentó o quien publicó, nadie más", async () => {
      await as(ANA);
      const post = await publish("members");
      await as(BETO);
      const [one, two] = [await comment(post), await comment(post)];
      await as(CARO);
      expect(await remove(one)).toEqual([]);
      await as(BETO);
      expect(await remove(one)).toHaveLength(1);
      await as(ANA);
      expect(await remove(two)).toHaveLength(1);
    });

    it("se van con la publicación, también si el evento pasa a privado", async () => {
      await as(ANA);
      const event = await id("insert into public.events (title, starts_at, visibility) values ('Cena', now(), 'circle') returning id");
      await as(BETO);
      await comment(await id("select id from public.activity where kind = 'event_new'"));
      await as(ANA);
      await db.query("update public.events set visibility = 'private' where id = $1", [event]);
      await db.exec("reset role");
      expect(await seen()).toEqual([]);
    });
  });

  it("a un grupo se entra solo con código", async () => {
    await as(CARO);
    const group = "select id from public.groups";
    expect(await rows(group)).toEqual([]);
    await rejects(() => db.exec("select public.join_group('NADA')"), /Código de grupo inválido/);
    await db.exec("select public.join_group('familia')");
    expect(await rows(group)).toHaveLength(1);
    const [{ id: gid }] = await rows<{ id: string }>(group);
    await rejects(
      () => db.query("insert into public.group_members (group_id, user_id) values ($1, $2)", [gid, CARO]),
      /permission denied|row-level security/,
    );
    expect(await rows("insert into public.groups (name) values ('Amigos') returning owner")).toEqual([{ owner: CARO }]);
  });

  describe("ajustes de un grupo", () => {
    const code = async () => (await rows<{ invite_code: string }>("select invite_code from public.groups"))[0].invite_code;
    const members = async () => (await rows<{ user_id: string }>("select user_id from public.group_members order by user_id")).map((r) => r.user_id);
    const kick = (user: string) => rows("delete from public.group_members where user_id = $1 returning user_id", [user]);
    const rotate = () => db.exec("select public.rotate_group_code((select id from public.groups))");

    it("solo el dueño lo edita, y nadie toca dueño ni código a mano", async () => {
      const edit = "update public.groups set name = 'Casa', kind = 'family', color = '#60A5FA' returning name";
      await as(BETO);
      expect(await rows(edit)).toEqual([]);
      await as(ANA);
      expect(await rows(edit)).toEqual([{ name: "Casa" }]);
      const denied = /permission denied/;
      await rejects(() => db.exec("update public.groups set invite_code = 'FACIL1'"), denied);
      await rejects(() => db.query("update public.groups set owner = $1", [BETO]), denied);
      await rejects(() => db.exec("insert into public.groups (name, invite_code) values ('x', 'FACIL1')"), denied);
    });

    it("cambiar el código invalida el anterior, y solo lo hace el dueño", async () => {
      await as(BETO);
      await rejects(rotate, /Solo el dueño/);
      await as(ANA);
      await rotate();
      const fresh = await code();
      expect(fresh).toMatch(/^[0-9A-F]{10}$/);
      expect(await members()).toEqual([ANA, BETO]);
      await as(CARO);
      await rejects(() => db.exec("select public.join_group('FAMILIA')"), /Código de grupo inválido/);
      await db.query("select public.join_group($1)", [fresh]);
      expect(await members()).toEqual([ANA, BETO, CARO]);
    });

    it("a quien sacan no le sirve el código que conocía ni cuenta en los planes del grupo", async () => {
      await as(ANA);
      for (const [title, when] of [["Cena", "1 day"], ["Asado", "-1 day"]]) {
        await db.query("insert into public.events (title, starts_at, visibility, group_id) values ($1, now() + $2::interval, 'group', (select id from public.groups))", [title, when]);
      }
      await as(BETO);
      await db.query("insert into public.event_rsvps (event_id, user_id, status) select id, $1, 'going' from public.events", [BETO]);
      await as(ANA);
      expect(await kick(BETO)).toHaveLength(1);
      expect(await rows("select e.title from public.event_rsvps r join public.events e on e.id = r.event_id")).toEqual([{ title: "Asado" }]);
      await as(BETO);
      expect(await rows("select id from public.events")).toEqual([]);
      await rejects(() => db.exec("select public.join_group('FAMILIA')"), /Código de grupo inválido/);
    });

    it("quien sale por su cuenta no cambia el código; un miembro no saca a otro ni al dueño", async () => {
      await as(CARO);
      await db.exec("select public.join_group('FAMILIA')");
      expect(await kick(BETO)).toEqual([]);
      expect(await kick(ANA)).toEqual([]);
      expect(await kick(CARO)).toHaveLength(1);
      await as(ANA);
      expect(await code()).toBe("FAMILIA");
      expect(await kick(ANA)).toEqual([]);
    });

    it("el dueño lo borra con gente adentro", async () => {
      await as(ANA);
      await db.exec("delete from public.groups");
      await db.exec("reset role");
      expect(await members()).toEqual([]);
    });
  });

  it("cada quien edita solo su perfil", async () => {
    await as(BETO);
    expect(await rows("update public.profiles set bio = 'hola' returning id")).toEqual([{ id: BETO }]);
  });
});
