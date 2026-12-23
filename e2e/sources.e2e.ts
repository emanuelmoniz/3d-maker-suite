import { mkdtempSync } from "node:fs";
import { type AddressInfo, createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { hasHorizontalScroll, openSources } from "./helpers.ts";

/** A machine's card on a Sources or Consumers tab: its heading names it. */
const block = (page: Page, machine: string) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: machine, exact: true, level: 3 }) });

for (const width of [375, 1440])
  test(`sources: the hub's slicer between two machines, one slicer's filament presets (${width}px)`, async ({
    page,
    app,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.request.post("/api/auth/setup", {
      data: { displayName: "Ana Admin", email: "ana@example.com", password: "correct horse" },
    });
    await page.request.patch("/api/preferences", { data: { hubEnabled: true } });
    // Nothing connected yet: Sources still offers each slicer's zip, and the zip page comes back there.
    await page.goto("/catalog/settings/sources");
    await openSources(page);
    const zip = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "No connector? Upload a zip" }) })
      .getByRole("region", { name: "Bambu Studio", exact: true });
    await expect(zip).toContainText("on a computer that isn't connected");
    await zip.getByRole("link", { name: "Import from a slicer zip" }).click();
    await expect(page).toHaveURL(/\/import\/slicer-zip\?slicer=bambu-studio$/);
    await page.getByRole("link", { name: /back/i }).click();
    await expect(page).toHaveURL(/\/catalog\/settings\/sources$/);

    const me = await (await page.request.get("/api/auth/me")).json();
    /** A paired machine that reports these slicers, as its connector does. */
    const pair = async (name: string, slicers: string[]) => {
      const { code } = await (
        await page.request.post("/api/hub/pairing-codes", { data: { userId: me.user.id } })
      ).json();
      const { token } = await app.api<{ token: string }>("POST", "/api/hub/pair", { code, name });
      const report = (ids: string[]) =>
        fetch(`${app.url}/api/hub/device/slicers`, {
          method: "PUT",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify(ids.map((id) => ({ id, version: "1", path: `C:/${id}.exe` }))),
        });
      expect((await report(slicers)).status).toBe(204);
      return report;
    };
    const ws1 = await pair("WS-1", ["bambu-studio", "orca-slicer"]);
    await pair("WS-2", ["bambu-studio"]);
    const devices = await (await page.request.get("/api/hub/devices")).json();
    const idOf = (name: string) =>
      (devices.items ?? devices).find((d: { name: string }) => d.name === name).id as string;
    /** A machine page switch, as its Slicers section sends it. */
    const set = async (name: string, library: string, data: object) =>
      expect(
        (
          await page.request.patch(`/api/hub/devices/${idOf(name)}/slicers/${library}`, { data })
        ).status(),
      ).toBe(204);
    // Server's slicer (ADR-0022): an install on a machine; the first one, until one is picked in
    // Integrations. It is the catalog source.
    const worker = async (name: string) =>
      (
        await page.request.post("/api/integrations", {
          data: {
            adapterId: "bambu-studio-worker",
            config: { deviceId: idOf(name), source: "installed" },
          },
        })
      ).json();
    await worker("WS-1");
    await worker("WS-2");
    await page.goto("/catalog/settings/sources");
    await openSources(page);
    const share1 = block(page, "WS-1");
    const share2 = block(page, "WS-2");
    const hubSlicer = (b: typeof share1) => b.getByText("Server's slicer", { exact: true });
    await expect(hubSlicer(share1)).toBeVisible();
    // Every machine with the slicer is listed for its user presets; only the hub's slicer shares
    // the catalog.
    await expect(share2).toBeVisible();
    await expect(hubSlicer(share2)).toHaveCount(0);
    // Picked in Integrations: Make default install, in the other install's menu, asks first.
    await page.goto("/integrations");
    const card = page.getByRole("region", { name: "Bambu Studio" });
    // Cards start folded.
    await card.getByRole("button", { name: /^Bambu Studio/ }).click();
    await card.getByLabel("More actions for Bambu Studio (WS-2)").click();
    await page.getByRole("button", { name: "Make default install" }).click();
    const dialog = page.getByRole("dialog").filter({ hasText: "default Bambu Studio install" });
    const picked = page.waitForResponse((r) =>
      r.url().endsWith("/api/integrations/slicers/bambu-studio"),
    );
    await dialog.getByRole("button", { name: "Make default install" }).click();
    expect((await picked).status()).toBe(204);
    await page.goto("/catalog/settings/sources");
    await openSources(page);
    await expect(hubSlicer(share2)).toBeVisible();
    await expect(hubSlicer(share1)).toHaveCount(0);
    // Its heading says where it is changed.
    await expect(share2.getByRole("link", { name: "Change in Integrations" })).toHaveAttribute(
      "href",
      "/settings/integrations#bambu-studio",
    );

    // Consumers: every machine with the slicer, its System and User presets lines on one card.
    // Server's slicer receives user presets only: its own folder is the catalog.
    await page.goto("/catalog/settings/consumers");
    await openSources(page);
    const receive2 = block(page, "WS-2");
    await expect(receive2.getByText("Server's slicer", { exact: true })).toBeVisible();
    await expect(receive2.getByRole("switch", { name: /Receive the system presets/ })).toHaveCount(
      0,
    );
    await expect(
      receive2.getByRole("switch", { name: "Receive user presets in Bambu Studio on WS-2" }),
    ).toBeVisible();
    const catalogLine =
      "Receive the system presets, brands and printer models in Bambu Studio on WS-1";
    const receive1 = block(page, "WS-1");
    const system = receive1.getByRole("switch", { name: catalogLine });
    await expect(system).not.toBeChecked();
    await expect(receive1.getByText("Offline", { exact: true })).toBeVisible();
    await system.dispatchEvent("click");
    await expect(system).toBeChecked();
    const sources = await (await page.request.get("/api/catalog/sources")).json();
    expect(
      sources
        .find((l: { library: string }) => l.library === "bambu-studio")
        .machines.find((m: { name: string }) => m.name === "WS-1"),
    ).toMatchObject({ receive: true });
    await expect(
      receive1.getByRole("switch", { name: "Receive user presets in Bambu Studio on WS-1" }),
    ).not.toBeChecked();
    await page.reload();
    await openSources(page);
    await expect(system).toBeChecked();
    await system.dispatchEvent("click");
    await expect(system).not.toBeChecked();

    // WS-1 shares Bambu Studio's filament presets and nothing else: a kind on turns Share on.
    // OrcaSlicer is listed too, every kind off.
    await page.goto("/catalog/settings/sources");
    await openSources(page);
    const shares = block(page, "WS-1");
    const kindLine = (kind: string, slicer = "Bambu Studio") =>
      shares.getByRole("switch", { name: `Share ${kind} from ${slicer} on WS-1` });
    for (const kind of ["Printer presets", "Process presets", "Filament presets"])
      await expect(kindLine(kind)).not.toBeChecked();
    // On the switch itself: a forced click at phone width can land on the bottom bar.
    await kindLine("Filament presets").dispatchEvent("click");
    await expect(kindLine("Filament presets")).toBeChecked();
    await expect(kindLine("Printer presets")).not.toBeChecked();
    await expect(kindLine("Filament presets", "OrcaSlicer")).not.toBeChecked();
    const [device] = (await (await page.request.get("/api/presets/devices")).json()).filter(
      (d: { name: string }) => d.name === "WS-1",
    );
    expect(device.libraries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          library: "bambu-studio",
          send: true,
          shareKinds: ["filament"],
        }),
      ]),
    );

    // A slicer WS-1 no longer reports keeps its lines and values, which can't change.
    await set("WS-1", "orca-slicer", { user: { receive: true } });
    await ws1(["bambu-studio"]);
    await page.goto("/catalog/settings/consumers");
    await openSources(page);
    const receives = block(page, "WS-1");
    await expect(
      receives.getByText("OrcaSlicer is no longer found on this machine."),
    ).toBeVisible();
    const filament = receives.getByRole("switch", {
      name: "Receive user presets in OrcaSlicer on WS-1",
    });
    await expect(filament).toBeChecked();
    await expect(filament).toBeDisabled();

    // This server's own install receives user presets too (5.5.0 Step 11i). Its own folder: never
    // this computer's real slicer.
    const { id: local } = await (
      await page.request.post("/api/integrations", { data: { adapterId: "bambu-studio" } })
    ).json();
    await page.request.patch(`/api/integrations/${local}`, {
      data: { slicerConfigDir: mkdtempSync(join(tmpdir(), "e2e-receive-")) },
    });
    await page.reload();
    await openSources(page);
    const server = page.locator("#receive-server");
    const userLine = server.getByRole("switch", {
      name: "Receive user presets in Bambu Studio on This server",
    });
    await expect(userLine).not.toBeChecked();
    await userLine.dispatchEvent("click");
    await expect(userLine).toBeChecked();
    expect(
      (await (await page.request.get(`/api/integrations/${local}`)).json()).presetReceive,
    ).toBe(true);
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

