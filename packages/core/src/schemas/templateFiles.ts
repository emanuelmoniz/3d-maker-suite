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
