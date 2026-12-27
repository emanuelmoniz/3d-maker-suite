import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BUILT_IN_ROLE_IDS,
  type ProjectRights,
  type Publication,
  type RoleBuiltIn,
} from "@3d-maker-suite/core";
import { type Db, openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, onTestFinished } from "vitest";
import { buildApp } from "./app.ts";
import { hashPassword } from "./lib/password.ts";
import { filesChanged, publishedFilesOf } from "./lib/publications.ts";
import { setRoots } from "./testRoots.ts";

type Method = "GET" | "POST" | "PATCH" | "DELETE";
type Send = (
  method: Method,
  url: string,
  payload?: object,
) => Promise<Awaited<ReturnType<Awaited<ReturnType<typeof buildApp>>["inject"]>>>;

const PW = "password123";
let hash: string;
beforeAll(async () => {
  hash = await hashPassword(PW);
});

async function setup() {
  const db = openDb(":memory:");
  const dataDir = mkdtempSync(join(tmpdir(), "publications-data-"));
  const dir = mkdtempSync(join(tmpdir(), "publications-root-"));
  const app = await buildApp(db, { stream: { write: () => true } }, dataDir);
  onTestFinished(async () => {
    await app.close();
    for (const d of [dataDir, dir]) rmSync(d, { recursive: true, force: true });
  });
  await setRoots(app, dir);
  const send = async (method: Method, url: string, payload?: object) =>
    app.inject({ method, url, payload });
  return { db, app, dir, send };
}

/** A project with a folder, a main model `box.stl` and the rest of `extra`. */
async function project(
  db: Db,
  send: Send,
  name: string,
  extra: Partial<typeof schema.projects.$inferInsert> = {},
) {
  const res = await send("POST", "/api/projects", { name, createFolder: true });
  expect(res.statusCode).toBe(201);
  const p = res.json() as { id: string; folderPath: string };
  writeFileSync(join(p.folderPath, "box.stl"), "solid box");
  db.update(schema.projects)
    .set({ filePath: "box.stl", ...extra })
    .where(eq(schema.projects.id, p.id))
    .run();
  return p;
}

const create = (send: Send, projectIds: string[], platform = "makerworld") =>
  send("POST", "/api/publications", { platform, projectIds });

const listing = async (send: Send, id: string) =>
  (await send("GET", `/api/publications/${id}`)).json() as Publication;

/** Every required MakerWorld check filled in, but for the images. */
const READY = {
  category: "Household",
  licence: "cc-by",
  visibility: "public",
  description: "A box.",
  confirmations: ["coverMatches", "photosReal", "photosComplete"],
};
const IMAGES = [
  { path: "cover.png", role: "cover" },
  { path: "a.jpg", role: "photo" },
  { path: "b.jpg", role: "photo" },
  { path: "c.jpg", role: "photo" },
];

