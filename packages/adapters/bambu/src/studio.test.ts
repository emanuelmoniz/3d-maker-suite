import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bambuStudioLibrary, studioDefaultDirs } from "./studio.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "studio-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const put = (rel: string, json: unknown) => {
  const file = join(dir, rel);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, typeof json === "string" ? json : JSON.stringify(json));
};
const sys = "system/BBL/filament";

describe("bambu studio library", () => {
  beforeEach(() => {
    put(`${sys}/fdm_filament_common.json`, {
      name: "fdm_filament_common",
      filament_type: ["PLA"],
      filament_vendor: ["Generic"],
      filament_diameter: ["1.75"],
      filament_density: ["0"],
    });
    put(`${sys}/fdm_filament_pla.json`, {
      name: "fdm_filament_pla",
      inherits: "fdm_filament_common",
      filament_density: ["1.24"],
      filament_cost: ["20"],
      nozzle_temperature: ["220"],
      hot_plate_temp: ["55"],
    });
    put(`${sys}/Acme PLA @base.json`, {
      name: "Acme PLA @base",
      inherits: "fdm_filament_pla",
      instantiation: "false",
      filament_vendor: ["Acme"],
    });
    for (const printer of ["A1", "X1C"])
      put(`${sys}/Acme PLA @BBL ${printer}.json`, {
        name: `Acme PLA @BBL ${printer}`,
        inherits: "Acme PLA @base",
        instantiation: "true",
      });
    put("user/123/filament/base/My PETG.json", {
      name: "My PETG",
      inherits: "Acme PLA @BBL A1",
      filament_type: ["PETG"],
      default_filament_colour: ["#FF8800FF"],
      filament_cost: ["25.5"],
    });
    put("user/default/filament/My PETG.json", { name: "My PETG", filament_type: ["ABS"] });
    put("user/123/filament/broken.json", "{ nope");
    put("user/123/filament/My PETG.info", "sync_info = update");
  });

  const read = (includeSystem: boolean) => bambuStudioLibrary().read(dir, { includeSystem });

  it("resolves user presets through the inherits chain", async () => {
    const items = await read(false);
    expect(items).toEqual([
      {
        presetId: "user/My PETG",
        scope: "user",
        brand: "Acme",
        material: "PETG",
        name: "My PETG",
        diameterMm: 1.75,
        densityGcm3: 1.24,
        nozzleTempC: 220,
        bedTempC: 55,
      },
    ]);
  });

  it("lists system presets once per filament when asked", async () => {
    const items = await read(true);
    const system = items.filter((i) => i.scope === "system");
    expect(system.map((i) => [i.presetId, i.brand, i.material])).toEqual([
      ["system/Acme PLA", "Acme", "PLA"],
    ]);
    expect(items).toHaveLength(2);
  });

  it("reads the filament id a printer reports, a user preset's own or its parent's (6.5.0 Step 12f)", async () => {
    // As Studio's `Generic PLA @base` (GFL99) and a user preset of the user's that inherits it.
    put(`${sys}/Acme PLA @base.json`, {
      name: "Acme PLA @base",
      inherits: "fdm_filament_pla",
      instantiation: "false",
      filament_vendor: ["Acme"],
      filament_id: "GFL99",
    });
    put("user/123/filament/base/Mine.json", { name: "Mine", inherits: "Acme PLA @BBL A1" });
    put("user/123/filament/base/Own id.json", {
      name: "Own id",
      inherits: "Acme PLA @BBL A1",
      filament_id: "P1a2b3c",
    });
    const codes = (await read(true)).map((i) => [i.presetId, i.presetCode]);
    expect(codes).toEqual(
      expect.arrayContaining([
        ["system/Acme PLA", "GFL99"],
        ["user/Mine", "GFL99"],
        ["user/Own id", "P1a2b3c"],
      ]),
    );
    // None in the chain: none.
    put(`${sys}/Acme PLA @base.json`, {
      name: "Acme PLA @base",
      inherits: "fdm_filament_pla",
      instantiation: "false",
    });
    expect((await read(false)).find((i) => i.presetId === "user/Mine")).not.toHaveProperty(
      "presetCode",
    );
  });

  it("knows where each OS keeps its config", () => {
    expect(studioDefaultDirs("win32", { APPDATA: "C:A" }, "/h")[0]).toMatch(/BambuStudio$/);
    expect(studioDefaultDirs("darwin", {}, "/h")).toEqual([
      join("/h", "Library", "Application Support", "BambuStudio"),
    ]);
    expect(studioDefaultDirs("linux", {}, "/h")).toHaveLength(2);
  });
});

