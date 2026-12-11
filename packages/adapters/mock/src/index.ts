import {
  type ExternalPrint,
  type ExternalPrinter,
  type IntegrationAdapter,
  IntegrationError,
  type IntegrationErrorCode,
  type LibrarySpool,
  type OpenJob,
  type PrinterSnapshot,
  type SliceRequest,
  type SliceResult,
} from "@3d-maker-suite/core";
import { z } from "zod";

// A fake vendor for tests and for clicking through the UI (APP_MOCK_INTEGRATION=1).
// `state` is plain data: change it between syncs to simulate the vendor.

export type MockState = {
  printers: ExternalPrinter[];
  prints: ExternalPrint[];
  spools?: LibrarySpool[];
  /** What the printers are doing now; unset = `liveStatus`, a print that loops with the clock. */
  status?: PrinterSnapshot[];
  /**
   * Set it (`new Set()`) and the fake printer pushes like Bambu LAN: its status has `onChange`, and
   * `pushChange(state)` calls what listens, as a printer that reports a change does.
   */
  push?: Set<() => void>;
  /** The jobs the caller said it still follows, on the last status read. */
  open?: OpenJob[];
  /** The fake printer was asked to report everything again (`readNow`). */
  onRead?: () => void;
  /** Every call throws this code. */
  fail?: IntegrationErrorCode;
  /** The fake slicer fails with this text. */
  sliceError?: string;
  /** Every slice request, for tests. */
  sliced?: SliceRequest[];
};

/**
 * The fake slicer's numbers: plate N takes N hours; each slot gets 10 g, +5 g with a filament
 * preset picked, +50% with a process preset picked. Plain enough to assert on in tests.
 */
export function fakeSlice(req: SliceRequest): SliceResult {
  const factor = req.process ? 1.5 : 1;
  const slots = Math.max(1, req.filaments?.length ?? 0);
  const filaments = Array.from({ length: slots }, (_, i) => ({
    slot: i + 1,
    grams: (req.filaments?.[i] ? 15 : 10) * factor,
    material: "PLA",
  }));
  return {
    printTimeSeconds: 3600 * req.plate * factor,
    weightGrams: filaments.reduce((g, f) => g + f.grams, 0),
    filaments,
  };
}

export const LIVE_CYCLE_SEC = 600;
const LIVE_GRAMS = 12;
const LIVE_LAYERS = 50;

/**
 * The fake printer's status at `now`, the same print every `cycleSec` (ten minutes): idle for the
 * first tenth, heating for the next, printing for seven, then finished for the last. It takes 12 g
 * from slot 0, the filament of the fake history's prints.
 */
export function liveStatus(now = Date.now(), cycleSec = LIVE_CYCLE_SEC): PrinterSnapshot {
  const t = Math.floor(now / 1000) % cycleSec;
  const cycle = Math.floor(now / 1000) - t;
  const [heat, print, end] = [0.1, 0.2, 0.9].map((f) => Math.round(cycleSec * f)) as [
    number,
    number,
    number,
  ];
  const done = Math.min(1, Math.max(0, (t - print) / (end - print)));
  const printing = t >= print && t < end;
  const snap = (
    state: PrinterSnapshot["state"],
    job?: PrinterSnapshot["job"],
  ): PrinterSnapshot => ({
    printerExternalId: "mock-1",
    at: new Date(now).toISOString(),
    state,
    job,
    temperatures: {
      nozzle: t < heat ? 25 : printing ? 220 : 120,
      nozzleTarget: printing || (t >= heat && t < print) ? 220 : 0,
      bed: t < heat ? 25 : 60,
      bedTarget: t >= heat && t < end ? 60 : 0,
    },
    slots: [
      {
        slot: 0,
        material: "PLA",
        colorHex: "#ff8800",
        active: printing,
        unit: 0,
        ...(t >= heat && { gramsUsed: Math.round(LIVE_GRAMS * done * 100) / 100 }),
      },
    ],
    units: [
      { id: 0, humidityPct: 32, temperature: 24 },
      // A second unit that dries, with nothing in it.
      {
        id: 1,
        humidityPct: 12,
        temperature: 52,
        drying: { remainingMin: 200, targetTemperature: 55 },
      },
    ],
  });
  if (t < heat) return snap("idle");
  const job = {
    id: `live-${cycle}`,
    file: "mock-live.gcode",
    title: "Mock live print",
    startedAt: new Date((cycle + heat) * 1000).toISOString(),
    elapsedSec: Math.min(t, end) - heat,
    progress: Math.round(done * 100),
    etaSec: Math.max(0, end - t),
    layer: Math.floor(done * LIVE_LAYERS),
    totalLayers: LIVE_LAYERS,
  };
  return snap(t < print ? "preparing" : printing ? "printing" : "finished", job);
}

