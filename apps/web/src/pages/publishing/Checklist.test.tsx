// @vitest-environment jsdom
import type { Publication } from "@3d-maker-suite/core";
import { publishPlatformSchema } from "@3d-maker-suite/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, test } from "vitest";
import i18n, { loadNamespace } from "../../i18n.ts";
import publishing from "../../locales/en/publishing.json";
import { Checklist } from "./Checklist.tsx";
import { CHECK_LABELS } from "./platformLabels.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(async () => {
  await loadNamespace("publishing");
});

// A small platform of the real MakerWorld ids, so the labels resolve.
const platform = publishPlatformSchema.parse({
  id: "makerworld",
  checkedOn: "2026-12-27",
  sources: [{ title: "Listing guidelines", url: "https://example.com/guidelines" }],
  categories: null,
  licences: [{ id: "cc0", name: "CC0" }],
  visibilities: ["public", "private"],
  options: [{ id: "exclusive" }],
  fileTypes: ["3mf", "stl"],
  checks: [
    { id: "photoCount", kind: "imageCount", role: "photo", min: 3, level: "required" },
    { id: "photosReal", kind: "confirm", level: "required" },
    {
      id: "profileTitleWords",
      kind: "bannedWords",
      field: "profileTitle",
      words: ["fast", "quick"],
      level: "recommended",
      when: { kind: "withProfile" },
    },
  ],
});

const values = (over: Partial<Publication> = {}): Publication =>
  ({
    confirmations: [],
    withProfile: true,
    profileTitle: "Fast print",
    images: [{ path: "a.png", role: "photo", width: null, height: null }],
    ...over,
  }) as unknown as Publication;

const facts = { files: [], models: [], successfulPrints: 0 };

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
});

function render(onToggle: (id: string) => void, over: Partial<Publication> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <Checklist
        platform={platform}
        values={values(over)}
        facts={facts}
        readOnly={false}
        onToggle={onToggle}
      />,
    ),
  );
  return host;
}

test("every check id has a label, and every label belongs to a check", () => {
  for (const [id, key] of Object.entries(CHECK_LABELS)) {
    const sentence = i18n.t(key);
    // i18next answers with the key itself when it is missing.
    expect(sentence, id).not.toBe(key);
    expect(sentence, id).not.toBe("");
  }
  expect(Object.keys(publishing.makerworld.checks).sort()).toEqual(
    Object.keys(CHECK_LABELS).sort(),
  );
});

test("a group's missing count is shown next to it", () => {
  const host = render(() => {});
  // Required: photoCount missing (1 of 3 photos), photosReal unticked.
  expect(host.textContent).toContain("0 of 2 done");
  expect(host.textContent).toContain("1 of 3");
});

test("a tick passes its id to the page", () => {
  const toggled: string[] = [];
  const host = render((id) => toggled.push(id));
  const tick = host.querySelector<HTMLInputElement>(`input[type="checkbox"]`);
  expect(tick).not.toBeNull();
  act(() => tick?.click());
  expect(toggled).toEqual(["photosReal"]);
});

test("a line with a field is a link to it, and pressing it doesn't change the address", () => {
  const host = render(() => {});
  // profileTitleWords has the field profileTitle: its line is a link to field-profileTitle.
  const link = host.querySelector<HTMLAnchorElement>('a[href="#field-profileTitle"]');
  expect(link).not.toBeNull();
  act(() => link?.click());
  // The jump keeps the current address (the default navigation is prevented).
  expect(window.location.hash).toBe("");
});

test("a banned word made fine passes its id, and its word shows", () => {
  const toggled: string[] = [];
  const host = render((id) => toggled.push(id));
  // The hit's word shows next to the line.
  expect(host.textContent).toContain("fast");
  const fine = [...host.querySelectorAll("button")].find((b) => b.textContent === "This is fine");
  expect(fine).toBeDefined();
  act(() => fine?.click());
  expect(toggled).toEqual(["profileTitleWords"]);
});