describe("listings", () => {
  it("lists the platforms", async () => {
    const { send } = await setup();
    const res = await send("GET", "/api/publications/platforms");
    expect(res.statusCode).toBe(200);
    expect(res.json().map((p: { id: string }) => p.id)).toEqual(["makerworld"]);
  });

  it("makes the missing ones for several projects and starts them from the project", async () => {
    const { db, send } = await setup();
    const tag = db
      .insert(schema.tags)
      .values({ name: "Boxes", color: "#ff0000" })
      .returning()
      .get();
    const a = await project(db, send, "Box", { description: "Info", coverFile: "cover.png" });
    db.insert(schema.taggings)
      .values({ tagId: tag.id, entityType: "project", entityId: a.id })
      .run();
    const b = await project(db, send, "Lid");
    const first = await create(send, [a.id]);
    expect(first.statusCode).toBe(201);
    const res = await create(send, [a.id, b.id]);
    expect(res.statusCode).toBe(201);
    expect(res.json().skipped).toEqual([a.id]);
    expect(res.json().created).toHaveLength(1);

    const one = await listing(send, first.json().created[0]);
    expect(one).toMatchObject({
      projectId: a.id,
      platform: "makerworld",
      uploadType: "original",
      title: "Box",
      description: "Info",
      tags: ["Boxes"],
      files: ["box.stl"],
      images: [{ path: "cover.png", role: "cover", sort: 0, width: null, height: null }],
      publishedAt: null,
      status: "preparing",
      canEdit: true,
    });
    const other = await listing(send, res.json().created[0]);
    expect(other).toMatchObject({ title: "Lid", description: null, tags: [], images: [] });

    const list = (await send("GET", "/api/publications")).json();
    expect(list.map((l: { projectName: string }) => l.projectName).sort()).toEqual(["Box", "Lid"]);
    expect(list[0]).toMatchObject({ platform: "makerworld", status: "preparing", canEdit: true });
    expect(list[0].todo).toBeGreaterThan(0);
  });

  it("refuses an unknown platform and an unknown project", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    expect((await create(send, [a.id], "nowhere")).statusCode).toBe(400);
    expect((await create(send, [crypto.randomUUID()])).statusCode).toBe(404);
  });

  it("patches fields and images, and never writes back to the project", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    const id = (await create(send, [a.id])).json().created[0];
    const res = await send("PATCH", `/api/publications/${id}`, {
      title: "Box for screws",
      tags: ["box", "screws"],
      images: [
        { path: "a.jpg", role: "photo", width: 1600, height: 1200 },
        { path: "a.jpg", role: "profilePhoto" },
        { path: "cover.png", role: "cover" },
      ],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      title: "Box for screws",
      tags: ["box", "screws"],
      images: [
        { path: "a.jpg", role: "photo", sort: 0, width: 1600, height: 1200 },
        { path: "a.jpg", role: "profilePhoto", sort: 1 },
        { path: "cover.png", role: "cover", sort: 2 },
      ],
    });
    // The images are the whole list.
    await send("PATCH", `/api/publications/${id}`, { images: [{ path: "b.jpg", role: "render" }] });
    expect((await listing(send, id)).images).toMatchObject([{ path: "b.jpg", role: "render" }]);
    expect((await send("GET", `/api/projects/${a.id}`)).json()).toMatchObject({ name: "Box" });

    const bad = await send("PATCH", `/api/publications/${id}`, {
      images: [{ path: "a.jpg", role: "poster" }],
    });
    expect(bad.statusCode).toBe(400);
    const twice = await send("PATCH", `/api/publications/${id}`, {
      images: [
        { path: "a.jpg", role: "photo" },
        { path: "a.jpg", role: "photo" },
      ],
    });
    expect(twice.statusCode).toBe(400);
  });

  it("runs the checks: preparing until every required one is ok, then ready", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    const id = (await create(send, [a.id])).json().created[0];
    const before = await listing(send, id);
    expect(before.status).toBe("preparing");
    expect(before.checks.find((c) => c.id === "photoCount")).toMatchObject({
      state: "todo",
      detail: { have: 0, need: 3 },
    });
    // No profile: its checks don't apply.
    expect(before.checks.some((c) => c.id === "profileTitleFilled")).toBe(false);

    await send("PATCH", `/api/publications/${id}`, { ...READY, images: IMAGES });
    const after = await listing(send, id);
    expect(after.checks.filter((c) => c.level === "required" && c.state !== "ok")).toEqual([]);
    expect(after.status).toBe("ready");
    const row = (await send("GET", "/api/publications")).json()[0];
    expect(row).toMatchObject({ status: "ready", todo: 0 });

    // A print profile brings its own required checks.
    await send("PATCH", `/api/publications/${id}`, { withProfile: true });
    expect((await listing(send, id)).status).toBe("preparing");
  });

  it("deletes a listing, and a project's delete takes its listings", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    const b = await project(db, send, "Lid");
    const [one, two] = (await create(send, [a.id, b.id])).json().created;
    await send("PATCH", `/api/publications/${two}`, { images: [{ path: "x.png", role: "cover" }] });
    expect((await send("DELETE", `/api/publications/${one}`)).statusCode).toBe(204);
    expect((await send("GET", `/api/publications/${one}`)).statusCode).toBe(404);

    // A project with files in its folder isn't deleted; an empty one is.
    unlinkSync(join(b.folderPath, "box.stl"));
    expect((await send("DELETE", `/api/projects/${b.id}`)).statusCode).toBe(204);
    expect((await send("GET", `/api/publications/${two}`)).statusCode).toBe(404);
    expect(db.select().from(schema.publicationImages).all()).toEqual([]);
  });

  it("leaves out an archived project's listings", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    await create(send, [a.id]);
    db.update(schema.projects).set({ archivedAt: new Date().toISOString() }).run();
    expect((await send("GET", "/api/publications")).json()).toEqual([]);
  });
});

