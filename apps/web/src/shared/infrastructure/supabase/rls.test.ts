// Pruebas de las migraciones de supabase/ contra un Postgres en memoria (PGlite).
// Los esquemas auth, storage y extensions son dobles mínimos: esto prueba el SQL
// del repo, no reemplaza la prueba con dos cuentas en el proyecto real.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { accentPresets } from "@/modules/profile/domain/profile";
import { estimateCases } from "@/modules/trips/domain/estimate.cases";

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
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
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
    expect(tables.length).toBeGreaterThanOrEqual(22);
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

  describe("paseos", () => {
    const DANI = "00000000-0000-0000-0000-00000000000d";
    const denied = /permission denied/;
    const group = "(select id from public.groups where name = 'Familia')";
    const trip = () => id(`insert into public.trips (group_id, destination, starts_on, ends_on, people, usd_rate) values (${group}, 'Hotel', current_date + 100, current_date + 102, 4, 500) returning id`);
    const cost = (t: string, amount: number, currency = "CRC", split = "person") =>
      id("insert into public.trip_costs (trip_id, category, label, amount, currency, split) values ($1, 'lodging', 'x', $2, $3, $4) returning id", [t, amount, currency, split]);
    const go = (t: string, status = "going") => db.query("insert into public.trip_members (trip_id, status) values ($1, $2) on conflict (trip_id, user_id) do update set status = excluded.status", [t, status]);
    const save = (t: string, saved: number) => db.query("insert into public.trip_savings (trip_id, saved) values ($1, $2) on conflict (trip_id, user_id) do update set saved = excluded.saved", [t, saved]);
    const progress = async (t: string) => (await rows<{ p: number | null }>("select public.trip_group_progress($1) as p", [t]))[0].p;
    const tomorrow = async () => {
      await db.exec("reset role");
      await db.exec("update public.trip_progress set computed_on = computed_on - 1");
    };
    /** Dani y Caro entran a la Familia. */
    async function everyone() {
      await db.exec("update public.invites set max_uses = 9");
      await signUp(DANI, "dani@example.com", { invite_code: "RED" });
      await db.query(`insert into public.group_members (group_id, user_id) values (${group}, $1), (${group}, $2)`, [DANI, CARO]);
    }

    it("quien no es del grupo no ve ni escribe nada", async () => {
      await as(ANA);
      const t = await trip();
      await cost(t, 100);
      const idea = await id("insert into public.trip_ideas (trip_id, title) values ($1, 'Playa') returning id", [t]);
      await db.query("insert into public.trip_idea_votes (idea_id) values ($1)", [idea]);
      await as(BETO);
      expect(await rows("select id from public.trips")).toHaveLength(1);
      await as(CARO);
      for (const table of ["trips", "trip_members", "trip_costs", "trip_savings", "trip_ideas", "trip_idea_votes"]) {
        expect(await rows(`select * from public.${table}`)).toEqual([]);
      }
      expect(await progress(t)).toBeNull();
      await rejects(() => go(t), RLS);
      await rejects(() => save(t, 5), RLS);
      await rejects(() => cost(t, 5), RLS);
      await rejects(() => db.query("insert into public.trip_ideas (trip_id, title) values ($1, 'x')", [t]), RLS);
      await rejects(() => db.query("insert into public.trip_idea_votes (idea_id) values ($1)", [idea]), RLS);
      await rejects(() => db.query("select public.place_idea($1, 'proposed')", [idea]), /No podés ver esa idea/);
      await rejects(() => db.query("select public.order_ideas($1, '{}')", [t]), /No podés ver ese paseo/);
    });

    it("lo edita quien lo creó o el dueño del grupo, y no cambia de grupo ni de dueño", async () => {
      await as(BETO);
      const t = await trip();
      expect(await rows("select user_id, status from public.trip_members")).toEqual([{ user_id: BETO, status: "going" }]);
      const edit = "update public.trips set destination = 'Islandia' returning destination";
      expect(await rows(edit)).toHaveLength(1);
      await rejects(() => db.exec(`update public.trips set group_id = ${group}`), denied);
      await rejects(() => db.query("update public.trips set owner = $1", [ANA]), denied);
      await db.exec("reset role");
      await everyone();
      await as(CARO);
      expect(await rows(edit)).toEqual([]);
      expect(await rows("delete from public.trips returning id")).toEqual([]);
      await as(ANA);
      expect(await rows("delete from public.trips returning id")).toEqual([{ id: t }]);
    });

    it("un gasto lo cambia quien lo anotó o quien administra; el enlace solo es web", async () => {
      await as(ANA);
      const t = await trip();
      await as(BETO);
      const c = await cost(t, 100);
      await rejects(() => db.query("update public.trip_costs set author = $1", [ANA]), denied);
      await rejects(() => db.exec("update public.trip_costs set link = 'javascript:alert(1)'"), /check constraint/);
      await db.exec("reset role");
      await everyone();
      await as(CARO);
      expect(await rows("update public.trip_costs set amount = 1 returning id")).toEqual([]);
      expect(await rows("delete from public.trip_costs returning id")).toEqual([]);
      await as(ANA);
      expect(await rows("update public.trip_costs set amount = 200 returning id")).toEqual([{ id: c }]);
    });

    it("el ahorro de cada quien solo lo ve esa persona, ni siquiera quien creó el paseo", async () => {
      await as(ANA);
      const t = await trip();
      await save(t, 1000);
      await as(BETO);
      await save(t, 2000);
      await save(t, 2500);
      expect(await rows("select user_id, saved::int as saved from public.trip_savings")).toEqual([{ user_id: BETO, saved: 2500 }]);
      expect(await rows("update public.trip_savings set saved = 0 where user_id <> auth.uid() returning trip_id")).toEqual([]);
      await rejects(() => db.query("insert into public.trip_savings (trip_id, user_id, saved) values ($1, $2, 1)", [t, CARO]), RLS);
      await as(ANA);
      expect(await rows("select saved::int as saved from public.trip_savings")).toEqual([{ saved: 1000 }]);
      await rejects(() => db.exec("select * from public.trip_progress"), denied);
      await rejects(() => db.query("select public.trip_quota($1)", [t]), denied);
    });

    it("el avance del grupo aparece con 3 ahorrando, redondeado, y no se mueve el mismo día", async () => {
      await everyone();
      await as(ANA);
      const t = await trip();
      await cost(t, 1000);
      await save(t, 250);
      await as(BETO);
      await go(t);
      await save(t, 500);
      await as(CARO);
      await go(t);
      expect(await progress(t)).toBeNull(); // van 3, ahorran 2
      await save(t, 5000); // se topa en 1000
      expect(await progress(t)).toBe(50); // 1750 de 3000
      await save(t, 1);
      await as(BETO);
      await cost(t, 9000);
      expect(await progress(t)).toBe(50);
      await tomorrow();
      await as(BETO);
      expect(await progress(t)).toBe(0); // 751 de 30000
      await save(t, 0);
      expect(await progress(t)).toBeNull(); // otra vez ahorran 2, aunque haya uno guardado
    });

    it("quien no va no cuenta en el avance", async () => {
      await everyone();
      await as(ANA);
      const t = await trip();
      await cost(t, 1000);
      for (const user of [ANA, BETO, CARO, DANI]) {
        await as(user);
        await go(t, user === DANI ? "no" : "going");
        await save(t, user === DANI ? 0 : 1000);
      }
      expect(await progress(t)).toBe(100);
    });

    it.each(estimateCases)("la cuota de la base es la misma que la de la pantalla: $name", async ({ people, usdRate, costs, perPerson }) => {
      await as(ANA);
      const t = await trip();
      await db.query("update public.trips set people = $1, usd_rate = $2", [people, usdRate]);
      for (const c of costs) await cost(t, c.amount, c.currency, c.split);
      await db.exec("reset role");
      const [{ quota }] = await rows<{ quota: string | null }>("select public.trip_quota($1) as quota", [t]);
      if (perPerson === null) expect(quota).toBeNull();
      else expect(Number(quota)).toBeCloseTo(perPerson, 4);
    });

    it("las ideas se acomodan por día, se ordenan y se descartan con motivo", async () => {
      await as(ANA);
      const t = await trip();
      const [a, b] = [await id("insert into public.trip_ideas (trip_id, title) values ($1, 'Kayak') returning id", [t]), await id("insert into public.trip_ideas (trip_id, title) values ($1, 'Spa') returning id", [t])];
      await rejects(() => db.exec("update public.trip_ideas set status = 'planned'"), denied);
      await as(BETO);
      const place = (idea: string, status: string, offset: number | null, reason = "") =>
        db.query("select public.place_idea($1, $2, current_date + $3::int, $4)", [idea, status, offset, reason]);
      await place(a, "planned", 100);
      await place(b, "planned", 100);
      const order = async () => (await rows<{ title: string }>("select title from public.trip_ideas where day is not null order by position")).map((r) => r.title);
      expect(await order()).toEqual(["Kayak", "Spa"]);
      await db.query("select public.order_ideas($1, $2::uuid[])", [t, `{${b},${a}}`]);
      expect(await order()).toEqual(["Spa", "Kayak"]);
      await rejects(() => place(a, "planned", 103), /fuera del paseo/);
      await rejects(() => place(a, "planned", null), /planned_has_day/);
      await rejects(() => place(a, "discarded", null, " "), /discarded_has_reason/);
      await place(a, "discarded", null, "Muy caro");
      expect(await order()).toEqual(["Spa"]);
      expect(await rows("delete from public.trip_ideas returning id")).toEqual([]); // las propuso Ana
    });

    it("las publicaciones del paseo y sus fotos son del grupo, no del círculo", async () => {
      const POST = "30000000-0000-0000-0000-000000000003";
      const path = `${ANA}/${POST}/foto.jpg`;
      // Caro comparte otro grupo con Ana: la ve en "Mis grupos", pero no en este paseo.
      await db.query("insert into public.groups (name, owner, invite_code) values ('Otro', $1, 'OTRO01')", [ANA]);
      await db.query("insert into public.group_members (group_id, user_id) select id, $1 from public.groups where name = 'Otro'", [CARO]);
      await as(ANA);
      const t = await trip();
      await db.query("insert into storage.objects (bucket_id, name) values ('post-photos', $1)", [path]);
      await db.query("insert into public.activity (id, kind, visibility, trip_id, photo_path) values ($1, 'post', 'trip', $2, $3)", [POST, t, path]);
      await rejects(() => db.query("insert into public.activity (kind, visibility, trip_id) values ('post', 'members', $1)", [t]), /activity_visibility_check/);
      await rejects(() => db.exec("insert into public.activity (kind, visibility) values ('post', 'trip')"), /activity_visibility_check/);
      const seen = async () => [await rows("select id from public.activity"), await rows("select name from storage.objects")].map((r) => r.length);
      await as(BETO);
      expect(await seen()).toEqual([1, 1]);
      await db.query("insert into public.comments (activity_id, body) values ($1, 'Qué lindo')", [POST]);
      await as(CARO);
      expect(await seen()).toEqual([0, 0]);
      expect(await rows("select id from public.comments")).toEqual([]);
      await rejects(() => db.query("insert into public.activity (kind, visibility, trip_id) values ('post', 'trip', $1)", [t]), RLS);
    });

    it("quien sale del grupo deja de contar en los paseos que faltan", async () => {
      await as(ANA);
      const t = await trip();
      const idea = await id("insert into public.trip_ideas (trip_id, title) values ($1, 'Playa') returning id", [t]);
      await as(BETO);
      await go(t);
      await db.query("insert into public.trip_idea_votes (idea_id) values ($1)", [idea]);
      await db.query("delete from public.group_members where user_id = $1", [BETO]);
      await db.exec("reset role");
      expect(await rows("select user_id from public.trip_members")).toEqual([{ user_id: ANA }]);
      expect(await rows("select * from public.trip_idea_votes")).toEqual([]);
    });
  });

  it("un perfil nuevo no inventa el nombre y recibe un color que nadie usa", async () => {
    const people = await rows<{ handle: string; display_name: string; accent: string }>("select handle, display_name, accent from public.profiles order by handle");
    expect(people.map((p) => p.display_name)).toEqual(["", "", ""]);
    expect(new Set(people.map((p) => p.accent)).size).toBe(3);
    const [{ n }] = await rows<{ n: number }>("select count(*)::int as n from public.profiles where accent = any($1)", [`{${accentPresets.join(",")}}`]);
    expect(n).toBe(3);
  });

  it("cada quien ve y borra solo los archivos de su avatar", async () => {
    await as(ANA);
    await db.query("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [`${ANA}/avatar-1.jpg`]);
    await as(BETO);
    expect(await rows("delete from storage.objects where bucket_id = 'avatars' returning name")).toEqual([]);
    expect(await rows("select name from storage.objects where bucket_id = 'avatars'")).toEqual([]);
    await as(ANA);
    expect(await rows("delete from storage.objects where bucket_id = 'avatars' returning name")).toHaveLength(1);
  });

  describe("un solo enlace para Aret y el grupo", () => {
    const NEW = "00000000-0000-0000-0000-0000000000ee";
    const closed = /venció o ya no sirve/;
    const familia = "(select id from public.groups where name = 'Familia')";
    async function invite() {
      return (await rows<{ code: string }>(`select public.group_invite(id) as code from public.groups where name = 'Familia'`))[0].code;
    }
    const accept = (code: string) => db.query("select public.accept_invite($1)", [code]);
    const uses = async (code: string) => (await rows<{ uses: number }>("select uses from public.invites where code = $1", [code]))[0].uses;
    async function belongs(user: string) {
      await db.exec("reset role");
      return (await rows(`select 1 from public.group_members where user_id = $1 and group_id = ${familia}`, [user])).length === 1;
    }

    it("invita cualquiera del grupo, y compartir otra vez da el mismo código", async () => {
      await db.query("select set_config('test.gid', id::text, true) from public.groups where name = 'Familia'");
      await as(BETO);
      const code = await invite();
      expect(code).toMatch(/^[0-9A-F]{12}$/);
      expect(await invite()).toBe(code);
      await as(CARO);
      await rejects(() => db.exec("select public.group_invite(current_setting('test.gid')::uuid)"), /No estás en ese grupo/);
    });

    it("quien ya tiene cuenta entra una vez, sin gastar más lugares al reabrirlo", async () => {
      await as(ANA);
      const code = await invite();
      await as(CARO);
      await accept(code.toLowerCase());
      await accept(code);
      expect(await belongs(CARO)).toBe(true);
      await as(ANA);
      expect(await uses(code)).toBe(1);
    });

    it("una cuenta nueva entra al grupo al confirmar el correo, no antes", async () => {
      await as(ANA);
      const code = await invite();
      await db.exec("reset role");
      await signUp(NEW, "nueva@example.com", { invite_code: code });
      expect(await belongs(NEW)).toBe(false);
      await db.query("update auth.users set email_confirmed_at = now() where id = $1", [NEW]);
      expect(await belongs(NEW)).toBe(true);
      await as(NEW);
      await accept(code);
      await db.exec("reset role");
      expect(await uses(code)).toBe(1);
    });

    it("una invitación sin grupo no suma a ninguno", async () => {
      await as(CARO);
      await rejects(() => accept("RED"), closed);
      await rejects(() => accept("NOEXISTE"), closed);
    });

    it("vencida o llena no sirve", async () => {
      await as(ANA);
      const code = await invite();
      for (const change of ["uses = max_uses", "uses = 0, expires_at = now() - interval '1 minute'"]) {
        await db.exec("reset role");
        await db.query(`update public.invites set ${change} where code = $1`, [code]);
        await as(CARO);
        await rejects(() => accept(code), closed);
      }
    });

    it("a quien sacan no le sirve ningún enlace anterior, ni suyo ni de otros", async () => {
      await as(BETO);
      const his = await invite();
      await as(ANA);
      const hers = await invite();
      await db.query("delete from public.group_members where user_id = $1", [BETO]);
      await as(BETO);
      for (const code of [his, hers]) await rejects(() => accept(code), closed);
      await as(ANA);
      expect(await invite()).not.toBe(hers);
    });

    it("cambiar el código cierra los enlaces; quien se va solo cierra los suyos", async () => {
      await as(BETO);
      const his = await invite();
      await as(ANA);
      const hers = await invite();
      await as(BETO);
      await db.query("delete from public.group_members where user_id = $1", [BETO]);
      await as(CARO);
      await rejects(() => accept(his), closed);
      await db.exec("savepoint antes");
      await accept(hers);
      await db.exec("rollback to savepoint antes");
      await as(ANA);
      await db.exec("select public.rotate_group_code((select id from public.groups))");
      await as(CARO);
      await rejects(() => accept(hers), closed);
    });
  });

  describe("fondo del grupo", () => {
    const denied = /permission denied/;
    const today = "(now() at time zone 'America/Costa_Rica')::date";
    const fund = () => id("insert into public.group_funds (group_id) select id from public.groups returning id");
    const add = (f: string, kind: string, member: string | null, amount: number, note = "", on = today) =>
      id(`select public.add_fund_entry($1, $2, $3, $4, ${on}, $5) as id`, [f, kind, member, amount, note]);
    const cancel = (e: string, reason: string) => db.query("select public.void_fund_entry($1, $2)", [e, reason]);
    const totals = async (f: string) => (await rows<{ c: number; s: number }>("select contributed::int as c, spent::int as s from public.fund_totals($1)", [f]))[0];
    const amounts = async () => (await rows<{ amount: number }>("select amount::int as amount from public.fund_entries order by amount")).map((r) => r.amount);
    /** Caro entra a la Familia; Ana abre el fondo y anota 1000 de Beto, 2000 de Caro y 4000 suyos. */
    async function started() {
      await db.query("insert into public.group_members (group_id, user_id) select id, $1 from public.groups", [CARO]);
      await as(ANA);
      const f = await fund();
      const beto = await add(f, "in", BETO, 1000);
      await add(f, "in", CARO, 2000);
      await add(f, "in", ANA, 4000);
      return { f, beto };
    }

    it("lo abre solo el dueño del grupo, uno por grupo, y guarda la plata quien lo abre", async () => {
      await as(BETO);
      await rejects(fund, RLS);
      await rejects(() => db.query("insert into public.group_funds (group_id, custodian) select id, $1 from public.groups", [BETO]), denied);
      await as(ANA);
      await fund();
      expect(await rows("select custodian from public.group_funds")).toEqual([{ custodian: ANA }]);
      await rejects(fund, /duplicate key/);
      await rejects(() => db.query("update public.group_funds set custodian = $1", [BETO]), denied);
    });

    it("todos ven el total; cada quien sus aportes; quien guarda, todos", async () => {
      const { f } = await started();
      expect(await amounts()).toEqual([1000, 2000, 4000]);
      await as(BETO);
      expect(await amounts()).toEqual([1000]);
      expect(await totals(f)).toEqual({ c: 7000, s: 0 });
      await as(CARO);
      expect(await amounts()).toEqual([2000]);
    });

    it("quien no es del grupo no ve nada", async () => {
      await as(ANA);
      const f = await fund();
      await add(f, "in", BETO, 1000);
      await add(f, "out", null, 300, "Reserva");
      await as(CARO);
      expect(await rows("select id from public.group_funds")).toEqual([]);
      expect(await amounts()).toEqual([]);
      expect(await totals(f)).toEqual({ c: 0, s: 0 });
      await as(null);
      await rejects(() => totals(f), denied);
    });

    it("solo anota y anula quien guarda la plata, y nadie toca las filas a mano", async () => {
      const { f, beto } = await started();
      await as(BETO);
      await rejects(() => add(f, "in", BETO, 9), /Solo anota/);
      await rejects(() => cancel(beto, "x"), /Solo anula/);
      for (const user of [BETO, ANA]) {
        await as(user);
        await rejects(() => db.query("insert into public.fund_entries (fund_id, kind, member, amount, happened_on) values ($1, 'in', $2, 5, current_date)", [f, user]), denied);
        await rejects(() => db.exec("update public.fund_entries set amount = 5"), denied);
        await rejects(() => db.exec("delete from public.fund_entries"), denied);
        await rejects(() => db.query("select public.fund_balance($1)", [f]), denied);
      }
    });

    it("anular deja rastro para la persona y pide motivo", async () => {
      const { f, beto } = await started();
      await rejects(() => cancel(beto, "  "), /voided_has_reason/);
      await cancel(beto, "Eran 1500");
      await add(f, "in", BETO, 1500);
      await cancel(beto, "otro motivo"); // ya anulado: no cambia
      await as(BETO);
      expect(await rows("select amount::int as amount, void_reason from public.fund_entries order by amount")).toEqual([
        { amount: 1000, void_reason: "Eran 1500" },
        { amount: 1500, void_reason: "" },
      ]);
      expect(await totals(f)).toEqual({ c: 7500, s: 0 });
    });

    it("los gastos los ve el grupo; una devolución, solo esa persona", async () => {
      const { f } = await started();
      await rejects(() => add(f, "out", null, 500), /out_has_note/);
      await add(f, "out", null, 500, "Reserva");
      await add(f, "refund", CARO, 700);
      await as(BETO);
      expect(await amounts()).toEqual([500, 1000]);
      expect(await totals(f)).toEqual({ c: 6300, s: 500 });
      await as(CARO);
      expect(await amounts()).toEqual([500, 700, 2000]);
    });

    it("no sale más plata que la que hay ni se devuelve más que lo aportado", async () => {
      const { f, beto } = await started();
      await rejects(() => add(f, "out", null, 7001, "Hotel"), /no hay tanta plata/);
      await rejects(() => add(f, "refund", BETO, 1001), /más de lo que aportó/);
      await rejects(() => add(f, "in", BETO, 0), /amount/);
      await rejects(() => add(f, "in", BETO, 5, "", `${today} + 1`), /futura/);
      const refund = await add(f, "refund", BETO, 400);
      await rejects(() => cancel(beto, "x"), /Anulá primero la devolución/);
      await cancel(refund, "x");
      await add(f, "out", null, 7000, "Hotel");
      await rejects(() => cancel(beto, "x"), /Anulá primero la salida/);
    });

    it("quien sale del grupo deja de ver el fondo, no lo suyo, y su plata sigue contando", async () => {
      const { f } = await started();
      await add(f, "out", null, 500, "Reserva");
      await db.query("delete from public.group_members where user_id = $1", [BETO]);
      await rejects(() => add(f, "in", BETO, 5), /no está en el grupo/);
      expect(await totals(f)).toEqual({ c: 7000, s: 500 });
      await add(f, "refund", BETO, 1000);
      await as(BETO);
      expect(await rows("select id from public.group_funds")).toEqual([]);
      expect(await amounts()).toEqual([1000, 1000]);
      expect(await totals(f)).toEqual({ c: 0, s: 0 });
    });

    it("un grupo con movimientos no se borra; con el fondo vacío, sí", async () => {
      await as(ANA);
      const f = await fund();
      await db.exec("savepoint vacio");
      await db.exec("delete from public.groups");
      await db.exec("rollback to savepoint vacio");
      await add(f, "in", BETO, 1000);
      await rejects(() => db.exec("delete from public.groups"), /fund_entries/);
    });
  });

  it("cada quien edita solo su perfil", async () => {
    await as(BETO);
    expect(await rows("update public.profiles set bio = 'hola' returning id")).toEqual([{ id: BETO }]);
  });
});
