import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { IMAGE_MAX_BYTES } from "../lib/images.ts";
import { readPreferences } from "../lib/preferences.ts";
import { imageReply } from "./projects.ts";

const KINDS = ["logo", "favicon", "company-logo"] as const;
export type BrandingKind = (typeof KINDS)[number];
type Kind = BrandingKind;
const params = z.object({ kind: z.enum(KINDS) });
const brandingSchema = z.object({
  logo: z.number().nullable(),
  favicon: z.number().nullable(),
  "company-logo": z.number().nullable(),
});
/** All branding images take the same types: the company logo goes into the PDF quote and
 * emails, and pdfkit embeds PNG, JPEG and SVG but never WebP, so WebP is not accepted anywhere. */
const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/svg+xml": "svg",
};
/** Before 6.4.1 the app logo and the favicon also took WebP; files already on disk still serve,
 * and a new upload or delete replaces them. */
const LEGACY_EXTS: Record<Kind, readonly string[]> = {
  logo: ["webp"],
  favicon: ["webp"],
  "company-logo": [],
};
const extsOf = (kind: Kind) => [...Object.values(TYPES), ...LEGACY_EXTS[kind]];

/** What the sign-in page may read without a session: nothing else from the preferences. */
const publicBrandingSchema = z.object({
  appName: z.string(),
  showName: z.boolean(),
  logo: z.number().nullable(),
});

/** A logo's or the favicon's file, if one is uploaded (the PDF quote reads the company logo). */
export const brandingFile = (dataDir: string, kind: Kind) =>
  extsOf(kind)
    .map((ext) => join(dataDir, "photos", `branding-${kind}.${ext}`))
    .find((f) => {
      try {
        return statSync(f).isFile();
      } catch {
        return false;
      }
    });

/** Logos and favicon live in `<dataDir>/photos` (so backups carry them); the file itself is the state. */
export const brandingRoutes =
  (db: Db, dataDir: string): FastifyPluginAsyncZod =>
  async (app) => {
    const dir = join(dataDir, "photos");
    const find = (kind: Kind) => brandingFile(dataDir, kind);
    const clear = (kind: Kind) => {
      for (const ext of extsOf(kind)) rmSync(join(dir, `branding-${kind}.${ext}`), { force: true });
    };

    app.addContentTypeParser(
      Object.keys(TYPES),
      { parseAs: "buffer", bodyLimit: IMAGE_MAX_BYTES },
      (_req, body, done) => done(null, body),
    );

    // Modified time per image (cache-buster), null when unset.
    const versions = () => {
      const v = (k: Kind) => {
        const f = find(k);
        return f ? Math.floor(statSync(f).mtimeMs) : null;
      };
      return { logo: v("logo"), favicon: v("favicon"), "company-logo": v("company-logo") };
    };

    app.get("/", { schema: { response: { 200: brandingSchema } } }, async () => versions());

    // Public (lib/auth.ts): the sign-in page and the logo image load before anyone is signed in.
    app.get("/public", { schema: { response: { 200: publicBrandingSchema } } }, async () => {
      const { appName, brandShowName } = readPreferences(db);
      return { appName, showName: brandShowName, logo: versions().logo };
    });

    app.put("/:kind", { schema: { params, response: { 200: brandingSchema } } }, async (req) => {
      const ext = TYPES[req.headers["content-type"] ?? ""];
      if (!ext || !Buffer.isBuffer(req.body) || !req.body.length)
        throw new HttpError(415, "unsupported_media_type", "Image type not accepted here");
      mkdirSync(dir, { recursive: true });
      clear(req.params.kind);
      writeFileSync(join(dir, `branding-${req.params.kind}.${ext}`), req.body);
      return versions();
    });

    app.get("/:kind", { schema: { params } }, async (req, reply) => {
      const f = find(req.params.kind);
      if (!f) throw new HttpError(404, "not_found", "No image set");
      return imageReply(reply, f).send(readFileSync(f));
    });

    app.delete(
      "/:kind",
      { schema: { params, response: { 204: z.null() } } },
      async (req, reply) => {
        clear(req.params.kind);
        return reply.status(204).send(null);
      },
    );
  };
