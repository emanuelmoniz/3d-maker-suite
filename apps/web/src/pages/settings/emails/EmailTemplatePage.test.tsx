// @vitest-environment jsdom
import {
  BUILT_IN_EMAIL_TEMPLATES,
  type EmailContent,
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
import { loadNamespace } from "../../../i18n.ts";
import EmailTemplatePage from "./EmailTemplatePage.tsx";

// The email template editor page (6.5.0 Step 11): a built-in template loaded, its preview in a
// sandboxed frame at both widths with the plain-text part, a button added and saved, a link that
// isn't safe refused, and recipients only on a quote template. The rich-text editor has its own
// tests; here it is a stand-in.

vi.mock("../../../components/richText/index.tsx", () => ({
  LazyRichTextEditor: ({ label }: { label: string }) => <textarea aria-label={label} readOnly />,
  LazyRichInlineEditor: ({ label }: { label: string }) => <textarea aria-label={label} readOnly />,
}));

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
const ROWS = (["alert", "test", "quote"] as const).map(rowOf);
const ALERT = ROWS[0] as EmailTemplateRow;
const QUOTE = ROWS[2] as EmailTemplateRow;

let root: Root | null = null;
let calls: { method: string; url: string; body: unknown }[] = [];

beforeAll(() =>
  Promise.all(["settings", "common", "emails", "users", "editor"].map((ns) => loadNamespace(ns))),
);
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
  const stored = structuredClone(ROWS);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });
      if (url === "/api/email-templates" && method === "GET") return json(stored);
      const at = stored.findIndex((x) => url === `/api/email-templates/${x.id}`);
      if (at >= 0 && method === "PATCH") {
        stored[at] = { ...(stored[at] as EmailTemplateRow), ...body };
        return json(stored[at]);
      }
      return json({ error: { code: "not_found" } }, 404);
    }),
  );
}

async function open(url: string) {
  serve();
  const rootRoute = createRootRoute({ component: Outlet });
  const routes = [
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/settings/emails",
      component: () => <p>Emails</p>,
    }),
    ...["/settings/emails/templates/new", "/settings/emails/templates/$id"].map((path) =>
      createRoute({ getParentRoute: () => rootRoute, path, component: EmailTemplatePage }),
    ),
  ];
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["branding"], { logo: null, favicon: null, "company-logo": null });
  qc.setQueryData(["preferences"], {
    values: { units: "metric", companyName: "Acme", currency: "EUR", quoteValidityDays: 30 },
    dataDir: "",
  });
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
  await until(() => host.querySelector("nav"));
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
/** The control a field's label names. */
const field = <T extends HTMLElement>(host: HTMLElement, label: string) => {
  const found = Array.from(host.querySelectorAll("label")).find((l) => l.textContent === label);
  const el = found?.htmlFor ? document.getElementById(found.htmlFor) : null;
  if (!el) throw new Error(`no field ${label}`);
  return el as T;
};
const hasField = (host: HTMLElement, label: string) =>
  Array.from(host.querySelectorAll("label")).some((l) => l.textContent === label);
