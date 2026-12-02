import type { ImportPreview, ImportPreviewRow } from "@3d-maker-suite/core";
import type { buildApp } from "./app.ts";

type App = Awaited<ReturnType<typeof buildApp>>;

/** Test helper: opens the review of a source and confirms rows of it, as the review screen does. */
export const reviewer = (app: () => App) => ({
  open: (url: string) => app().inject({ method: "POST", url }),
  rows: async (url: string) =>
    ((await app().inject({ method: "POST", url })).json() as ImportPreview).rows.map(
      (r) => `${r.values.name ?? r.values.preset}:${r.status}`,
    ),
  /**
   * Confirms the suggested action and picks of `rows` (default: every row not suggested to skip);
   * `over.skipped` also remembers new rows set to Skip; `over.refs` changes the picks it names, as a person changing one picker.
   */
  confirm: (
    p: ImportPreview,
    rows: ImportPreviewRow[] = p.rows.filter((r) => r.action !== "skip"),
    over: {
      action?: "create" | "update";
      refs?: Record<string, string>;
      /** Rows the person chose to skip: remembered (6.4.0 Step 6). */
      skipped?: number[];
    } = {},
  ) =>
    app().inject({
      method: "POST",
      url: `/api/import/${p.entity}/apply`,
      payload: {
        uploadId: p.uploadId,
        policy: "overwrite",
        skipped: over.skipped,
        decisions: rows.map((r) => ({
          row: r.row,
          action: over.action ?? (r.action === "update" ? "update" : "create"),
          targetId: r.targetId ?? undefined,
          refs: {
            ...Object.fromEntries(
              Object.entries(r.refs ?? {}).flatMap(([k, v]) => (v ? [[k, v]] : [])),
            ),
            ...over.refs,
          },
        })),
      },
    }),
});
