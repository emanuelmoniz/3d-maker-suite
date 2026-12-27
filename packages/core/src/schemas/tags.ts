import { z } from "zod";
import { id, tagEntityTypesSchema, tagSchema } from "./entities.ts";
import { TAGGABLE_TYPES } from "./enums.ts";

/** `entityTypes` left out on a new tag = every type (6.9.0 Step 5g). */
export const tagInputSchema = tagSchema
  .pick({ name: true, color: true })
  .extend({ entityTypes: tagEntityTypesSchema.optional() });
export const tagPatchSchema = tagSchema
  .pick({ name: true, color: true, entityTypes: true })
  .partial()
  .strict();
/** `PATCH /tags/:id?detach=true` removes the taggings of the types the patch takes away. */
export const tagPatchQuery = z.object({ detach: z.stringbool().optional() });

/** `?entityType=print` lists every tagging of that type (the client joins them onto its list). */
export const taggingsQuery = z.object({ entityType: z.enum(TAGGABLE_TYPES) });
/** Replaces the whole tag set of one row. */
export const setTagsSchema = z.object({ tagIds: z.array(id).max(50) });
export const entityParams = z.object({ type: z.enum(TAGGABLE_TYPES), id });
/** `GET /tags/usage`: one row per tag and type it is used on (archived and hidden items counted). */
export const tagUsageSchema = z.object({
  tagId: id,
  entityType: z.enum(TAGGABLE_TYPES),
  count: z.number().int().positive(),
});

export type TagInput = z.infer<typeof tagInputSchema>;
export type TagPatch = z.infer<typeof tagPatchSchema>;
export type TagUsage = z.infer<typeof tagUsageSchema>;
