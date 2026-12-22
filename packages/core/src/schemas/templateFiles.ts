import { z } from "zod";
import { documentTemplateSchema } from "./documentTemplates.ts";
import { emailTemplateSchema } from "./emails.ts";
import { isoDate } from "./entities.ts";
import { isBuiltInTemplate, TEMPLATES_MAX } from "./templates.ts";

/**
 * The email or document templates as one `.json` file (6.7.0 Step 4): every template of one kind,
 * the built-ins included, with the uploaded pictures they name as base64, so a server can take them
 * over. The company logo isn't in it: it belongs to the company, not the template.
 */

const IMAGE_NAME = /^[a-f0-9]{32}\.(png|jpg|svg)$/;

function templatesFile<T extends { id: string; type: string }>(
  kind: "email-templates" | "document-templates",
  item: z.ZodType<T>,
) {
  return z.object({
    app: z.literal("3d-maker-suite"),
    kind: z.literal(kind),
    version: z.literal(1),
    exportedAt: isoDate,
    // A shipped template keeps its id `builtin-<its type>`, whatever its type is now.
    templates: z
      .array(item.refine((t) => !isBuiltInTemplate(t.id) || t.id === `builtin-${t.type}`))
      .min(1)
      .max(TEMPLATES_MAX),
    images: z.record(z.string().regex(IMAGE_NAME), z.base64()),
  });
}

export const emailTemplatesFileSchema = templatesFile("email-templates", emailTemplateSchema);
export const documentTemplatesFileSchema = templatesFile(
  "document-templates",
  documentTemplateSchema,
);
export type EmailTemplatesFile = z.infer<typeof emailTemplatesFileSchema>;
export type DocumentTemplatesFile = z.infer<typeof documentTemplatesFileSchema>;

/**
 * What to do with one template of the file (6.7.0 Step 4b): create a new one, or update the one
 * with the file template's id here (a template not here is a 404). `name` replaces the file's
 * name on a create, so a name taken here doesn't collide. A template left out is skipped.
 */
export const templateChoiceSchema = z.object({
  index: z.number().int().nonnegative(),
  action: z.enum(["create", "update"]),
  name: z.string().trim().min(1).max(100).optional(),
});
export type TemplateChoice = z.infer<typeof templateChoiceSchema>;

/** The body of `POST …/import`: the file and one choice per template (each index once). */
const importBody = <T extends z.ZodTypeAny>(file: T) =>
  z.object({
    file,
    choices: z
      .array(templateChoiceSchema)
      .min(1)
      .max(TEMPLATES_MAX)
      .refine(
        (cs) => new Set(cs.map((c) => c.index)).size === cs.length,
        "One choice per template",
      ),
  });

export const emailTemplatesImportSchema = importBody(emailTemplatesFileSchema);
export const documentTemplatesImportSchema = importBody(documentTemplatesFileSchema);
export type EmailTemplatesImport = z.infer<typeof emailTemplatesImportSchema>;
export type DocumentTemplatesImport = z.infer<typeof documentTemplatesImportSchema>;

/** What an import did: how many templates were created and how many updated. */
export const templatesImportResultSchema = z.object({
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
});
export type TemplatesImportResult = z.infer<typeof templatesImportResultSchema>;
