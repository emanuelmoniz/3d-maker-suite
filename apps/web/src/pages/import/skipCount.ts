/** Rows left on Skip that aren't counted as invalid: an invalid row the user fixed isn't one. */
export const skippedCount = (rows: { status: string; action: string }[]) =>
  rows.filter((r) => r.action === "skip" && r.status !== "invalid").length;

/**
 * New rows the person chose to skip (6.4.0 Step 6): the suggestion was to import, nothing you have
 * matches, and it isn't marked yet. These are remembered on confirm. A row suggested as a skip
 * (out of scope, waiting for a pick) is not the person's choice.
 */
export const skippedNew = (
  rows: {
    row: number;
    status: string;
    candidates: unknown[];
    deleted?: boolean;
    suggested: string;
    chosen: string;
  }[],
) =>
  rows
    .filter(
      (r) =>
        r.status === "new" &&
        !r.candidates.length &&
        !r.deleted &&
        r.suggested !== "skip" &&
        r.chosen === "skip",
    )
    .map((r) => r.row);