/**
 * The live loop as a source reads it: a print's end that fell between two reads is returned first,
 * as `PrinterStatusSource` asks.
 */
export function liveSource(cycleSec: number) {
  let last: string | undefined;
  let ended: string | undefined;
  return (now = Date.now()) => {
    let s = liveStatus(now, cycleSec);
    if (last && last !== s.job?.id && ended !== last) {
      const start = Number(last.slice("live-".length));
      s = liveStatus((start + cycleSec * 0.95) * 1000, cycleSec);
    }
    last = s.job?.id ?? last;
    if (s.state === "finished") ended = s.job?.id;
    return s;
  };
}

export const PAGE_SIZE = 2;

/** The fake printer reports a change (`state.push`). */
export function pushChange(state: MockState) {
  for (const l of state.push ?? []) l();
}

export function fixture(): MockState {
  const print = (n: number, outcome: ExternalPrint["outcome"] = "success"): ExternalPrint => ({
    externalId: `job-${n}`,
    printerExternalId: "mock-1",
    title: `Mock print ${n}`,
    startedAt: new Date(Date.UTC(2026, 0, n, 10)).toISOString(),
    durationSec: 3600 * n,
    outcome,
    ...(outcome === "success" ? {} : { failureReason: "Spaghetti" }),
    filaments: [{ slot: 0, material: "PLA", colorHex: "#ff8800", grams: 10 * n }],
  });
  return {
    printers: [
      {
        externalId: "mock-1",
        name: "Mock printer",
        brand: "Mock",
        model: "M1",
        serial: "MOCK0001",
      },
    ],
    prints: [print(1), print(2, "failed"), print(3)],
  };
}

