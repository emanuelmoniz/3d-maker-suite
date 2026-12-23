import type { z } from "zod";
import type {
  Capability,
  IntegrationErrorCode,
  IntegrationKind,
  LoginChallenge,
} from "../schemas/enums.ts";
import type { LibraryPreset, LibrarySpool } from "../schemas/filament.ts";
import type { DesktopSlicer } from "../schemas/hub.ts";
import type {
  ExternalPrint,
  ExternalPrinter,
  PrinterSnapshot,
  SpoolToCreate,
  SpoolUsageWrite,
  TestResult,
} from "../schemas/integrations.ts";
import type { PresetSetting, SlicerPresetKind } from "../schemas/presets.ts";
import type { SlicerCatalog } from "../schemas/slicerCatalog.ts";
import type { FilamentCatalog } from "../services/filamentCatalog.ts";

// The contract a vendor package implements (ADR-0003, docs/architecture.md).
// Adapters return DTOs and never touch the database; the server validates and stores them.

export interface IntegrationAdapter {
  /** e.g. "bambu-cloud". The UI name is the i18n key `integrations:adapters.<id>.name`. */
  id: string;
  /** An account (`cloud`), an address on the network (`host`) or a slicer install (`isSlicerKind`). */
  kind: IntegrationKind;
  /**
   * Only what this source really provides. A cloud one is usable once signed in, a local one once
   * its folder is found.
   */
  capabilities: readonly Capability[];
  /** Its status source has `readNow`: its printers offer **Read from printer**. */
  readsNow?: boolean;
  /** Non-secret settings, stored as plain JSON. */
  configSchema: z.ZodObject;
  /**
   * Optional config fields of which at least one must be set (Bambu LAN: the IP or the serial).
   * `configSchema` checks it too; this is what the setup form shows before saving.
   */
  configAnyOf?: readonly string[];
  /** Fields encrypted at rest (ADR-0005). String values only. */
  secretsSchema: z.ZodObject;
  /** Talks to the vendor's account. A source that only reads a local folder has none. */
  create?(ctx: IntegrationContext): IntegrationInstance;
  /** The vendor's desktop slicer presets. */
  library?: FilamentLibrary;
  /**
   * The copy of the filament catalog shipped with the app, used until a newer one is fetched;
   * works without internet (ADR-0029). `null` when the vendor has none.
   */
  bundledCatalog?(): FilamentCatalog | null;
  /** An account's user presets belong to this slicer library (Catalog → Sources groups them there). */
  presetsLibrary?: string;
  /** Slices a 3MF plate with the vendor's slicer program (ADR-0007). Needs the `slice` capability. */
  slicer?: Slicer;
  /** `server` adapters: where to download the slicer and what is in the download (ADR-0013). */
  managed?: ManagedSlicer;
  /** How a connector finds this desktop slicer on a workstation (ADR-0014). */
  desktop?: Omit<DesktopSlicer, "id" | "library">;
  /**
   * Interactive sign-in (password, then an email code or 2FA). Returns the secrets to store, or a
   * challenge; the server keeps `state` and passes it back with the code. Never store the password.
   */
  login?(ctx: Omit<IntegrationContext, "secrets">, input: LoginInput): Promise<LoginStep>;
}

type AdapterKindCaps = Pick<IntegrationAdapter, "kind" | "capabilities">;

/**
 * A printer on the network (ADR-0015): an address with a live status. It is one printer, linked
 * when it is saved, never by a printers sync.
 */
export const isNetworkPrinter = (adapter?: AdapterKindCaps) =>
  adapter?.kind === "host" && adapter.capabilities.includes("printerStatus");

/**
 * The config field a source names its printer by, when it reads it from the printer it is linked
 * to (Bambu LAN): the serial belongs to the printer, not to the source.
 */
export const PRINTER_SERIAL_FIELD = "serial";
export const readsPrinterSerial = (adapter?: Pick<IntegrationAdapter, "kind" | "configSchema">) =>
  adapter?.kind === "host" && PRINTER_SERIAL_FIELD in adapter.configSchema.shape;

/** The types a source syncs: a printer on the network lists no printers, it is one. */
export const syncTypes = (adapter: AdapterKindCaps): Capability[] =>
  adapter.capabilities.filter((c) => c !== "printers" || !isNetworkPrinter(adapter));

