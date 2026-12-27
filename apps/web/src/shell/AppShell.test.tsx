// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIntegrations } from "../lib/integrations.ts";
import { usePreferences } from "../lib/preferences.ts";
import "../i18n.ts";
import { Footer, useShown } from "./AppShell.tsx";
import { ALL_ITEMS } from "./nav.ts";

// Step 30: the footer credits the Open Filament Database only while its integration exists and
// is enabled (the nav already runs the integrations query; the footer adds no request).
// Step 8: the module items follow their switch, and Publishing (off by default) is hidden while
// the preferences load, so its item never flashes (no flash of the menu item while loading).

vi.mock("../lib/updates.ts", () => ({ useVersion: () => "6.8.0" }));
vi.mock("../lib/integrations.ts", () => ({ useIntegrations: vi.fn() }));
vi.mock("../lib/auth.ts", () => ({
  useCan: () => true,
  useMe: () => null,
  useMyRole: () => null,
  useSignOut: () => ({}),
}));
vi.mock("../lib/preferences.ts", () => ({ usePreferences: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
afterEach(() => {
  for (const root of roots) act(() => root.unmount());
  roots = [];
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function render() {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<Footer />));
  return host;
}

const linkOf = (host: HTMLElement) =>
  host.querySelector<HTMLAnchorElement>('a[href="https://openfilamentdatabase.org"]');

const withRows = (rows: unknown[]) =>
  vi.mocked(useIntegrations).mockReturnValue({ data: rows } as never);

describe("Footer", () => {
  it("credits the Open Filament Database with a link while its integration is on", () => {
    withRows([{ adapterId: "ofd", enabled: true }]);
    const host = render();
    const link = linkOf(host);
    expect(link).not.toBeNull();
    expect(link?.textContent).toBe("Open Filament Database");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(host.textContent).toContain("| Filament data from Open Filament Database");
  });

  it("shows no credit when the integration is switched off or missing", () => {
    withRows([{ adapterId: "ofd", enabled: false }]);
    expect(linkOf(render())).toBeNull();

    withRows([{ adapterId: "bambu", enabled: true }]);
    expect(linkOf(render())).toBeNull();
    expect(document.body.textContent).not.toContain("Filament data from");
  });
});

function ShownItems() {
  return (
    <div>
      {useShown(ALL_ITEMS).map((i) => (
        <span key={i.to}>{i.to}</span>
      ))}
    </div>
  );
}

function renderShown() {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ShownItems />));
  return host;
}

const withPrefs = (values: Record<string, boolean> | undefined) =>
  vi.mocked(usePreferences).mockReturnValue({ data: values && { values } } as never);

describe("the module items", () => {
  it("hide while loading, Accounting shown and Publishing hidden", () => {
    withPrefs(undefined);
    const host = renderShown();
    expect(host.textContent).toContain("/quotes");
    expect(host.textContent).not.toContain("/publishing");
  });

  it("follow the switch: off hides the item, on shows it", () => {
    withPrefs({ publishingEnabled: false });
    expect(renderShown().textContent).not.toContain("/publishing");

    withPrefs({ publishingEnabled: true });
    expect(renderShown().textContent).toContain("/publishing");

    withPrefs({ accountingEnabled: false });
    expect(renderShown().textContent).not.toContain("/quotes");
  });
});