export function mockAdapter(state: MockState = fixture()): IntegrationAdapter {
  return {
    id: "mock",
    kind: "cloud",
    capabilities: ["printers", "prints", "spools", "slice", "printerStatus"],
    readsNow: true,
    configSchema: z.object({
      label: z.string().optional(),
      // The live print's loop; short in e2e, so a print ends while the test waits.
      liveCycleSec: z.number().int().min(20).max(3600).optional(),
      // The live printer reports an AMS Lite with this serial (6.4.0 Step 13); unset, none.
      moduleSerial: z.string().min(1).optional(),
      // The trays the live printer physically reads (6.5.0 Step 12d); unset, the job's one slot.
      // e2e swaps a spool by editing them.
      trays: z
        .array(
          z.object({
            slot: z.number().int().min(0),
            material: z.string().min(1),
            colorHex: z.string().regex(/^#[0-9a-f]{6}$/i),
            // The filament preset set for the tray (6.5.0 Step 12f).
            presetCode: z.string().min(1).optional(),
          }),
        )
        .optional(),
    }),
    // No real program runs; the integration still needs a `slicerPath` that exists (any file).
    slicer: {
      slice: async (_program, _configDir, req) => {
        state.sliced = [...(state.sliced ?? []), req];
        if (state.sliceError) throw new IntegrationError("slice_failed", state.sliceError);
        return fakeSlice(req);
      },
    },
    secretsSchema: z.object({ token: z.string().min(1) }),
    create: ({ config, secrets }) => {
      const { label, liveCycleSec, moduleSerial, trays } = config as {
        label?: string;
        liveCycleSec?: number;
        moduleSerial?: string;
        trays?: { slot: number; material: string; colorHex: string; presetCode?: string }[];
      };
      const source = liveSource(liveCycleSec ?? LIVE_CYCLE_SEC);
      const live = (): PrinterSnapshot => {
        const s = source();
        if (!trays) return s;
        return {
          ...s,
          physicalSlots: true,
          slots: trays.map((t) => ({
            ...t,
            unit: 0,
            ...(s.slots[0]?.slot === t.slot && s.slots[0]),
            material: t.material,
            colorHex: t.colorHex.toLowerCase(),
          })),
        };
      };
      const modules = moduleSerial
        ? [
            {
              type: "AMS",
              name: "AMS Lite",
              serial: moduleSerial,
              firmware: "00.00.08.15",
              unit: 0,
            },
          ]
        : undefined;
      const check = async () => {
        if (state.fail) throw new IntegrationError(state.fail);
        const token = await secrets.get("token");
        // "wrong": a key the printer refuses (a test before saving, e2e).
        if (!token || token === "wrong") throw new IntegrationError("auth_required");
      };
      return {
        // Named after the token, so two mock accounts tell apart.
        profile: async () => {
          await check();
          return { email: `${await secrets.get("token")}@example.com`, name: label };
        },
        test: async () => {
          try {
            await check();
            return { ok: true };
          } catch (e) {
            return { ok: false, code: (e as IntegrationError).code };
          }
        },
        printers: {
          listPrinters: async () => {
            await check();
            return state.printers;
          },
        },
        printHistory: {
          listPrints: async ({ since, until, cursor }) => {
            await check();
            const all = state.prints.filter(
              (p) => (!since || p.startedAt >= since) && (!until || p.startedAt <= until),
            );
            const start = Number(cursor ?? 0);
            const end = start + PAGE_SIZE;
            return {
              items: all.slice(start, end),
              nextCursor: end < all.length ? String(end) : undefined,
            };
          },
        },
        status: {
          readStatus: async (open) => {
            await check();
            state.open = open;
            return state.status ?? [{ ...live(), ...(modules && { modules }) }];
          },
          readNow: async () => {
            await check();
            state.onRead?.();
          },
          ...(state.push && {
            onChange: (listener: () => void) => {
              state.push?.add(listener);
              return () => void state.push?.delete(listener);
            },
          }),
        },
        spools: {
          listSpools: async () => {
            await check();
            return state.spools ?? [];
          },
        },
      };
    },
  };
}

/**
 * The mock account with an interactive sign-in (e2e, 6.1.0 Step 10c): password "pw", then the
 * emailed code "123456". The token is named after the email, and so is the profile, so the same
 * account twice is told apart.
 */
export function mockLoginAdapter(state: MockState = fixture()): IntegrationAdapter {
  return {
    ...mockAdapter(state),
    id: "mock-login",
    secretsSchema: z.object({ token: z.string().min(1).optional() }),
    login: async (_ctx, input) => {
      if ("password" in input) {
        if (input.password !== "pw") throw new IntegrationError("login_failed");
        return { challenge: "email_code", state: input.email };
      }
      if (input.code !== "123456") throw new IntegrationError("code_invalid");
      return { secrets: { token: `token-for-${input.state}` } };
    },
  };
}

/**
 * The fake printer as a printer on the network (`host`), for a hub that reaches it through a
 * connector (ADR-0015, LAN reach): the same state, printers, history and live status, no spools.
 */
export function mockHostAdapter(state: MockState = fixture()): IntegrationAdapter {
  const base = mockAdapter(state);
  return {
    id: "mock-host",
    kind: "host",
    capabilities: ["printers", "prints", "printerStatus"],
    readsNow: true,
    configSchema: z.object({
      host: z.string().min(1),
      liveCycleSec: z.number().int().min(20).max(3600).optional(),
    }),
    secretsSchema: base.secretsSchema,
    create: (ctx) => {
      // biome-ignore lint/style/noNonNullAssertion: the mock always has one
      const { test, printers, printHistory, status } = base.create!(ctx);
      return { test, printers, printHistory, status };
    },
  };
}

/** The fake printer with live status and no print history, as PrusaLink and OctoPrint are. */
export function mockLiveAdapter(state: MockState = fixture()): IntegrationAdapter {
  const base = mockHostAdapter(state);
  return {
    ...base,
    id: "mock-live",
    capabilities: ["printers", "printerStatus"],
    create: (ctx) => {
      // biome-ignore lint/style/noNonNullAssertion: the mock always has one
      const { test, printers, status } = base.create!(ctx);
      return { test, printers, status };
    },
  };
}
