// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIntegrations } from "../lib/integrations.ts";
import "../i18n.ts";
import { Footer } from "./AppShell.tsx";

// Step 30: the footer credits the Open Filament Database only while its integration exists and
// is enabled (the nav already runs the integrations query; the footer adds no request).

vi.mock("../lib/updates.ts", () => ({ useVersion: () => "6.8.0" }));
vi.mock("../lib/integrations.ts", () => ({ useIntegrations: vi.fn() }));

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
