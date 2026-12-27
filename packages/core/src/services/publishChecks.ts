import type { ProjectFile, ProjectModel } from "../schemas/projects.ts";
import type {
  CheckWhen,
  ImageRole,
  PublicationForChecks,
  PublicationStatus,
  PublicationTextField,
  PublishCheck,
  PublishCheckResult,
  PublishPlatform,
} from "../schemas/publishing.ts";

/**
 * A listing's checks against its platform's rules (ADR-0032). Pure: the caller passes the listing,
 * the platform's data and the project's facts; nothing here reads a site or names a platform.
 */

/** What the checks know of the project besides the listing. */
export type PublishFacts = {
  files: ProjectFile[];
  models: Pick<ProjectModel, "file" | "designTitle">[];
  /** Prints of the project that finished well. */
  successfulPrints: number;
};

/** How far an image may be off a ratio and still pass it (1600×1190 passes 4:3). */
export const RATIO_TOLERANCE = 0.02;

const applies = (when: CheckWhen | undefined, p: PublicationForChecks) => {
  if (!when) return true;
  switch (when.kind) {
    case "withProfile":
      return p.withProfile;
    case "licence":
      return p.licence != null && when.is.includes(p.licence);
    case "uploadType":
      return p.uploadType === when.is;
    case "option":
      return p.options.includes(when.id);
  }
};

const text = (p: PublicationForChecks, field: PublicationTextField) => p[field] ?? "";
/** Characters as a person counts them (an emoji is one). */
const length = (s: string) => [...s].length;
const extension = (path: string) => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The banned words found in `s`, as whole words in any case ("fast" hits "Fast print", not "Breakfast"). */
export function bannedWordHits(s: string, words: string[]): string[] {
  return words.filter((w) => {
    const pattern = escapeRegExp(w.trim()).replace(/\s+/g, "\\s+");
    return new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, "iu").test(s);
  });
}

/** Whether `width`×`height` is within `RATIO_TOLERANCE` of `w:h`. */
export function matchesRatio(width: number, height: number, ratio: string): boolean {
  const [w = 0, h = 1] = ratio.split(":").map(Number);
  const want = w / h;
  return Math.abs(width / height - want) / want <= RATIO_TOLERANCE;
}

/**
 * The distinct images that hold `role`. A render is never a photo, and the cover isn't one either:
 * a file that is also a render (or the cover) doesn't count as a `photo`.
 */
export function imagesOf(p: PublicationForChecks, role: ImageRole) {
  const withRole = (r: ImageRole) =>
    new Set(p.images.filter((i) => i.role === r).map((i) => i.path));
  const paths = withRole(role);
  if (role === "photo" || role === "profilePhoto")
    for (const path of withRole("render")) paths.delete(path);
  if (role === "photo") for (const path of withRole("cover")) paths.delete(path);
  return p.images.filter(
    (i, n) => paths.has(i.path) && p.images.findIndex((j) => j.path === i.path) === n,
  );
}

type Found = Pick<PublishCheckResult, "state" | "detail">;

function evaluate(check: PublishCheck, p: PublicationForChecks, facts: PublishFacts): Found {
  const confirmed = p.confirmations.includes(check.id);
  switch (check.kind) {
    case "filled": {
      const v = p[check.field];
      const filled = Array.isArray(v) ? v.some((x) => x.trim() !== "") : (v ?? "").trim() !== "";
      return { state: filled ? "ok" : "todo" };
    }
    case "textLength": {
      const have = length(text(p, check.field));
      return have <= check.max
        ? { state: "ok" }
        : { state: "todo", detail: { have, need: check.max } };
    }
    case "itemLength": {
      const items = p[check.field].filter((x) => length(x) > check.max);
      return items.length ? { state: "todo", detail: { items, need: check.max } } : { state: "ok" };
    }
    case "itemCount": {
      const have = p[check.field].length;
      return have <= check.max
        ? { state: "ok" }
        : { state: "todo", detail: { have, need: check.max } };
    }
    case "bannedWords": {
      const items = bannedWordHits(text(p, check.field), check.words);
      if (!items.length || confirmed) return { state: "ok" };
      return { state: "todo", detail: { items } };
    }
    case "imageCount": {
      const have = imagesOf(p, check.role).length;
      return have >= check.min
        ? { state: "ok" }
        : { state: "todo", detail: { have, need: check.min } };
    }
    case "imageRatio": {
      // An image whose size isn't known yet isn't held against the listing.
      const items = imagesOf(p, check.role)
        .filter(
          (i) =>
            i.width != null &&
            i.height != null &&
            !check.ratios.some((r) => matchesRatio(i.width as number, i.height as number, r)),
        )
        .map((i) => i.path);
      return items.length ? { state: "todo", detail: { items } } : { state: "ok" };
    }
    case "fileType": {
      const files = check.field === "files" ? p.files : p.profileFile ? [p.profileFile] : [];
      if (!files.length) return { state: "todo" };
      const items = files.filter((f) => !check.types.includes(extension(f)));
      return items.length ? { state: "todo", detail: { items } } : { state: "ok" };
    }
    case "printed":
      return facts.successfulPrints > 0
        ? { state: "ok" }
        : { state: "todo", detail: { have: 0, need: 1 } };
    case "fileOrigin": {
      if (p.uploadType !== "original" || confirmed) return { state: "ok" };
      const listed = new Set([...p.files, ...(p.profileFile ? [p.profileFile] : [])]);
      const items = [
        ...new Set(
          facts.models
            .filter((m) => listed.has(m.file) && m.designTitle?.trim())
            .map((m) => m.designTitle as string),
        ),
      ];
      // A title typed in the slicer looks the same as a design's, so this asks, never refuses.
      return items.length ? { state: "confirm", detail: { items } } : { state: "ok" };
    }
    case "confirm":
      return { state: confirmed ? "ok" : "confirm" };
  }
}

/** One result per check of `platform` that applies to the listing, in the platform's order. */
export function runChecks(
  platform: Pick<PublishPlatform, "checks">,
  publication: PublicationForChecks,
  facts: PublishFacts,
): PublishCheckResult[] {
  return platform.checks
    .filter((c) => applies(c.when, publication))
    .map((c) => ({
      id: c.id,
      level: c.confirmed === false ? "recommended" : c.level,
      ...evaluate(c, publication, facts),
    }));
}

/**
 * Changed (published, and a file changed since), else Published, else Ready (every required check
 * is ok), else Preparing.
 */
export function publicationStatus(
  results: Pick<PublishCheckResult, "level" | "state">[],
  publishedAt: string | null,
  filesChanged: boolean,
): PublicationStatus {
  if (publishedAt) return filesChanged ? "changed" : "published";
  return results.every((r) => r.level !== "required" || r.state === "ok") ? "ready" : "preparing";
}