/** Types into an input, as React hears it. */
const type = (el: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const frame = (host: HTMLElement) => host.querySelector("iframe");

describe("the email template editor page", () => {
  it("shows the built-in alert in a sandboxed frame, at both widths, with its plain text", async () => {
    const host = await open(`/settings/emails/templates/${ALERT.id}`);
    const iframe = await until(() => {
      const f = frame(host);
      return f?.getAttribute("srcdoc")?.includes("Open the alert") && f;
    });
    // No scripts, no forms, no reaching the app.
    expect(iframe.getAttribute("sandbox")).toBe("");
    const html = iframe.getAttribute("srcdoc") ?? "";
    expect(html).toContain("PLA Galaxy Black: 80 g left");
    expect(html).toContain(`href="${window.location.origin}/alerts"`);
    expect(iframe.dataset.width).toBe("desktop");

    click(button(host, "Phone"));
    expect(frame(host)?.dataset.width).toBe("phone");
    expect(frame(host)?.style.width).toBe("375px");

    const text = field<HTMLTextAreaElement>(host, "Plain-text part");
    expect(text.readOnly).toBe(true);
    expect(text.value).toContain("PLA Galaxy Black: 80 g left");
    expect(text.value).toContain(`Open the alert: ${window.location.origin}/alerts`);
  });

  it("adds a button, fills it and saves the template's content", async () => {
    const host = await open(`/settings/emails/templates/${ALERT.id}`);
    const before = host.querySelectorAll("[data-section]").length;
    click(
      Array.from(host.querySelectorAll<HTMLElement>("nav details button")).find(
        (b) => b.textContent === "Button",
      ),
    );
    expect(host.querySelectorAll("[data-section]")).toHaveLength(before + 1);
    type(field(host, "Button text"), "See the spools");
    type(field(host, "Link"), "https://example.com/spools");
    click(button(host, "Save"));
    const patch = await until(() => calls.find((c) => c.method === "PATCH"));
    expect(patch.url).toBe(`/api/email-templates/${ALERT.id}`);
    const content = (patch.body as { content: EmailContent }).content;
    expect(content.sections).toHaveLength(ALERT.content.sections.length + 1);
    expect(content.sections).toContainEqual(
      expect.objectContaining({
        type: "button",
        label: "See the spools",
        href: "https://example.com/spools",
      }),
    );
    // What the server keeps isn't sent.
    expect(patch.body).not.toHaveProperty("isDefault");
    expect(patch.body).not.toHaveProperty("builtIn");
    await until(() => frame(host)?.getAttribute("srcdoc")?.includes("See the spools"));
  });

  it("refuses a button link that isn't safe, and doesn't save", async () => {
    const host = await open(`/settings/emails/templates/${ALERT.id}`);
    const openButton = ALERT.content.sections.find((s) => s.type === "button");
    click(
      host.querySelector(
        `[data-section="${openButton?.id}"] button[aria-pressed]:not([aria-label])`,
      ),
    );
    type(field(host, "Link"), "javascript:alert(1)");
    expect(host.textContent).toContain(
      "Use an https://, http:// or mailto: address, or start with a variable.",
    );
    click(button(host, "Save"));
    await until(() => host.textContent?.includes("has a setting that isn't valid"));
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });

  it("has To, Cc and Bcc on a quote template only", async () => {
    let host = await open(`/settings/emails/templates/${ALERT.id}`);
    expect(hasField(host, "Subject")).toBe(true);
    expect(hasField(host, "To")).toBe(false);
    act(() => root?.unmount());
    root = null;
    document.body.replaceChildren();

    host = await open(`/settings/emails/templates/${QUOTE.id}`);
    expect(hasField(host, "To")).toBe(true);
    expect(hasField(host, "Bcc")).toBe(true);
  });

  it("the accent can be left to the default accent color (6.7.0 Step 3b)", async () => {
    const host = await open(`/settings/emails/templates/${ALERT.id}`);
    click(
      Array.from(host.querySelectorAll("button")).find(
        (b) => b.getAttribute("aria-expanded") === "false" && b.textContent?.includes("Look"),
      ),
    );
    // The switch off: the color box is enabled and holds the template's accent.
    const color = field<HTMLInputElement>(host, "Accent color");
    expect(color.disabled).toBe(false);
    expect(color.value).toBe(ALERT.content.page.accent);
    const useDefault = Array.from(host.querySelectorAll("label"))
      .find((l) => l.textContent?.trim() === "Use the default accent color")
      ?.querySelector<HTMLInputElement>("input");
    expect(useDefault?.checked).toBe(false);
    // On: the box is disabled, and Save sends the accent as null.
    click(useDefault);
    expect(color.disabled).toBe(true);
    click(button(host, "Save"));
    const patch = await until(() => calls.find((c) => c.method === "PATCH"));
    expect(patch.url).toBe(`/api/email-templates/${ALERT.id}`);
    const content = (patch.body as { content: EmailContent }).content;
    expect(content.page.accent).toBeNull();
  });
});
