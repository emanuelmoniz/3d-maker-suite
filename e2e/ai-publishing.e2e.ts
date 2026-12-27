import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { addRoots, asAdmin, png, saveChanges } from "./helpers.ts";

// 6.9.0 Step 11: AI in a listing. A stub model server (as in ai-project.e2e.ts) answers in
// chunks; the tests check what reaches the form and that only Save saves it.

const KEY = "local-key";

/** A message's content is text, or text and pictures when the model is asked about an image. */
type StubBody = {
  messages?: { role: string; content: string | { type: string; text?: string }[] }[];
};

/** An OpenAI-compatible stub: streams `answer` in chunks and keeps every body it receives. */
async function modelServer(answer: string[]) {
  const bodies: StubBody[] = [];
  const server = createServer((req, res) => {
    if (req.url !== "/v1/chat/completions") {
      res.statusCode = 404;
      res.end();
      return;
    }
    if (req.headers.authorization !== `Bearer ${KEY}`) {
      res.statusCode = 401;
      res.end();
      return;
    }
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      bodies.push(JSON.parse(body) as StubBody);
      res.setHeader("content-type", "text/event-stream");
      let i = 0;
      const send = () => {
        if (i < answer.length) {
          res.write(
            `data: ${JSON.stringify({ choices: [{ delta: { content: answer[i++] } }] })}\n\n`,
          );
          setTimeout(send, 0);
          return;
        }
        res.write(
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n`,
        );
        res.write("data: [DONE]\n\n");
        res.end();
      };
      send();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    bodies,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Admin, AI on, one connection to the stub. */
async function setup(page: Page, url: string, readsImages = false) {
  await asAdmin(page);
  await page.request.patch("/api/preferences", { data: { aiEnabled: true } });
  const made = await page.request.post("/api/ai/connections", {
    data: {
      name: "Local",
      protocol: "openai",
      baseUrl: url,
      model: "llama3",
      readsImages,
      apiKey: KEY,
    },
  });
  if (!made.ok()) throw new Error(`connection: ${made.status()}`);
}

/**
 * Publishing on and one listing of `name`, its page open; answers its id. Everything goes through
 * the page's session: once a user exists (the AI setup signs one in), the fixture's `api` has no
 * sign-in and answers 401.
 */
async function openListing(page: Page, name = "Widget") {
  await page.request.patch("/api/preferences", { data: { publishingEnabled: true } });
  const project = await page.request
    .post("/api/projects", { data: { name } })
    .then((r) => r.json() as Promise<{ id: string }>);
  const created = await page.request
    .post("/api/publications", {
      data: { platform: "makerworld", projectIds: [project.id] },
    })
    .then((r) => r.json() as Promise<{ created: string[] }>);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${created.created[0]}`);
  return created.created[0];
}

/** The stored listing as the API has it (nothing the form holds until Save). */
const stored = async (page: Page, id: string) =>
  (await (await page.request.get(`/api/publications/${id}`)).json()) as Record<string, unknown>;

test("ai publishing: write a description, replace the text and save it", async ({ page }) => {
  const model = await modelServer(["A sturdy widget.", "\n\nEasy to print."]);
  try {
    await setup(page, model.url);
    const id = await openListing(page);
    await page.getByLabel("AI Description", { exact: true }).click();
    await page.getByRole("button", { name: "Write a description" }).click();
    const prompt = page.getByRole("dialog");
    await expect(prompt.getByRole("textbox", { name: "Prompt" })).toBeVisible();
    expect(model.bodies).toHaveLength(0);
    await prompt.getByRole("button", { name: "Send" }).click();
    const draft = page.getByRole("dialog");
    const box = draft.getByRole("textbox");
    await expect(box).toHaveValue("A sturdy widget.\n\nEasy to print.");
    await draft.getByRole("button", { name: "Replace text" }).click();
    await expect(draft).toHaveCount(0);
    // The form holds it; the listing does not until Save.
    await expect(page.getByRole("textbox", { name: "Description" })).toHaveValue(
      "A sturdy widget.\n\nEasy to print.",
    );
    expect((await stored(page, id)).description).toBeNull();
    await saveChanges(page);
    await page.reload();
    await expect(page.getByText("A sturdy widget.").first()).toBeVisible();
  } finally {
    await model.close();
  }
});

test("ai publishing: suggest titles, use one over the limit is left out, and Save saves it", async ({
  page,
}) => {
  const model = await modelServer([
    "Desk holder\n",
    "Organizing bin\n",
    "A title that is definitely way too long for the site to ever accept",
  ]);
  try {
    await setup(page, model.url);
    const id = await openListing(page);
    await page.getByRole("button", { name: "AI Titles" }).click();
    const prompt = page.getByRole("dialog");
    await expect(prompt.getByRole("textbox", { name: "Prompt" })).toBeVisible();
    await prompt.getByRole("button", { name: "Send" }).click();
    // The model miscounts: the over-limit title is left out by the page (MakerWorld: 50).
    await expect(page.getByRole("button", { name: "Use Desk holder" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Use Organizing bin" })).toBeVisible();
    await expect(page.getByText(/way too long/)).toHaveCount(0);
    await page.getByRole("button", { name: "Use Organizing bin" }).click();
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Organizing bin");
    // The listing was created with the project's name as its title; it stays until Save.
    expect((await stored(page, id)).title).toBe("Widget");
    await saveChanges(page);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Organizing bin");
  } finally {
    await model.close();
  }
});

test("ai publishing: suggest tags, add one and save it", async ({ page }) => {
  const model = await modelServer(["print\n", "organizer\n"]);
  try {
    await setup(page, model.url);
    const id = await openListing(page);
    await page.getByRole("button", { name: "AI Tags" }).click();
    const prompt = page.getByRole("dialog");
    await expect(prompt.getByRole("textbox", { name: "Prompt" })).toBeVisible();
    await prompt.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("button", { name: "Add print", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add organizer", exact: true })).toBeVisible();
    // Nothing is added by itself: no pill until Add.
    await expect(page.getByRole("button", { name: "Remove print" })).toHaveCount(0);
    await page.getByRole("button", { name: "Add print", exact: true }).click();
    await expect(page.getByRole("button", { name: "Remove print" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add print", exact: true })).toHaveCount(0);
    // Dismiss drops a suggestion without adding it; with none left the page says so.
    await page.getByRole("button", { name: "Dismiss organizer", exact: true }).click();
    await expect(page.getByRole("button", { name: "Remove organizer" })).toHaveCount(0);
    await expect(page.getByText("No new tags to suggest.")).toBeVisible();
    expect((await stored(page, id)).tags).toEqual([]);
    await saveChanges(page);
    await page.reload();
    await expect(page.getByRole("button", { name: "Remove print" })).toBeVisible();
  } finally {
    await model.close();
  }
});

test("ai publishing: with AI off no AI button shows", async ({ page }) => {
  // One connection (the buttons show with one), then the switch off.
  await setup(page, "http://127.0.0.1:1/v1");
  await openListing(page);
  await expect(page.getByLabel("AI Description", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "AI Titles" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "AI Tags" })).toHaveCount(1);
  await page.request.patch("/api/preferences", { data: { aiEnabled: false } });
  await page.reload();
  await expect(page.getByLabel("AI Description", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "AI Titles" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "AI Tags" })).toHaveCount(0);
});

/**
 * A project with a front.png and one listing with that picture as its cover, made before anyone
 * signs in (the AI setup creates a user), then the AI connection and the listing's page.
 */
async function openListingWithCover(
  page: Page,
  app: {
    api: <T = unknown>(method: string, path: string, body?: unknown) => Promise<T>;
    makeProjectDir: (name: string) => string;
  },
  url: string,
  readsImages: boolean,
) {
  await app.api("PATCH", "/api/preferences", { publishingEnabled: true });
  const root = app.makeProjectDir("Widget");
  writeFileSync(join(root, "Widget", "front.png"), png(30));
  await addRoots(app.api, root);
  await app.api("POST", "/api/projects/scan");
  await expect
    .poll(
      async () => (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items.length,
    )
    .toBe(1);
  const project = (await app.api<{ items: { id: string }[] }>("GET", "/api/projects")).items[0];
  const created = await app.api<{ created: string[] }>("POST", "/api/publications", {
    platform: "makerworld",
    projectIds: [project?.id],
  });
  const id = created.created[0] ?? "";
  await setup(page, url, readsImages);
  const cover = await page.request.patch(`/api/publications/${id}`, {
    data: { images: [{ path: "front.png", role: "cover", width: null, height: null, sort: 0 }] },
  });
  expect(cover.ok()).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/publishing/${id}`);
  return id;
}

test("ai publishing: check photos sends nothing before Send, shows a note on the tile and changes nothing", async ({
  page,
  app,
}) => {
  const model = await modelServer(["yes\n", "no\n", "unsure\n", "no"]);
  try {
    const id = await openListingWithCover(page, app, model.url, true);
    const before = JSON.stringify(await stored(page, id));
    const cover = page.getByRole("region", { name: /^Cover/ });
    await expect(cover.getByText("front.png")).toBeVisible();
    const boxes = () =>
      page
        .getByRole("checkbox")
        .evaluateAll((els) =>
          els.map((e) => `${e.getAttribute("aria-label")}: ${(e as HTMLInputElement).checked}`),
        );
    const ticked = await boxes();

    await cover.getByRole("button", { name: "Check photos" }).click();
    const ask = page.getByRole("dialog", { name: "Send 1 photo to Local?" });
    const box = ask.getByRole("textbox", { name: "Prompt" });
    await expect(box).toBeVisible();
    expect(model.bodies).toHaveLength(0);
    // An edited prompt is what arrives.
    await box.fill(`${await box.inputValue()}\nMY-EXTRA-QUESTION`);
    await ask.getByRole("button", { name: "Send" }).click();

    await expect(cover.getByText("Looks like a render")).toBeVisible();
    await expect(cover.getByText("Looks blurry or dark")).toHaveCount(0);
    await expect(cover.getByText("AI can be wrong. You decide.")).toBeVisible();
    expect(model.bodies).toHaveLength(1);
    const content = model.bodies[0]?.messages?.at(-1)?.content;
    const parts = Array.isArray(content) ? content : [];
    expect(parts.some((p) => p.text?.includes("MY-EXTRA-QUESTION"))).toBe(true);
    // The picture is a JPEG drawn by the browser: no camera data in it.
    const url = JSON.stringify(parts);
    const base64 = /data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/.exec(url)?.[1] ?? "";
    expect(base64.length).toBeGreaterThan(100);
    expect(Buffer.from(base64, "base64").includes("Exif")).toBe(false);

    // Advice only: no check ticked, nothing to save, the listing as it was.
    expect(await boxes()).toEqual(ticked);
    await expect(page.getByText("Unsaved changes")).toHaveCount(0);
    expect(JSON.stringify(await stored(page, id))).toBe(before);
    // The notes go when the page closes.
    await page.reload();
    await expect(page.getByText("Looks like a render")).toHaveCount(0);
  } finally {
    await model.close();
  }
});

test("ai publishing: without a model that reads images there is no Check photos button", async ({
  page,
  app,
}) => {
  const model = await modelServer(["yes"]);
  try {
    await openListingWithCover(page, app, model.url, false);
    const cover = page.getByRole("region", { name: /^Cover/ });
    await expect(cover.getByText("None of your AI connections reads images.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Check photos" })).toHaveCount(0);
  } finally {
    await model.close();
  }
});