// A stub of the database's public files (Step 22d): the e2e servers never call the real API.
const OFD_ALL = {
  version: "9999.01.01",
  license: "MIT",
  brands: [
    { id: "b1", name: "TestFil A", slug: "testfil-a" },
    { id: "b2", name: "TestFil B", slug: "testfil-b" },
  ],
  materials: [{ id: "m1", slug: "pla" }],
  filaments: [
    {
      id: "f1",
      name: "Standard PLA",
      slug: "standard-pla",
      material: "pla",
      material_id: "m1",
      brand_id: "b1",
    },
    {
      id: "f2",
      name: "Standard PLA",
      slug: "standard-pla",
      material: "pla",
      material_id: "m1",
      brand_id: "b2",
    },
  ],
  variants: [
    { id: "v1", name: "Ruby", slug: "ruby", filament_id: "f1", color_hex: "#aa0000" },
    { id: "v2", name: "Sapphire", slug: "sapphire", filament_id: "f2", color_hex: "#0000aa" },
  ],
  sizes: [
    {
      variant_id: "v1",
      filament_weight: 1000,
      spool_refill: false,
      gtin: null,
      article_number: null,
    },
  ],
};

/** A stub of the database's public files: the index's version, and the catalog gzipped. */
async function ofdStub() {
  const server = createServer((req, res) => {
    if (req.url === "/api/v1/index.json") {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ version: OFD_ALL.version }));
    } else if (req.url === "/json/all.json.gz") {
      res.setHeader("content-type", "application/gzip");
      res.end(gzipSync(Buffer.from(JSON.stringify(OFD_ALL))));
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    host: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("sources: the Open Filament Database card (390px)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/");
  await page.request.post("/api/auth/setup", {
    data: { displayName: "Ana Admin", email: "ana@example.com", password: "correct horse" },
  });
  const stub = await ofdStub();
  try {
    const { id } = await (
      await page.request.post("/api/integrations", {
        data: { adapterId: "ofd", config: { host: stub.host } },
      })
    ).json();
    const [status] = await (await page.request.get("/api/catalog/filament-databases")).json();
    expect(status.integrationId).toBe(id);
    await page.goto("/catalog/settings/sources");
    await openSources(page);
    const card = page.getByRole("listitem").filter({
      has: page.getByRole("heading", { name: "Open Filament Database", exact: true, level: 3 }),
    });
    // The copy the app has: the one shipped with the app.
    await expect(card).toContainText(`Version ${status.version}, shipped with the app`);
    // Check for a newer version: the stub is newer, so the copy is downloaded and the card says so.
    await card.getByRole("button", { name: "Check for a newer version" }).click();
    await expect(card).toContainText("Updated to version 9999.01.01");
    expect(await hasHorizontalScroll(page)).toBe(false);
    // Choose brands: the source has no printer brands, so the filament list is alone.
    await card.getByRole("button", { name: "Choose brands" }).click();
    await expect(card.getByRole("group", { name: "Printer brands", exact: true })).toHaveCount(0);
    await expect(card.getByRole("group", { name: "Filament brands", exact: true })).toContainText(
      "TestFil A",
    );
    await card.getByLabel("TestFil A").check();
    await card.getByRole("button", { name: "Import 1 brand" }).click();
    // The picked brand's color is in the Catalog now.
    await page.goto("/catalog/filament");
    await expect(page.getByText("TestFil A").first()).toBeVisible();
    await expect(page.getByText("Ruby").first()).toBeVisible();
  } finally {
    await stub.close();
  }
});