describe("published files", () => {
  it("is changed after the model's bytes change, and back when they return", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    const id = (await create(send, [a.id])).json().created[0];
    const res = await send("PATCH", `/api/publications/${id}`, {
      url: "https://makerworld.com/en/models/1",
      published: true,
    });
    expect(res.json()).toMatchObject({
      status: "published",
      publishedAt: expect.any(String),
      publishedFiles: [{ path: "box.stl", size: 9, sha256: expect.any(String) }],
    });
    const file = join(a.folderPath, "box.stl");
    writeFileSync(file, "solid lid");
    expect((await listing(send, id)).status).toBe("changed");
    expect((await send("GET", "/api/publications")).json()[0].status).toBe("changed");
    writeFileSync(file, "solid box");
    expect((await listing(send, id)).status).toBe("published");

    // Gone is changed too; unpublished again it is judged by its checks.
    unlinkSync(file);
    expect((await listing(send, id)).status).toBe("changed");
    const back = await send("PATCH", `/api/publications/${id}`, { published: false });
    expect(back.json()).toMatchObject({
      status: "preparing",
      publishedAt: null,
      publishedFiles: [],
    });
  });

  it("follows a renamed or moved file and folder; a deleted file's image goes", async () => {
    const { db, send } = await setup();
    const a = await project(db, send, "Box");
    mkdirSync(join(a.folderPath, "parts"));
    writeFileSync(join(a.folderPath, "parts", "lid.stl"), "solid lid");
    writeFileSync(join(a.folderPath, "parts", "photo.jpg"), "jpg");
    writeFileSync(join(a.folderPath, "cover.png"), "png");
    const id = (await create(send, [a.id])).json().created[0];
    await send("PATCH", `/api/publications/${id}`, {
      files: ["box.stl", "parts/lid.stl"],
      withProfile: true,
      profileFile: "parts/lid.stl",
      images: [
        { path: "parts/photo.jpg", role: "photo" },
        { path: "parts/photo.jpg", role: "profilePhoto" },
        { path: "cover.png", role: "cover" },
      ],
      published: true,
    });
    const move = (from: string, to: string) =>
      send("POST", `/api/projects/${a.id}/files/move`, { from, to });

    expect((await move("parts", "bits")).statusCode).toBe(200);
    expect((await move("box.stl", "bits/base.stl")).statusCode).toBe(200);
    const moved = await listing(send, id);
    expect(moved).toMatchObject({
      files: ["bits/base.stl", "bits/lid.stl"],
      profileFile: "bits/lid.stl",
      images: [
        { path: "bits/photo.jpg", role: "photo" },
        { path: "bits/photo.jpg", role: "profilePhoto" },
        { path: "cover.png", role: "cover" },
      ],
      status: "published",
    });
    expect(moved.publishedFiles.map((f) => f.path).sort()).toEqual([
      "bits/base.stl",
      "bits/lid.stl",
    ]);

    const del = (path: string) =>
      send("DELETE", `/api/projects/${a.id}/files?${new URLSearchParams({ path })}`);
    expect((await del("cover.png")).statusCode).toBe(204);
    expect((await del("bits/base.stl")).statusCode).toBe(204);
    const after = await listing(send, id);
    expect(after.images.map((i) => i.path)).toEqual(["bits/photo.jpg", "bits/photo.jpg"]);
    expect(after.files).toEqual(["bits/lid.stl"]);
    // The published model is gone.
    expect(after.status).toBe("changed");
  });
  it("judges a workstation's files by its last scan, so an offline one isn't changed", async () => {
    const db = openDb(":memory:");
    const root = db
      .insert(schema.roots)
      .values({ name: "WS", location: crypto.randomUUID(), path: "C:/m", position: 1 })
      .returning()
      .get();
    const scanned = (sha256: string, mtime = 1000) => ({
      files: [{ path: "box.stl", kind: "model" as const, size: 9, mtime, sha256 }],
    });
    const p = db
      .insert(schema.projects)
      .values({ number: 1, name: "Box", rootId: root.id, folder: "001_Box", meta: scanned("aa") })
      .returning()
      .get();
    const row = db
      .insert(schema.publications)
      .values({ projectId: p.id, platform: "makerworld", files: ["box.stl", "gone.stl"] })
      .returning()
      .get();
    // Taken from the scan, nothing pulled; a file the scan doesn't know is left out.
    const publishedFiles = await publishedFilesOf(db, p, row);
    expect(publishedFiles).toEqual([{ path: "box.stl", size: 9, mtime: 1000, sha256: "aa" }]);
    const published = { ...row, publishedAt: new Date().toISOString(), publishedFiles };
    // The device is offline: no file is read, the scan still matches.
    expect(await filesChanged(db, p, published)).toBe(false);
    // Touched but the same bytes; then other bytes; then gone from the scan.
    expect(await filesChanged(db, { ...p, meta: scanned("aa", 2000) }, published)).toBe(false);
    expect(await filesChanged(db, { ...p, meta: scanned("bb", 2000) }, published)).toBe(true);
    expect(await filesChanged(db, { ...p, meta: { files: [] } }, published)).toBe(true);
  });
});

