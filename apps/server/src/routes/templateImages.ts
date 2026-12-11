import { readFileSync } from "node:fs";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { IMAGE_MAX_BYTES } from "../lib/images.ts";
import { saveTemplateImage, templateImageFile } from "../lib/templateImages.ts";
import { imageReply } from "./projects.ts";

/**
 * Images for document and email templates (6.5.0 Step 10): `POST /` stores one and answers the
 * source a template names it by; `GET /:name` serves it to the editors. The company logo's types and
 * rules (ADR-0025): PNG, JPEG or SVG, the SVG served sandboxed and drawn with `data:` images only.
 * Who edits either kind of template may upload (auth `RULES`); anyone signed in may read.
 */

const TYPES: Record<string, "png" | "jpg" | "svg"> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/svg+xml": "svg",
};
const params = z.object({ name: z.string().regex(/^[a-f0-9]{32}\.(png|jpg|svg)$/) });

export const templateImageRoutes =
  (dataDir: string): FastifyPluginAsyncZod =>
  async (app) => {
    app.addContentTypeParser(
      Object.keys(TYPES),
      { parseAs: "buffer", bodyLimit: IMAGE_MAX_BYTES },
      (_req, body, done) => done(null, body),
    );

    app.post(
      "/",
      { schema: { response: { 201: z.object({ source: z.string() }) } } },
      async (req, reply) => {
        const ext = TYPES[req.headers["content-type"] ?? ""];
        if (!ext || !Buffer.isBuffer(req.body) || !req.body.length)
          throw new HttpError(415, "unsupported_media_type", "Image type not accepted here");
        return reply.status(201).send({ source: saveTemplateImage(dataDir, ext, req.body) });
      },
    );

    app.get("/:name", { schema: { params } }, async (req, reply) => {
      const file = templateImageFile(dataDir, `image:${req.params.name}`);
      if (!file) throw new HttpError(404, "not_found", "No such image");
      // The name is the content: a new picture gets a new name.
      reply.header("cache-control", "private, max-age=31536000, immutable");
      return imageReply(reply, file).send(readFileSync(file));
    });
  };
