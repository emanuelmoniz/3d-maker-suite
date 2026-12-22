// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import i18n, { loadNamespace } from "../i18n.ts";
import { DesignPage } from "./DesignPage.tsx";

// The /design page: the live catalog of the design system. Every new section's heading and one
// swatch per colour token name, in light and dark. The rich-text editor is lazy and suspends in
// jsdom, so it is mocked out; the tokens are CSS variables, so the dark pass checks the page
// renders with `data-theme="dark"` on <html>, not the colours.

vi.mock("../components/richText/index.tsx", () => ({
  LazyRichTextEditor: () => null,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The page header reads the route (the Help link), so it needs a router.
const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });

beforeAll(() => loadNamespace("design"));

const TOKEN_NAMES = [
  "bg",
  "surface",
  "surface-2",
  "border",
  "border-strong",
  "fg",
  "muted",
  "accent",
  "accent-fg",
  "accent-soft",
  "ok",
  "warn",
  "bad",
  "bad-fg",
];

const SECTION_KEYS = [
  "design:sections.colors",
  "design:sections.type",
  "design:sections.buttons",
  "design:sections.fields",
  "design:sections.badges",
  "design:sections.shapes",
];

let root: Root | null = null;

const render = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const r = createRoot(host);
  root = r;
  // The table reads the caller's rights through a query, like every list page.
  const qc = new QueryClient();
  act(() =>
    r.render(
      <QueryClientProvider client={qc}>
        <RouterContextProvider router={router}>
          <DesignPage />
        </RouterContextProvider>
      </QueryClientProvider>,
    ),
  );
  return host;
};

afterEach(() => {
  const r = root;
  if (r) act(() => r.unmount());
  root = null;
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
});

test("shows every section's heading and one swatch per token, in light", () => {
  const host = render();
  const headings = [...host.querySelectorAll("h2")].map((h) => h.textContent);
  for (const key of SECTION_KEYS) expect(headings).toContain(i18n.t(key));
  expect(host.querySelectorAll(".size-10.rounded-md.border-border").length).toBe(
    TOKEN_NAMES.length,
  );
  for (const name of TOKEN_NAMES) expect(host.textContent).toContain(name);
});

test("renders in dark too", () => {
  document.documentElement.dataset.theme = "dark";
  const host = render();
  const headings = [...host.querySelectorAll("h2")].map((h) => h.textContent);
  expect(headings).toContain(i18n.t("design:sections.colors"));
  expect(host.querySelectorAll(".size-10.rounded-md.border-border").length).toBe(
    TOKEN_NAMES.length,
  );
});
