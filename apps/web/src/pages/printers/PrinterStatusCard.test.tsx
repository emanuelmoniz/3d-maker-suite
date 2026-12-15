import type { PrinterStatus } from "@3d-maker-suite/core";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, test } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import { PrinterStatusCard } from "./PrinterStatusCard.tsx";

beforeAll(() => loadNamespace("printers"));

// The unit's accessory is a link: a router to render it in.
const router = createRouter({
  routeTree: createRootRoute(),
  history: createMemoryHistory(),
});

const render = (
  snapshot: Partial<PrinterStatus["snapshot"]>,
  accessories: Map<string, { id: string; name: string }> = new Map(),
  html = false,
  extra: Partial<PrinterStatus> = {},
  spools: Map<string, { name: string; remainingGrams: number }> = new Map(),
) => {
  const out = renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <PrinterStatusCard
        name="A1"
        accessories={accessories}
        spools={spools}
        status={{
          printerId: "p",
          integrationId: "i",
          ...extra,
          snapshot: {
            printerExternalId: "x",
            at: "2026-12-02T10:00:00.000Z",
            state: "idle",
            slots: [],
            ...snapshot,
          },
        }}
      />
    </RouterContextProvider>,
  );
  return html ? out : out.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
};

test("shows each unit's humidity, percent or level, and its temperature", () => {
  const text = render({
    units: [
      { id: 0, humidityPct: 39, temperature: 21.8 },
      { id: 1, humidityLevel: 4 },
      { id: 128, temperature: 30 },
    ],
  });
  expect(text).toContain("Unit 1 Idle Humidity 39% Temperature 22°C");
  expect(text).toContain("Unit 2 Idle Humidity 4 of 5 (5 is driest)");
  expect(text).toContain("Single-slot unit 1 Idle Temperature 30°C");
});

test("shows no unit when none measures, or the printer is offline", () => {
  expect(render({})).not.toContain("Humidity");
  expect(render({ state: "offline", units: [{ id: 0, humidityPct: 39 }] })).not.toContain(
    "Humidity",
  );
});

// 6.5.0 Step 12.
test("a unit that dries shows its time left, and the target in front of it", () => {
  expect(render({ units: [{ id: 0, humidityPct: 39, drying: { remainingMin: 200 } }] })).toContain(
    "Drying 3h 20m left",
  );
  expect(
    render({ units: [{ id: 0, drying: { remainingMin: 200, targetTemperature: 55 } }] }),
  ).toContain("Drying 55°C · 3h 20m left");
  expect(render({ units: [{ id: 0, humidityPct: 39 }] })).not.toContain("Drying");
});

// 6.6.0 Step 2: the unit's status on its heading, like the printer's state.
test("each unit shows Idle, In use while it feeds a print, or Drying while it dries", () => {
  expect(render({ units: [{ id: 0, humidityPct: 39 }] })).toContain("Unit 1 Idle");
  expect(
    render({
      state: "printing",
      slots: [{ slot: 0, unit: 0, material: "PLA", active: true }],
      units: [{ id: 0, humidityPct: 39 }],
    }),
  ).toContain("Unit 1 In use");
  expect(
    render({
      state: "printing",
      slots: [{ slot: 0, unit: 0, material: "PLA", active: true }],
      units: [{ id: 0, drying: { remainingMin: 200 } }],
    }),
  ).toContain("Unit 1 Drying");
});

// 6.4.0 Step 15: each unit is a section of its own, named after its accessory, with its spools;
// the spool outside any unit stays with the printer.
test("each unit has its own section with its spools, named and linked as its accessory", () => {
  const snapshot = {
    slots: [
      { slot: 0, unit: 0, material: "PLA" },
      { slot: 4, unit: 1, material: "PETG" },
      { slot: 254, material: "TPU" },
    ],
    units: [{ id: 0, humidityPct: 39 }],
    modules: [
      { type: "AMS", name: "AMS 2 Pro", serial: "SN-A", unit: 0 },
      { type: "AMS", name: "AMS Lite", serial: "SN-B", unit: 1 },
    ],
  };
  const known = new Map([["sn-a", { id: "acc-1", name: "02-AMS Pro 2" }]]);
  const html = render(snapshot, known, true);
  expect(html).toContain('href="/printers/accessories/acc-1"');
  const text = render(snapshot, known);
  expect(text).toMatch(/A1 .*TPU .*02-AMS Pro 2 Idle Humidity 39% PLA AMS Lite Idle PETG/);
});

test("a slot's matched spool shows by name, linked, with what is left; an unmatched one as before", () => {
  const snapshot: Partial<PrinterStatus["snapshot"]> = {
    slots: [
      { slot: 0, unit: 0, material: "PLA" },
      { slot: 1, unit: 0, material: "PETG" },
    ],
  };
  const extra = { loaded: [{ slot: 0, spoolId: "s-1", by: "printer" as const }] };
  const spools = new Map([
    ["s-1", { name: "031-Bambu Lab PLA Matte Nardo Gray", remainingGrams: 493 }],
  ]);
  expect(render(snapshot, new Map(), true, extra, spools)).toContain('href="/filament/spools/s-1"');
  const text = render(snapshot, new Map(), false, extra, spools);
  expect(text).toContain("031-Bambu Lab PLA Matte Nardo Gray 493 g left");
  expect(text).toContain("PETG");
});