/**
 * The line that keeps the settings of the prints a source records: `prints`, or, for a source with
 * live status and no print history (PrusaLink, OctoPrint, Bambu LAN), `printerStatus`.
 */
export const printsLineOf = (types: readonly Capability[]) =>
  types.includes("prints")
    ? ("prints" as const)
    : types.includes("printerStatus")
      ? ("printerStatus" as const)
      : undefined;

export type LoginInput = { email: string; password: string } | { code: string; state: string };
export type LoginStep =
  | { secrets: Record<string, string> }
  | { challenge: LoginChallenge; state: string };

export interface IntegrationContext {
  /** Already validated with `configSchema`. */
  config: unknown;
  secrets: SecretStore;
  log: Logger;
  signal: AbortSignal;
}

/** Scoped to one integration row. */
export interface SecretStore {
  get(key: string): Promise<string | undefined>;
  /** e.g. a refreshed token. */
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

type LogFn = (obj: object | string, msg?: string) => void;
/** The subset of pino an adapter may use. Secret paths are redacted by the server. */
export interface Logger {
  debug: LogFn;
  info: LogFn;
  warn: LogFn;
  error: LogFn;
}

// Every capability is optional; an adapter implements what its vendor supports.
export interface IntegrationInstance {
  test(): Promise<TestResult>;
  printers?: PrinterInventorySource;
  printHistory?: PrintHistorySource;
  status?: PrinterStatusSource;
  spools?: SpoolInventorySource;
  spoolUsage?: SpoolUsageTarget;
  filamentCatalog?: FilamentCatalogSource;
  userPresets?: UserPresetSource;
  /** Who the account is, for its card. Read at sign-in and on each sync; a failure keeps the last. */
  profile?(): Promise<AccountProfile>;
}

/** `avatarUrl` must be https; the server fetches it, never the browser. */
export interface AccountProfile {
  email?: string;
  name?: string;
  avatarUrl?: string;
}

/**
 * Your slicer presets as the vendor's account keeps them (ADR-0019). Read-only. A list that can't
 * be read whole must throw, never come back short: what is missing from it counts as removed.
 */
export interface UserPresetSource {
  /** The library these presets are named after (`<library>:user/<name>`), e.g. "bambu-studio". */
  library: string;
  list(): Promise<UserPresetEntry[]>;
  /** One preset's json as its slicer stores it, with `name`. Often only what differs from its parent. */
  get(id: string): Promise<Record<string, unknown>>;
}

export interface UserPresetEntry {
  id: string;
  kind: SlicerPresetKind;
  name: string;
  /** Changes when the preset may have; compared, never read as a date. */
  updatedAt: string;
  /** The filament's brand, when the source knows it: a scope of `imported` keeps your brands' presets. */
  brand?: string;
}

export interface PrinterInventorySource {
  listPrinters(): Promise<ExternalPrinter[]>;
}

export interface PrintHistorySource {
  /**
   * Finished prints only, started at or after `since` and at or before `until`. Page with
   * `nextCursor`. The server drops anything outside the range, so `until` is a hint to stop early.
   */
  listPrints(q: {
    since?: string;
    until?: string;
    cursor?: string;
  }): Promise<{ items: ExternalPrint[]; nextCursor?: string }>;
}

/** A job a tracker still follows, as `PrinterStatusSource.readStatus` is told of it. */
export interface OpenJob {
  printerExternalId: string;
  id?: string;
  title?: string;
  file?: string;
}

/**
 * What each printer is doing now (ADR-0015). The server asks every few seconds (at once when the
 * source says it changed, `onChange`) and the job tracker turns what it sees into prints; needs the `printerStatus` capability. Read-only: nothing here
 * controls a printer.
 */
export interface PrinterStatusSource {
  /**
   * One snapshot per printer. A printer that doesn't answer is `offline`, not an error; throw only
   * when the source itself fails (a wrong key). A source the printer pushes to keeps its connection
   * and returns the latest; an end state (`finished`, `cancelled`, `error`) must be returned at
   * least once, also when the printer is idle again before the next read.
   *
   * `open`: the jobs the caller's tracker still follows and has no grams for. A source that reads a
   * job's grams only around the print can use it when it finds one of them already ended (the app
   * was down), and returns `offline` for that printer until it has.
   */
  readStatus(open?: OpenJob[]): Promise<PrinterSnapshot[]>;
  /**
   * Optional, for a source the printer pushes to: calls `listener` when what `readStatus` would
   * return changed (a slot, a state, a connection; not the read time alone), so the caller reads at
   * once instead of waiting for its timer. Returns the unsubscribe. A source without it is read on
   * the timer only.
   */
  onChange?(listener: () => void): () => void;
  /**
   * Optional (an adapter with `readsNow`): asks the printer to report everything again, and
   * resolves once it has, so the next `readStatus` returns it. A printer that doesn't answer throws
   * `unreachable`. Only asks for a report: it controls nothing.
   */
  readNow?(): Promise<void>;
}

/** Your spools as the vendor's account keeps them (e.g. Bambu's filament manager). */
export interface SpoolInventorySource {
  listSpools(): Promise<LibrarySpool[]>;
}

/**
 * Writes what prints took back to the source's spools (`spoolUsage`; Spoolman two-way). The server
 * works out what each spool should hold per print slot and calls this for the difference only;
 * spool ids are the source's own, as `listSpools` gives them (no `<adapter>:` prefix).
 */
export interface SpoolUsageTarget {
  /**
   * Makes the spool hold `grams` for `key` (`<printId>:<slot>`), whatever it held for it before:
   * idempotent, so a retry after a lost answer never charges twice. `sent` is what the server last
   * knew the spool held for the key, for a source that forgot it. `gone`: no such spool any more.
   */
  writeUsage(u: SpoolUsageWrite): Promise<{ gone?: boolean }>;
  /**
   * A spool of the app's, made at the source as it is now (its filament found or created by brand,
   * material, name and colour). Asked again for the same `appSpoolId`, it finds the one it made.
   */
  createSpool(s: SpoolToCreate): Promise<{ spoolId: string }>;
}

/**
 * A filament catalog source (ADR-0029): the source's current version and the whole catalog. Both
 * throw `IntegrationError` on failure.
 */
export interface FilamentCatalogSource {
  /** The source's current version, to compare with the stored one before fetching. */
  version(): Promise<string>;
  /** The whole catalog, in the bundled format (`filamentCatalogSchema`). */
  fetch(): Promise<FilamentCatalog>;
}

/** A slicer's local presets and catalog. Read-only, no account; the server never writes to it. */
export interface FilamentLibrary {
  /** e.g. "bambu-studio". The UI name is the i18n key `filament:library.sources.<id>`. */
  id: string;
  /** Config folders where this slicer usually lives on this OS; they may not exist. */
  defaultDirs(): string[];
  /** The config folder per OS as shown to the user (for "zip this folder" instructions). */
  folders?: { windows: string; mac: string; linux: string };
  /** `dir` exists. Unreadable or odd preset files are skipped, not fatal. */
  read(dir: string, opts: { includeSystem: boolean }): Promise<LibraryPreset[]>;
  /** Vendors' printer models (with thumbnails) and machine presets, system and user ones. */
  readCatalog?(dir: string): Promise<SlicerCatalog>;
  /** Changes when the system presets do (ADR-0019); null = nothing to tell right now. */
  catalogFingerprint?(dir: string): Promise<string | null>;
  /**
   * Every setting of one preset, parents filled in, each with the preset it comes from (null: its
   * own). Parents are read from the system presets in `dir`; a user preset is `own` or found in
   * `dir`'s user folders. undefined = no such preset there.
   */
  settings?(
    dir: string,
    kind: SlicerPresetKind,
    ref: { scope: "system" | "user"; name: string },
    own?: Record<string, unknown>,
  ): Promise<{ parents: string[]; missing: string | null; settings: PresetSetting[] } | undefined>;
  /** Flattens presets of `kind` over the system presets in `dir`: every setting, its parents' too. */
  flattener?(
    dir: string,
    kind: SlicerPresetKind,
  ): Promise<(preset: Record<string, unknown>) => Promise<Record<string, unknown>>>;
}

/** One plate to slice. Preset ids are as the library names them (`system/<name>`, `user/<name>`). */
export interface SliceRequest {
  /** Absolute path, already checked to be inside a project root. */
  file: string;
  /** 1-based. */
  plate: number;
  /**
   * Machine preset of another printer than the 3MF's; unset = keep the 3MF's. Comes with a
   * `process`, since the file's own is made for its printer.
   */
  machine?: string;
  /** Process preset; unset = keep the 3MF's. */
  process?: string;
  /** Filament preset per slot (index 0 = slot 1); null = keep the 3MF's. */
  filaments?: (string | null)[];
}

export interface SliceResult {
  printTimeSeconds: number;
  weightGrams: number;
  filaments: { slot: number; grams: number; material: string | null }[];
}

/** A slice is stopped after this long; a slice worker stops its own too. */
export const SLICE_TIMEOUT_MS = 10 * 60_000;

/**
 * Runs the slicer program with `args`, then the 3MF `file`, in `dir`: every other file it reads or
 * writes is in there. Resolves with the signed exit code, null when it was killed or crashed.
 * The server's own runs it here; a slice worker's on its device (ADR-0014).
 */
export type SliceRun = (
  program: string,
  args: string[],
  file: string,
  dir: string,
  signal: AbortSignal,
) => Promise<number | null>;

/** Throws `IntegrationError("slice_failed", <the slicer's text>)` when the slicer refuses or crashes. */
export interface Slicer {
  slice(
    program: string,
    configDir: string,
    req: SliceRequest,
    signal: AbortSignal,
    /** Where the program runs; unset = on this machine. */
    run?: SliceRun,
  ): Promise<SliceResult>;
}

/** The system the slicer runs on; `glibc` on Linux only (e.g. "2.41"). */
export type SlicerSystem = { platform: string; arch: string; glibc?: string };

/**
 * A slicer the server downloads from the vendor's GitHub releases. The server streams, checks
 * the digest, unpacks (by extension: .zip, .dmg, .AppImage) and runs a smoke test.
 */
export interface ManagedSlicer {
  /** "owner/name" on GitHub. */
  repo: string;
  licenceUrl: string;
  /** Older tags are never offered (e.g. Orca < 2.5 can't slice Bambu files). */
  minVersion?: string;
  /** The asset to install for this tag on this system, or undefined (no build: never guess). */
  asset(tag: string, names: string[], sys: SlicerSystem): string | undefined;
  /** The program, relative to the unpacked folder. */
  exe(platform: string): string;
  /** The system presets folder (layout of `<configDir>/system/`), relative to the unpacked folder. */
  profiles(platform: string): string;
}

/** Throw this from an adapter; any other error is reported as "unknown". */
export class IntegrationError extends Error {
  /** `detail`: the vendor's own text, shown as-is where it helps (e.g. why a slice failed). */
  readonly code: IntegrationErrorCode;
  readonly detail?: string;
  constructor(code: IntegrationErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
    this.detail = detail;
  }
}

/** The codes that say a source refuses its key or sign-in (as opposed to being out of reach). */
const REFUSED: readonly IntegrationErrorCode[] = ["auth_required", "auth_expired", "login_failed"];
export const isRefused = (err: unknown) =>
  err instanceof IntegrationError && REFUSED.includes(err.code);

/** What a channel delivers. Plain text; channels don't know about alert kinds. */
/** A file sent with an email; with a `cid`, an image its HTML shows inline (6.5.0 Step 11). */
export interface MailAttachment {
  filename: string;
  content: Uint8Array;
  contentType: string;
  cid?: string;
}

export interface Notification {
  title: string;
  body: string;
  /** The full detail, one line each (a sync log). A channel with little room shows the first few. */
  detail?: string[];
  /** Where to act on it in the app, absolute. */
  url?: string;
  /**
   * The email built from a template (6.4.0 Step 19); the email channel sends it instead.
   * `senderName`: the template's sender name, already filled (6.5.0 Step 3); empty = the channel's.
   */
  mail?: {
    subject: string;
    text: string;
    html: string;
    senderName?: string;
    /** The template it was made from, for the email history (6.6.0 Step 27); never sent. */
    templateName?: string;
    /** Images the HTML shows by `cid:` (6.5.0 Step 11: the company logo). */
    attachments?: MailAttachment[];
  };
}

/** Where alerts go besides the in-app center (ntfy, email, ...). Settings are stored like an integration's. */
export interface NotificationChannel {
  /** e.g. "ntfy". The UI name is the i18n key `alerts:channels.<id>.name`. */
  id: string;
  /** Non-secret settings, plain JSON. */
  configSchema: z.ZodObject;
  /** Fields encrypted at rest (ADR-0005). String values only. */
  secretsSchema: z.ZodObject;
  /** Throws on failure. */
  send(
    settings: { config: unknown; secrets: Record<string, string> },
    n: Notification,
  ): Promise<void>;
}