describe("bambu studio catalog", () => {
  beforeEach(() => {
    put("system/BBL.json", {
      name: "Bambulab",
      machine_model_list: [
        { name: "Bambu Lab A1", sub_path: "machine/Bambu Lab A1.json" },
        { name: "Bambu Lab P1S" },
      ],
    });
    put("system/BBL/Bambu Lab A1_cover.png", "png");
    put("system/BBL/machine/fdm_machine_common.json", {
      name: "fdm_machine_common",
      type: "machine",
      nozzle_diameter: ["0.4"],
    });
    put("system/BBL/machine/Bambu Lab A1.json", { name: "Bambu Lab A1", type: "machine_model" });
    for (const n of ["0.2", "0.4"])
      put(`system/BBL/machine/Bambu Lab A1 ${n} nozzle.json`, {
        name: `Bambu Lab A1 ${n} nozzle`,
        type: "machine",
        inherits: "fdm_machine_common",
        instantiation: "true",
        printer_model: "Bambu Lab A1",
        nozzle_diameter: [n],
      });
    put("system/BBL/machine/Bambu Lab A1 0.4 nozzle template machine_end_gcode.json", {
      name: "tpl",
      type: "machine",
      instantiation: "false",
    });
    put("user/123/machine/My A1.json", { name: "My A1", inherits: "Bambu Lab A1 0.4 nozzle" });
    put("user/123/machine/Mystery.json", {
      name: "Mystery",
      printer_model: "Nope",
      nozzle_diameter: ["0.4"],
    });
  });

  it("reads models with thumbnails and the pickable machine presets", async () => {
    const { models, machines } = (await bambuStudioLibrary().readCatalog?.(dir)) ?? {
      models: [],
      machines: [],
    };
    expect(models).toEqual([
      {
        brand: "Bambu Lab",
        model: "Bambu Lab A1",
        image: join(dir, "system/BBL/Bambu Lab A1_cover.png"),
      },
      { brand: "Bambu Lab", model: "Bambu Lab P1S", image: null },
    ]);
    expect(machines.map((m) => [m.presetId, m.model, m.nozzleDiameterMm])).toEqual([
      ["user/My A1", "Bambu Lab A1", 0.4], // inherits model and nozzle from its system parent
      ["user/Mystery", "Nope", 0.4], // no brand known: it waits for a person
      ["system/Bambu Lab A1 0.2 nozzle", "Bambu Lab A1", 0.2],
      ["system/Bambu Lab A1 0.4 nozzle", "Bambu Lab A1", 0.4],
    ]);
  });

  it("reads process presets with layer height and every compatible machine", async () => {
    put("system/BBL/process/fdm_process_0.20.json", {
      name: "fdm_process_0.20",
      layer_height: "0.2",
    });
    put("system/BBL/process/0.20mm Standard @BBL A1.json", {
      name: "0.20mm Standard @BBL A1",
      type: "process",
      inherits: "fdm_process_0.20",
      instantiation: "true",
      compatible_printers: [
        "Unknown printer",
        "Bambu Lab A1 0.4 nozzle",
        "My A1",
        "Bambu Lab A1 0.2 nozzle",
      ],
    });
    put("user/123/process/My strong.json", {
      name: "My strong",
      inherits: "0.20mm Standard @BBL A1",
      sparse_infill_density: ["40%"],
    });
    put("user/123/process/Loose.json", { name: "Loose", layer_height: ["0.28"] });
    const { processes } = (await bambuStudioLibrary().readCatalog?.(dir)) ?? { processes: [] };
    expect(processes).toEqual([
      expect.objectContaining({ presetId: "user/Loose", model: null, layerHeightMm: 0.28 }),
      {
        presetId: "user/My strong",
        scope: "user",
        name: "My strong",
        brand: "Bambu Lab",
        model: "Bambu Lab A1",
        nozzleDiameterMm: 0.4,
        layerHeightMm: 0.2,
        // Inherited from its parent.
        machines: [
          "system/Bambu Lab A1 0.4 nozzle",
          "user/My A1",
          "system/Bambu Lab A1 0.2 nozzle",
        ],
      },
      expect.objectContaining({ presetId: "system/0.20mm Standard @BBL A1", scope: "system" }),
    ]);
  });

  it("reads a machine's default print profile, as a process preset it has", async () => {
    put("system/BBL/machine/Bambu Lab A1 0.4 nozzle.json", {
      name: "Bambu Lab A1 0.4 nozzle",
      type: "machine",
      inherits: "fdm_machine_common",
      instantiation: "true",
      printer_model: "Bambu Lab A1",
      nozzle_diameter: ["0.4"],
      default_print_profile: "0.20mm Standard @BBL A1",
    });
    put("system/BBL/process/0.20mm Standard @BBL A1.json", {
      name: "0.20mm Standard @BBL A1",
      type: "process",
      instantiation: "true",
    });
    put("user/123/machine/Other.json", {
      name: "Other",
      inherits: "Bambu Lab A1 0.4 nozzle",
      default_print_profile: "Not here",
    });
    const { machines } = (await bambuStudioLibrary().readCatalog?.(dir)) ?? { machines: [] };
    const defaults = Object.fromEntries(machines.map((m) => [m.presetId, m.defaultProcessPreset]));
    expect(defaults).toMatchObject({
      "system/Bambu Lab A1 0.4 nozzle": "system/0.20mm Standard @BBL A1",
      "user/My A1": "system/0.20mm Standard @BBL A1", // inherited
      "user/Other": null, // names a process the slicer doesn't have
      "system/Bambu Lab A1 0.2 nozzle": null,
    });
  });
});