describe("rights", () => {
  async function people() {
    const ctx = await setup();
    const add = (role: RoleBuiltIn, name: string, projectRights: Partial<ProjectRights> = {}) =>
      ctx.db
        .insert(schema.users)
        .values({
          email: `${name}@x.io`,
          displayName: name,
          roleId: BUILT_IN_ROLE_IDS[role],
          passwordHash: hash,
          permissions: {},
          projectRights,
        })
        .returning()
        .get();
    const as = async (user: { email: string }) => {
      const res = await ctx.app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { email: user.email, password: PW },
      });
      const cookie = String(res.headers["set-cookie"]).split(";")[0] ?? "";
      const send: Send = async (method, url, payload) =>
        ctx.app.inject({ method, url, payload, headers: { cookie } });
      return send;
    };
    return { ...ctx, add, as };
  }

  it("hides a hidden project's listing and refuses a write on a read-only one", async () => {
    const { db, add, as } = await people();
    const admin = add("admin", "admin");
    const solo = add("editor", "solo", { "projects.seeAll": false });
    const helper = add("editor", "helper", { "projects.editOthers": false });
    const viewer = add("viewer", "viewer");
    const [asAdmin, asSolo, asHelper, asViewer] = await Promise.all([
      as(admin),
      as(solo),
      as(helper),
      as(viewer),
    ]);
    const theirs = await project(db, asAdmin, "Admin's");
    const own = await project(db, asSolo, "Solo's");
    const [mine] = (await create(asAdmin, [theirs.id])).json().created;

    // Hidden: not listed, 404 to read, write or make.
    expect((await asSolo("GET", "/api/publications")).json()).toEqual([]);
    expect((await asSolo("GET", `/api/publications/${mine}`)).statusCode).toBe(404);
    expect((await asSolo("PATCH", `/api/publications/${mine}`, { title: "x" })).statusCode).toBe(
      404,
    );
    expect((await asSolo("DELETE", `/api/publications/${mine}`)).statusCode).toBe(404);
    expect((await create(asSolo, [theirs.id])).statusCode).toBe(404);
    expect((await create(asSolo, [own.id])).statusCode).toBe(201);

    // Download-only: read, never write.
    const read = await asHelper("GET", `/api/publications/${mine}`);
    expect(read.statusCode).toBe(200);
    expect(read.json().canEdit).toBe(false);
    expect(
      (await asHelper("GET", "/api/publications"))
        .json()
        .map((l: { canEdit: boolean }) => l.canEdit),
    ).toEqual([false, false]);
    expect((await asHelper("PATCH", `/api/publications/${mine}`, { title: "x" })).statusCode).toBe(
      403,
    );
    expect((await asHelper("DELETE", `/api/publications/${mine}`)).statusCode).toBe(403);
    expect((await create(asHelper, [theirs.id], "makerworld")).statusCode).toBe(403);

    // A viewer has no projects write at all.
    expect((await asViewer("GET", `/api/publications/${mine}`)).statusCode).toBe(200);
    expect((await asViewer("PATCH", `/api/publications/${mine}`, { title: "x" })).statusCode).toBe(
      403,
    );
  });
});
