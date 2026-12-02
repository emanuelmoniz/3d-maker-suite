import type { PrinterStatus } from "@3d-maker-suite/core";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, test } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import { PrinterStatusCard } from "./PrinterStatusCard.tsx";

beforeAll(() => loadNamespace("printers"));

const render = (snapshot: Partial<PrinterStatus["snapshot"]>) =>
  renderToStaticMarkup(
    <PrinterStatusCard
      name="A1"
      status={{
        printerId: "p",
        integrationId: "i",
        snapshot: {
          printerExternalId: "x",
          at: "2026-12-02T10:00:00.000Z",
          state: "idle",
          slots: [],
          ...snapshot,
        },
      }}
    />,
  )
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

test("shows each unit's humidity, percent or level, and its temperature", () => {
  const text = render({
    units: [
      { id: 0, humidityPct: 39, temperature: 21.8 },
      { id: 1, humidityLevel: 4 },
      { id: 128, temperature: 30 },
    ],
  });
  expect(text).toContain("Unit 1 Humidity 39% Temperature 22°C");
  expect(text).toContain("Unit 2 Humidity 4 of 5 (5 is driest)");
  expect(text).toContain("Single-slot unit 1 Temperature 30°C");
});

test("shows no unit when none measures, or the printer is offline", () => {
  expect(render({})).not.toContain("Humidity");
  expect(render({ state: "offline", units: [{ id: 0, humidityPct: 39 }] })).not.toContain(
    "Humidity",
  );
});
