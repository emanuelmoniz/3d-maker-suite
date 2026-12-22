// @vitest-environment jsdom
import {
  BUILT_IN_EMAIL_TEMPLATES,
  type EmailTemplate,
  type EmailTemplateRow,
  type EmailTemplateType,
} from "@3d-maker-suite/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import { TemplatesImport } from "./TemplatesImport.tsx";

// The Import tab's templates flow (6.7.0 Step 4c): the starting choice of a new, a same and a
// different template; what Update mine and a create with a taken name send; a wrong file.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rowOf = (type: EmailTemplateType): EmailTemplateRow => {
  const built = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.type === type);
  if (!built) throw new Error(`no built-in ${type}`);
  return {
    ...structuredClone(built),
    builtIn: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
};
const ROWS = (["alert", "test"] as const).map(rowOf);

const templateOf = (type: EmailTemplateType, patch?: Partial<EmailTemplate>): EmailTemplate => {
  const built = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.type === type);
  if (!built) throw new Error(`no built-in ${type}`);
  return { ...structuredClone(built), ...patch };
};
const SAME = templateOf("alert");
const DIFFERENT = templateOf("test", { subject: "Changed" });
const NEW_ONE: EmailTemplate = {
  id: "custom-1",
  name: "Extra",
  type: "alert",
  subject: "Extra",
  content: SAME.content,
  senderName: "",
  to: [],
  cc: [],
  bcc: [],
  isDefault: false,
};
/** A new template whose name a template here already has. */
const TAKEN_NAME: EmailTemplate = { ...NEW_ONE, id: "custom-2", name: "Alert" };

const fileOf = (templates: EmailTemplate[]) => ({
  app: "3d-maker-suite",
  kind: "email-templates",
  version: 1,
  exportedAt: "2026-12-21T10:00:00.000Z",
  templates,
  images: {},
});

let root: Root | null = null;
let calls: { method: string; url: string; body: unknown }[] = [];

beforeAll(() => {
  // jsdom has no popover API and doesn't scroll; an open Combobox toggles its list and scrolls to
  // the active option. Blob.text() reads the uploaded file.
  HTMLElement.prototype.togglePopover ??= () => true;
  Element.prototype.scrollIntoView ??= () => {};
  // jsdom has no <dialog> showModal/close; ConfirmDialog opens and closes it through them.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  Blob.prototype.text ??= function (this: Blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this);
    });
  };
  return Promise.all(["import", "settings", "common", "emails"].map((ns) => loadNamespace(ns)));
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function serve() {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });
      if (url === "/api/email-templates" && method === "GET") return json(structuredClone(ROWS));
      if (url === "/api/email-templates/import" && method === "POST") {
        const choices = (body as { choices: { action: string }[] }).choices;
        return json({
          created: choices.filter((c) => c.action === "create").length,
          updated: choices.filter((c) => c.action === "update").length,
        });
      }
      return json({ error: { code: "not_found" } }, 404);
    }),
  );
}

async function open() {
  serve();
  const rootRoute = createRootRoute({ component: Outlet });
  const routes = [
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/settings/data/import",
      component: () => <TemplatesImport kind="emailTemplates" />,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/settings/emails",
      component: () => <p>Emails</p>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/settings/documents",
      component: () => <p>Documents</p>,
    }),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/settings/data/import"] }),
  });
  await router.load();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // The templates here, before the render: the choices compare against them at once.
  qc.setQueryData(["email-templates"], ROWS);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <QueryClientProvider client={qc}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  });
  await until(() => host.querySelector('input[type="file"]'));
  return host;
}

/** Waits for `find` to give something, a few turns at a time. */
async function until<T>(find: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const found = find();
    if (found) return found;
    if (Date.now() > end) throw new Error("not found in time");
    await act(() => new Promise((r) => setTimeout(r, 20)));
  }
}

const click = (el: Element | null | undefined) =>
  act(() => {
    if (!el) throw new Error("nothing to click");
    (el as HTMLElement).click();
  });
const button = (host: HTMLElement, text: string) =>
  Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.trim() === text);
const byLabel = (host: HTMLElement, label: string) =>
  host.querySelector<HTMLElement>(`[aria-label="${label}"]`);
/** A Combobox's options, by their text. */
const optionsOf = (box: Element) =>
  Array.from(
    document
      .getElementById(box.getAttribute("aria-controls") ?? "")
      ?.querySelectorAll('[role="option"]') ?? [],
  );
/** Picks in a Combobox as a person does: opens its list, clicks the option with this text. */
const choose = (box: HTMLElement, label: string) => {
  click(box);
  click(optionsOf(box).find((o) => o.textContent === label) ?? null);
};

/** Puts a file on the input, as React hears it. */
const upload = (host: HTMLElement, file: object) => {
  const input = host.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", {
    configurable: true,
    value: [new File([JSON.stringify(file)], "templates.json", { type: "application/json" })],
  });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
};
const choiceOf = (host: HTMLElement, name: string) =>
  (byLabel(host, `What to do with ${name}`) as HTMLInputElement).value;

describe("the templates import", () => {
  it("a new template starts on Create, a same one on Skip, a different one on Create", async () => {
    const host = await open();
    upload(host, fileOf([SAME, DIFFERENT, NEW_ONE]));
    // The choices' comboboxes, not the bar's Sort: the preview table draws one too.
    await until(
      () => host.querySelectorAll('[role="combobox"][aria-label^="What to do with"]').length === 3,
    );
    expect(choiceOf(host, "Alert")).toBe("Skip");
    expect(choiceOf(host, "Test email")).toBe("Create a new one");
    expect(choiceOf(host, "Extra")).toBe("Create a new one");
    expect(host.textContent).toContain("The same as yours");
    expect(host.textContent).toContain("Built-in");
  });

  it("Update mine updates, and a create with a taken name is sent as (imported)", async () => {
    const host = await open();
    upload(host, fileOf([SAME, TAKEN_NAME]));
    await until(
      () => host.querySelectorAll('[role="combobox"][aria-label^="What to do with"]').length === 2,
    );
    choose(byLabel(host, "What to do with Alert") as HTMLElement, "Update mine");
    click(button(host, "Import 2 templates"));
    await until(() => (host.querySelector("dialog") as HTMLDialogElement | null)?.open);
    click(
      Array.from(host.querySelectorAll("dialog button")).find(
        (b) => b.textContent?.trim() === "Confirm",
      ),
    );
    const post = await until(() => calls.find((c) => c.method === "POST"));
    expect(post.url).toBe("/api/email-templates/import");
    expect(post.body).toEqual({
      file: fileOf([SAME, TAKEN_NAME]),
      choices: [
        { index: 0, action: "update" },
        { index: 1, action: "create", name: "Alert (imported)" },
      ],
    });
    await until(() => host.textContent?.includes("Import finished: 1 created, 1 updated."));
    expect(host.textContent).toContain("View templates");
  });

  it("a wrong file shows the message and sends nothing", async () => {
    const host = await open();
    upload(host, { hello: "world" });
    await until(() => host.querySelector('[role="alert"]'));
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "This isn't a file with these templates. Use the .json file from the Export tab.",
    );
    expect(host.querySelector('[role="combobox"]')).toBe(null);
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });
});
